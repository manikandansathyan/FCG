// Builds data/fcg.db from data/extracted.json (the merged v2.6 content) and creates the demo accounts.
// Every imported item goes live straight away (the site keeps working) but is marked unsigned,
// so it waits in the approver's queue for formal sign-off.
// Usage: node server/seed.js [--reset]
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const DATA = path.join(__dirname, '..', 'data');
if (process.argv.includes('--reset')) for (const f of ['fcg.db', 'fcg.db-wal', 'fcg.db-shm']) fs.rmSync(path.join(DATA, f), { force: true });
const { one, run, tx, log, hashPass } = require('./db');
const R = require('./rules');

if (one('SELECT COUNT(*) n FROM items').n) { console.log('Database already has content. Use --reset to rebuild it.'); process.exit(0); }
const X = JSON.parse(fs.readFileSync(path.join(DATA, 'extracted.json'), 'utf8'));
const T = X.TOWER;

// Written content arrives live but waits for the approver's sign-off; film data is already approved.
function put(filmId, type, key, sort, data) {
  const item = run('INSERT INTO items (film_id, type, key, sort, signed) VALUES (?,?,?,?,?)', filmId, type, key, sort, R.needsApproval(type, key) ? 0 : 1).lastInsertRowid;
  const v = run("INSERT INTO versions (item_id, data, status) VALUES (?,?, 'live')", item, JSON.stringify(data)).lastInsertRowid;
  run('UPDATE items SET live_id = ? WHERE id = ?', v, item);
  log('imported', { item, version: v, note: 'Imported from the v2.6 platform' });
}

tx(() => {
  run("INSERT INTO films (id, title, sort, status) VALUES ('tower', ?, 1, 'released')", T.title);

  const { cards, scenes, articles, backstories, cast, profiles, appearances, shots, hotspots, ...film } = T;
  // Move translated titles out of the shared TR blob and into each card, article and extra (data.i18n.<lang>),
  // so a translation travels with its English and goes through the same approval.
  const TR = X.TR, langs = Object.keys(TR);
  for (const c of cards) for (const L of langs) { const t = (TR[L].cards || {})[c.id]; if (t) (c.i18n = c.i18n || {})[L] = { title: t[0], sub: t[1] || '' }; }
  for (const [k, a] of Object.entries(articles)) for (const L of langs) { const t = (TR[L].articles || {})[k]; if (t) (a.i18n = a.i18n || {})[L] = { title: t }; }
  for (const [k, b] of Object.entries(backstories || {})) for (const L of langs) { const t = (TR[L].back || {})[k]; if (t) (b.i18n = b.i18n || {})[L] = { title: t[0], kind: t[1] || '', desc: t[2] || '' }; }
  for (const L of langs) { delete TR[L].cards; delete TR[L].articles; delete TR[L].back; }
  put('tower', 'film', 'tower', 0, film);
  cards.forEach((c, i) => put('tower', 'card', c.id, i, c));
  scenes.forEach((s, i) => put('tower', 'scene', 's' + String(i + 1).padStart(2, '0'), i, s));
  Object.entries(articles).forEach(([k, a], i) => put('tower', 'article', k, i, a));
  Object.entries(backstories || {}).forEach(([k, b], i) => put('tower', 'backstory', k, i, b));
  cast.forEach((c, i) => put('tower', 'person', c.id, i, { ...c, ...(profiles[c.id] ? { profile: profiles[c.id] } : {}), ...(appearances[c.id] ? { appearances: appearances[c.id] } : {}) }));
  shots.forEach((s, i) => put('tower', 'frame', s.img, i, { ...s, points: hotspots[s.img] || [] }));
  [...X.SUBS].sort((a, b) => a.t - b.t).forEach((s, i) => put('tower', 'caption', 'c' + String(i + 1).padStart(3, '0'), i, s));
  put('tower', 'group', 'group', 0, X.GROUP);

  for (const [lang, strings] of Object.entries(X.UI)) put(null, 'setting', 'ui.' + lang, 0, strings);
  put(null, 'setting', 'langs', 1, X.LANGS);
  put(null, 'setting', 'tr', 2, X.TR);
  put(null, 'setting', 'cats', 3, X.CATS);
  put(null, 'setting', 'coming', 4, X.COMING);
  put(null, 'setting', 'kinds', 5, X.KINDS);
  put(null, 'setting', 'homeGlow', 6, '#000000');

  // Media library: one row per image, with where it comes from (read from its name).
  const imgDir = path.join(__dirname, '..', 'site', 'img');
  const sceneTitle = n => (scenes[n - 1] || {}).title || '';
  const usedBy = {};   // image -> titles of what uses it, to give it a readable title
  const note = (img, what) => { if (img) (usedBy[img] = usedBy[img] || []).push(what); };
  cards.forEach(c => note(c.thumb && c.thumb.img, c.title)); scenes.forEach(s => note(s.img, s.title));
  Object.values(articles).forEach(a => note(a.img, a.title));
  for (const f of fs.readdirSync(imgDir).filter(f => f.endsWith('.jpg')).map(f => f.slice(0, -4)).sort()) {
    const m = f.match(/^FCG(\d\d)(?:_S(\d\d))?(?:_(\d\d)(\d\d))?_(.+)$/);
    const kind = m ? (m[3] ? 'frame' : f.includes('cover') ? 'poster' : 'still') : f.startsWith('CONCEPT_') ? 'concept' : 'site';
    const scene = m && m[2] ? +m[2] : null, t = m && m[3] ? +m[3] * 60 + +m[4] : null;
    const subject = (m ? m[5] : f.replace(/^(CONCEPT|SITE)_/, '')).replace(/-/g, ' ');
    const title = (usedBy[f] || [])[0] || (subject === 'still' ? `Still from ${sceneTitle(scene) || 'the film'}` : subject.replace(/^./, c => c.toUpperCase()));
    run('INSERT INTO media (file, title, kind, film_id, scene, t, tags) VALUES (?,?,?,?,?,?,?)', f, title, kind, m ? 'tower' : null, scene, t,
      JSON.stringify(scene ? [sceneTitle(scene)] : []));
  }
});

