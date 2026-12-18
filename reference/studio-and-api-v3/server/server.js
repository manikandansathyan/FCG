// The First Century Genesis · local server.
// Serves the viewer site (/), the CMS (/admin/) and the API (/api/). Binds to this Mac only.
// Usage: node server/server.js [port]
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const { one, all, run, tx, log, checkPass, hashPass, bundleJS } = require('./db');
const R = require('./rules');
const AI = require('./translate');
const { execFileSync } = require('child_process');
// Local demo: one-click sign-in as any account. Only while the server listens on this Mac (127.0.0.1).
// Switch it off with FCG_DEMO=0 (it must be off on any server that faces the internet).
const DEMO = process.env.FCG_DEMO !== '0';

const ROOT = path.join(__dirname, '..');
const PORT = +(process.argv[2] || process.env.PORT || 8830);
// Handover: the film's stream files live once, in ../../media/film (shared by all three apps).
const STATIC = [['/admin', path.join(ROOT, 'admin')], ['/film', path.join(ROOT, '..', '..', 'media', 'film')], ['/', path.join(ROOT, 'site')]];
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4', '.m4s': 'video/iso.segment', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon', '.vtt': 'text/vtt'
};

/* ---------- live updates (server-sent events) ---------- */
const listeners = new Set();
let liveStamp = Date.now();
function announce(payload) {
  liveStamp = Date.now();
  const msg = `event: live\ndata: ${JSON.stringify({ ...payload, stamp: liveStamp })}\n\n`;
  for (const res of listeners) res.write(msg);
}

/* ---------- sessions ---------- */
const cookie = req => Object.fromEntries((req.headers.cookie || '').split(';').map(c => c.trim().split('=')).filter(p => p[0]));
function currentUser(req) {
  const t = cookie(req).fcg; if (!t) return null;
  const s = one("SELECT u.id, u.email, u.name, u.role, u.lang FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires > datetime('now') AND u.active = 1", t);
  return s || null;
}

/* ---------- item helpers ---------- */
const ver = id => id ? one('SELECT id, data, status, author, from_id, created_at, updated_at FROM versions WHERE id = ?', id) : null;
const withData = v => v ? { ...v, data: JSON.parse(v.data) } : null;
const userName = id => id ? (one('SELECT name FROM users WHERE id = ?', id) || {}).name : 'Imported';
function summary(it) {
  const live = ver(it.live_id), work = ver(it.work_id);
  const d = JSON.parse((work || live || { data: 'null' }).data);
  const state = work ? work.status : (it.signed ? 'live' : 'unsigned');
  return {
    id: it.id, film_id: it.film_id, type: it.type, typeLabel: (R.TYPES[it.type] || {}).label, key: it.key, sort: it.sort,
    title: R.titleOf(it.type, it.key, d), state, stateLabel: state === 'unsigned' ? 'Live, waiting for sign-off' : R.STEP_LABEL[state],
    isLive: !!it.live_id, signed: !!it.signed, updated: (work || live || {}).updated_at, by: userName((work || live || {}).author)
  };
}
function detail(it) {
  const s = summary(it);
  s.live = withData(ver(it.live_id)); s.work = withData(ver(it.work_id));
  if (s.work) s.work.problems = R.problems(it.type, s.work.data);
  s.history = all('SELECT id, status, author, created_at, updated_at FROM versions WHERE item_id = ? ORDER BY id DESC', it.id)
    .map(v => ({ ...v, by: userName(v.author), statusLabel: R.STEP_LABEL[v.status] }));
  s.events = all('SELECT e.action, e.note, e.at, e.version_id, u.name FROM events e LEFT JOIN users u ON u.id = e.user_id WHERE e.item_id = ? ORDER BY e.id DESC LIMIT 100', it.id);
  return s;
}
const item = id => one('SELECT * FROM items WHERE id = ?', +id);

/* ---------- workflow actions ---------- */
class Fail extends Error { constructor(code, msg) { super(msg); this.code = code; } }
const need = (ok, msg = 'You do not have permission to do that.', code = 403) => { if (!ok) throw new Fail(code, msg); };

// Returns { published: true } when the change went straight to the site (film data, not wording).
function saveDraft(u, it, data) {
  need(R.can.write(u, it.type), 'Your role cannot edit this kind of content.');
  need(data && typeof data === 'object', 'Nothing to save.', 400);
  const work = ver(it.work_id), base = JSON.parse((work || ver(it.live_id) || { data: '{}' }).data);
  if (u.role === 'translator') need(R.translatorAllowed(u, it, base, data), 'Translators can change only their own language.');
  if (it.type === 'card' && !R.can.place(u)) { data = { ...data }; if (base.t === undefined) delete data.t; else data.t = base.t; if (base.thumb === undefined) delete data.thumb; else data.thumb = base.thumb; }   // placement belongs to tech
  if (!R.needsApproval(it.type, it.key)) {          // film data: publish now, keep the old version in history
    const issues = R.problems(it.type, data); if (issues.length) throw new Fail(400, issues.join(' '));
    tx(() => {
      if (it.live_id) run("UPDATE versions SET status = 'superseded' WHERE id = ?", it.live_id);
      if (work) run("UPDATE versions SET status = 'superseded' WHERE id = ?", work.id);
      const v = run("INSERT INTO versions (item_id, data, status, author, from_id) VALUES (?,?, 'live', ?, ?)", it.id, JSON.stringify(data), u.id, it.live_id).lastInsertRowid;
      run('UPDATE items SET live_id = ?, work_id = NULL, signed = 1 WHERE id = ?', v, it.id);
      log('published', { item: it.id, version: v, user: u.id, note: 'Film data, published directly' });
    });
    return { published: true };
  }
  if (work) {
    need(R.can.editAtStep(u, work.status), 'This is already in review. Ask a reviewer to send it back first.');
    run("UPDATE versions SET data = ?, updated_at = datetime('now'), author = COALESCE(author, ?) WHERE id = ?", JSON.stringify(data), u.id, work.id);
    log('edited', { item: it.id, version: work.id, user: u.id });
    return work.id;
  }
  const v = run("INSERT INTO versions (item_id, data, status, author, from_id) VALUES (?,?, 'draft', ?, ?)", it.id, JSON.stringify(data), u.id, it.live_id).lastInsertRowid;
  run('UPDATE items SET work_id = ? WHERE id = ?', v, it.id);
  log('created', { item: it.id, version: v, user: u.id, note: it.live_id ? 'New draft of live content' : 'New item' });
  return {};
}

