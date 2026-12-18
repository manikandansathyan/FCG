/* Studio — films and the film workspace: timeline, cards, articles, character profiles, captions, languages. */
'use strict';
async function pageFilms() {
  const page = shell('Films', 'films');
  const films = await api('films');
  page.innerHTML = `<p class="muted" style="margin-top:0">Choose a film to work on its cards, articles, timeline and translations.</p><div class="films">
    ${films.map(f => `<a class="film" href="#/film/${f.id}"><div class="ph" style="background-image:url(${IMG(f.hero)})"></div><div class="tx"><div class="mini muted">Film ${f.sort} · ${tc(f.runtime)}</div><h2>${esc(f.title)}</h2>
      <p class="muted" style="margin:4px 0 10px">${esc(f.logline || '')}</p><div class="row mini"><span>${f.cards} cards</span><span>· ${f.articles} articles</span><span>· ${f.frames} hotspot frames</span>${f.waiting ? `<span class="spacer"></span><span class="pill unsigned">${f.waiting} waiting for approval</span>` : ''}</div></div></a>`).join('')}
    <div class="film soon"><div class="ph" style="background-image:url(${IMG('CONCEPT_tower')})"></div><div class="tx"><div class="mini muted">Film 2</div><h2>Coming soon</h2><p class="muted" style="margin:4px 0 0">New films appear here when the film team adds them.</p></div></div></div>`;
}

const FILM_TABS = [['timeline', 'Timeline'], ['cards', 'Cards'], ['articles', 'Articles'], ['people', 'Character profiles'], ['extras', 'Extras and study'], ['captions', 'Captions'], ['languages', 'Languages']];
async function pageFilm(id, tab, params) {
  const films = await cached('films', 'films'), f = films.find(x => x.id === id); if (!f) throw new Error('No such film.');
  const page = shell(esc(f.title), 'films', `<a href="#/films">Films</a> › ${esc(f.title)}`);
  const tabs = `<div class="tabs">${FILM_TABS.map(([k, l]) => `<a class="tab ${tab === k ? 'on' : ''}" href="#/film/${id}/${k}">${l}</a>`).join('')}</div>`;
  page.innerHTML = tabs + '<div id="ft"><div class="empty">Loading…</div></div>';
  const box = $('#ft', page);
  if (tab === 'timeline') return filmTimeline(box, id, params);
  if (tab === 'cards') return filmCards(box, id, params);
  if (tab === 'articles') return filmList(box, id, 'article', 'New article');
  if (tab === 'people') return filmList(box, id, 'person', 'New character profile');
  if (tab === 'extras') return filmExtras(box, id);
  if (tab === 'captions') return filmCaptions(box, id);
  if (tab === 'languages') return filmLanguages(box, id);
}

