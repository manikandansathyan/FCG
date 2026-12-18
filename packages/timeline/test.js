// node packages/timeline/test.js — unit tests for the lookups and the validator. No dependencies.
const assert = require('assert');
const T = require('./fcg-timeline');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok  ' + name); };

const f = k => T.snap(k * T.FRAME);
const tl = {
  schema: 'fcg.timeline/1', film: 'test', version: 1, fps: 24, durationMs: f(240),
  scenes: [{ id: 's01', start: 0, end: f(120), title: 'A' }, { id: 's02', start: f(120), end: f(240), title: 'B' }],
  shots: [{ id: 'sh01', start: 0, end: f(60) }, { id: 'sh02', start: f(60), end: f(240) }],
  subtitles: { en: [{ id: 'L001', start: f(10), end: f(50), text: 'Bring the light down here.' }] },
  placements: [
    { id: 'p1', card: 'lamp', anchor: 'line', line: 'L001', hotspot: { x: 0.3, y: 0.6 } },
    { id: 'p2', card: 'tower', anchor: 'scene', scene: 's02' },
    { id: 'p3', card: 'elazar', anchor: 'time', start: f(40), end: f(100) },
    { id: 'p4', card: 'fold', anchor: 'shot', shot: 'sh02' },
  ],
};
const cards = { cards: { lamp: { title: 'The clay oil lamp' }, tower: { title: 'Migdal Eder' }, elazar: { title: 'Elazar' }, fold: { title: 'The fold' } } };

ok('snap puts times on frames', () => { assert.strictEqual(T.snap(1000), 1000); assert.strictEqual(T.snap(1010), 1000); assert.strictEqual(T.snap(1030), 1042); });
ok('activeOne finds the scene', () => { assert.strictEqual(T.activeOne(tl.scenes, 0).id, 's01'); assert.strictEqual(T.activeOne(tl.scenes, f(120)).id, 's02'); assert.strictEqual(T.activeOne(tl.scenes, f(240)), null); });
ok('resolve gives line/shot/scene placements real times', () => {
  const r = T.resolve(tl);
  const p1 = r.timed.find(p => p.id === 'p1'); assert.deepStrictEqual([p1.start, p1.end], [f(10), f(50)]);
  assert.strictEqual(r.timed.find(p => p.id === 'p4').start, f(60));
  assert.strictEqual(r.sceneWide[0].id, 'p2');
});
ok('activeAll returns overlapping placements', () => { const r = T.resolve(tl); assert.deepStrictEqual(T.activeAll(r.timed, f(45)).map(p => p.id), ['p1', 'p3']); });
ok('validate passes a good file', () => { const v = T.validate(tl, cards); assert.deepStrictEqual(v.errors, []); });
ok('validate catches a missing card and a bad hotspot', () => {
  const bad = JSON.parse(JSON.stringify(tl)); bad.placements[0].hotspot.x = 1.5; bad.placements[2].card = 'nope';
  const v = T.validate(bad, cards); assert.ok(v.errors.some(e => e.includes('hotspot'))); assert.ok(v.errors.some(e => e.includes('"nope"')));
});
ok('validate catches a gap between scenes', () => { const bad = JSON.parse(JSON.stringify(tl)); bad.scenes[1].start = f(121); assert.ok(T.validate(bad).errors.some(e => e.includes('gap'))); });
ok('validate refuses machine-translated Scripture', () => {
  const c = JSON.parse(JSON.stringify(cards)); c.cards.lamp.sources = [{ ref: 'Exodus 12:5', machineTranslated: true }];
  assert.ok(T.validate(tl, c).errors.some(e => e.includes('machine-translated')));
});
ok('toVTT writes WebVTT', () => { const v = T.toVTT(tl); assert.ok(v.startsWith('WEBVTT')); assert.ok(v.includes('00:00:00.417 --> 00:00:02.083')); });
ok('tc formats a timecode', () => assert.strictEqual(T.tc(f(24 * 61 + 5)), '00:01:01:05'));
console.log(`\n${n} tests passed`);