// Placement is not wording: when a card appears and how its picture is framed. Tech sets it on the live
// version (and on any draft) without a review round. Logged like everything else.
function place(u, it, b) {
  need(R.can.place(u), 'Only the tech team or an admin can move content on the timeline.');
  need(it.type === 'card', 'Only cards are placed this way.', 400);
  const patch = d => { if (typeof b.t === 'number' && b.t >= 0) d.t = Math.round(b.t * 10) / 10; if (b.thumb && typeof b.thumb === 'object') d.thumb = { ...(d.thumb || {}), ...b.thumb }; return d; };
  tx(() => {
    for (const id of [it.live_id, it.work_id].filter(Boolean)) {
      const v = ver(id); run('UPDATE versions SET data = ? WHERE id = ?', JSON.stringify(patch(JSON.parse(v.data))), id);
    }
    log('placed', { item: it.id, version: it.live_id, user: u.id, note: typeof b.t === 'number' ? `Moved to ${fmtT(b.t)}` : 'Picture framing changed' });
  });
}
const fmtT = t => { t = Math.floor(t); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };

function advance(u, it, action, note) {
  const work = ver(it.work_id);
  if (action === 'signoff') {
    need(R.can.approve(u), 'Only the approver can sign off.');
    need(it.live_id && !it.signed && !work, 'Nothing to sign off here.', 400);
    run('UPDATE items SET signed = 1 WHERE id = ?', it.id);
    log('signed_off', { item: it.id, version: it.live_id, user: u.id, note });
    return;
  }
  if (action === 'request') {                       // approver asks for a change to something already live
    need(R.can.approve(u) || R.can.review(u), 'Your role cannot ask for changes.');
    need(note && note.trim(), 'Please say what needs to change.', 400);
    need(!work, 'A draft is already in progress. Send that back instead.', 400);
    const v = run("INSERT INTO versions (item_id, data, status, author, from_id) VALUES (?,?, 'draft', NULL, ?)", it.id, ver(it.live_id).data, it.live_id).lastInsertRowid;
    run('UPDATE items SET work_id = ? WHERE id = ?', v, it.id);
    log('sent_back', { item: it.id, version: v, user: u.id, note });
    return;
  }
  need(work, 'There is no draft in progress.', 400);
  const data = JSON.parse(work.data), issues = R.problems(it.type, data);
  const step = work.status, next = { draft: 'factcheck', factcheck: 'theology', theology: 'approval' }[step];
  if (action === 'submit') {
    need(step === 'draft', 'Only a draft can be submitted.', 400);
    need(R.can.write(u, it.type), 'Your role cannot submit this.');
    if (issues.length) throw new Fail(400, issues.join(' '));
    run("UPDATE versions SET status = 'factcheck', updated_at = datetime('now') WHERE id = ?", work.id);
    log('submitted', { item: it.id, version: work.id, user: u.id, note });
  } else if (action === 'pass') {
    need(['factcheck', 'theology'].includes(step), 'This is not at a review step.', 400);
    need(R.can.review(u), 'Only a reviewer can pass this on.');
    if (issues.length) throw new Fail(400, issues.join(' '));
    run('UPDATE versions SET status = ?, updated_at = datetime(\'now\') WHERE id = ?', next, work.id);
    log('passed', { item: it.id, version: work.id, user: u.id, note: `${R.STEP_LABEL[step]} passed${note ? ': ' + note : ''}` });
  } else if (action === 'sendback') {
    need(step !== 'draft', 'It is already a draft.', 400);
    need(step === 'approval' ? R.can.approve(u) : R.can.review(u) || R.can.approve(u), 'Your role cannot send this back.');
    need(note && note.trim(), 'Please say what needs to change.', 400);
    run("UPDATE versions SET status = 'draft', updated_at = datetime('now') WHERE id = ?", work.id);
    log('sent_back', { item: it.id, version: work.id, user: u.id, note });
  } else if (action === 'approve') {
    need(R.can.approve(u), 'Only the approver can put content live.');
    if (issues.length) throw new Fail(400, issues.join(' '));
    tx(() => {
      if (it.live_id) run("UPDATE versions SET status = 'superseded' WHERE id = ?", it.live_id);
      run("UPDATE versions SET status = 'live', updated_at = datetime('now') WHERE id = ?", work.id);
      run('UPDATE items SET live_id = ?, work_id = NULL, signed = 1 WHERE id = ?', work.id, it.id);
      log('approved', { item: it.id, version: work.id, user: u.id, note: step !== 'approval' ? `${note ? note + ' · ' : ''}Approved directly from ${R.STEP_LABEL[step]}` : note });
    });
  } else if (action === 'withdraw') {
    need(work.author === u.id || ['admin', 'superadmin', 'approver'].includes(u.role), 'Only the author or an admin can withdraw this.');
    run("UPDATE versions SET status = 'withdrawn' WHERE id = ?", work.id);
    run('UPDATE items SET work_id = NULL WHERE id = ?', it.id);
    log('withdrawn', { item: it.id, version: work.id, user: u.id, note });
  } else throw new Fail(400, 'Unknown action.');
}

