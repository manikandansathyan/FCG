/* Studio — content helpers: labels, the viewer-style preview (in any language), the word diff and the workflow buttons. */
'use strict';
const typeName = t => (G.meta.types[t] || {}).label || t;
const pill = s => `<span class="pill ${s.state}">${esc(s.stateLabel)}</span>`;
const LANGS = () => G.meta.langs || [{ code: 'en', name: 'English', native: 'English' }];
const langName = c => (LANGS().find(l => l.code === c) || { name: c.toUpperCase() }).name;
const langNative = c => (LANGS().find(l => l.code === c) || { native: c.toUpperCase() }).native;

const LABELS = { title: 'Title', sub: 'Subtitle', kind: 'Kind', t: 'Appears at', d: 'Length (seconds)', overview: 'Overview', onscreen: 'On screen',
  sources: 'Sources', ref: 'Reference', ctx: 'Why it matters here', text: 'Passage', details: 'Facts', ask: 'Questions to discuss', rel: 'Related cards', article: 'Linked article',
  convo: 'Conversation', composite: 'Composite character', glyph: 'Glyph', thumb: 'Picture', img: 'Image', z: 'Zoom', pos: 'Focus point', place: 'Place',
  time: 'Time of day', desc: 'Description', cards: 'Cards in this scene', body: 'Text', name: 'Name', role: 'Role', profile: 'Profile', about: 'About',
  pic: 'Picture', appearances: 'Appearances', points: 'Hotspots', x: 'Across (%)', y: 'Down (%)', card: 'Card', en: 'English', es: 'Spanish', hi: 'Hindi',
  logline: 'Logline', synopsis: 'Synopsis', setting: 'Setting', runtime: 'Running time (seconds)', year: 'Year', label: 'Label', hero: 'Hero image',
  poster: 'Poster', homeHero: 'Home image', path: 'Learning path', lesson: 'Lesson steps', quiz: 'Quiz', q: 'Question', a: 'Answers', c: 'Correct answer (0 = first)',
  why: 'Why', steps: 'Steps', prepare: 'Prepare', min: 'Minutes', reading: 'Reading', dur: 'Length', span: 'Span', back: 'Extra', words: 'Words', mins: 'Minutes to read', i18n: 'Translations' };
const label = k => LABELS[k] || String(k).replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase());

/* ---------- a card or article in a language: English underneath, translation on top ---------- */
function loc(type, d, lang) {
  if (!d || lang === 'en') return { d, missing: new Set() };
  const t = (d.i18n || {})[lang] || {}, out = clone(d), missing = new Set();
  const take = k => { if (t[k] != null && String(t[k]).trim() !== '' && !(Array.isArray(t[k]) && !t[k].length)) out[k] = t[k]; else if (d[k] != null && d[k] !== '' && !(Array.isArray(d[k]) && !d[k].length)) missing.add(k); };
  if (type === 'card') {
    ['title', 'sub', 'overview', 'onscreen', 'ask', 'details'].forEach(take);
    out.sources = (d.sources || []).map((s, i) => { const x = (t.sources || [])[i] || {}; if (!x.ref) missing.add('sources');
      return { ref: x.ref || s.ref, ctx: x.ctx || s.ctx, text: x.text || '', textNeeded: !!s.text && !x.text }; });
  } else if (type === 'article') { ['title', 'body', 'sources'].forEach(take); }
  else if (type === 'backstory') { ['title', 'kind', 'desc'].forEach(take); }
  else if (type === 'person') { take('role'); if (t.profile && t.profile.about) out.profile = { ...(d.profile || {}), about: t.profile.about }; else if (d.profile) missing.add('about'); }
  return { d: out, missing, ai: !!t._ai };
}
const miss = (m, k) => m.has(k) ? ' <i class="missing">· not translated yet</i>' : '';
const paras = a => (Array.isArray(a) ? a : [a]).filter(Boolean).map(t => `<p>${esc(t)}</p>`).join('');