/* ---------- timeline ---------- */
let filmHls = null;
window.stopPlayer = () => { if (filmHls) { filmHls.destroy(); filmHls = null; } };
async function filmTimeline(box, id, params) {
  const T = await api(`films/${id}/timeline`), R = T.film.runtime || 1;
  let zoom = 2, sel = params.get('card') ? { kind: 'card', id: +params.get('card') } : null, dragging = null;
  const canPlace = G.me.can.place;
  box.innerHTML = `<div class="tl-top"><div><div class="player" id="pl"><video id="vid" playsinline preload="metadata"></video><div class="pts" id="pts"></div></div>
      <div class="transport"><button class="btn small" id="pp">${ico('play')}</button><button class="btn small" data-j="-5">−5 s</button><button class="btn small" data-j="5">+5 s</button>
        <span class="now" id="now">00:00</span><span class="muted mini">of ${tc(R)}</span><span class="spacer"></span>
        <label class="mini muted">Go to <input class="in tc" id="goto" placeholder="mm:ss" style="width:84px;padding:5px 8px;display:inline-block"></label></div></div>
    <div class="side-panel" id="sp"></div></div>
    <div class="tl"><div class="tl-tools"><b>Timeline</b><span class="muted mini">Click anywhere to jump there. ${canPlace ? 'Drag a gold card marker to move when the card appears.' : 'Card times are set by the tech team.'}</span><span class="spacer"></span>
      <div class="legend"><span><i style="background:var(--gold)"></i>Card</span><span><i style="background:#D9B56A"></i>Waiting for sign-off</span><span><i style="background:var(--warn)"></i>Changed, in review</span><span><i style="background:var(--blue);border-radius:2px"></i>Frame with hotspots</span></div>
      <div class="seg" id="zoom">${[1, 2, 4, 8].map(z => `<button data-z="${z}" class="${z === zoom ? 'on' : ''}">${z}×</button>`).join('')}</div></div>
      <div class="tl-wrap"><div class="tl-names"><div class="scenes">Scenes</div><div>Cards</div><div>Hotspots</div><div>Captions</div></div>
      <div class="tl-scroll" id="tls"><div class="tl-inner" id="tli"></div></div></div></div>`;
  const vid = $('#vid', box), tli = $('#tli', box), tls = $('#tls', box);
  // video
  window.stopPlayer();
  if (window.Hls && Hls.isSupported()) { filmHls = new Hls({ maxBufferLength: 20 }); filmHls.loadSource(T.film.stream); filmHls.attachMedia(vid); }
  else vid.src = T.film.stream;
  const at = +(params.get('t') || 0); if (at) vid.addEventListener('loadedmetadata', () => vid.currentTime = at, { once: true });
  const X = t => (t / R * 100) + '%';
  const markClass = c => `mk card drag-${canPlace} ${c.state === 'unsigned' ? 'unsigned' : ['draft', 'factcheck', 'theology', 'approval'].includes(c.state) ? 'changed' : ''}`;
  function drawLanes() {
    const step = zoom >= 4 ? 30 : zoom >= 2 ? 60 : 120;
    tli.style.width = (zoom * 100) + '%';
    tli.innerHTML = `<div class="ruler" id="rul">${Array.from({ length: Math.floor(R / step) + 1 }, (_, k) => k * step).map(t => `<b style="left:${X(t)}"></b><i style="left:${X(t)}">${tc(t)}</i>`).join('')}</div>
      <div class="lane scenes">${T.scenes.map((s, k) => `<div class="blk ${k % 2 ? 'alt' : ''}" data-scene="${k}" style="left:${X(s.t)};width:calc(${X(s.end - s.t)} - 2px)" title="${esc(s.title)} · ${tc(s.t)}–${tc(s.end)}">${s.n}. ${esc(s.title)}</div>`).join('')}</div>
      <div class="lane" id="lcards">${T.cards.map(c => `<div class="${markClass(c)} ${sel && sel.kind === 'card' && sel.id === c.id ? 'on' : ''} ${canPlace ? 'drag' : ''}" data-card="${c.id}" style="left:${X(c.t)}" title="${esc(c.title)} · ${tc(c.t)}"></div>`).join('')}</div>
      <div class="lane">${T.frames.map(f => `<div class="mk frame ${sel && sel.kind === 'frame' && sel.id === f.id ? 'on' : ''}" data-frame="${f.id}" style="left:${X(f.t)}" title="Frame at ${tc(f.t)} · ${f.points.length} hotspots"></div>`).join('')}</div>
      <div class="lane">${T.captions.map(c => `<div class="cap" data-cap="${c.t}" style="left:${X(c.t)};width:${X(c.d || 2)}" title="${tc(c.t)} ${esc(c.en)}"></div>`).join('')}</div>
      <div class="playhead" id="ph" style="left:${X(vid.currentTime || at)}"></div>`;
    // jump on click
    tli.onpointerdown = e => {
      const mk = e.target.closest('[data-card]');
      if (mk && canPlace) { dragging = { id: +mk.dataset.card, el: mk, moved: false, x0: e.clientX }; tli.setPointerCapture(e.pointerId); return; }
      if (mk) return select({ kind: 'card', id: +mk.dataset.card });
      const fr = e.target.closest('[data-frame]'); if (fr) return select({ kind: 'frame', id: +fr.dataset.frame });
      const sc = e.target.closest('[data-scene]'); const r = tli.getBoundingClientRect();
      seek(sc ? T.scenes[+sc.dataset.scene].t : (e.clientX - r.left) / r.width * R);
    };
    tli.onpointermove = e => { if (!dragging) return; if (Math.abs(e.clientX - dragging.x0) > 3) dragging.moved = true; if (!dragging.moved) return;
      const r = tli.getBoundingClientRect(), t = Math.max(0, Math.min(R, (e.clientX - r.left) / r.width * R));
      dragging.el.style.left = X(t); dragging.t = t; dragging.el.title = tc(t); $('#now', box).textContent = tc(t); };
    tli.onpointerup = async () => { if (!dragging) return; const d = dragging; dragging = null;
      if (!d.moved) return select({ kind: 'card', id: d.id });
      await placeCard(d.id, Math.round(d.t)); };
  }
  async function placeCard(cardId, t) {
    const c = T.cards.find(x => x.id === cardId);
    await tryDo(() => api(`items/${cardId}/place`, { body: { t } }), `“${c.title}” now appears at ${tc(t)}`);
    c.t = t; T.cards.sort((a, b) => a.t - b.t); dropCache('cards'); sel = { kind: 'card', id: cardId }; drawLanes(); drawSide();
  }
  function seek(t) { vid.currentTime = Math.max(0, Math.min(R, t)); tick(); drawSide(); }
  function select(x) {
    sel = x; const o = x.kind === 'card' ? T.cards.find(c => c.id === x.id) : T.frames.find(f => f.id === x.id);
    if (o) seek(o.t);
    $$('.mk', tli).forEach(m => m.classList.toggle('on', (x.kind === 'card' && +m.dataset.card === x.id) || (x.kind === 'frame' && +m.dataset.frame === x.id)));
    const m = $('.mk.on', tli); if (m) m.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    drawSide();
  }
  // side panel: what is on screen now, or the selected card / frame
  function drawSide() {
    const sp = $('#sp', box), now = vid.currentTime || 0;
    const scene = [...T.scenes].reverse().find(s => now >= s.t);
    const recent = T.cards.filter(c => c.t <= now + 0.5).slice(-4).reverse();
    let html = `<div class="box pad"><div class="mini muted">At ${tc(now)}</div><b style="font-size:16px">${scene ? `Scene ${scene.n} · ${esc(scene.title)}` : 'Opening'}</b>${scene ? `<div class="mini muted">${esc(scene.place || '')}${scene.time ? ' · ' + esc(scene.time) : ''}</div>` : ''}</div>`;
    if (sel && sel.kind === 'card') {
      const c = T.cards.find(x => x.id === sel.id);
      if (c) html += `<div class="box" style="margin-top:12px;overflow:hidden"><div style="aspect-ratio:16/8;background:#ddd url(${IMG(c.thumb && c.thumb.img)}) center/cover"></div><div class="pad">
        <div class="row"><span class="mini muted">${esc(c.kind || 'Card')}</span><span class="spacer"></span>${pill(c)}</div><h2 style="margin:4px 0 2px">${esc(c.title)}</h2><div class="muted">${esc(c.sub || '')}</div>
        <div class="fld" style="margin-top:14px"><label>Appears at</label><div class="timefield"><input class="in" id="ct" value="${tc(c.t)}" ${canPlace ? '' : 'disabled'}>${canPlace ? '<button class="btn small" id="setnow">Set to the current moment</button>' : ''}</div>
          <div class="hint">${canPlace ? 'Timing is placement, not wording: it changes at once and is logged.' : 'The tech team sets when cards appear.'}</div></div>
        <div class="row" style="margin-top:12px"><a class="btn primary" href="#/card/${c.id}">${G.me.can.write.includes('card') ? 'Edit wording' : 'Open the card'}</a><button class="btn" id="seekc">Play from here</button></div></div></div>`;
    } else if (sel && sel.kind === 'frame') {
      const f = T.frames.find(x => x.id === sel.id);
      if (f) html += `<div class="box pad" style="margin-top:12px"><div class="mini muted">Paused frame at ${tc(f.t)}</div><b>${f.points.length} hotspot${f.points.length === 1 ? '' : 's'}</b>
        <div style="margin-top:10px">${preview('frame', f)}</div><div class="row" style="margin-top:12px"><a class="btn primary" href="#/frame/${f.id}">${G.me.can.write.includes('frame') ? 'Edit hotspots' : 'Open'}</a></div></div>`;
    } else {
      html += `<div class="box" style="margin-top:12px"><div class="pad" style="padding-bottom:6px"><b>Cards that have appeared</b></div><ul class="list">${recent.map(c => `<li data-pick="${c.id}"><span class="ph" style="background-image:url(${IMG(c.thumb && c.thumb.img)})"></span><div class="t"><b>${esc(c.title)}</b><span class="tc">${tc(c.t)}</span></div></li>`).join('') || '<li class="empty">No card yet at this point.</li>'}</ul></div>`;
    }
    sp.innerHTML = html;
    $$('[data-pick]', sp).forEach(li => li.onclick = () => select({ kind: 'card', id: +li.dataset.pick }));
    const sn = $('#setnow', sp); if (sn) sn.onclick = () => placeCard(sel.id, Math.round(vid.currentTime));
    const ct = $('#ct', sp); if (ct && canPlace) ct.onchange = () => { const t = parseTc(ct.value); if (t == null || t > R) return toast('Write the time as mm:ss, for example 02:18.', true); placeCard(sel.id, t); };
    const sk = $('#seekc', sp); if (sk) sk.onclick = () => { vid.play(); };
  }
  // hotspots appear on the paused picture, as viewers will see them
  function drawPoints() {
    const pts = $('#pts', box); if (!vid.paused) { pts.innerHTML = ''; return; }
    const f = T.frames.find(x => Math.abs(x.t - vid.currentTime) < 1.2);
    pts.innerHTML = f ? f.points.map(p => `<div class="pt" style="left:${p.x}%;top:${p.y}%" title="${esc(cardTitle(p.card))}"></div>`).join('') : '';
  }
  let lastSide = -1;
  function tick() {
    const t = vid.currentTime || 0; $('#now', box).textContent = tc(t);
    const ph = $('#ph', box); if (ph) ph.style.left = X(t);
    if (Math.floor(t) !== lastSide && (!sel)) { lastSide = Math.floor(t); drawSide(); }
    drawPoints();
  }
  vid.addEventListener('timeupdate', tick); vid.addEventListener('seeked', tick); vid.addEventListener('pause', () => { $('#pp', box).innerHTML = ico('play'); drawPoints(); }); vid.addEventListener('play', () => { $('#pp', box).innerHTML = ico('pause'); sel = null; drawSide(); drawPoints(); });
  $('#pp', box).onclick = () => vid.paused ? vid.play() : vid.pause();
  $$('[data-j]', box).forEach(b => b.onclick = () => seek(vid.currentTime + +b.dataset.j));
  $('#goto', box).onchange = e => { const t = parseTc(e.target.value); if (t != null) seek(t); e.target.value = ''; };
  $$('[data-z]', box).forEach(b => b.onclick = () => { zoom = +b.dataset.z; $$('[data-z]', box).forEach(x => x.classList.toggle('on', x === b)); drawLanes(); });
  drawLanes(); drawSide();
  if (sel) setTimeout(() => select(sel), 300);
}