function restore(u, it, versionId) {
  need(R.can.restore(u), 'Your role cannot restore earlier versions.');
  need(!it.work_id, 'Finish or withdraw the draft in progress first.', 400);
  const old = one('SELECT * FROM versions WHERE id = ? AND item_id = ?', +versionId, it.id);
  need(old, 'That version does not belong to this item.', 404);
  const v = run("INSERT INTO versions (item_id, data, status, author, from_id) VALUES (?,?, 'approval', ?, ?)", it.id, old.data, u.id, old.id).lastInsertRowid;
  run('UPDATE items SET work_id = ? WHERE id = ?', v, it.id);
  log('restored', { item: it.id, version: v, user: u.id, note: `Earlier version #${old.id} restored; waiting for approval` });
}

/* ---------- queue: what is waiting for this person ---------- */
function queueFor(u) {
  const rows = all('SELECT i.*, v.status st FROM items i LEFT JOIN versions v ON v.id = i.work_id WHERE i.work_id IS NOT NULL OR i.signed = 0 ORDER BY i.film_id, i.sort, i.id');
  const ORDER = ['card', 'scene', 'article', 'person', 'frame', 'caption', 'film', 'group', 'settings'];
  rows.sort((a, b) => (a.film_id == null) - (b.film_id == null) || ORDER.indexOf(a.type) - ORDER.indexOf(b.type));
  const mine = r => {
    if (u.role === 'approver') return r.st === 'approval';
    if (u.role === 'reviewer') return r.st === 'factcheck' || r.st === 'theology';
    if (u.role === 'contributor' || u.role === 'translator') return r.st === 'draft' && R.can.write(u, r.type);
    if (u.role === 'admin' || u.role === 'superadmin') return !!r.st;
    return false;
  };
  return {
    forYou: rows.filter(mine).map(summary),
    unsigned: u.role === 'approver' || u.role === 'admin' || u.role === 'superadmin' ? rows.filter(r => !r.st && !r.signed && R.needsApproval(r.type, r.key)).map(summary) : [],
    inProgress: rows.filter(r => r.st).map(summary),
  };
}

/* ---------- Film Book: the film's text in reading order ---------- */
function filmBook(filmId) {
  const items = all("SELECT * FROM items WHERE film_id = ? AND type IN ('film','scene','card','caption','person','article') ORDER BY sort, id", filmId);
  const pack = it => {
    const s = summary(it); const w = ver(it.work_id), l = ver(it.live_id);
    return { ...s, data: JSON.parse((w || l).data), liveData: l ? JSON.parse(l.data) : null, changed: !!w };
  };
  const by = t => items.filter(i => i.type === t).map(pack);
  return { film: by('film')[0], scenes: by('scene'), cards: by('card'), captions: by('caption'), people: by('person'), articles: by('article') };
}


/* ---------- review list for the approver: one written item at a time, grouped the way the film runs ---------- */
const liveData = it => it.live_id ? JSON.parse(ver(it.live_id).data) : null;
function filmScenes(filmId) {
  return all("SELECT * FROM items WHERE film_id = ? AND type = 'scene'", filmId).map(it => ({ id: it.id, key: it.key, ...liveData(it) }))
    .sort((a, b) => a.t - b.t).map((s, i) => ({ ...s, n: i + 1 }));
}
const sceneAt = (scenes, t) => { let s = null; for (const x of scenes) if (t >= x.t) s = x; return s; };
function frameAt(filmId, t) {
  const r = one("SELECT file FROM media WHERE film_id = ? AND kind = 'frame' AND t <= ? ORDER BY t DESC LIMIT 1", filmId, t);
  return r ? r.file : (one("SELECT file FROM media WHERE film_id = ? AND kind = 'frame' ORDER BY t LIMIT 1", filmId) || {}).file || null;
}
const GROUPS = { article: ['Articles', 100], person: ['Character profiles', 101], backstory: ['Extras', 102], group: ['Group study', 103], setting: ['Interface wording', 104] };
function reviewList(u, filmId) {
  need(R.can.approve(u) || ['admin', 'superadmin', 'reviewer'].includes(u.role));
  const scenes = filmScenes(filmId);
  const rows = all('SELECT i.*, v.status st FROM items i LEFT JOIN versions v ON v.id = i.work_id WHERE i.film_id = ? OR i.film_id IS NULL', filmId)
    .filter(r => R.needsApproval(r.type, r.key) && (u.role === 'reviewer' ? ['factcheck', 'theology'].includes(r.st) : (r.st === 'approval' || (!r.st && !r.signed))));
  const out = rows.map(r => {
    const s = summary(r), w = ver(r.work_id), before = liveData(r), after = w ? JSON.parse(w.data) : before;
    let group = GROUPS[r.type] || ['Other', 200], t = null, frame = null;
    if (r.type === 'card') { t = after.t; const sc = sceneAt(scenes, t); group = sc ? [`Scene ${sc.n} · ${sc.title}`, sc.n] : ['Before the first scene', 0]; frame = frameAt(filmId, t); }
    const last = one("SELECT e.note, e.action, u.name FROM events e LEFT JOIN users u ON u.id = e.user_id WHERE e.item_id = ? AND e.action IN ('submitted','passed','sent_back') ORDER BY e.id DESC LIMIT 1", r.id);
    return { ...s, mode: w ? 'change' : 'signoff', before: w ? before : null, after, group: group[0], order: group[1], t, frame, last: last || null };
  });
  out.sort((a, b) => a.order - b.order || (a.mode === b.mode ? 0 : a.mode === 'change' ? -1 : 1) || (a.t ?? 0) - (b.t ?? 0) || a.sort - b.sort);
  return { items: out, scenes: scenes.map(s => ({ n: s.n, title: s.title, t: s.t })) };
}

