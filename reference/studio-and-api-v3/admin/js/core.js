/* The First Century Genesis · Studio — core: helpers, API, sign-in, the shell and the router.
   Plain DOM, hash routes, no build step. Every rule is enforced on the server; screens only hide what a role cannot do.
   Files: core.js (this) · content.js (previews, diff, workflow) · review.js (approver) · films.js (films, timeline)
          editors.js (card, article, generic, hotspots) · library.js (media, sources) · admin.js (home, history, users) */
'use strict';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Timecodes are always shown as MM:SS (or H:MM:SS), never as raw seconds.
const tc = s => { s = Math.max(0, Math.floor(+s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${String(m).padStart(2, '0')}:${x}`; };
const parseTc = v => { v = String(v || '').trim(); if (!v) return null; if (/^\d+(\.\d+)?$/.test(v)) return +v;
  const p = v.split(':').map(Number); if (p.some(isNaN)) return null; return p.reduce((a, b) => a * 60 + b, 0); };
const ago = iso => { if (!iso) return ''; const d = (Date.now() - new Date(iso.replace(' ', 'T') + 'Z')) / 1000;
  if (d < 60) return 'just now'; if (d < 3600) return Math.floor(d / 60) + ' min ago'; if (d < 86400) return Math.floor(d / 3600) + ' h ago'; return Math.floor(d / 86400) + ' days ago'; };
const IMG = (n, rev) => n ? `/img/${encodeURIComponent(n)}.jpg${rev ? '?r=' + rev : ''}` : '';
const clone = o => JSON.parse(JSON.stringify(o ?? null));
const initials = n => String(n || '?').replace(/^Dr\.?\s+/, '').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();

const G = { me: null, meta: null, cache: {} };
const root = $('#root');

/* ---------- API ---------- */
async function api(path, opts = {}) {
  const res = await fetch('/api/' + path, { method: opts.method || (opts.body ? 'POST' : 'GET'), headers: opts.body ? { 'Content-Type': 'application/json' } : {},
    body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: 'same-origin' });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !/^(login|demo)/.test(path)) { G.me = null; showLogin(); throw new Error('Please sign in.'); }
  if (!res.ok) { const e = new Error(data.error || 'Something went wrong.'); e.status = res.status; throw e; }
  return data;
}
// small cache for lists many screens need (cards, media); cleared after any change
async function cached(key, path) { if (!G.cache[key]) G.cache[key] = await api(path); return G.cache[key]; }
const dropCache = (...k) => { if (!k.length) G.cache = {}; else k.forEach(x => delete G.cache[x]); };

let toastT;
function toast(msg, bad) { const t = $('#toast'); t.textContent = msg; t.className = 'toast' + (bad ? ' bad' : ''); t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, bad ? 6000 : 2600); }
const tryDo = async (fn, ok) => { try { const r = await fn(); if (ok) toast(ok); return r; } catch (e) { toast(e.message, true); throw e; } };

/* ---------- icons ---------- */
const I = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  check: '<path d="M4 12l5 5L20 6"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 5v14M17 5v14M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>',
  quote: '<path d="M7 7h4v4c0 3-2 5-4 6M15 7h4v4c0 3-2 5-4 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.8c1.6.8 2.7 2.6 3 5.2"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  play: '<path d="M7 5l12 7-12 7z"/>', pause: '<path d="M7 5h3v14H7zM14 5h3v14h-3z"/>',
  back: '<path d="M15 6l-6 6 6 6"/>', fwd: '<path d="M9 6l6 6-6 6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
};
const ico = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${I[n]}</svg>`;

/* ---------- sign in: click a person (local demo) or use email ---------- */
const PEOPLE_GROUPS = [
  ['Victoria and her team: approve every word', ['approver', 'reviewer']],
  ['Writers and translators', ['contributor', 'translator']],
  ['Platform team', ['tech', 'admin', 'superadmin', 'analyst']],
];
async function showLogin() {
  let demo = { on: false, users: [] }; try { demo = await api('demo'); } catch (e) { }
  root.innerHTML = `<div class="login"><div class="box"><div class="mark">The First Century Genesis</div><h1>Studio</h1>
    <p class="lead">${demo.on ? 'Choose who you are. One click, no password: this is the local demo on this Mac.' : 'Sign in to write, review and approve the platform’s wording.'}</p>
    ${demo.on ? PEOPLE_GROUPS.map(([h, roles]) => { const us = demo.users.filter(x => roles.includes(x.role)); return us.length ? `<div class="who-group"><h4>${esc(h)}</h4><div class="people">
      ${us.map(x => `<button class="person ${x.role === 'approver' ? 'star' : ''}" data-u="${x.id}"><span class="av">${esc(initials(x.name))}</span><div><b>${esc(x.name)}</b><span>${esc(x.roleLabel)}${x.lang ? ' · ' + x.lang.toUpperCase() : ''}</span></div></button>`).join('')}
      </div></div>` : ''; }).join('') : ''}
    <div class="alt">${demo.on ? '<button id="useEmail">Sign in with email and password instead</button>' : ''}</div>
    <form id="lf" ${demo.on ? 'hidden' : ''}><label>Email<input id="le" type="email" autocomplete="username" required></label>
      <label>Password<input id="lp" type="password" autocomplete="current-password" required></label>
      <div class="err" id="lerr"></div><button class="btn gold" style="width:100%">Sign in</button></form></div></div>`;
  $$('[data-u]').forEach(b => b.onclick = () => switchTo(+b.dataset.u));
  const ue = $('#useEmail'); if (ue) ue.onclick = () => { $('#lf').hidden = false; $('#le').focus(); };
  $('#lf').onsubmit = async e => {
    e.preventDefault(); $('#lerr').textContent = '';
    try { await api('login', { body: { email: $('#le').value, password: $('#lp').value } }); location.hash = ''; await boot(); }
    catch (err) { $('#lerr').textContent = err.message; }
  };
}
async function switchTo(id) {
  await tryDo(() => api('demo/login', { body: { id } }));
  location.hash = ''; await boot();
}

/* ---------- shell ---------- */
async function boot() {
  try { G.me = await api('me'); } catch (e) { return showLogin(); }
  G.meta = await api('meta'); dropCache();
  if (G.me.demo) { try { G.demoUsers = (await api('demo')).users; } catch (e) { G.demoUsers = []; } }
  if (!location.hash || location.hash === '#/') location.hash = '#/home'; else route();
}
const isApprover = () => G.me.role === 'approver';
const NAV = () => {
  const r = G.me.role, c = G.me.can;
  return [
    ['home', 'Home', 'home', true],
    ['review', isApprover() ? 'Review and approve' : 'Review queue', 'check', isApprover() || r === 'reviewer' || r === 'admin' || r === 'superadmin'],
    ['films', 'Films', 'film', true],
    ['media', 'Images', 'image', r !== 'translator'],
    ['sources', 'Sources', 'quote', r !== 'tech'],
    ['history', 'History', 'clock', c.audit],
    ['users', 'People and access', 'users', c.users],
  ].filter(n => n[3]);
};
let badge = 0;
async function refreshBadge() {
  if (!(isApprover() || ['reviewer', 'admin', 'superadmin'].includes(G.me.role))) { badge = 0; return; }
  try { badge = (await api('review')).items.length; } catch (e) { badge = 0; }
}
// shell(title, crumbs, active) → returns the page element
function shell(title, active, crumbs = '') {
  const viewAs = G.me.demo && G.demoUsers && G.demoUsers.length ? `<label for="viewas">View as</label><select id="viewas">${G.demoUsers.map(x => `<option value="${x.id}" ${x.id === G.me.id ? 'selected' : ''}>${esc(x.name)} · ${esc(x.roleLabel)}</option>`).join('')}</select>` : '';
  root.innerHTML = `<div class="shell"><aside class="side"><div class="brand"><span>The First Century Genesis</span><b>Studio</b></div>
    ${NAV().map(([r, l, i]) => `<a class="nav ${active === r ? 'on' : ''}" href="#/${r}">${ico(i)}${l}${r === 'review' && badge ? `<span class="n">${badge}</span>` : ''}</a>`).join('')}
    <a class="nav" href="/" target="_blank" rel="noopener">${ico('ext')}Open the live site</a>
    <div class="grow"></div>
    <div class="me"><b>${esc(G.me.name)}</b><span>${esc(G.me.roleLabel)}${G.me.lang ? ' · ' + G.me.lang.toUpperCase() : ''}</span>${viewAs}<br><button id="out">Sign out</button></div></aside>
    <main class="main"><div class="top"><h1>${title}</h1><div class="crumbs">${crumbs}</div><div class="row" id="topx"></div></div><div class="page" id="page"><div class="empty">Loading…</div></div></main></div>`;
  $('#out').onclick = async () => { await api('logout', { body: {} }); G.me = null; location.hash = ''; showLogin(); };
  const va = $('#viewas'); if (va) va.onchange = () => switchTo(+va.value);
  return $('#page');
}

/* ---------- modal ---------- */
const OPEN_MODALS = new Set();
function modal(title, body, { narrow = false, onClose } = {}) {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div class="dlg ${narrow ? 'narrow' : ''}"><div class="mh"><h2>${title}</h2><button class="iconbtn" data-x title="Close">×</button></div><div class="mb"></div></div>`;
  const mb = $('.mb', m); if (typeof body === 'string') mb.innerHTML = body; else mb.appendChild(body);
  const close = () => { if (!m.isConnected) return; m.remove(); document.removeEventListener('keydown', key); OPEN_MODALS.delete(close); onClose && onClose(); };
  OPEN_MODALS.add(close);
  const key = e => { if (e.key === 'Escape') close(); };
  m.onclick = e => { if (e.target === m || e.target.closest('[data-x]')) close(); };
  document.addEventListener('keydown', key); document.body.appendChild(m);
  return { el: mb, close };
}

/* ---------- router ---------- */
let leaveGuard = null;   // a screen with unsaved work sets this to a function returning true when it is safe to leave
async function route() {
  if (!G.me) return showLogin();
  if (leaveGuard && !leaveGuard()) { history.replaceState(null, '', G.lastHash || '#/home'); return; }
  leaveGuard = null; G.lastHash = location.hash;
  [...OPEN_MODALS].forEach(c => c());
  if (window.stopPlayer) window.stopPlayer();
  const [path, qs] = location.hash.slice(2).split('?'), params = new URLSearchParams(qs || ''), parts = path.split('/');
  await refreshBadge();
  try {
    switch (parts[0]) {
      case 'review': return await pageReview(params);
      case 'films': return await pageFilms();
      case 'film': return await pageFilm(parts[1], parts[2] || 'timeline', params);
      case 'card': return await pageCard(+parts[1], params);
      case 'article': return await pageArticle(+parts[1], params);
      case 'item': return await pageItem(+parts[1], params);
      case 'frame': return await pageFrame(+parts[1], params);
      case 'media': return await pageMedia(params);
      case 'sources': return await pageSources(params);
      case 'history': return G.me.can.audit ? await pageHistory() : pageHome();
      case 'users': return G.me.can.users ? await pageUsers() : pageHome();
      default: return await pageHome();
    }
  } catch (e) { if (G.me) { toast(e.message, true); console.error(e); } }
}
window.addEventListener('hashchange', route);
window.addEventListener('beforeunload', e => { if (leaveGuard && !leaveGuard(true)) { e.preventDefault(); e.returnValue = ''; } });
// open an item in the right editor
const editorHref = s => s.type === 'card' ? `#/card/${s.id}` : s.type === 'article' ? `#/article/${s.id}` : s.type === 'frame' ? `#/frame/${s.id}` : `#/item/${s.id}`;
