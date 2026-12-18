/* Studio — editors. Written content (cards, articles, profiles, extras) saves itself as a draft while you type, like a
   document; nothing reaches the site until Victoria approves. Film data (scenes, captions, hotspots, film details)
   is saved with a Publish button and goes live at once. Placement (when a card appears) is set by the tech team. */
'use strict';

/* ---------- shared editor scaffolding ---------- */
// Keeps a working copy, saves it after a pause, and reports progress in #saving.
function autosaver(s, getData, { onSaved, written = true } = {}) {
  let timer = null, busy = false, again = false, dirty = false;
  let mine = null;   // the label of the page that created this saver; a late save never writes onto another page
  const label = t => { if (!mine) mine = $('#saving'); if (mine && mine.isConnected) mine.textContent = t; };
  async function save() {
    if (busy) { again = true; return; }
    busy = true; clearTimeout(timer); label('Saving…');
    try {
      const r = await api('items/' + s.id, { method: 'PUT', body: { data: getData() } });
      dirty = false; dropCache('cards');
      label(`Saved as a draft · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
      onSaved && onSaved(r);
    } catch (e) { label('Not saved'); toast(e.message, true); }
    busy = false; if (again) { again = false; save(); }
  }
  const api_ = {
    touch() { dirty = true; label(written ? 'Editing…' : 'Unpublished changes'); if (written) { clearTimeout(timer); timer = setTimeout(save, 1200); } },
    save, get dirty() { return dirty; },
  };
  leaveGuard = (quiet) => !dirty || (quiet ? false : confirm('You have changes that are not saved yet. Leave anyway?'));
  return api_;
}
const canWriteNow = s => G.me.can.write.includes(s.type) && (!s.work || s.work.status === 'draft' || ['superadmin', 'admin', 'approver', 'reviewer'].includes(G.me.role));
function grow(t) { t.style.height = 'auto'; t.style.height = (t.scrollHeight + 2) + 'px'; }
function sideHistory(s) {
  const ev = (s.events || []).filter(e => !['imported', 'login'].includes(e.action));
  return `<details class="box pad"><summary><b>History and notes</b> <span class="muted mini">${s.history.length} versions</span></summary>
    <ul class="list feed" style="margin:10px -20px 0">${s.history.map(v => `<li><div class="t"><b>Version ${v.id} · ${esc(v.statusLabel)}</b><span>${esc(v.by)} · ${ago(v.updated_at)}</span></div>
      <button class="btn small" data-cmp="${v.id}">Compare</button>${G.me.can.restore && v.status === 'superseded' && !s.work ? `<button class="btn small" data-rst="${v.id}">Restore</button>` : ''}</li>`).join('')}</ul>
    <div style="margin-top:12px"><textarea class="notebox" id="cmt" placeholder="Add a note for the team"></textarea><div class="row" style="margin-top:6px"><span class="spacer"></span><button class="btn small" id="cmtb">Add note</button></div></div>
    <ul class="list feed" style="margin:8px -20px 0">${ev.map(e => `<li><div class="t"><b>${esc(e.name || 'System')} ${esc(ACTION[e.action] || e.action)}</b><span style="white-space:normal">${e.note ? '“' + esc(e.note) + '” · ' : ''}${ago(e.at)}</span></div></li>`).join('') || '<li class="muted mini">No activity yet.</li>'}</ul></details>`;
}
function bindHistory(scope, s, reload) {
  $$('[data-cmp]', scope).forEach(b => b.onclick = async () => {
    const v = await api(`items/${s.id}/versions/${b.dataset.cmp}`), cur = (s.work || s.live || {}).data;
    modal(`Version ${b.dataset.cmp} compared with the current wording`, `<div class="whatchanged">${diffHTML(v.data, cur)}</div><p class="muted mini">Struck-out words are in version ${b.dataset.cmp} only; green words are in the current wording only.</p>`);
  });
  $$('[data-rst]', scope).forEach(b => b.onclick = async () => { if (!confirm('Restore this version? It goes to Victoria before it is live.')) return; await tryDo(() => api(`items/${s.id}/restore`, { body: { version: +b.dataset.rst } }), 'Restored. Waiting for approval.'); reload(); });
  const cb = $('#cmtb', scope); if (cb) cb.onclick = async () => { await tryDo(() => api(`items/${s.id}/comment`, { body: { note: $('#cmt', scope).value } }), 'Note added'); reload(); };
}
const ACTION = { created: 'started a draft', edited: 'edited', submitted: 'submitted for review', passed: 'passed', sent_back: 'asked for a change', approved: 'approved', signed_off: 'approved as it was',
  restored: 'restored an earlier version', withdrawn: 'withdrew a draft', comment: 'added a note', login: 'signed in', user_added: 'added a person', role_changed: 'changed access',
  published: 'published', placed: 'moved it on the timeline', media_added: 'added an image', media_replaced: 'replaced an image', media_edited: 'renamed or tagged an image' };

/* ---------- image picker ---------- */
async function pickImage(current, { title = 'Choose a picture' } = {}) {
  const media = await needMedia();
  return new Promise(resolve => {
    let q = '', sc = '';
    const scenes = [...new Map(media.filter(m => m.scene).map(m => [m.scene, m.sceneTitle])).entries()];
    const wrap = document.createElement('div');
    const m = modal(title, wrap, { onClose: () => resolve(null) });
    const draw = () => {
      const list = media.filter(x => (!sc || String(x.scene) === sc) && (!q || (x.file + ' ' + x.title + ' ' + x.tags.join(' ')).toLowerCase().includes(q.toLowerCase())));
      wrap.innerHTML = `<div class="filters"><input id="pq" placeholder="Search by name, title or tag" value="${esc(q)}"><select id="ps"><option value="">Every scene</option>${scenes.map(([n, t]) => `<option value="${n}" ${sc == n ? 'selected' : ''}>Scene ${n} · ${esc(t)}</option>`).join('')}</select><span class="spacer"></span><a class="btn small" href="#/media" target="_blank">Upload new images</a></div>
        <div class="mgrid">${list.map(x => `<div class="mi ${x.file === current ? 'on' : ''}" data-f="${esc(x.file)}"><div class="ph" style="background-image:url(${IMG(x.file, x.rev)})">${x.t != null ? `<span class="tc">${tc(x.t)}</span>` : ''}</div><div class="tx"><b>${esc(x.title || x.file)}</b><code>${esc(x.file)}</code></div></div>`).join('')}</div>`;
      $$('[data-f]', wrap).forEach(d => d.onclick = () => { m.close(); resolve(d.dataset.f); });
      $('#pq', wrap).oninput = e => { q = e.target.value; const pos = e.target.selectionStart; draw(); const i = $('#pq', wrap); i.focus(); i.setSelectionRange(pos, pos); };
      $('#ps', wrap).onchange = e => { sc = e.target.value; draw(); };
    };
    draw();
  });
}
const imgField = (file, id, on, hint = '') => `<div class="pick"><span class="sw" style="background-image:url(${IMG(file)})"></span><div class="tx"><code>${esc(file || 'No picture yet')}</code>${hint ? `<div class="muted mini">${hint}</div>` : ''}</div>${on ? `<button class="btn small" id="${id}">Change picture</button>` : ''}</div>`;

/* ---------- language bar ---------- */
function langBar(lang, s) {
  const tr = G.meta.translate, canAI = lang !== 'en' && canWriteNow(s) && (G.me.role !== 'translator' || G.me.lang === lang);
  return `<div class="langbar"><div class="seg" id="lng">${LANGS().map(l => `<button data-l="${l.code}" class="${lang === l.code ? 'on' : ''}">${esc(l.native)}</button>`).join('')}</div>
    ${lang !== 'en' ? `<span class="muted mini">You are editing the ${esc(langName(lang))} wording. The English is shown above each field.</span><span class="spacer"></span>
      ${canAI ? `<button class="btn small" id="ai" ${tr.configured ? '' : `title="${esc(tr.howTo)}"`}>${ico('spark')} Draft the ${esc(langName(lang))} with AI</button>` : ''}` : ''}</div>`;
}
async function aiDraft(s, lang, data, after) {
  if (!G.meta.translate.configured) return toast(G.meta.translate.howTo, true);
  const has = data.i18n && data.i18n[lang] && Object.keys(data.i18n[lang]).length;
  if (has && !confirm(`Replace the current ${langName(lang)} wording with a fresh AI draft?`)) return;
  toast(`Drafting the ${langName(lang)} with ${G.meta.translate.provider}… this can take a minute.`);
  const r = await tryDo(() => api('translate', { body: { id: s.id, lang } }));
  data.i18n = data.i18n || {}; data.i18n[lang] = r.draft; after();
  toast(`AI draft ready. Please read it through; Scripture passages are left for the chosen Bible version.`);
}

/* ======================================================================
   CARD EDITOR
   ====================================================================== */
async function pageCard(id, params) {
  const [s0, cards, arts, backs, srcs] = await Promise.all([api('items/' + id), needCards(), cached('articles', 'items?film=tower&type=article'), cached('backs', 'items?film=tower&type=backstory'), cached('sources', 'sources?film=tower')]);
  let s = s0, lang = params.get('lang') || (G.me.role === 'translator' ? G.me.lang : 'en');
  const page = shell(esc(s.title), 'films', `<a href="#/films">Films</a> › <a href="#/film/tower/cards">The Tower of the Flock</a> › Cards`);
  let data = clone((s.work || s.live).data);
  const kinds = [...new Set(cards.map(c => c.title && (c.kind || '')).concat(['Place', 'Person', 'Object', 'Practice', 'Scripture', 'Geography', 'Custom']))].filter(Boolean);
  const saver = autosaver(s, () => data, { onSaved: r => { s = r; drawSide(); } });
  const enOn = () => canWriteNow(s) && G.me.role !== 'translator';
  const trOn = () => canWriteNow(s) && (G.me.role !== 'translator' || G.me.lang === lang);
  const T = () => { data.i18n = data.i18n || {}; data.i18n[lang] = data.i18n[lang] || {}; return data.i18n[lang]; };

  page.innerHTML = `<div class="ed-wrap"><div id="main"></div><aside class="ed-side" id="side"></aside></div>`;
  $('#topx').innerHTML = `<span class="saving" id="saving"></span>`;

  function drawMain() {
    const m = $('#main', page), on = lang === 'en' ? enOn() : trOn();
    if (lang === 'en') {
      m.innerHTML = langBar(lang, s) + `
      <div class="sect"><div class="sh"><h4>Wording</h4><span class="muted mini">What viewers read on the card</span></div>
        <div class="fld"><label>Title</label><input type="text" class="big-title" data-k="title" value="${esc(data.title)}" ${on ? '' : 'disabled'}></div>
        <div class="fld"><label>Subtitle</label><input type="text" data-k="sub" value="${esc(data.sub)}" ${on ? '' : 'disabled'}></div>
        <div class="fld"><label>Kind</label><input type="text" data-k="kind" list="kinds" value="${esc(data.kind)}" ${on ? '' : 'disabled'} style="max-width:260px"><datalist id="kinds">${kinds.map(k => `<option>${esc(k)}</option>`).join('')}</datalist></div>
        <div class="fld"><label>Overview</label><div id="ov"></div></div>
        <div class="fld"><label>On screen <span class="muted">(what the viewer sees in the film at this moment)</span></label><textarea data-k="onscreen" rows="2" ${on ? '' : 'disabled'}>${esc(data.onscreen)}</textarea></div></div>
      <div class="sect"><div class="sh"><h4>Sources</h4><span class="muted mini">Every card needs at least one</span></div><div id="srcs"></div>${on ? '<button class="add" id="addsrc">+ Add a source</button>' : ''}
        <datalist id="refs">${srcs.map(x => `<option value="${esc(x.ref)}">${esc(x.kind)} · used ${x.uses.length}×</option>`).join('')}</datalist></div>
      <div class="sect"><div class="sh"><h4>Facts</h4><span class="muted mini">Short label and value pairs</span></div><div id="facts"></div>${on ? '<button class="add" id="addfact">+ Add a fact</button>' : ''}</div>
      <div class="sect"><div class="sh"><h4>Questions to discuss</h4></div><div id="ask"></div>${on ? '<button class="add" id="addask">+ Add a question</button>' : ''}</div>
      <div class="sect"><div class="sh"><h4>Connections</h4></div>
        <div class="fld"><label>Related cards</label><div id="rel"></div></div>
        <div class="row"><div class="fld" style="flex:1;min-width:220px"><label>Linked article</label><select data-k="article" ${on ? '' : 'disabled'}><option value="">None</option>${arts.map(a => `<option value="${esc(a.key)}" ${data.article === a.key ? 'selected' : ''}>${esc(a.title)}</option>`).join('')}</select></div>
          <div class="fld" style="flex:1;min-width:220px"><label>Linked extra</label><select data-k="back" ${on ? '' : 'disabled'}><option value="">None</option>${backs.map(a => `<option value="${esc(a.key)}" ${data.back === a.key ? 'selected' : ''}>${esc(a.title)}</option>`).join('')}</select></div></div></div>
      <div class="sect"><div class="sh"><h4>Placement in the film</h4><span class="muted mini">${G.me.can.place ? 'Changes at once; not part of the wording review' : 'Set by the tech team'}</span></div>
        <div class="fld"><label>Appears at</label><div class="timefield"><input type="text" id="tt" value="${tc(data.t)}" ${G.me.can.place && s.live ? '' : (!s.live && on ? '' : 'disabled')}><a class="btn small" href="#/film/tower/timeline?t=${data.t}&card=${s.id}">Open in the timeline</a></div></div>
        <div class="fld"><label>Picture</label>${imgField(data.thumb && data.thumb.img, 'pickimg', on || G.me.can.place)}
          <div class="row" style="margin-top:8px"><label class="mini muted">Zoom <input class="in" id="tz" value="${esc((data.thumb || {}).z || 'cover')}" style="width:110px;padding:5px 8px" ${on || G.me.can.place ? '' : 'disabled'}></label>
          <label class="mini muted">Focus point <input class="in" id="tp" value="${esc((data.thumb || {}).pos || 'center')}" style="width:130px;padding:5px 8px" ${on || G.me.can.place ? '' : 'disabled'}></label></div></div></div>`;
      bindText(m, data, on);
      listEditor($('#ov', m), data.overview = data.overview || [], { on, rows: 3, placeholder: 'A paragraph', touch: changed });
      listEditor($('#ask', m), data.ask = data.ask || [], { on, rows: 2, placeholder: 'A question', touch: changed, add: $('#addask', m) });
      pairsEditor($('#facts', m), data.details = data.details || [], { on, touch: changed, add: $('#addfact', m) });
      drawSources(); relEditor($('#rel', m), data.rel = data.rel || [], cards, on, changed);
      const as = $('#addsrc', m); if (as) as.onclick = () => { data.sources.push({ ref: '', ctx: '', text: '' }); drawSources(); changed(); };
      const pi = $('#pickimg', m); if (pi) pi.onclick = async () => { const f = await pickImage(data.thumb && data.thumb.img); if (f) setThumb({ img: f }); };
      $('#tz', m).onchange = e => setThumb({ z: e.target.value }); $('#tp', m).onchange = e => setThumb({ pos: e.target.value });
      $('#tt', m).onchange = async e => { const t = parseTc(e.target.value); if (t == null) return toast('Write the time as mm:ss, for example 02:18.', true);
        if (s.live && G.me.can.place) { s = await tryDo(() => api(`items/${s.id}/place`, { body: { t } }), `Now appears at ${tc(t)}`); data.t = t; drawSide(); } else { data.t = t; changed(); } };
    } else {
      // translation mode: English above each field, the translation below
      const t = (data.i18n || {})[lang] || {}, en = data;
      const tf = (k, v, rows = 2, ph = '') => `<div class="fld"><label>${label(k)}</label>${v ? `<div class="ref-en">${esc(v)}</div>` : ''}<textarea data-t="${k}" rows="${rows}" ${on ? '' : 'disabled'} placeholder="${esc(ph)}">${esc(t[k] || '')}</textarea></div>`;
      m.innerHTML = langBar(lang, s) + `${t._ai ? `<div class="note"><span class="pill ai">AI draft</span> Drafted by ${esc(t._ai.by)}. Read it through; once you edit it, it counts as checked.</div>` : ''}
        <div class="sect"><div class="sh"><h4>Wording in ${esc(langName(lang))}</h4></div>${tf('title', en.title, 1)}${tf('sub', en.sub, 1)}
          <div class="fld"><label>Overview</label>${(en.overview || []).map((p, i) => `<div class="ref-en">${esc(p)}</div><textarea data-ta="overview" data-i="${i}" rows="3" ${on ? '' : 'disabled'}>${esc((t.overview || [])[i] || '')}</textarea>`).join('<div style="height:8px"></div>')}</div>
          ${en.onscreen ? tf('onscreen', en.onscreen, 2) : ''}</div>
        <div class="sect"><div class="sh"><h4>Sources</h4><span class="muted mini">Paste Scripture from the chosen ${esc(langName(lang))} Bible; do not translate it</span></div>
          ${(en.sources || []).map((x, i) => { const y = (t.sources || [])[i] || {}; return `<div class="src-row"><div class="ref-en">${esc(x.ref)}${x.ctx ? ' — ' + esc(x.ctx) : ''}</div>
            <div class="fld"><label>Reference</label><input type="text" data-ts="${i}" data-f="ref" value="${esc(y.ref || '')}" ${on ? '' : 'disabled'}></div>
            <div class="fld"><label>Why it matters here</label><textarea data-ts="${i}" data-f="ctx" rows="2" ${on ? '' : 'disabled'}>${esc(y.ctx || '')}</textarea></div>
            ${x.text ? `<div class="fld"><label>Passage, from the chosen Bible version</label><div class="ref-en">${esc(x.text)}</div><textarea data-ts="${i}" data-f="text" rows="2" ${on ? '' : 'disabled'} placeholder="Paste the passage from the approved ${esc(langName(lang))} Bible">${esc(y.text || '')}</textarea></div>` : ''}</div>`; }).join('')}</div>
        ${(en.details || []).length ? `<div class="sect"><div class="sh"><h4>Facts</h4></div>${en.details.map((d, i) => { const y = (t.details || [])[i] || []; return `<div class="ref-en">${esc(d[0])}: ${esc(d[1])}</div><div class="row" style="margin-bottom:10px"><input class="in" style="flex:1" data-td="${i}" data-j="0" value="${esc(y[0] || '')}" ${on ? '' : 'disabled'}><input class="in" style="flex:2" data-td="${i}" data-j="1" value="${esc(y[1] || '')}" ${on ? '' : 'disabled'}></div>`; }).join('')}</div>` : ''}
        ${(en.ask || []).length ? `<div class="sect"><div class="sh"><h4>Questions to discuss</h4></div>${en.ask.map((q, i) => `<div class="ref-en">${esc(q)}</div><textarea data-ta="ask" data-i="${i}" rows="2" ${on ? '' : 'disabled'}>${esc((t.ask || [])[i] || '')}</textarea>`).join('<div style="height:8px"></div>')}</div>` : ''}`;
      const edited = () => { delete T()._ai; changed(); };
      $$('[data-t]', m).forEach(el => el.oninput = () => { T()[el.dataset.t] = el.value; grow(el); edited(); });
      $$('[data-ta]', m).forEach(el => el.oninput = () => { const a = T()[el.dataset.ta] = T()[el.dataset.ta] || []; a[+el.dataset.i] = el.value; grow(el); edited(); });
      $$('[data-ts]', m).forEach(el => el.oninput = () => { const a = T().sources = T().sources || []; const i = +el.dataset.ts; a[i] = a[i] || {}; a[i][el.dataset.f] = el.value; edited(); });
      $$('[data-td]', m).forEach(el => el.oninput = () => { const a = T().details = T().details || []; const i = +el.dataset.td; a[i] = a[i] || ['', '']; a[i][+el.dataset.j] = el.value; edited(); });
      $$('textarea', m).forEach(grow);
      const ai = $('#ai', m); if (ai) ai.onclick = () => aiDraft(s, lang, data, () => { changed(); drawMain(); });
    }
    $$('[data-l]', m).forEach(b => b.onclick = () => { lang = b.dataset.l; drawMain(); drawPreview(); });
  }
  function drawSources() {
    const box = $('#srcs', page), on = enOn();
    data.sources = data.sources || [];
    box.innerHTML = data.sources.map((x, i) => { const known = srcs.find(k => k.ref === x.ref);
      return `<div class="src-row"><div class="row"><span class="kind">${esc(known ? known.kind : x.ref ? 'New reference' : 'Source ' + (i + 1))}</span><span class="spacer"></span>${on ? `<button class="iconbtn del" data-del="${i}" title="Remove this source">×</button>` : ''}</div>
        <div class="fld"><label>Reference</label><input type="text" list="refs" data-s="${i}" data-f="ref" value="${esc(x.ref)}" placeholder="e.g. Genesis 35:19–20 (KJV)" ${on ? '' : 'disabled'}>${known && known.issues.length ? `<div class="hint" style="color:var(--warn)">${esc(known.issues.join(' '))}</div>` : ''}</div>
        <div class="fld"><label>Why it matters here</label><textarea data-s="${i}" data-f="ctx" rows="2" ${on ? '' : 'disabled'}>${esc(x.ctx)}</textarea></div>
        <div class="fld"><label>Passage <span class="muted">(quoted exactly)</span></label><textarea data-s="${i}" data-f="text" rows="2" ${on ? '' : 'disabled'}>${esc(x.text)}</textarea></div></div>`; }).join('');
    $$('[data-s]', box).forEach(el => el.oninput = () => { data.sources[+el.dataset.s][el.dataset.f] = el.value; if (el.tagName === 'TEXTAREA') grow(el); changed(); });
    $$('[data-s][data-f=ref]', box).forEach(el => el.onchange = () => { const k = srcs.find(x => x.ref === el.value), x = data.sources[+el.dataset.s]; if (k && k.passage && !x.text) { x.text = k.passage; } drawSources(); changed(); });
    $$('[data-del]', box).forEach(b => b.onclick = () => { data.sources.splice(+b.dataset.del, 1); drawSources(); changed(); });
    $$('textarea', box).forEach(grow);
  }
  async function setThumb(patch) {
    data.thumb = { ...(data.thumb || {}), ...patch };
    if (s.live && G.me.can.place && !enOn()) { s = await tryDo(() => api(`items/${s.id}/place`, { body: { thumb: patch } }), 'Picture updated'); }
    else changed();
    drawMain(); drawPreview();
  }
  function changed() { saver.touch(); drawPreview(); }
  function drawPreview() { const pv = $('#pv', page); if (pv) pv.innerHTML = preview('card', data, lang); }
  function drawSide() {
    const side = $('#side', page);
    side.innerHTML = flowPanel(s) + `<div><div class="row" style="margin-bottom:8px"><b>As viewers see it</b><span class="spacer"></span><span class="muted mini">${esc(langNative(lang))}</span></div><div id="pv"></div></div>` + sideHistory(s);
    drawPreview();
    bindFlow(side, s, async r => { if (saver.dirty) await saver.save(); s = r; data = clone((s.work || s.live).data); drawMain(); drawSide(); });
    bindHistory(side, s, async () => { s = await api('items/' + s.id); data = clone((s.work || s.live).data); drawMain(); drawSide(); });
  }
  function bindText(m, obj, on) {
    $$('[data-k]', m).forEach(el => { el.oninput = el.onchange = () => { obj[el.dataset.k] = el.value; if (el.tagName === 'TEXTAREA') grow(el); changed(); }; });
    $$('textarea', m).forEach(grow);
  }
  drawMain(); drawSide();
}
// a list of strings (paragraphs, questions)
function listEditor(box, arr, { on, rows = 2, placeholder = '', touch, add }) {
  const draw = () => {
    box.innerHTML = arr.map((v, i) => `<div class="rep"><div class="grow"><textarea class="in" rows="${rows}" data-i="${i}" placeholder="${esc(placeholder)}" ${on ? '' : 'disabled'}>${esc(v)}</textarea></div>
      ${on ? `<div style="display:flex;flex-direction:column;gap:4px"><button class="iconbtn" data-up="${i}" title="Move up">↑</button><button class="iconbtn del" data-del="${i}" title="Remove">×</button></div>` : ''}</div>`).join('') || (on ? '' : '<p class="muted">None.</p>');
    $$('textarea', box).forEach(t => { grow(t); t.oninput = () => { arr[+t.dataset.i] = t.value; grow(t); touch(); }; });
    $$('[data-del]', box).forEach(b => b.onclick = () => { arr.splice(+b.dataset.del, 1); draw(); touch(); });
    $$('[data-up]', box).forEach(b => b.onclick = () => { const i = +b.dataset.up; if (!i) return; [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; draw(); touch(); });
  };
  if (add) add.onclick = () => { arr.push(''); draw(); touch(); const ts = $$('textarea', box); ts[ts.length - 1].focus(); };
  else if (on) { const b = document.createElement('button'); b.className = 'add'; b.textContent = '+ Add a paragraph'; b.onclick = () => { arr.push(''); draw(); touch(); const ts = $$('textarea', box); ts[ts.length - 1].focus(); }; box.after(b); }
  draw();
}
function pairsEditor(box, arr, { on, touch, add }) {
  const draw = () => {
    box.innerHTML = arr.map((p, i) => `<div class="rep"><input class="in" style="flex:1" data-i="${i}" data-j="0" value="${esc(p[0])}" placeholder="Label" ${on ? '' : 'disabled'}><input class="in" style="flex:2" data-i="${i}" data-j="1" value="${esc(p[1])}" placeholder="Value" ${on ? '' : 'disabled'}>${on ? `<button class="iconbtn del" data-del="${i}">×</button>` : ''}</div>`).join('') || (on ? '' : '<p class="muted">None.</p>');
    $$('input', box).forEach(t => t.oninput = () => { arr[+t.dataset.i][+t.dataset.j] = t.value; touch(); });
    $$('[data-del]', box).forEach(b => b.onclick = () => { arr.splice(+b.dataset.del, 1); draw(); touch(); });
  };
  if (add) add.onclick = () => { arr.push(['', '']); draw(); touch(); };
  draw();
}
function relEditor(box, list, cards, on, touch) {
  const draw = () => {
    box.innerHTML = `<div class="chips">${list.map((k, i) => `<span class="chip">${esc((cards.find(c => c.key === k) || {}).title || k)}${on ? `<button data-i="${i}" title="Remove">×</button>` : ''}</span>`).join('') || '<span class="muted">None</span>'}</div>
      ${on ? `<select class="in" style="margin-top:8px;max-width:340px"><option value="">+ Add a related card…</option>${cards.filter(c => !list.includes(c.key)).map(c => `<option value="${esc(c.key)}">${esc(c.title)}</option>`).join('')}</select>` : ''}`;
    $$('button[data-i]', box).forEach(b => b.onclick = () => { list.splice(+b.dataset.i, 1); draw(); touch(); });
    const sel = $('select', box); if (sel) sel.onchange = () => { if (sel.value) { list.push(sel.value); draw(); touch(); } };
  };
  draw();
}

/* ======================================================================
   ARTICLE EDITOR: blocks, like a simple document
   ====================================================================== */
const BLOCK_TYPES = [['p', 'Paragraph'], ['h', 'Heading'], ['quote', 'Quotation'], ['verse', 'Scripture'], ['img', 'Picture'], ['card', 'Card'], ['map', 'Map']];
async function pageArticle(id, params) {
  const [s0, cards, srcs] = await Promise.all([api('items/' + id), needCards(), cached('sources', 'sources?film=tower')]);
  let s = s0, lang = params.get('lang') || (G.me.role === 'translator' ? G.me.lang : 'en');
  const page = shell(esc(s.title), 'films', `<a href="#/films">Films</a> › <a href="#/film/tower/articles">The Tower of the Flock</a> › Articles`);
  let data = clone((s.work || s.live).data);
  const words = () => (data.body || []).map(b => ['p', 'h', 'quote'].includes(b[0]) ? String(b[1] || '') : '').join(' ').split(/\s+/).filter(Boolean).length;
  const restat = () => { data.words = words(); data.mins = Math.max(1, Math.round(data.words / 220)); };
  const saver = autosaver(s, () => (restat(), data), { onSaved: r => { s = r; drawSide(); } });
  const enOn = () => canWriteNow(s) && G.me.role !== 'translator';
  const trOn = () => canWriteNow(s) && (G.me.role !== 'translator' || G.me.lang === lang);
  page.innerHTML = `<div class="ed-wrap"><div id="main"></div><aside class="ed-side" id="side"></aside></div>`;
  $('#topx').innerHTML = `<span class="saving" id="saving"></span>`;
  const changed = () => { saver.touch(); drawPreview(); };
  function blockBody(b, i, on) {
    const [k, v, w] = b, ta = (f, val, ph, rows = 1) => `<textarea class="bx" rows="${rows}" data-b="${i}" data-f="${f}" placeholder="${esc(ph)}" ${on ? '' : 'disabled'}>${esc(val || '')}</textarea>`;
    if (k === 'p') return ta(1, v, 'Write a paragraph…', 2);
    if (k === 'h') return ta(1, v, 'Heading');
    if (k === 'quote') return ta(1, v, 'Quotation', 2) + `<input class="in" data-b="${i}" data-f="2" value="${esc(w || '')}" placeholder="Who said or wrote it" ${on ? '' : 'disabled'}>`;
    if (k === 'verse') return `<input class="in" list="refs" data-b="${i}" data-f="1" value="${esc(v || '')}" placeholder="Reference, e.g. Micah 4:8 (KJV)" ${on ? '' : 'disabled'}>` + ta(2, w, 'The passage, quoted exactly', 2);
    if (k === 'img') return `${imgField(v, 'bimg' + i, on)}<input class="in" data-b="${i}" data-f="2" value="${esc(w || '')}" placeholder="Caption" ${on ? '' : 'disabled'}>`;
    if (k === 'card') return `<select class="in" data-b="${i}" data-f="1" ${on ? '' : 'disabled'}>${cards.map(c => `<option value="${esc(c.key)}" ${c.key === v ? 'selected' : ''}>${esc(c.title)}</option>`).join('')}</select><div class="hint">Shows the card inline; viewers can open it.</div>`;
    if (k === 'map') return `<div class="muted" style="padding:10px 0">The map of the land between Jerusalem and the wilderness, drawn by the site.</div>`;
    return '';
  }
  function drawMain() {
    const m = $('#main', page);
    if (lang === 'en') {
      const on = enOn();
      m.innerHTML = langBar(lang, s) + `<div class="sect"><div class="fld"><label>Title</label><input type="text" class="big-title" id="atitle" value="${esc(data.title)}" ${on ? '' : 'disabled'}></div>
        <div class="fld"><label>Cover picture</label>${imgField(data.img, 'acover', on)}</div></div>
        <div class="sect"><div class="sh"><h4>Text</h4><span class="muted mini">${words()} words · about ${Math.max(1, Math.round(words() / 220))} min read</span></div>
          <div class="blocks">${(data.body || []).map((b, i) => `<div class="block ${b[0]}"><div class="bt">${esc((BLOCK_TYPES.find(x => x[0] === b[0]) || ['', b[0]])[1])}</div><div class="body">${blockBody(b, i, on)}</div>
            ${on ? `<div class="ops"><button class="iconbtn" data-up="${i}" title="Move up">↑</button><button class="iconbtn" data-dn="${i}" title="Move down">↓</button><button class="iconbtn del" data-del="${i}" title="Remove">×</button></div>` : ''}</div>
            ${on ? `<div class="inserter" data-after="${i}" hidden>${BLOCK_TYPES.map(([t, l]) => `<button class="btn small ghost" data-ins="${t}">+ ${l}</button>`).join('')}</div>` : ''}`).join('')}</div>
          ${on ? `<div class="row" style="margin-top:12px;padding-left:72px">${BLOCK_TYPES.map(([t, l]) => `<button class="add" data-add="${t}">+ ${l}</button>`).join('')}</div>` : ''}
          <datalist id="refs">${srcs.map(x => `<option value="${esc(x.ref)}">`).join('')}</datalist></div>
        <div class="sect"><div class="sh"><h4>Sources</h4><span class="muted mini">Every article needs at least one</span></div><div id="asrc"></div>${on ? '<button class="add" id="addas">+ Add a source</button>' : ''}</div>`;
      $('#atitle', m).oninput = e => { data.title = e.target.value; changed(); };
      const cv = $('#acover', m); if (cv) cv.onclick = async () => { const f = await pickImage(data.img); if (f) { data.img = f; changed(); drawMain(); } };
      $$('[data-b]', m).forEach(el => { el.oninput = el.onchange = () => { data.body[+el.dataset.b][+el.dataset.f] = el.value; if (el.tagName === 'TEXTAREA') grow(el); changed(); }; });
      $$('textarea', m).forEach(grow);
      (data.body || []).forEach((b, i) => { const bi = $('#bimg' + i, m); if (bi) bi.onclick = async () => { const f = await pickImage(b[1]); if (f) { b[1] = f; changed(); drawMain(); } }; });
      const mv = (i, d) => { const j = i + d; if (j < 0 || j >= data.body.length) return; [data.body[i], data.body[j]] = [data.body[j], data.body[i]]; changed(); drawMain(); };
      $$('[data-up]', m).forEach(b => b.onclick = () => mv(+b.dataset.up, -1)); $$('[data-dn]', m).forEach(b => b.onclick = () => mv(+b.dataset.dn, 1));
      $$('[data-del]', m).forEach(b => b.onclick = () => { data.body.splice(+b.dataset.del, 1); changed(); drawMain(); });
      const blank = t => t === 'card' ? ['card', (cards[0] || {}).key] : t === 'map' ? ['map', ''] : t === 'quote' || t === 'verse' || t === 'img' ? [t, '', ''] : [t, ''];
      $$('[data-add]', m).forEach(b => b.onclick = () => { data.body.push(blank(b.dataset.add)); changed(); drawMain(); const ts = $$('.blocks textarea, .blocks input', m); if (ts.length) ts[ts.length - 1].focus(); });
      $$('.block', m).forEach((el, i) => el.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); data.body.splice(i + 1, 0, ['p', '']); changed(); drawMain(); const t = $$('.block', m)[i + 1]; if (t) $('textarea', t).focus(); } }));
      listEditor($('#asrc', m), data.sources = data.sources || [], { on, rows: 1, placeholder: 'Reference', touch: changed, add: $('#addas', m) });
    } else {
      const on = trOn(), t = ((data.i18n = data.i18n || {})[lang] = data.i18n[lang] || {});
      t.body = t.body || [];
      m.innerHTML = langBar(lang, s) + `${t._ai ? `<div class="note"><span class="pill ai">AI draft</span> Drafted by ${esc(t._ai.by)}. Read it through; once you edit it, it counts as checked.</div>` : ''}
        <div class="sect"><div class="fld"><label>Title</label><div class="ref-en">${esc(data.title)}</div><input type="text" class="big-title" id="ttl" value="${esc(t.title || '')}" ${on ? '' : 'disabled'}></div></div>
        <div class="sect"><div class="sh"><h4>Text in ${esc(langName(lang))}</h4></div>
        ${(data.body || []).map((b, i) => { const y = t.body[i] || []; const k = b[0];
          if (k === 'card' || k === 'map') return `<div class="muted mini" style="margin:0 0 10px">${k === 'card' ? 'Card: ' + esc(cardTitle(b[1])) : 'Map'} (no wording to translate)</div>`;
          const f1 = k === 'img' ? null : 1, f2 = ['quote', 'verse', 'img'].includes(k) ? 2 : null;
          return `<div class="fld">${f1 ? `<div class="ref-en">${esc(b[1])}</div><textarea class="in" rows="2" data-tb="${i}" data-f="1" ${on ? '' : 'disabled'} ${k === 'verse' ? 'placeholder="Reference as written in the chosen Bible"' : ''}>${esc(y[1] || '')}</textarea>` : ''}
            ${f2 ? `<div class="ref-en" style="margin-top:6px">${esc(b[2])}</div><textarea class="in" rows="2" data-tb="${i}" data-f="2" ${on ? '' : 'disabled'} ${k === 'verse' ? `placeholder="Paste the passage from the approved ${esc(langName(lang))} Bible"` : ''}>${esc(y[2] || '')}</textarea>` : ''}</div>`; }).join('')}</div>`;
      const edited = () => { delete t._ai; changed(); };
      $('#ttl', m).oninput = e => { t.title = e.target.value; edited(); };
      $$('[data-tb]', m).forEach(el => el.oninput = () => { const i = +el.dataset.tb; t.body[i] = t.body[i] || [data.body[i][0], '', '']; t.body[i][0] = data.body[i][0]; t.body[i][+el.dataset.f] = el.value; grow(el); edited(); });
      $$('textarea', m).forEach(grow);
      const ai = $('#ai', m); if (ai) ai.onclick = () => aiDraft(s, lang, data, () => { changed(); drawMain(); });
    }
    $$('[data-l]', m).forEach(b => b.onclick = () => { lang = b.dataset.l; drawMain(); drawPreview(); });
  }
  function drawPreview() { const pv = $('#pv', page); if (pv) pv.innerHTML = preview('article', data, lang, { cards }); }
  function drawSide() {
    const side = $('#side', page);
    side.innerHTML = flowPanel(s) + `<div><div class="row" style="margin-bottom:8px"><b>As viewers see it</b></div><div id="pv"></div></div>` + sideHistory(s);
    drawPreview();
    bindFlow(side, s, async r => { if (saver.dirty) await saver.save(); s = r; data = clone((s.work || s.live).data); drawMain(); drawSide(); });
    bindHistory(side, s, async () => { s = await api('items/' + s.id); data = clone((s.work || s.live).data); drawMain(); drawSide(); });
  }
  drawMain(); drawSide();
}

/* ======================================================================
   GENERIC EDITOR (profiles, extras, group study, interface text, scenes, captions, film details)
   ====================================================================== */
async function pageItem(id) {
  await Promise.all([needCards(), needMedia()]);
  let s = await api('items/' + id);
  const written = G.meta.written.includes(s.type) || (s.type === 'setting' && /^(ui\.|tr$)/.test(s.key));
  const back = s.type === 'person' ? ['people', 'Character profiles'] : ['setting', 'group', 'backstory', 'film', 'scene'].includes(s.type) ? ['extras', 'Extras and study'] : s.type === 'caption' ? ['captions', 'Captions'] : ['timeline', 'Timeline'];
  const page = shell(esc(s.title), 'films', `<a href="#/films">Films</a> › <a href="#/film/tower/${back[0]}">${back[1]}</a>`);
  let data = clone((s.work || s.live || { data: {} }).data);
  const saver = autosaver(s, () => data, { written, onSaved: r => { s = r; drawSide(); } });
  page.innerHTML = `<div class="ed-wrap"><div id="main"></div><aside class="ed-side" id="side"></aside></div>`;
  $('#topx').innerHTML = `<span class="saving" id="saving"></span>${!written && canWriteNow(s) ? '<button class="btn primary" id="pub" disabled>Publish</button>' : ''}`;
  const pub = $('#pub'); if (pub) pub.onclick = async () => { await saver.save(); s = await api('items/' + s.id); pub.disabled = true; toast('Published. It is on the site now.'); drawSide(); };
  const changed = () => { saver.touch(); if (pub) pub.disabled = false; drawPreview(); };
  const editable = path => canWriteNow(s) && (G.me.role !== 'translator' || (s.type === 'setting' ? s.key === 'ui.' + G.me.lang : path[0] === 'i18n' ? path[1] === G.me.lang : path[0] === G.me.lang)) && !(path.length === 1 && path[0] === 'id');
  function drawMain() { const m = $('#main', page); m.innerHTML = `<div class="sect" id="frm"></div>`; $('#frm', m).appendChild(form(data, { editable, onChange: changed })); }
  function drawPreview() { const pv = $('#pv', page); if (pv) pv.innerHTML = preview(s.type, data, 'en', { cards: G.cache.cards }); }
  function drawSide() {
    const side = $('#side', page);
    side.innerHTML = flowPanel(s) + `<div><b style="display:block;margin-bottom:8px">Preview</b><div id="pv"></div></div>` + sideHistory(s);
    drawPreview();
    bindFlow(side, s, async r => { if (saver.dirty) await saver.save(); s = r; data = clone((s.work || s.live).data); drawMain(); drawSide(); });
    bindHistory(side, s, async () => { s = await api('items/' + s.id); data = clone((s.work || s.live).data); drawMain(); drawSide(); });
  }
  drawMain(); drawSide();
}
const LONG = new Set(['overview', 'desc', 'onscreen', 'ctx', 'text', 'synopsis', 'logline', 'about', 'body', 'why', 'sub', 'convo', 'en', 'es', 'hi']);
const IMGKEYS = new Set(['img', 'hero', 'poster', 'homeHero']);
const TIMEKEYS = new Set(['t', 'runtime']);
function form(data, opt) {
  const wrap = document.createElement('div'); wrap.className = 'form';
  const changed = () => opt.onChange && opt.onChange();
  const render = () => { wrap.innerHTML = ''; for (const k of Object.keys(data)) wrap.appendChild(field(data, k, [k])); };
  function field(parent, k, path) {
    const v = parent[k], el = document.createElement('div'), on = opt.editable(path);
    el.className = 'fld';
    const lab = typeof k === 'number' ? '' : `<label>${esc(label(k))}</label>`;
    if (k === 'pic' && Array.isArray(v)) {
      el.innerHTML = `${lab}${imgField(v[0], '', on)}`; const b = $('button', el); if (b) b.onclick = async () => { const f = await pickImage(v[0]); if (f) { v[0] = f; changed(); render(); } }; return el;
    }
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      el.className = 'sect'; el.style.background = '#FCFBF9'; el.innerHTML = `<div class="sh"><h4>${esc(label(k))}</h4></div>`;
      for (const kk of Object.keys(v)) el.appendChild(field(v, kk, [...path, kk]));
      return el;
    }
    if (Array.isArray(v)) {
      el.innerHTML = lab; const arr = document.createElement('div'); el.appendChild(arr);
      const drawArr = () => {
        arr.innerHTML = '';
        v.forEach((x, i) => {
          const row = document.createElement('div'); row.className = 'rep'; const g = document.createElement('div'); g.className = 'grow';
          if (Array.isArray(x)) x.forEach((_, j) => g.appendChild(field(x, j, [...path, i, j])));
          else if (x && typeof x === 'object') for (const kk of Object.keys(x)) g.appendChild(field(x, kk, [...path, i, kk]));
          else g.appendChild(field(v, i, [...path, i]));
          row.appendChild(g);
          if (on) { const del = document.createElement('button'); del.className = 'iconbtn del'; del.textContent = '×'; del.onclick = () => { v.splice(i, 1); drawArr(); changed(); }; row.appendChild(del); }
          arr.appendChild(row);
        });
        if (on) { const add = document.createElement('button'); add.className = 'add'; add.textContent = '+ Add'; add.onclick = () => { const t = v[v.length - 1]; v.push(t === undefined ? '' : blankLike(t)); drawArr(); changed(); }; arr.appendChild(add); }
      };
      drawArr(); return el;
    }
    if (IMGKEYS.has(k) && typeof v === 'string') { el.innerHTML = `${lab}${imgField(v, '', on)}`; const b = $('button', el); if (b) b.onclick = async () => { const f = await pickImage(v); if (f) { parent[k] = f; changed(); render(); } }; return el; }
    if (k === 'card' && typeof v === 'string') {
      el.innerHTML = `${lab}<select ${on ? '' : 'disabled'}>${(G.cache.cards || []).map(c => `<option value="${esc(c.key)}" ${c.key === v ? 'selected' : ''}>${esc(c.title)}</option>`).join('')}</select>`;
      $('select', el).onchange = e => { parent[k] = e.target.value; changed(); }; return el;
    }
    if (typeof v === 'boolean') { el.innerHTML = `<label class="row"><input type="checkbox" ${v ? 'checked' : ''} ${on ? '' : 'disabled'}> ${esc(label(k))}</label>`; $('input', el).onchange = e => { parent[k] = e.target.checked; changed(); }; return el; }
    if (typeof v === 'number' && TIMEKEYS.has(k)) {
      el.innerHTML = `${lab}<div class="timefield"><input type="text" value="${tc(v)}" ${on ? '' : 'disabled'}><span class="muted mini">mm:ss</span></div>`;
      $('input', el).onchange = e => { const t = parseTc(e.target.value); if (t == null) return toast('Write the time as mm:ss.', true); parent[k] = t; changed(); }; return el;
    }
    if (typeof v === 'number') { el.innerHTML = `${lab}<input type="number" step="any" value="${v}" ${on ? '' : 'disabled'}>`; $('input', el).oninput = e => { parent[k] = e.target.value === '' ? 0 : +e.target.value; changed(); }; return el; }
    const str = v == null ? '' : String(v), long = LONG.has(k) || str.length > 70 || (typeof k === 'number' && str.length > 40);
    el.innerHTML = `${lab}${long ? `<textarea rows="2" ${on ? '' : 'disabled'}>${esc(str)}</textarea>` : `<input type="text" value="${esc(str)}" ${on ? '' : 'disabled'}>`}`;
    const inp = $('input,textarea', el);
    inp.oninput = () => { parent[k] = inp.value; if (inp.tagName === 'TEXTAREA') grow(inp); changed(); }; if (inp.tagName === 'TEXTAREA') requestAnimationFrame(() => grow(inp));
    return el;
  }
  render(); return wrap;
}
const blankLike = t => Array.isArray(t) ? t.map(blankLike) : t && typeof t === 'object' ? Object.fromEntries(Object.entries(t).map(([k, v]) => [k, blankLike(v)])) : typeof t === 'number' ? 0 : typeof t === 'boolean' ? false : '';

/* ======================================================================
   HOTSPOTS on a paused frame (film data: Publish puts it live)
   ====================================================================== */
async function pageFrame(id) {
  await needCards();
  let s = await api('items/' + id), data = clone((s.work || s.live).data), sel = -1, dirty = false;
  const page = shell(`Hotspots at ${tc(data.t)}`, 'films', `<a href="#/films">Films</a> › <a href="#/film/tower/timeline?t=${data.t}">Timeline</a>`);
  const on = G.me.can.write.includes('frame');
  leaveGuard = quiet => !dirty || (quiet ? false : confirm('Your hotspot changes are not published. Leave anyway?'));
  $('#topx').innerHTML = on ? '<button class="btn primary" id="pub" disabled>Publish hotspots</button>' : '';
  const mark = () => { dirty = true; $('#pub').disabled = false; };
  $('#pub') && ($('#pub').onclick = async () => { s = await tryDo(() => api('items/' + s.id, { method: 'PUT', body: { data } }), 'Published. Viewers see the new hotspots now.'); dirty = false; $('#pub').disabled = true; });
  const draw = () => {
    page.innerHTML = `<div class="ed-wrap"><div><p class="muted" style="margin-top:0">${on ? 'Click the picture to add a hotspot. Drag a hotspot to move it. Each hotspot opens a card. Keep it to five or fewer so phones stay clear.' : 'Hotspots are set by the tech team.'}</p>
      <div class="stage ${on ? 'adding' : ''}" id="stage"><img src="${IMG(data.img)}" alt="" draggable="false">${data.points.map((p, i) => `<div class="pt ${i === sel ? 'on' : ''}" data-i="${i}" style="left:${p.x}%;top:${p.y}%"><i></i><span>${esc(cardTitle(p.card))}</span></div>`).join('')}</div>
      <p class="mini muted">Picture: <code>${esc(data.img)}</code> · paused at ${tc(data.t)}</p></div>
      <aside class="ed-side"><div class="box pad"><b>Hotspots on this frame (${data.points.length})</b>
        ${data.points.map((p, i) => `<div class="rep" style="margin-top:10px"><div class="grow"><select class="in" data-c="${i}" ${on ? '' : 'disabled'} style="${i === sel ? 'border-color:var(--gold)' : ''}">${G.cache.cards.map(c => `<option value="${esc(c.key)}" ${c.key === p.card ? 'selected' : ''}>${esc(c.title)}</option>`).join('')}</select><span class="muted mini">${p.x.toFixed(1)}% across · ${p.y.toFixed(1)}% down</span></div>${on ? `<button class="iconbtn del" data-del="${i}">×</button>` : ''}</div>`).join('') || '<p class="muted">No hotspots yet.</p>'}
        ${data.points.length > 5 ? '<p class="problems mini" style="margin-top:10px">More than five hotspots can crowd the picture on phones.</p>' : ''}</div>
        ${sideHistory(s)}</aside></div>`;
    const stage = $('#stage', page);
    if (on) {
      let drag = null;
      stage.onpointerdown = e => {
        const r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 100, y = (e.clientY - r.top) / r.height * 100, pt = e.target.closest('.pt');
        if (pt) { sel = drag = +pt.dataset.i; stage.setPointerCapture(e.pointerId); $$('.pt', stage).forEach(p => p.classList.toggle('on', +p.dataset.i === sel)); return; }
        data.points.push({ x: +x.toFixed(1), y: +y.toFixed(1), card: G.cache.cards[0].key }); sel = data.points.length - 1; mark(); draw();
      };
      stage.onpointermove = e => { if (drag === null) return; const r = stage.getBoundingClientRect(), p = data.points[drag];
        p.x = +Math.min(100, Math.max(0, (e.clientX - r.left) / r.width * 100)).toFixed(1); p.y = +Math.min(100, Math.max(0, (e.clientY - r.top) / r.height * 100)).toFixed(1);
        const el = $(`.pt[data-i="${drag}"]`, stage); el.style.left = p.x + '%'; el.style.top = p.y + '%'; mark(); };
      stage.onpointerup = () => { if (drag !== null) { drag = null; draw(); } };
    }
    $$('[data-c]', page).forEach(x => x.onchange = () => { data.points[+x.dataset.c].card = x.value; mark(); draw(); });
    $$('[data-del]', page).forEach(x => x.onclick = () => { data.points.splice(+x.dataset.del, 1); sel = -1; mark(); draw(); });
    bindHistory(page, s, async () => { s = await api('items/' + s.id); draw(); });
  };
  draw();
}