/* ---------- a film's timeline: scenes, cards, hotspot frames and captions on one clock ---------- */
function timeline(filmId) {
  const fi = one("SELECT * FROM items WHERE film_id = ? AND type = 'film'", filmId); need(fi, 'No such film.', 404);
  const film = liveData(fi), scenes = filmScenes(filmId);
  const pack = it => { const s = summary(it), w = ver(it.work_id); return { ...s, data: JSON.parse((w || ver(it.live_id)).data) }; };
  const cards = all("SELECT * FROM items WHERE film_id = ? AND type = 'card'", filmId).map(pack)
    .map(c => ({ id: c.id, key: c.key, t: c.data.t, title: c.data.title, kind: c.data.kind, sub: c.data.sub, thumb: c.data.thumb, state: c.state, stateLabel: c.stateLabel }))
    .sort((a, b) => a.t - b.t);
  const frames = all("SELECT * FROM items WHERE film_id = ? AND type = 'frame'", filmId).map(pack)
    .map(f => ({ id: f.id, t: f.data.t, img: f.data.img, points: f.data.points || [] })).sort((a, b) => a.t - b.t);
  const captions = all("SELECT * FROM items WHERE film_id = ? AND type = 'caption'", filmId).map(it => ({ id: it.id, ...liveData(it) })).sort((a, b) => a.t - b.t);
  const runtime = film.runtime || 0;
  return {
    film: { id: filmId, title: film.title, runtime, stream: '/' + (film.stream || ''), hero: film.hero },
    scenes: scenes.map((s, i) => ({ id: s.id, n: s.n, t: s.t, end: (scenes[i + 1] || { t: runtime }).t, title: s.title, place: s.place, time: s.time, img: s.img })),
    cards, frames, captions
  };
}

/* ---------- media ---------- */
const IMG_DIR = path.join(ROOT, 'site', 'img');
function mediaUsage() {
  const use = {};
  for (const it of all('SELECT * FROM items')) {
    const seen = new Set();
    for (const v of [ver(it.live_id), ver(it.work_id)].filter(Boolean))
      for (const mt of v.data.matchAll(/"(?:img|hero|poster|homeHero|pic)":"([A-Za-z0-9_-]+)"/g)) seen.add(mt[1]);
    if (!seen.size) continue;
    const title = summary(it).title, tl = (R.TYPES[it.type] || {}).label;
    for (const f of seen) (use[f] = use[f] || []).push({ id: it.id, type: it.type, typeLabel: tl, title });
  }
  return use;
}
function mediaList() {
  const use = mediaUsage(), scenes = filmScenes('tower');
  return all('SELECT * FROM media ORDER BY film_id IS NULL, film_id, scene IS NULL, scene, t IS NULL, t, file').map(r => ({
    ...r, tags: JSON.parse(r.tags),
    sceneTitle: r.scene ? (scenes[r.scene - 1] || {}).title : null, usedBy: use[r.file] || []
  }));
}
const slug = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
function mediaName(b) {
  const subject = slug(b.subject || b.title) || 'image', pad = n => String(n).padStart(2, '0');
  if (b.kind === 'concept') return 'CONCEPT_' + subject;
  if (b.kind === 'site' || !b.film) return 'SITE_' + subject;
  const f = one('SELECT sort FROM films WHERE id = ?', b.film); need(f, 'Unknown film.', 400);
  let n = `FCG${pad(f.sort)}`;
  if (b.scene) n += `_S${pad(+b.scene)}`;
  if (b.t != null && b.t !== '') { const t = Math.floor(+b.t); n += `_${pad(Math.floor(t / 60))}${pad(t % 60)}`; }
  return `${n}_${subject}`;
}
function writeImage(name, data) {
  need(/^[A-Za-z0-9_-]+$/.test(name), 'Bad file name.', 400);
  const m = String(data || '').match(/^data:image\/(jpeg|png|webp|heic);base64,(.+)$/); need(m, 'Send a JPEG, PNG, WebP or HEIC picture.', 400);
  const buf = Buffer.from(m[2], 'base64'), out = path.join(IMG_DIR, name + '.jpg');
  need(buf.length < 30e6, 'That picture is too large (30 MB at most).', 413);
  if (m[1] === 'jpeg') { need(buf[0] === 0xFF && buf[1] === 0xD8, 'That file is not a JPEG.', 400); fs.writeFileSync(out, buf); return; }
  const tmp = path.join(require('os').tmpdir(), `fcg-${crypto.randomBytes(6).toString('hex')}.${m[1]}`);
  fs.writeFileSync(tmp, buf);
  try { execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '85', tmp, '--out', out], { stdio: 'ignore' }); }
  catch (e) { throw new Fail(400, 'Could not convert that picture. Please send a JPEG.'); }
  finally { fs.rmSync(tmp, { force: true }); }
}