/* ---------- cards, grouped by scene ---------- */
async function filmCards(box, id, params) {
  const T = await api(`films/${id}/timeline`);
  let q = params.get('q') || '', st = params.get('state') || '';
  const canNew = G.me.can.write.includes('card') && G.me.role !== 'translator';
  const draw = () => {
    const match = c => (!q || (c.title + ' ' + (c.sub || '') + ' ' + c.key).toLowerCase().includes(q.toLowerCase())) && (!st || c.state === st || (st === 'review' && ['factcheck', 'theology', 'approval'].includes(c.state)));
    const groups = T.scenes.map(s => ({ s, cards: T.cards.filter(c => c.t >= s.t && c.t < s.end && match(c)) }));
    const before = T.cards.filter(c => c.t < (T.scenes[0] || { t: 0 }).t && match(c));
    box.innerHTML = `<div class="filters"><input id="q" placeholder="Search cards" value="${esc(q)}"><select id="st"><option value="">Any status</option>${[['unsigned', 'Waiting for sign-off'], ['draft', 'Drafts'], ['review', 'In review'], ['live', 'Live and approved']].map(([v, l]) => `<option value="${v}" ${st === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <span class="spacer"></span><span class="muted">${T.cards.filter(match).length} of ${T.cards.length} cards</span>${canNew ? '<button class="btn primary" id="new">New card</button>' : ''}</div>
      ${before.length ? `<div class="scene-h"><b>Before the first scene</b></div><div class="cgrid">${before.map(cardTile).join('')}</div>` : ''}
      ${groups.filter(g => g.cards.length).map(g => `<div class="scene-h"><b>Scene ${g.s.n} · ${esc(g.s.title)}</b><span class="tc muted">${tc(g.s.t)}–${tc(g.s.end)}</span></div><div class="cgrid">${g.cards.map(cardTile).join('')}</div>`).join('') || '<div class="empty">No cards match.</div>'}`;
    let qt; $('#q', box).oninput = e => { clearTimeout(qt); qt = setTimeout(() => { q = e.target.value; draw(); const i = $('#q', box); i.focus(); i.setSelectionRange(q.length, q.length); }, 250); };
    $('#st', box).onchange = e => { st = e.target.value; draw(); };
    const nb = $('#new', box); if (nb) nb.onclick = () => newItem('card', id);
  };
  const cardTile = c => `<a class="cg" href="#/card/${c.id}"><div class="ph" style="background-image:url(${IMG(c.thumb && c.thumb.img)});background-size:${esc((c.thumb && c.thumb.z) || 'cover')};background-position:${esc((c.thumb && c.thumb.pos) || 'center')}"><span class="tc">${tc(c.t)}</span></div><div class="tx"><b>${esc(c.title)}</b><span>${esc(c.kind || '')}${c.sub ? ' · ' + esc(c.sub) : ''}</span><div style="margin-top:6px">${pill(c)}</div></div></a>`;
  draw();
}

/* ---------- simple lists: articles, character profiles ---------- */
async function filmList(box, id, type, newLabel) {
  const list = await api(`items?film=${id}&type=${type}`);
  const canNew = G.me.can.write.includes(type) && G.me.role !== 'translator';
  const href = s => type === 'article' ? `#/article/${s.id}` : `#/item/${s.id}`;
  box.innerHTML = `<div class="filters"><span class="muted">${list.length} ${type === 'article' ? 'articles' : 'profiles'}</span><span class="spacer"></span>${canNew ? `<button class="btn primary" id="new">${newLabel}</button>` : ''}</div>
    <div class="box"><ul class="list">${list.map(s => `<li data-h="${href(s)}"><div class="t"><b>${esc(s.title)}</b><span>${s.updated ? 'Changed ' + ago(s.updated) : ''}${s.by && s.by !== 'Imported' ? ' by ' + esc(s.by) : ''}</span></div>${pill(s)}</li>`).join('') || '<li class="empty">None yet.</li>'}</ul></div>`;
  $$('[data-h]', box).forEach(li => li.onclick = () => location.hash = li.dataset.h);
  const nb = $('#new', box); if (nb) nb.onclick = () => newItem(type, id);
}
async function filmExtras(box, id) {
  const [ex, gr, fi, sc] = await Promise.all(['backstory', 'group', 'film', 'scene'].map(t => api(`items?film=${id}&type=${t}`)));
  const row = s => `<li data-h="#/item/${s.id}"><div class="t"><b>${esc(s.title)}</b><span>${esc(s.typeLabel)}</span></div>${pill(s)}</li>`;
  box.innerHTML = `<div class="two"><div><h3 style="margin-top:0">Written by the team (approved by Victoria)</h3><div class="box"><ul class="list">${[...ex, ...gr].map(row).join('')}</ul></div></div>
    <div><h3 style="margin-top:0">Film data (kept by the tech team)</h3><div class="box"><ul class="list">${[...fi, ...sc].map(row).join('')}</ul></div>
    <p class="muted mini">The film, its scenes and dialogue are approved separately. Corrections here publish straight away and stay in the history.</p></div></div>`;
  $$('[data-h]', box).forEach(li => li.onclick = () => location.hash = li.dataset.h);
}

/* ---------- captions (the film's dialogue: approved with the film) ---------- */
async function filmCaptions(box, id) {
  const T = await api(`films/${id}/timeline`), langs = LANGS().map(l => l.code);
  const has = langs.filter(L => T.captions.some(c => c[L]));
  box.innerHTML = `<p class="note">Captions are the film’s dialogue, approved with the film. They are shown here for reference${G.me.can.write.includes('caption') ? '; the tech team can correct a typo (it publishes straight away)' : ''}.</p>
    <table class="grid"><tr><th style="width:90px">Time</th>${has.map(L => `<th>${esc(langName(L))}</th>`).join('')}</tr>
    ${T.captions.map(c => `<tr class="${G.me.can.write.includes('caption') ? 'click' : ''}" data-id="${c.id}"><td class="tc"><a href="#/film/${id}/timeline?t=${c.t}">${tc(c.t)}</a></td>${has.map(L => `<td>${esc(c[L] || '')}</td>`).join('')}</tr>`).join('')}</table>`;
  if (G.me.can.write.includes('caption')) $$('tr.click', box).forEach(tr => tr.onclick = e => { if (!e.target.closest('a')) location.hash = '#/item/' + tr.dataset.id; });
}

/* ---------- languages: what is translated, and AI drafts for the rest ---------- */
async function filmLanguages(box, id) {
  const types = ['card', 'article', 'backstory', 'person'];
  const lists = await Promise.all(types.map(t => api(`items?film=${id}&type=${t}&full=1`)));
  const langs = LANGS().filter(l => l.code !== 'en');
  const me = G.me, myLangs = me.role === 'translator' ? langs.filter(l => l.code === me.lang) : langs;
  const statusOf = (type, s, L) => {
    const d = s.data || {}, t = (d.i18n || {})[L];
    if (!t) return ['', 'Not started'];
    const { missing } = loc(type, d, L);
    if (t._ai) return ['ai', 'AI draft, not yet checked'];
    return missing.size ? ['part', 'Partly translated'] : ['ok', 'Translated'];
  };
  const rows = types.flatMap((t, k) => lists[k].map(s => ({ t, s })));
  const tr = G.meta.translate;
  box.innerHTML = `<div class="langbar"><div class="legend"><span><i class="st" style="background:var(--ok)"></i>Translated</span><span><i style="background:#8C6CD6"></i>AI draft, not yet checked</span><span><i style="background:#D9A441"></i>Partly translated</span><span><i style="background:var(--line2)"></i>Not started</span></div>
      <span class="spacer"></span><span class="muted mini">AI drafts by ${esc(tr.provider)} · ${tr.configured ? 'ready' : 'not set up yet'}</span></div>
    ${tr.configured ? '' : `<div class="note">AI translation is not set up on this Mac yet. ${esc(tr.howTo)}</div>`}
    <div class="box pad" style="margin-bottom:14px"><b>Scripture passages are never machine translated.</b> <span class="muted">The AI leaves each passage empty and marks it; paste it from the Bible version Victoria’s team has chosen for that language. Every translation then goes through fact-check, theology and Victoria like any other wording.</span></div>
    <table class="grid cov"><tr><th>Wording</th><th>Kind</th>${myLangs.map(l => `<th class="c">${esc(l.native)}</th>`).join('')}</tr>
    ${rows.map(({ t, s }) => `<tr><td><a href="${editorHref(s)}">${esc(s.title)}</a></td><td class="muted mini">${esc(s.typeLabel)}</td>${myLangs.map(l => { const [c, tl] = statusOf(t, s, l.code); return `<td class="c"><a href="${editorHref(s)}?lang=${l.code}" title="${tl}"><span class="st ${c}"></span></a></td>`; }).join('')}</tr>`).join('')}</table>`;
}

/* ---------- new item ---------- */
const BLANK = {
  card: () => ({ id: '', t: 0, kind: 'Object', title: '', sub: '', thumb: { img: '', z: 'cover', pos: 'center' }, overview: [''], onscreen: '', sources: [{ ref: '', ctx: '', text: '' }], details: [], ask: [], rel: [] }),
  article: () => ({ title: '', img: '', sources: [''], body: [['p', '']], words: 0, mins: 1 }),
  person: () => ({ id: '', name: '', role: '', composite: true, profile: { pic: ['', 'cover', 'center'], about: [''] } }),
  backstory: () => ({ title: '', kind: '', dur: '', img: '', desc: '' }),
  scene: () => ({ t: 0, title: '', img: '', pos: '50% 50%', place: '', time: '', desc: '', cards: [] }),
  caption: () => ({ t: 0, d: 3, en: '' }),
  frame: () => ({ t: 0, img: '', points: [] }),
};
async function newItem(type, film = 'tower') {
  const name = prompt(`A short name for the new ${typeName(type).toLowerCase()} (for example “oil lamp”). It becomes its id and cannot change later.`);
  if (!name) return;
  const key = name.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const data = BLANK[type] ? BLANK[type]() : {}; if ('id' in data) data.id = key; if ('title' in data) data.title = name.replace(/^./, c => c.toUpperCase()); if ('name' in data) data.name = name;
  const r = await tryDo(() => api('items', { body: { type, key, film, data } }), 'Draft created');
  dropCache(); location.hash = editorHref(r);
}
