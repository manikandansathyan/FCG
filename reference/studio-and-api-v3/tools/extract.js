// Runs the v2.6 data layers in browser order (one shared global scope, like <script> tags)
// and writes the final, fully corrected content to data/extracted.json.
const fs = require('fs'), vm = require('vm'), path = require('path');
const SITE = path.join(__dirname, '..', 'site');
const order = ['content', 'study', 'articles', 'realcut', 'cards_v2', 'checked', 'wording', 'frames', 'film', 'map'];

const noop = () => {};
const fakeEl = () => ({ style: {}, classList: { add: noop, remove: noop, toggle: noop, contains: () => false }, addEventListener: noop, appendChild: noop, setAttribute: noop, querySelector: () => null, querySelectorAll: () => [] });
const ctx = {
  console, setTimeout: noop, clearTimeout: noop, setInterval: noop,
  document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], createElement: fakeEl, addEventListener: noop, body: fakeEl(), documentElement: fakeEl() },
  localStorage: { getItem: () => null, setItem: noop, removeItem: noop },
  navigator: { language: 'en' }, location: { hash: '', search: '' }, addEventListener: noop,
  matchMedia: () => ({ matches: false, addEventListener: noop }),
};
ctx.window = ctx;
vm.createContext(ctx);
for (const f of order) vm.runInContext(fs.readFileSync(path.join(SITE, f + '.js'), 'utf8'), ctx, { filename: f + '.js' });

// Top-level const/let live in the script scope, so read them out with one more script.
const out = vm.runInContext(`({TOWER, UI, SUBS, GROUP, LANGS, TR, CATS, COMING, KINDS, PRON, MAP_NAMES,
  LIBRARY_FILMS: LIBRARY.films.length})`, ctx);
const json = JSON.stringify(out, null, 1);
fs.writeFileSync(path.join(__dirname, '..', 'data', 'extracted.json'), json);
const T = out.TOWER;
console.log('cards', T.cards.length, 'scenes', T.scenes.length, 'shots', (T.shots || []).length,
  'hotspot frames', Object.keys(T.hotspots || {}).length, 'points', Object.values(T.hotspots || {}).flat().length,
  'articles', Object.keys(T.articles || {}).length, 'cast', (T.cast || []).length, 'subs', out.SUBS.length,
  'ui langs', Object.keys(out.UI).join(','), 'langs', out.LANGS.length, 'bytes', json.length);