/* ---------- preview exactly as viewers see it ---------- */
function preview(type, data, lang = 'en', ctx = {}) {
  if (!data) return '<div class="viewer ui-text"><p>Nothing yet.</p></div>';
  const { d, missing } = loc(type, data, lang);
  if (type === 'card') {
    const img = d.thumb && d.thumb.img;
    return `<div class="viewer"><div class="vh" style="${img ? `background-image:url(${IMG(img)});background-size:${esc(d.thumb.z || 'cover')};background-position:${esc(d.thumb.pos || 'center')}` : ''}"></div><div class="vb">
      <div class="eyebrow">${esc(d.kind || 'Card')} · ${tc(d.t)}</div><h2>${esc(d.title)}${miss(missing, 'title')}</h2>${d.sub ? `<div class="sub">${esc(d.sub)}${miss(missing, 'sub')}</div>` : ''}
      ${paras(d.overview)}${miss(missing, 'overview')}
      ${d.onscreen ? `<div class="lbl">On screen</div><p>${esc(d.onscreen)}${miss(missing, 'onscreen')}</p>` : ''}
      ${(d.sources || []).length ? `<div class="lbl">Sources${miss(missing, 'sources')}</div>${d.sources.map(s => `<div class="vsrc"><b>${esc(s.ref)}</b>${s.ctx ? `<i>${esc(s.ctx)}</i>` : ''}${s.text ? `<q>${esc(s.text)}</q>` : s.textNeeded ? '<i class="missing">Passage: paste it from the chosen Bible version</i>' : ''}</div>`).join('')}` : ''}
      ${(d.details || []).length ? `<div class="lbl">Facts${miss(missing, 'details')}</div><dl>${d.details.map(x => `<dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd>`).join('')}</dl>` : ''}
      ${(d.ask || []).length ? `<div class="lbl">To discuss${miss(missing, 'ask')}</div><ul>${d.ask.map(q => `<li>${esc(q)}</li>`).join('')}</ul>` : ''}
    </div></div>`;
  }
  if (type === 'article') {
    const cards = ctx.cards || [];
    return `<div class="viewer">${d.img ? `<div class="vh" style="background-image:url(${IMG(d.img)})"></div>` : ''}<div class="vb"><div class="eyebrow">Article${d.mins ? ` · ${d.mins} min read` : ''}</div><h2>${esc(d.title)}${miss(missing, 'title')}</h2>
      ${missing.has('body') ? '<p class="missing">The text of this article is not translated yet. Viewers see the English.</p>' : ''}
      ${(d.body || []).map(b => blockHTML(b, cards)).join('')}
      ${(d.sources || []).length ? `<div class="lbl">Sources</div>${d.sources.map(s => `<div class="vsrc"><b>${esc(s)}</b></div>`).join('')}` : ''}</div></div>`;
  }
  if (type === 'scene') return `<div class="viewer"><div class="vh" style="background-image:url(${IMG(d.img)});background-position:${esc(d.pos || 'center')}"></div><div class="vb"><div class="eyebrow">${esc(d.place || '')} · ${esc(d.time || '')} · from ${tc(d.t)}</div><h2>${esc(d.title)}</h2>${paras(d.desc)}</div></div>`;
  if (type === 'person') { const pic = d.profile && d.profile.pic;
    return `<div class="viewer">${pic ? `<div class="vh" style="background-image:url(${IMG(pic[0])});background-size:${esc(pic[1] || 'cover')};background-position:${esc(pic[2] || 'center')}"></div>` : ''}<div class="vb"><div class="eyebrow">${d.composite ? 'A character in the film' : 'Person'}</div><h2>${esc(d.name)}</h2><div class="sub">${esc(d.role)}${miss(missing, 'role')}</div>${d.profile ? paras(d.profile.about) : ''}${miss(missing, 'about')}</div></div>`; }
  if (type === 'backstory') return `<div class="viewer">${d.img ? `<div class="vh" style="background-image:url(${IMG(d.img)})"></div>` : ''}<div class="vb"><div class="eyebrow">${esc(d.kind || 'Extra')}${miss(missing, 'kind')}</div><h2>${esc(d.title)}${miss(missing, 'title')}</h2>${paras(d.desc)}${miss(missing, 'desc')}</div></div>`;
  if (type === 'caption') return `<div class="viewer ui-text"><div class="eyebrow">${tc(d.t)} · ${(+d.d || 0).toFixed(1)} s</div><p>${esc(d[lang] || d.en)}</p></div>`;
  if (type === 'frame') return `<div class="stage"><img src="${IMG(d.img)}" alt="">${(d.points || []).map(p => `<div class="pt" style="left:${p.x}%;top:${p.y}%"><i></i><span>${esc(cardTitle(p.card))}</span></div>`).join('')}</div>`;
  const val = v => v == null ? '' : typeof v === 'object' ? (Array.isArray(v) && v.every(x => typeof x !== 'object') ? esc(v.join(' · ')) : `<dl>${Object.entries(v).map(([k, x]) => `<dt>${esc(label(k))}</dt><dd>${val(x)}</dd>`).join('')}</dl>`) : esc(String(v));
  return `<div class="viewer ui-text">${typeof d === 'object' ? val(d) : `<p>${esc(String(d))}</p>`}</div>`;
}
// article blocks: ['p', text] ['h', text] ['card', id] ['map'] ['quote', text, cite] ['img', file, caption] ['verse', ref, text]
function blockHTML(b, cards = []) {
  const [k, v, w] = Array.isArray(b) ? b : ['p', b];
  if (k === 'h') return `<h3>${esc(v)}</h3>`;
  if (k === 'card') { const c = cards.find(x => x.key === v) || {}; return `<div class="inl"><i style="background-image:url(${IMG(c.thumb && c.thumb.img)})"></i><div><span>Card · open</span><b>${esc(c.title || v)}</b></div></div>`; }
  if (k === 'map') return `<figure><div style="aspect-ratio:16/9;border-radius:8px;background:#1d1a16;display:grid;place-items:center;color:#9D9487;font-size:13px">Map of the land (drawn by the site)</div></figure>`;
  if (k === 'quote') return `<blockquote><p>${esc(v)}</p>${w ? `<cite>${esc(w)}</cite>` : ''}</blockquote>`;
  if (k === 'verse') return `<div class="vsrc"><b>${esc(v)}</b>${w ? `<q>${esc(w)}</q>` : ''}</div>`;
  if (k === 'img') return `<figure><img src="${IMG(v)}" alt="">${w ? `<figcaption>${esc(w)}</figcaption>` : ''}</figure>`;
  return v ? `<p>${esc(v)}</p>` : '';
}
const cardTitle = id => ((G.cache.cards || []).find(c => c.key === id) || {}).title || id;
const needCards = () => cached('cards', 'items?film=tower&type=card');
const needMedia = () => cached('media', 'media');

