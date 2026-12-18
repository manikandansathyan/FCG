// Builds timeline.json (the reference format in the spec) from the v3.0 data snapshot.
// Read-only: it never writes into FCG_Platform_v3.0.
const fs = require('fs'), path = require('path');
global.window = {};
require(path.join(__dirname, '..', '..', 'FCG_Redesign_Mockup', 'data.js'));
const D = window.DATA, T = D.TOWER, FPS = 24, FRAME = 1000 / FPS;
const snap = s => Math.round(Math.round(s * 1000 / FRAME) * FRAME);      // seconds -> ms on a frame
const RUNTIME = snap(T.runtime);
const pad = (n, w) => String(n).padStart(w, '0');

const scenes = T.scenes.map((s, i) => ({
  id: 's' + pad(i + 1, 2), start: snap(s.t),
  end: i + 1 < T.scenes.length ? snap(T.scenes[i + 1].t) : RUNTIME,
  title: s.title, place: s.place, time: s.time
}));
const sceneAt = ms => scenes.find(s => ms >= s.start && ms < s.end) || scenes[scenes.length - 1];

const shotT = T.shots.map(s => snap(s.t));
const shots = shotT.map((t, i) => ({ id: 'sh' + pad(i + 1, 2), start: t, end: shotT[i + 1] ?? RUNTIME, still: T.shots[i].img }));

const lines = D.SUBS.slice().sort((a, b) => a.t - b.t).map((l, i) => ({
  id: 'L' + pad(i + 1, 3), start: snap(l.t), end: snap(l.t + l.d), text: l.en
}));

// Timed placements: one per card at the card's own time. Scene is derived from time.
const placements = [];
let n = 0;
const hold = 8000;
T.cards.forEach(c => {
  const start = snap(c.t), sc = sceneAt(start);
  placements.push({ id: 'p' + pad(++n, 3), card: c.id, anchor: 'time', start, end: Math.min(start + hold, sc.end), scene: sc.id });
});
// Scene-wide placements: a card listed in a scene where it is not timed. Shown in that
// scene's pause panel only, no on-screen marker. This is how the 26 mismatches are kept honestly.
let sceneWide = 0;
T.scenes.forEach((s, i) => (s.cards || []).forEach(cid => {
  const c = T.cards.find(x => x.id === cid); if (!c) return;
  if (sceneAt(snap(c.t)).id === scenes[i].id) return;
  sceneWide++;
  placements.push({ id: 'p' + pad(++n, 3), card: cid, anchor: 'scene', scene: scenes[i].id });
}));

const cards = Object.fromEntries(T.cards.map(c => [c.id, { kind: c.kind, title: c.title, sub: c.sub || '' }]));

const out = {
  schema: 'fcg.timeline/1', film: T.id, version: 1, fps: FPS, durationMs: RUNTIME,
  zeroPoint: 'first frame of the streamed master (film/film.txt)',
  scenes, shots, subtitles: { en: lines }, placements, cards
};
const dest = path.join(__dirname, '..', 'timeline.json');
fs.writeFileSync(dest, JSON.stringify(out, null, 1));
console.log(`scenes ${scenes.length} · shots ${shots.length} · lines ${lines.length} · timed placements ${T.cards.length} · scene-wide ${sceneWide} · ${(fs.statSync(dest).size/1024).toFixed(0)} KB`);