/* ---------- sources: every reference used across cards and articles, so the same source is named the same way ---------- */
const BOOKS = /^(Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|[12] Samuel|[12] Kings|[12] Chronicles|Ezra|Nehemiah|Esther|Job|Psalms?|Proverbs|Ecclesiastes|Song of Solomon|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|[12] Corinthians|Galatians|Ephesians|Philippians|Colossians|[12] Thessalonians|[12] Timothy|Titus|Philemon|Hebrews|James|[12] Peter|[123] John|Jude|Revelation)\b/;
function sourceKind(ref) {
  if (BOOKS.test(ref)) return /^(Genesis|Exodus|Leviticus|Numbers|Deuteronomy)\b/.test(ref) ? 'Torah' : 'Scripture';
  if (/Mishnah|Talmud|Tosefta/i.test(ref)) return 'Mishnah and Talmud';
  if (/Targum|Midrash/i.test(ref)) return 'Targum and Midrash';
  if (/Josephus|Philo|Edersheim|Eusebius|Jerome|Justin/i.test(ref)) return 'History';
  return 'Other reference';
}
function sourceList(filmId) {
  const map = {};
  const add = (ref, it, title, ctx, text) => {
    ref = String(ref || '').trim(); if (!ref) return;
    const k = ref.toLowerCase().replace(/\s+/g, ' ');
    const e = map[k] = map[k] || { ref, kind: sourceKind(ref), uses: [], passage: '', issues: [] };
    if (!e.uses.find(x => x.id === it.id)) e.uses.push({ id: it.id, type: it.type, title });
    if (text && !e.passage) e.passage = text;
  };
  for (const it of all("SELECT * FROM items WHERE film_id = ? AND type IN ('card','article')", filmId)) {
    const d = JSON.parse((ver(it.work_id) || ver(it.live_id)).data), title = d.title;
    if (it.type === 'card') for (const x of d.sources || []) add(x.ref, it, title, x.ctx, x.text);
    else for (const x of d.sources || []) add(x, it, title);
  }
  const list = Object.values(map);
  for (const e of list) {
    if ((e.kind === 'Scripture' || e.kind === 'Torah') && !/\((KJV|[A-Z]{2,5})\)/.test(e.ref)) e.issues.push('No Bible version given, e.g. (KJV).');
    const base = e.ref.replace(/\s*\(.*?\)\s*$/, '').toLowerCase();
    const twins = list.filter(o => o !== e && o.ref.replace(/\s*\(.*?\)\s*$/, '').toLowerCase() === base);
    if (twins.length) e.issues.push('Also written as: ' + twins.map(o => o.ref).join('; '));
  }
  const order = ['Scripture', 'Torah', 'Mishnah and Talmud', 'Targum and Midrash', 'History', 'Other reference'];
  return list.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.ref.localeCompare(b.ref, 'en', { numeric: true }));
}

/* ---------- HTTP plumbing ---------- */
const send = (res, code, body, type = 'application/json; charset=utf-8', extra = {}) => {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const readBody = (req, max = 5e6) => new Promise((ok, bad) => { let b = ''; req.on('data', c => { b += c; if (b.length > max) { bad(new Fail(413, 'Too large.')); req.destroy(); } }); req.on('end', () => { try { ok(b ? JSON.parse(b) : {}); } catch (e) { bad(new Fail(400, 'Bad JSON.')); } }); });

function serveStatic(req, res, pathname) {
  for (const [prefix, dir] of STATIC) {
    if (prefix !== '/' && !(pathname === prefix || pathname.startsWith(prefix + '/'))) continue;
    let rel = decodeURIComponent(pathname.slice(prefix === '/' ? 0 : prefix.length)) || '/';
    if (rel.endsWith('/')) rel += 'index.html';
    const file = path.normalize(path.join(dir, rel));
    if (!file.startsWith(dir)) return send(res, 403, 'Forbidden', 'text/plain');
    if (prefix === '/admin' && pathname === '/admin') { res.writeHead(302, { Location: '/admin/' }); return res.end(); }
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) return send(res, 404, 'Not found', 'text/plain');
      const ext = path.extname(file).toLowerCase(), video = ext === '.mp4' || ext === '.txt';
      const lm = st.mtime.toUTCString();
      if (!video && req.headers['if-modified-since'] === lm) { res.writeHead(304); return res.end(); }
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream', 'Content-Length': st.size, 'Last-Modified': lm,
        'Cache-Control': video ? 'public, max-age=3600' : 'no-cache'
      });
      fs.createReadStream(file).pipe(res);
    });
    return;
  }
}