/* ---------- word-level diff ---------- */
function wdiff(a, b) {
  a = String(a ?? ''); b = String(b ?? '');
  if (a === b) return esc(a);
  const A = a.split(/(\s+)/), B = b.split(/(\s+)/);
  if (A.length * B.length > 400000) return `<del>${esc(a)}</del> <ins>${esc(b)}</ins>`;
  const n = A.length, m = B.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  let i = 0, j = 0, out = '', run = { t: null, s: '' };
  const push = (t, s) => { if (run.t === t) run.s += s; else { flush(); run = { t, s }; } };
  const flush = () => { if (!run.s) return; out += run.t === '+' ? `<ins>${esc(run.s)}</ins>` : run.t === '-' ? `<del>${esc(run.s)}</del>` : esc(run.s); run = { t: null, s: '' }; };
  while (i < n && j < m) { if (A[i] === B[j]) { push('=', A[i]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) push('-', A[i++]); else push('+', B[j++]); }
  while (i < n) push('-', A[i++]); while (j < m) push('+', B[j++]); flush();
  return out;
}
function flat(o, p = [], out = []) {
  if (o === null || o === undefined) return out;
  if (typeof o !== 'object') { out.push({ path: p, text: String(o) }); return out; }
  if (Array.isArray(o)) o.forEach((v, i) => flat(v, [...p, i], out)); else for (const [k, v] of Object.entries(o)) if (k !== '_ai') flat(v, [...p, k], out);
  return out;
}
const pathLabel = p => p.map(x => typeof x === 'number' ? `${x + 1}` : x.length === 2 && LABELS[x] ? LABELS[x] : label(x)).join(' › ');
function diffHTML(before, after, { skip = [] } = {}) {
  const keep = f => !skip.includes(f.path[0]);
  const A = Object.fromEntries(flat(before).filter(keep).map(f => [JSON.stringify(f.path), f])), B = Object.fromEntries(flat(after).filter(keep).map(f => [JSON.stringify(f.path), f]));
  const keys = [...new Set([...Object.keys(B), ...Object.keys(A)])];
  const rows = keys.filter(k => (A[k] || {}).text !== (B[k] || {}).text)
    .map(k => `<div class="diffrow"><div class="lab">${esc(pathLabel((B[k] || A[k]).path))}${!A[k] ? ' · added' : !B[k] ? ' · removed' : ''}</div><div class="txt">${wdiff((A[k] || {}).text, (B[k] || {}).text)}</div></div>`);
  return rows.length ? rows.join('') : '<p class="muted">No change to the wording.</p>';
}

/* ---------- workflow ---------- */
const STEP_ORDER = ['draft', 'factcheck', 'theology', 'approval', 'live'];
function stepsBar(s) {
  const at = s.state === 'unsigned' || s.state === 'live' ? 4 : STEP_ORDER.indexOf(s.state);
  return `<div class="steps">${STEP_ORDER.map((x, i) => `<i class="${i < at || s.state === 'live' ? 'done' : i === at ? 'now' : ''}"></i>`).join('')}</div>
    <div class="stepnames"><span>Draft</span><span>Fact-check</span><span>Theology</span><span>Victoria</span><span>Live</span></div>`;
}
function flowText(s) {
  if (!G.meta.written.includes(s.type) && !(s.type === 'setting' && /^(ui\.|tr$)/.test(s.key))) return 'Film data. Changes publish straight away and are kept in the history.';
  if (s.state === 'unsigned') return 'On the site from the earlier build. Waiting for Victoria to sign it off.';
  if (s.state === 'live') return 'Live and approved. Editing starts a new draft; the site keeps this version until the new one is approved.';
  return { draft: 'A draft. When it is ready, submit it for fact-check.', factcheck: 'With the fact-checker. Next: theological review.', theology: 'With the theological reviewer. Next: Victoria.', approval: 'Waiting for Victoria. Her approval puts it live at once.' }[s.state] || '';
}
function actionsFor(s) {
  const me = G.me, w = s.work, st = s.state, btn = [];
  const writes = me.can.write.includes(s.type);
  if (!w && st === 'unsigned' && me.can.approve) btn.push(['signoff', 'Approve as it is', 'approve']);
  if (!w && (st === 'unsigned' || st === 'live') && (me.can.approve || me.can.review)) btn.push(['request', 'Ask for a change', '']);
  if (w) {
    if (st === 'draft' && writes && me.role !== 'approver') btn.push(['submit', 'Submit for review', 'primary']);
    if (['factcheck', 'theology'].includes(st) && me.can.review) btn.push(['pass', st === 'factcheck' ? 'Fact-check passed' : 'Theology passed', 'primary']);
    if (me.can.approve) btn.push(['approve', st === 'approval' ? 'Approve' : 'Approve now', 'approve']);
    if (st !== 'draft' && (me.can.review || me.can.approve)) btn.push(['sendback', 'Send back', '']);
    if (w.author === me.id || ['admin', 'superadmin', 'approver'].includes(me.role)) btn.push(['withdraw', 'Withdraw draft', 'danger']);
  }
  return btn;
}
async function act(s, action, note) {
  if ((action === 'sendback' || action === 'request') && !(note || '').trim()) { toast('Please write what needs to change first.', true); return null; }
  if (action === 'withdraw' && !confirm('Withdraw this draft? The live version stays as it is.')) return null;
  const words = { signoff: 'Approved. Thank you.', submit: 'Sent for fact-check', pass: 'Passed to the next step', approve: 'Approved. It is live now.', sendback: 'Sent back with your note', request: 'Change requested. The writers will see your note.', withdraw: 'Draft withdrawn' };
  const r = await tryDo(() => api(`items/${s.id}/${action}`, { body: { note } }), words[action]);
  dropCache(); return r;
}
// workflow panel used by every editor
function flowPanel(s, { dirty = false } = {}) {
  const acts = actionsFor(s), needsNote = acts.some(a => ['sendback', 'request'].includes(a[0]));
  const last = (s.events || []).find(e => ['sent_back', 'submitted', 'passed', 'approved'].includes(e.action));
  return `<div class="box pad" id="flow"><div class="row"><b>Status</b><span class="spacer"></span>${pill(s)}</div>
    ${G.meta.written.includes(s.type) ? stepsBar(s) : ''}<p class="flow">${flowText(s)}</p>
    ${last && last.note ? `<div class="note mini"><b>${esc(last.name || '')}:</b> “${esc(last.note)}”</div>` : ''}
    ${s.work && s.work.problems && s.work.problems.length ? `<div class="problems mini">${s.work.problems.map(esc).join('<br>')}</div>` : ''}
    <div class="row">${acts.map(([a, l, c]) => `<button class="btn ${c}" data-a="${a}" ${dirty ? 'disabled title="Save your changes first"' : ''}>${l}</button>`).join('')}</div>
    ${needsNote ? '<textarea class="notebox" id="flownote" style="margin-top:10px" placeholder="A note for the team (needed to send back or ask for a change)"></textarea>' : ''}</div>`;
}
function bindFlow(scope, s, after) {
  $$('[data-a]', scope).forEach(b => b.onclick = async () => { const r = await act(s, b.dataset.a, ($('#flownote', scope) || {}).value); if (r) after(r); });
}