/* ---------- demo accounts (local only) ---------- */
const ROLES = [
  ['superadmin@fcg.test', 'Super Admin', 'superadmin', null],
  ['admin@fcg.test', 'Platform Admin', 'admin', null],
  ['tech@fcg.test', 'Tech Lead', 'tech', null],
  ['victoria@fcg.test', 'Dr. Victoria Sarvadi', 'approver', null],
  ['factcheck@fcg.test', 'Fact-checker', 'reviewer', null],
  ['theology@fcg.test', 'Theological Reviewer', 'reviewer', null],
  ['writer@fcg.test', 'Writer', 'contributor', null],
  ['spanish@fcg.test', 'Spanish Translator', 'translator', 'es'],
  ['hindi@fcg.test', 'Hindi Translator', 'translator', 'hi'],
  ['analyst@fcg.test', 'Analyst', 'analyst', null],
];
const lines = ['# Demo accounts (local only)', '', 'These logins exist only in the local database on this Mac (data/fcg.db). They are for walkthroughs and testing, not for real use.', '', '| Role | Name | Email | Password |', '|---|---|---|---|'];
for (const [email, name, role, lang] of ROLES) {
  const pass = crypto.randomBytes(5).toString('hex');
  run('INSERT INTO users (email, name, role, lang, pass) VALUES (?,?,?,?,?)', email, name, role, lang, hashPass(pass));
  lines.push(`| ${role} | ${name} | ${email} | \`${pass}\` |`);
}
fs.writeFileSync(path.join(__dirname, '..', 'docs', 'DEMO_ACCOUNTS.md'), lines.join('\n') + '\n');
const n = one('SELECT COUNT(*) n FROM items').n;
console.log(`Seeded ${n} items and ${ROLES.length} demo accounts. Logins are in docs/DEMO_ACCOUNTS.md`);
