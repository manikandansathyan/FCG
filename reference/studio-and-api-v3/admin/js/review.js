/* Studio — Review and approve. Built for Victoria: one item at a time, as viewers will see it, two buttons.
   Keyboard: A approve · C ask for a change · → next · ← previous. Grouped the way the film runs (scene by scene). */
'use strict';
async function pageReview(params) {
  const page = shell(isApprover() ? 'Review and approve' : 'Review queue', 'review');
  const [r] = await Promise.all([api('review?film=tower'), needCards()]);
  const items = r.items, state = {};          // id -> 'done' | 'asked' (this session)
  let i = Math.max(0, items.findIndex(x => x.id === +params.get('id'))), lang = 'en', asking = false;
  const me = G.me, role = me.role;
  page.style.padding = '0'; page.style.maxWidth = 'none';

  if (!items.length) {
    page.innerHTML = `<div class="done-all"><h2>Nothing is waiting for you.</h2><p class="muted">Every piece of wording ${isApprover() ? 'is approved' : 'has moved on'}. New changes will appear here.</p><p><a class="btn" href="#/films">Open the films</a></p></div>`;
    return;
  }
  const groups = [...new Set(items.map(x => x.group))];
  const nextOpen = from => { for (let k = 1; k <= items.length; k++) { const j = (from + k) % items.length; if (!state[items[j].id]) return j; } return -1; };

  function draw() {
    const s = items[i], doneN = Object.keys(state).length;
    if (doneN === items.length) {
      page.innerHTML = `<div class="done-all"><h2>All done. Thank you.</h2><p class="muted">${Object.values(state).filter(v => v === 'done').length} approved · ${Object.values(state).filter(v => v === 'asked').length} sent back with a note.</p><p><a class="btn" href="#/home">Back to home</a> <a class="btn" href="/" target="_blank">See the live site</a></p></div>`;
      return;
    }
    const canApprove = isApprover(), canPass = role === 'reviewer' && ['factcheck', 'theology'].includes(s.state);
    const changes = s.mode === 'change' && s.before;
    page.innerHTML = `<div class="rv"><nav class="rv-list">${groups.map(g => { const gi = items.filter(x => x.group === g), open = gi.filter(x => !state[x.id]);
        return `<div class="g">${esc(g)}${canApprove && open.length > 1 ? `<button class="btn small" data-ga="${esc(g)}">Approve ${open.length}</button>` : ''}</div>
        ${gi.map(x => `<a data-i="${items.indexOf(x)}" class="${x === s ? 'on' : ''}"><i class="dot ${state[x.id] || (x.mode === 'change' ? 'change' : '')}"></i><span>${esc(x.title)}</span>${x.t != null ? `<span class="tc muted" style="flex:none">${tc(x.t)}</span>` : ''}</a>`).join('')}`; }).join('')}</nav>
      <section class="rv-main">
        <div class="rv-head"><b>${doneN} of ${items.length} done</b><div class="rv-progress"><i style="width:${doneN / items.length * 100}%"></i></div>
          <div class="seg" id="lang">${LANGS().map(l => `<button data-l="${l.code}" class="${lang === l.code ? 'on' : ''}">${esc(l.native)}</button>`).join('')}</div></div>
        <div class="rv-body"><div>
          <div class="row" style="margin-bottom:10px"><span class="pill">${esc(s.typeLabel)}</span>${pill(s)}${s.mode === 'change' ? '<span class="pill approval">Changed wording</span>' : '<span class="pill unsigned">Already on the site</span>'}</div>
          ${changes ? `<div class="whatchanged"><h3 style="margin:0 0 8px">What changed</h3>${diffHTML(s.before, s.after, { skip: lang === 'en' ? ['i18n'] : [] })}</div>` : ''}
          ${preview(s.type, s.after, lang, { cards: G.cache.cards })}
        </div>
        <aside class="rv-ctx">${s.frame ? `<div class="frame" style="background-image:url(${IMG(s.frame)})">${s.t != null ? `<span class="tc">${tc(s.t)}</span>` : ''}</div>` : ''}
          <div class="box pad" style="margin-top:12px"><div class="mini muted">${esc(s.group)}</div>
          ${s.t != null ? `<p style="margin:6px 0 0">Appears <b>${tc(s.t)}</b> into the film.</p><p style="margin:8px 0 0"><a href="#/film/tower/timeline?t=${s.t}&card=${s.id}">Watch this moment →</a></p>` : ''}
          ${s.last && s.last.note ? `<div class="note mini" style="margin-top:12px"><b>${esc(s.last.name || '')}:</b> “${esc(s.last.note)}”</div>` : ''}
          <p class="mini" style="margin:12px 0 0"><a href="${editorHref(s)}">Edit the wording yourself</a></p></div>
          ${lang !== 'en' && !(s.after && s.after.i18n && s.after.i18n[lang]) && G.meta.written.includes(s.type) ? `<div class="note mini" style="margin-top:12px">No ${esc(langName(lang))} translation yet. Viewers in ${esc(langName(lang))} see the English.</div>` : ''}
        </aside></div>
        ${asking ? `<div class="box pad" style="margin-top:16px;max-width:820px"><b>What needs to change?</b><textarea class="notebox" id="why" style="margin-top:8px" placeholder="For example: please use the KJV wording for the passage, and shorten the second paragraph."></textarea>
          <div class="row" style="margin-top:10px"><button class="btn primary" id="send">Send to the writers</button><button class="btn ghost" id="cancel">Cancel</button></div></div>` : ''}
      </section></div>
      <div class="rv-bar">${canApprove ? `<button class="btn approve big" id="ok">${s.mode === 'change' ? 'Approve' : 'Approve as it is'} <kbd>A</kbd></button><button class="btn big" id="ask">Ask for a change <kbd>C</kbd></button>`
        : canPass ? `<button class="btn approve big" id="pass">${s.state === 'factcheck' ? 'Fact-check passed' : 'Theology passed'} <kbd>A</kbd></button><button class="btn big" id="ask">Send back <kbd>C</kbd></button>`
        : '<span class="muted">Only Victoria approves wording. You can read and comment.</span>'}
        <span class="spacer"></span><button class="btn ghost" id="prev">${ico('back')} Previous</button><button class="btn ghost" id="next">Skip ${ico('fwd')}</button></div>`;
    $$('[data-i]', page).forEach(a => a.onclick = () => { i = +a.dataset.i; asking = false; draw(); });
    $$('[data-l]', page).forEach(b => b.onclick = () => { lang = b.dataset.l; draw(); });
    $$('[data-ga]', page).forEach(b => b.onclick = () => approveGroup(b.dataset.ga));
    const on = (id, fn) => { const el = $('#' + id, page); if (el) el.onclick = fn; };
    on('ok', approve); on('pass', pass); on('ask', () => { asking = true; draw(); setTimeout(() => $('#why').focus(), 30); });
    on('send', sendBack); on('cancel', () => { asking = false; draw(); });
    on('prev', () => { i = (i - 1 + items.length) % items.length; asking = false; draw(); });
    on('next', () => { const n = nextOpen(i); if (n >= 0) i = n; asking = false; draw(); });
    const cur = $('.rv-list a.on', page); if (cur) cur.scrollIntoView({ block: 'nearest' });
  }
  const advanceTo = () => { asking = false; const n = nextOpen(i); if (n >= 0) i = n; refreshBadge(); draw(); };
  async function approve() { const s = items[i]; const r = await act(s, s.mode === 'change' ? 'approve' : 'signoff'); if (r) { state[s.id] = 'done'; advanceTo(); } }
  async function pass() { const s = items[i]; const r = await act(s, 'pass'); if (r) { state[s.id] = 'done'; advanceTo(); } }
  async function sendBack() {
    const s = items[i], note = $('#why').value;
    const r = await act(s, s.mode === 'change' ? 'sendback' : 'request', note); if (r) { state[s.id] = 'asked'; advanceTo(); }
  }
  async function approveGroup(g) {
    const list = items.filter(x => x.group === g && !state[x.id]);
    if (!confirm(`Approve all ${list.length} items in “${g}” as they are shown? They go live straight away.`)) return;
    let ok = 0, bad = [];
    for (const mode of ['change', 'signoff']) {
      const ids = list.filter(x => x.mode === mode).map(x => x.id); if (!ids.length) continue;
      const r = await tryDo(() => api('batch', { body: { action: mode === 'change' ? 'approve' : 'signoff', ids } }));
      r.done.forEach(id => state[id] = 'done'); ok += r.done.length; bad = bad.concat(r.failed);
    }
    dropCache(); toast(`${ok} approved${bad.length ? `. ${bad.length} need attention: ${bad[0].error}` : ''}`, !!bad.length);
    advanceTo();
  }
  const key = e => {
    if (!document.body.contains(page)) { document.removeEventListener('keydown', key); return; }
    if (e.target.closest('textarea,input,select')) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'a') { e.preventDefault(); (isApprover() ? approve : pass)(); }
    else if (k === 'c') { e.preventDefault(); asking = true; draw(); setTimeout(() => { const w = $('#why'); if (w) w.focus(); }, 30); }
    else if (e.key === 'ArrowRight') { const n = nextOpen(i); if (n >= 0) { i = n; asking = false; draw(); } }
    else if (e.key === 'ArrowLeft') { i = (i - 1 + items.length) % items.length; asking = false; draw(); }
  };
  document.addEventListener('keydown', key);
  draw();
}
