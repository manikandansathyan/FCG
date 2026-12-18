// One-time: gives every film image a name that says where it comes from, and updates the content to match.
//   Film frame with a known time:  FCG01_S03_0218_pillar.jpg   (film 1, scene 3, at 02:18, subject)
//   Film image, scene known:       FCG01_S03_pillar.jpg
//   Film image, no scene:          FCG01_cover.jpg
//   Concept art for films to come: CONCEPT_tower.jpg
//   Platform artwork (not a film): SITE_study.jpg  (left as is when the viewer code names the file directly)
// Only image fields are rewritten (img, hero, poster, homeHero, pic, thumb, shot and hotspot keys), because
// some image names are also card ids ("lamp", "manger").
// Usage: node tools/rename_media.js   (safe to run twice; it does nothing the second time)
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), IMG = path.join(ROOT, 'site', 'img'), DATA = path.join(ROOT, 'data');
const X = JSON.parse(fs.readFileSync(path.join(DATA, 'extracted.json'), 'utf8')), T = X.TOWER;
if (fs.existsSync(path.join(DATA, 'media_names.json'))) { console.log('Already renamed (data/media_names.json exists).'); process.exit(0); }
fs.copyFileSync(path.join(DATA, 'extracted.json'), path.join(DATA, 'extracted_v2.6_names.json'));

const IMGKEYS = new Set(['img', 'hero', 'poster', 'homeHero', 'pic']);
const HARDCODED = new Set(['devices', 'map_land', 'shabbat', 'study']);   // named directly in site/app.js or map.js
const pad = n => String(n).padStart(2, '0');
const mmss = t => pad(Math.floor(t / 60)) + pad(Math.floor(t % 60));
const sceneAt = t => { let k = 0; T.scenes.forEach((s, i) => { if (t >= s.t) k = i + 1; }); return k; };

// where each image is used
const shotT = Object.fromEntries(T.shots.map(s => [s.img, s.t]));
const sceneOfImg = {}; T.scenes.forEach((s, i) => { sceneOfImg[s.img] = i + 1; });
const usedIn = root => { const set = new Set(); (function walk(o, k) {
  if (Array.isArray(o)) return o.forEach(v => walk(v));
  if (o && typeof o === 'object') return Object.entries(o).forEach(([kk, v]) => walk(v, kk));
  if (typeof o === 'string' && IMGKEYS.has(k)) set.add(o);
})(root); return set; };
const used = usedIn(T), concept = usedIn(X.COMING);
Object.keys(T.hotspots).forEach(k => used.add(k)); T.shots.forEach(s => used.add(s.img));

const files = fs.readdirSync(IMG).filter(f => f.endsWith('.jpg')).map(f => f.slice(0, -4));
const map = {};
for (const f of files) {
  if (HARDCODED.has(f)) continue;
  const subject = (f.replace(/^[fs]_/, '').replace(/^\d+$/, '') || 'still').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  let name;
  if (f in shotT) name = `FCG01_S${pad(sceneAt(shotT[f]))}_${mmss(shotT[f])}_${f.startsWith('s_') ? 'still' : subject}`;
  else if (f in sceneOfImg) name = `FCG01_S${pad(sceneOfImg[f])}_${subject}`;
  else if (f.startsWith('f_') || used.has(f)) name = `FCG01_${subject}`;
  else if (concept.has(f)) name = `CONCEPT_${subject}`;
  else name = `SITE_${subject}`;
  let n = name, i = 2; while (Object.values(map).includes(n) || (files.includes(n) && n !== f)) n = `${name}-${i++}`;
  map[f] = n;
}
// rewrite image fields only
const fix = v => map[v] || v;
(function walk(o) {
  if (Array.isArray(o)) return o.forEach(walk);
  if (!o || typeof o !== 'object') return;
  for (const [k, v] of Object.entries(o)) { if (typeof v === 'string' && IMGKEYS.has(k)) o[k] = fix(v); else walk(v); }
})(X);
T.hotspots = Object.fromEntries(Object.entries(T.hotspots).map(([k, v]) => [fix(k), v]));
for (const [a, b] of Object.entries(map)) fs.renameSync(path.join(IMG, a + '.jpg'), path.join(IMG, b + '.jpg'));
fs.writeFileSync(path.join(DATA, 'extracted.json'), JSON.stringify(X));
fs.writeFileSync(path.join(DATA, 'media_names.json'), JSON.stringify(map, null, 1));
console.log(`Renamed ${Object.keys(map).length} images. Old to new names: data/media_names.json`);