async function api(req, res, url) {
  const p = url.pathname, m = req.method, u = currentUser(req);
  const q = Object.fromEntries(url.searchParams);
  // Writes must come from this site (blocks cross-site form posts).
  if (m !== 'GET') {
    const origin = req.headers.origin;

    if (origin) {
      let originUrl;

      try {
        originUrl = new URL(origin);
      } catch {
        throw new Fail(403, 'Invalid request origin.');
      }

      need(
        originUrl.host === req.headers.host,
        'Cross-site request refused.'
      );
    }

    need(
      (req.headers['content-type'] || '').includes('application/json'),
      'Send JSON.',
      415
    );
  }

  /* public: the live site */
  if (p === '/api/bundle.js' && m === 'GET') return send(res, 200, bundleJS(q.film || 'tower'), 'text/javascript; charset=utf-8');
  if (p === '/api/live' && m === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    res.write(`event: hello\ndata: ${JSON.stringify({ stamp: liveStamp })}\n\n`);
    listeners.add(res); const ping = setInterval(() => res.write(': ping\n\n'), 25000);
    req.on('close', () => { clearInterval(ping); listeners.delete(res); });
    return;
  }

  /* login */
  if (p === '/api/login' && m === 'POST') {
    const { email, password } = await readBody(req);
    const usr = one('SELECT * FROM users WHERE email = ? AND active = 1', String(email || '').trim().toLowerCase());
    if (!usr || !checkPass(String(password || ''), usr.pass)) { await new Promise(r => setTimeout(r, 400)); throw new Fail(401, 'That email and password do not match.'); }
    const token = crypto.randomBytes(24).toString('hex');
    run("INSERT INTO sessions (token, user_id, expires) VALUES (?, ?, datetime('now', '+12 hours'))", token, usr.id);
    log('login', { user: usr.id });
    return send(res, 200, { ok: true }, undefined, { 'Set-Cookie': `fcg=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200` });
  }
  if (p === '/api/logout' && m === 'POST') {
    const t = cookie(req).fcg; if (t) run('DELETE FROM sessions WHERE token = ?', t);
    return send(res, 200, { ok: true }, undefined, { 'Set-Cookie': 'fcg=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
  }

  if (p === '/api/demo' && m === 'GET') return send(res, 200, {
    on: DEMO, users: DEMO ? all('SELECT id, name, role, lang FROM users WHERE active = 1 ORDER BY id')
      .map(x => ({ ...x, roleLabel: R.ROLES[x.role].label, about: R.ROLES[x.role].about })) : []
  });
  if (p === '/api/demo/login' && m === 'POST') {
    need(DEMO, 'Demo sign-in is switched off.', 403);
    const b = await readBody(req), usr = one('SELECT * FROM users WHERE id = ? AND active = 1', +b.id); need(usr, 'No such account.', 404);
    const old = cookie(req).fcg; if (old) run('DELETE FROM sessions WHERE token = ?', old);
    const token = crypto.randomBytes(24).toString('hex');
    run("INSERT INTO sessions (token, user_id, expires) VALUES (?, ?, datetime('now', '+12 hours'))", token, usr.id);
    log('login', { user: usr.id, note: 'Demo switch' });
    return send(res, 200, { ok: true }, undefined, { 'Set-Cookie': `fcg=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200` });
  }

  need(u, 'Please sign in.', 401);

  if (p === '/api/me') return send(res, 200, {
    ...u, roleLabel: R.ROLES[u.role].label, roleAbout: R.ROLES[u.role].about,
    demo: DEMO,
    can: {
      approve: R.can.approve(u), review: R.can.review(u), users: R.can.users(u), audit: R.can.audit(u), restore: R.can.restore(u), place: R.can.place(u), media: R.can.media(u),
      write: Object.keys(R.TYPES).filter(t => R.can.write(u, t))
    }
  });
  if (p === '/api/meta') return send(res, 200, {
    roles: R.ROLES, types: R.TYPES, steps: R.STEPS, stepLabels: R.STEP_LABEL, written: R.WRITTEN, film: R.FILM,
    langs: (JSON.parse((ver((one("SELECT live_id FROM items WHERE film_id IS NULL AND type = 'setting' AND key = 'langs'") || {}).live_id) || { data: '[]' }).data)).filter(l => l.ready),
    translate: AI.status(),
    films: all('SELECT * FROM films ORDER BY sort')
  });

  if (p === '/api/dashboard') {
    const counts = all("SELECT COALESCE(v.status, CASE WHEN i.signed = 0 THEN 'unsigned' ELSE 'live' END) st, COUNT(*) n FROM items i LEFT JOIN versions v ON v.id = i.work_id GROUP BY st");
    const recent = all("SELECT e.action, e.note, e.at, e.item_id, u.name FROM events e LEFT JOIN users u ON u.id = e.user_id WHERE e.action NOT IN ('login','imported') ORDER BY e.id DESC LIMIT 15")
      .map(e => ({ ...e, title: e.item_id ? summary(item(e.item_id)).title : null }));
    return send(res, 200, { counts: Object.fromEntries(counts.map(c => [c.st, c.n])), queue: queueFor(u), recent });
  }
  if (p === '/api/items' && m === 'GET') {
    let rows = all(`SELECT * FROM items WHERE ${q.film === 'platform' ? 'film_id IS NULL' : 'film_id = ?'} ${q.type ? 'AND type = ?' : ''} ORDER BY type, sort, id`,
      ...[q.film === 'platform' ? null : (q.film || 'tower'), q.type].filter(v => v !== null && v !== undefined));
    const raw = r => JSON.parse((ver(r.work_id) || ver(r.live_id) || { data: 'null' }).data);
    let list = rows.map(r => ({ s: summary(r), r }));
    if (q.q) { const s = q.q.toLowerCase(); list = list.filter(({ s: x, r }) => (x.title + ' ' + x.key + ' ' + JSON.stringify(raw(r))).toLowerCase().includes(s)); }
    if (q.state) list = list.filter(({ s: x }) => x.state === q.state);
    list = list.map(({ s: x, r }) => q.full ? { ...x, data: raw(r) } : x);
    return send(res, 200, list);
  }
  if (p === '/api/items' && m === 'POST') {
    const b = await readBody(req);
    need(R.TYPES[b.type], 'Unknown type.', 400);
    need(R.can.write(u, b.type) && u.role !== 'translator', 'Your role cannot add this kind of content.');
    const key = String(b.key || '').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
    need(key, 'Give it a short id.', 400);
    const film = b.type === 'setting' ? null : (b.film || 'tower');
    need(!one(`SELECT id FROM items WHERE ${film ? 'film_id = ?' : 'film_id IS NULL'} AND type = ? AND key = ?`, ...[film, b.type, key].filter(v => v !== null)), 'That id is already used.', 409);
    const sort = (one('SELECT MAX(sort) s FROM items WHERE type = ?', b.type).s || 0) + 1;
    const id = run('INSERT INTO items (film_id, type, key, sort) VALUES (?,?,?,?)', film, b.type, key, sort).lastInsertRowid;
    saveDraft(u, item(id), b.data || {});
    return send(res, 201, detail(item(id)));
  }
  let mm;
  if ((mm = p.match(/^\/api\/items\/(\d+)$/))) {
    const it = item(mm[1]); need(it, 'Not found.', 404);
    if (m === 'GET') return send(res, 200, detail(it));
    if (m === 'PUT') { const b = await readBody(req); const r = saveDraft(u, it, b.data); if (r.published) announce({ film: it.film_id, items: [it.id] }); return send(res, 200, detail(item(it.id))); }
  }
  if ((mm = p.match(/^\/api\/items\/(\d+)\/(submit|pass|sendback|approve|withdraw|signoff|request)$/)) && m === 'POST') {
    const it = item(mm[1]); need(it, 'Not found.', 404);
    const b = await readBody(req);
    const wentLive = mm[2] === 'approve' || mm[2] === 'signoff';
    advance(u, it, mm[2], b.note);
    if (wentLive) announce({ film: it.film_id, items: [it.id] });
    return send(res, 200, detail(item(it.id)));
  }
  if ((mm = p.match(/^\/api\/items\/(\d+)\/versions\/(\d+)$/)) && m === 'GET') {
    const v = one('SELECT id, data, status, author, created_at, updated_at FROM versions WHERE id = ? AND item_id = ?', +mm[2], +mm[1]);
    need(v, 'Not found.', 404);
    return send(res, 200, { ...v, data: JSON.parse(v.data), by: userName(v.author), statusLabel: R.STEP_LABEL[v.status] });
  }
  if ((mm = p.match(/^\/api\/items\/(\d+)\/restore$/)) && m === 'POST') {
    const it = item(mm[1]); need(it, 'Not found.', 404);
    const b = await readBody(req); restore(u, it, b.version); return send(res, 200, detail(item(it.id)));
  }
  if ((mm = p.match(/^\/api\/items\/(\d+)\/comment$/)) && m === 'POST') {
    const it = item(mm[1]); need(it, 'Not found.', 404);
    const b = await readBody(req); need(b.note && b.note.trim(), 'Write a comment first.', 400);
    log('comment', { item: it.id, version: it.work_id || it.live_id, user: u.id, note: b.note.trim() });
    return send(res, 200, detail(it));
  }
  if (p === '/api/batch' && m === 'POST') {          // approve or sign off several at once
    const b = await readBody(req); need(['approve', 'signoff'].includes(b.action), 'Unknown action.', 400);
    const done = [], failed = [];
    for (const id of (b.ids || []).slice(0, 500)) { const it = item(id); try { advance(u, it, b.action, b.note); done.push(id); } catch (e) { failed.push({ id, error: e.message }); } }
    if (done.length) announce({ items: done });
    return send(res, 200, { done, failed });
  }
  if (p === '/api/filmbook') return send(res, 200, filmBook(q.film || 'tower'));
  if (p === '/api/audit') {
    need(R.can.audit(u));
    return send(res, 200, all("SELECT e.id, e.action, e.note, e.at, e.item_id, e.version_id, u.name, u.role FROM events e LEFT JOIN users u ON u.id = e.user_id WHERE e.action != 'imported' ORDER BY e.id DESC LIMIT 400")
      .map(e => ({ ...e, title: e.item_id ? summary(item(e.item_id)).title : null })));
  }
  if (p === '/api/users' && m === 'GET') { need(R.can.users(u)); return send(res, 200, all('SELECT id, email, name, role, lang, active, created_at FROM users ORDER BY id')); }
  if (p === '/api/users' && m === 'POST') {
    need(R.can.users(u)); const b = await readBody(req);
    need(R.ROLES[b.role], 'Pick a role.', 400); need(u.role === 'superadmin' || b.role !== 'superadmin', 'Only a Super Admin can add a Super Admin.');
    need(/^[^@\s]+@[^@\s]+$/.test(b.email || ''), 'Enter a valid email.', 400); need(String(b.password || '').length >= 8, 'Use a password of 8 or more characters.', 400);
    need(!one('SELECT id FROM users WHERE email = ?', b.email.toLowerCase()), 'That email already has an account.', 409);
    const id = run('INSERT INTO users (email, name, role, lang, pass) VALUES (?,?,?,?,?)', b.email.toLowerCase(), b.name || b.email, b.role, b.role === 'translator' ? (b.lang || null) : null, hashPass(b.password)).lastInsertRowid;
    log('user_added', { user: u.id, note: `${b.name || b.email} as ${R.ROLES[b.role].label}` });
    return send(res, 201, { id });
  }
  if ((mm = p.match(/^\/api\/users\/(\d+)$/)) && m === 'PUT') {
    need(R.can.users(u)); const b = await readBody(req), target = one('SELECT * FROM users WHERE id = ?', +mm[1]); need(target, 'Not found.', 404);
    need(u.role === 'superadmin' || (target.role !== 'superadmin' && b.role !== 'superadmin'), 'Only a Super Admin can change a Super Admin.');
    need(target.id !== u.id || b.active !== false, 'You cannot switch off your own account.', 400);
    if (b.role) { need(R.ROLES[b.role], 'Unknown role.', 400); run('UPDATE users SET role = ?, lang = ? WHERE id = ?', b.role, b.role === 'translator' ? (b.lang || target.lang) : null, target.id); log('role_changed', { user: u.id, note: `${target.name}: ${R.ROLES[target.role].label} → ${R.ROLES[b.role].label}` }); }
    if (typeof b.active === 'boolean') { run('UPDATE users SET active = ? WHERE id = ?', b.active ? 1 : 0, target.id); if (!b.active) run('DELETE FROM sessions WHERE user_id = ?', target.id); log('role_changed', { user: u.id, note: `${target.name} ${b.active ? 'switched on' : 'switched off'}` }); }
    return send(res, 200, { ok: true });
  }

  /* ---------- placement on the timeline (tech) ---------- */
  if ((mm = p.match(/^\/api\/items\/(\d+)\/place$/)) && m === 'POST') {
    const it = item(mm[1]); need(it, 'Not found.', 404);
    place(u, it, await readBody(req)); announce({ film: it.film_id, items: [it.id] });
    return send(res, 200, detail(item(it.id)));
  }
  /* ---------- the review list: one item at a time for the approver ---------- */
  if (p === '/api/review') return send(res, 200, reviewList(u, q.film || 'tower'));
  /* ---------- a film's timeline ---------- */
  if ((mm = p.match(/^\/api\/films\/([a-z0-9_-]+)\/timeline$/))) return send(res, 200, timeline(mm[1]));
  if (p === '/api/films') return send(res, 200, all('SELECT * FROM films ORDER BY sort').map(f => {
    const fi = one("SELECT * FROM items WHERE film_id = ? AND type = 'film'", f.id), d = fi ? JSON.parse(ver(fi.live_id).data) : {};
    const n = t => one('SELECT COUNT(*) n FROM items WHERE film_id = ? AND type = ?', f.id, t).n;
    const waiting = all('SELECT i.*, v.status st FROM items i LEFT JOIN versions v ON v.id = i.work_id WHERE i.film_id = ?', f.id)
      .filter(r => R.needsApproval(r.type, r.key) && (r.st === 'approval' || (!r.st && !r.signed))).length;
    return { ...f, hero: d.hero || d.poster, logline: d.logline, runtime: d.runtime, cards: n('card'), articles: n('article'), frames: n('frame'), waiting };
  }));

  /* ---------- media library ---------- */
  if (p === '/api/media' && m === 'GET') return send(res, 200, mediaList());
  if (p === '/api/media/rule' && m === 'POST') { const b = await readBody(req); return send(res, 200, { name: mediaName(b) }); }
  if (p === '/api/media' && m === 'POST') {           // upload: { data: base64, title, caption, tags, film, scene, t, subject, kind }
    need(R.can.media(u), 'Your role cannot add images.');
    const b = await readBody(req, 40e6), name = mediaName(b);
    need(!one('SELECT file FROM media WHERE file = ?', name), `An image called ${name} already exists. Change the subject.`, 409);
    writeImage(name, b.data);
    run('INSERT INTO media (file, title, caption, tags, kind, film_id, scene, t, added_by) VALUES (?,?,?,?,?,?,?,?,?)', name, b.title || '', b.caption || '',
      JSON.stringify(b.tags || []), b.kind || (b.t != null ? 'frame' : 'still'), b.film || null, b.scene ?? null, b.t ?? null, u.id);
    log('media_added', { user: u.id, note: name });
    return send(res, 201, mediaList().find(x => x.file === name));
  }
  if ((mm = p.match(/^\/api\/media\/([A-Za-z0-9_-]+)$/)) && m === 'PUT') {
    need(R.can.media(u), 'Your role cannot change images.');
    const f = one('SELECT * FROM media WHERE file = ?', mm[1]); need(f, 'Not found.', 404);
    const b = await readBody(req, 40e6);
    if (b.data) { writeImage(f.file, b.data); run("UPDATE media SET rev = rev + 1, updated_at = datetime('now') WHERE file = ?", f.file); log('media_replaced', { user: u.id, note: f.file }); announce({ media: f.file }); }
    run("UPDATE media SET title = ?, caption = ?, tags = ?, kind = ?, updated_at = datetime('now') WHERE file = ?",
      b.title ?? f.title, b.caption ?? f.caption, JSON.stringify(b.tags ?? JSON.parse(f.tags)), b.kind ?? f.kind, f.file);
    if (!b.data) log('media_edited', { user: u.id, note: f.file });
    return send(res, 200, mediaList().find(x => x.file === f.file));
  }

  /* ---------- sources used across the written content ---------- */
  if (p === '/api/sources') return send(res, 200, sourceList(q.film || 'tower'));

  /* ---------- AI translation draft ---------- */
  if (p === '/api/translate' && m === 'POST') {
    const b = await readBody(req), it = item(b.id); need(it, 'Not found.', 404);
    need(R.can.write(u, it.type) && u.role !== 'analyst', 'Your role cannot translate this.');
    need(!/^en$/.test(b.lang) && /^[a-z]{2}$/.test(b.lang || ''), 'Pick a language.', 400);
    need(u.role !== 'translator' || u.lang === b.lang, 'Translators work in their own language.');
    const src = JSON.parse((ver(it.work_id) || ver(it.live_id)).data);
    try { return send(res, 200, { lang: b.lang, draft: await AI.translate(it.type, src, b.lang) }); }
    catch (e) { throw new Fail(e.code || 502, e.message); }
  }
  throw new Fail(404, 'Unknown address.');
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed', 'text/plain');
    serveStatic(req, res, url.pathname);
  } catch (e) {
    if (!(e instanceof Fail)) console.error(e);
    if (!res.headersSent) send(res, e.code || 500, { error: e instanceof Fail ? e.message : 'Something went wrong on the server.' });
  }
});
server.listen(PORT, '0.0.0.0', () => {
  console.log(`The First Century Genesis is running on port ${PORT}`);
});
