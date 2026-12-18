// The First Century Genesis · data layer.
// One SQLite file (data/fcg.db) holds every film, every piece of content, every version of it,
// the review trail, users and sessions. Content is versioned: an item points to the version that is
// live on the site, and to at most one work-in-progress version moving through review.
process.removeAllListeners('warning');
const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const crypto = require('crypto');

const DB_FILE = process.env.FCG_DB || path.join(__dirname, '..', 'data', 'fcg.db');
const db = new DatabaseSync(DB_FILE);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
CREATE TABLE IF NOT EXISTS films (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, sort INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'planned'
);
CREATE TABLE IF NOT EXISTS items (
  id INTEGER PRIMARY KEY,
  film_id TEXT REFERENCES films(id),           -- NULL for platform-wide settings
  type TEXT NOT NULL,                           -- film | card | scene | article | person | frame | caption | group | backstory | setting
  key TEXT NOT NULL,                            -- stable id inside the film, e.g. 'lamp'
  sort REAL NOT NULL DEFAULT 0,
  live_id INTEGER,                              -- version shown on the site (NULL = not live yet)
  work_id INTEGER,                              -- version in progress (NULL = none)
  signed INTEGER NOT NULL DEFAULT 1,            -- 0 = live but still waiting for the approver's sign-off
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (film_id, type, key)
);
CREATE TABLE IF NOT EXISTS versions (
  id INTEGER PRIMARY KEY,
  item_id INTEGER NOT NULL REFERENCES items(id),
  data TEXT NOT NULL,                           -- the content, as JSON
  status TEXT NOT NULL,                         -- draft | factcheck | theology | approval | live | superseded | withdrawn
  author INTEGER REFERENCES users(id),
  from_id INTEGER,                              -- version this one was edited from
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS events (            -- audit log and review trail in one place
  id INTEGER PRIMARY KEY,
  item_id INTEGER, version_id INTEGER, user_id INTEGER,
  action TEXT NOT NULL,                         -- created | edited | submitted | passed | sent_back | approved | signed_off | restored | comment | login | user_added | role_changed
  note TEXT,
  at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL,
  lang TEXT, pass TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS media (             -- every image on the server, with a proper name and tags
  file TEXT PRIMARY KEY,                        -- file name without .jpg, following the naming rule (FCG01_S03_0218_pillar)
  title TEXT NOT NULL DEFAULT '', caption TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '[]',              -- JSON list: people, places, objects
  kind TEXT NOT NULL DEFAULT 'still',           -- frame | still | poster | concept | site
  film_id TEXT, scene INTEGER, t REAL,          -- where in which film it comes from (NULL when unknown)
  width INTEGER, height INTEGER, rev INTEGER NOT NULL DEFAULT 1,   -- rev changes when the picture is replaced
  added_by INTEGER, created_at TEXT NOT NULL DEFAULT (datetime('now')), updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS ix_items_film ON items(film_id, type);
CREATE INDEX IF NOT EXISTS ix_versions_item ON versions(item_id);
CREATE INDEX IF NOT EXISTS ix_events_item ON events(item_id);
`);

/* ---------- passwords ---------- */
const hashPass = p => { const salt = crypto.randomBytes(16).toString('hex'); return salt + ':' + crypto.scryptSync(p, salt, 32).toString('hex'); };
const checkPass = (p, stored) => { const [salt, h] = String(stored).split(':'); if (!salt || !h) return false;
  const a = Buffer.from(h, 'hex'), b = crypto.scryptSync(p, salt, 32); return a.length === b.length && crypto.timingSafeEqual(a, b); };

/* ---------- small helpers ---------- */
const one = (sql, ...a) => db.prepare(sql).get(...a);
const all = (sql, ...a) => db.prepare(sql).all(...a);
const run = (sql, ...a) => db.prepare(sql).run(...a);
const parse = v => v ? JSON.parse(v.data) : null;
function tx(fn) { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } }
const log = (action, { item = null, version = null, user = null, note = null } = {}) =>
  run('INSERT INTO events (item_id, version_id, user_id, action, note) VALUES (?,?,?,?,?)', item, version, user, action, note);

/* ---------- assemble the live site data for one film ---------- */
// Rebuilds exactly the globals the viewer app was written against (TOWER, UI, SUBS, GROUP, ...),
// using only live versions. Nothing in review ever reaches the site.
function liveRows(filmId) {
  return all(`SELECT i.type, i.key, i.sort, v.data FROM items i JOIN versions v ON v.id = i.live_id
              WHERE ${filmId === null ? 'i.film_id IS NULL' : 'i.film_id = ?'} ORDER BY i.type, i.sort, i.id`,
    ...(filmId === null ? [] : [filmId]))
    .map(r => ({ type: r.type, key: r.key, data: JSON.parse(r.data) }));
}
function assemble(filmId) {
  const rows = liveRows(filmId), of = t => rows.filter(r => r.type === t);
  const film = (of('film')[0] || {}).data || {};
  const T = { ...film };
  T.cards = of('card').map(r => r.data);
  T.scenes = of('scene').map(r => r.data);
  T.articles = Object.fromEntries(of('article').map(r => [r.key, r.data]));
  T.backstories = Object.fromEntries(of('backstory').map(r => [r.key, r.data]));
  const people = of('person').map(r => r.data);
  T.cast = people.map(({ profile, appearances, i18n, ...c }) => c);
  T.profiles = Object.fromEntries(people.filter(p => p.profile).map(p => [p.id, p.profile]));
  T.appearances = Object.fromEntries(people.filter(p => p.appearances).map(p => [p.id, p.appearances]));
  const frames = of('frame').map(r => r.data);
  T.shots = frames.map(({ points, ...s }) => s);
  T.hotspots = Object.fromEntries(frames.filter(f => (f.points || []).length).map(f => [f.img, f.points]));
  const subs = of('caption').map(r => r.data).sort((a, b) => a.t - b.t);
  const group = (of('group')[0] || {}).data || {};
  const S = Object.fromEntries(liveRows(null).filter(r => r.type === 'setting').map(r => [r.key, r.data]));
  const UI = {}; for (const k of Object.keys(S)) if (k.startsWith('ui.')) UI[k.slice(3)] = S[k];
  // Translations live inside each card, article and extra (data.i18n.<lang>). Rebuild the TR shape the viewer reads.
  const TR = JSON.parse(JSON.stringify(S.tr || {}));
  const tr = L => (TR[L] = TR[L] || {}, TR[L].cards = TR[L].cards || {}, TR[L].articles = TR[L].articles || {}, TR[L].back = TR[L].back || {}, TR[L].full = TR[L].full || { cards: {}, articles: {}, back: {} }, TR[L]);
  for (const r of of('card')) for (const [L, x] of Object.entries(r.data.i18n || {})) { if (!x || !x.title) continue; const t = tr(L); t.cards[r.data.id] = [x.title, x.sub || '']; t.full.cards[r.data.id] = x; }
  for (const r of of('article')) for (const [L, x] of Object.entries(r.data.i18n || {})) { if (!x || !x.title) continue; const t = tr(L); t.articles[r.key] = x.title; t.full.articles[r.key] = x; }
  for (const r of of('backstory')) for (const [L, x] of Object.entries(r.data.i18n || {})) { if (!x || !x.title) continue; const t = tr(L); t.back[r.key] = [x.title, x.kind || '', x.desc || '']; t.full.back[r.key] = x; }
  // the viewer never needs the translation working data
  const bare = d => { if (d && d.i18n) { const { i18n, ...rest } = d; return rest; } return d; };
  T.cards = T.cards.map(bare); for (const k in T.articles) T.articles[k] = bare(T.articles[k]); for (const k in T.backstories) T.backstories[k] = bare(T.backstories[k]);
  return { TOWER: T, UI, SUBS: subs, GROUP: group, LANGS: S.langs || [], TR, CATS: S.cats || [],
    COMING: S.coming || [], KINDS: S.kinds || [], HOME_GLOW: S.homeGlow || '#000000' };
}
function bundleJS(filmId) {
  const g = assemble(filmId), j = v => JSON.stringify(v);
  return `/* Live content from the CMS: only approved versions. Generated ${new Date().toISOString()} */
const TOWER=${j(g.TOWER)};
const LIBRARY={films:[TOWER]};
const KINDS=${j(g.KINDS)};
const GROUP=${j(g.GROUP)};
const LANGS=${j(g.LANGS)};
const UI=${j(g.UI)};
const TR=${j(g.TR)};
const SUBS=${j(g.SUBS)};
const CATS=${j(g.CATS)};
const COMING=${j(g.COMING)};
const HOME_GLOW=${j(g.HOME_GLOW)};
`;
}

module.exports = { db, one, all, run, tx, log, parse, hashPass, checkPass, assemble, bundleJS, DB_FILE };
