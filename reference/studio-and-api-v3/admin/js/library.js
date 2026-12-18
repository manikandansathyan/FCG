/* Studio — the image library and the sources list. */
'use strict';
const KIND_LABEL = { frame: 'Film frame', still: 'Film still', poster: 'Poster', concept: 'Concept art', site: 'Site artwork' };
const readFile = f => new Promise((ok, bad) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = bad; r.readAsDataURL(f); });

async function pageMedia(params) {
  const page = shell('Images', 'media');
  let media = await api('media'); G.cache.media = media;
  const T = await api('films/tower/timeline');
  let q = params.get('q') || '', kind = '', sc = '';
  const canEdit = G.me.can.media;
  const draw = () => {
    const list = media.filter(x => (!kind || x.kind === kind) && (!sc || String(x.scene) === sc) && (!q || (x.file + ' ' + x.title + ' ' + x.caption + ' ' + x.tags.join(' ')).toLowerCase().includes(q.toLowerCase())));
    page.innerHTML = `${canEdit ? `<div class="drop" id="drop"><b>Drop pictures here</b> or <label style="color:var(--gold);cursor:pointer;text-decoration:underline">choose files<input type="file" id="fi" accept="image/jpeg,image/png,image/webp,image/heic" multiple hidden></label>
        <div class="mini" style="margin-top:6px">Each picture is named by the rule <code class="tc">FCG01_S03_0218_subject</code>: film, scene, the moment in the film, and what it shows.</div></div>` : ''}
      <div class="filters" style="margin-top:16px"><input id="q" placeholder="Search names, titles and tags" value="${esc(q)}">
        <select id="k"><option value="">Every kind</option>${Object.entries(KIND_LABEL).map(([k, l]) => `<option value="${k}" ${kind === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <select id="s"><option value="">Every scene</option>${T.scenes.map(s => `<option value="${s.n}" ${sc == s.n ? 'selected' : ''}>Scene ${s.n} · ${esc(s.title)}</option>`).join('')}</select>
        <span class="spacer"></span><span class="muted">${list.length} of ${media.length} pictures</span></div>
      <div class="mgrid">${list.map(x => `<div class="mi" data-f="${esc(x.file)}"><div class="ph" style="background-image:url(${IMG(x.file, x.rev)})">${x.t != null ? `<span class="tc">${tc(x.t)}</span>` : ''}</div>
        <div class="tx"><b>${esc(x.title || 'Untitled')}</b><code>${esc(x.file)}</code><span>${esc(KIND_LABEL[x.kind] || x.kind)}${x.scene ? ` · Scene ${x.scene}` : ''} · ${x.usedBy.length ? `used ${x.usedBy.length}×` : 'not used yet'}</span></div></div>`).join('') || '<div class="empty">No pictures match.</div>'}</div>`;
    $('#q', page).oninput = e => { q = e.target.value; const p = e.target.selectionStart; draw(); const i = $('#q', page); i.focus(); i.setSelectionRange(p, p); };
    $('#k', page).onchange = e => { kind = e.target.value; draw(); };
    $('#s', page).onchange = e => { sc = e.target.value; draw(); };
    $$('[data-f]', page).forEach(d => d.onclick = () => openImage(media.find(x => x.file === d.dataset.f)));
    if (canEdit) {
      const drop = $('#drop', page), fi = $('#fi', page);
      drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); }; drop.ondragleave = () => drop.classList.remove('over');
      drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); upload([...e.dataTransfer.files]); };
      fi.onchange = () => upload([...fi.files]);
    }
  };
  async function upload(files) {
    for (const f of files.filter(f => /^image\//.test(f.type) || /\.heic$/i.test(f.name))) {
      const data = await readFile(f), ok = await nameDialog(f, data);
      if (ok) { media = await api('media'); G.cache.media = media; draw(); }
    }
  }
  // ask where the picture comes from; the name is built from the answers
  function nameDialog(file, data) {
    return new Promise(resolve => {
      const guess = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      const box = document.createElement('div');
      box.innerHTML = `<div style="display:grid;grid-template-columns:220px 1fr;gap:18px"><div><img src="${data}" style="width:100%;border-radius:8px"><div class="mini muted" style="margin-top:6px">${esc(file.name)}</div></div><div>
        <div class="fld"><label>Where is it from?</label><select class="in" id="nk"><option value="film">The Tower of the Flock (film 1)</option><option value="concept">Concept art for a film to come</option><option value="site">Site artwork, not from a film</option></select></div>
        <div class="row" id="filmbits"><div class="fld" style="flex:2"><label>Scene</label><select class="in" id="ns"><option value="">Not one scene</option>${T.scenes.map(s => `<option value="${s.n}">Scene ${s.n} · ${esc(s.title)}</option>`).join('')}</select></div>
          <div class="fld" style="flex:1"><label>Moment in the film</label><input class="in tc" id="nt" placeholder="mm:ss"></div></div>
        <div class="fld"><label>What it shows, in a word or two</label><input class="in" id="nsub" value="${esc(guess)}"></div>
        <div class="fld"><label>Title</label><input class="in" id="ntitle" value="${esc(guess.replace(/^./, c => c.toUpperCase()))}"></div>
        <div class="fld"><label>Caption <span class="muted">(optional)</span></label><input class="in" id="ncap"></div>
        <div class="fld"><label>Tags <span class="muted">(people, places, objects, separated by commas)</span></label><input class="in" id="ntags"></div>
        <div class="fld"><label>It will be saved as</label><div class="namecode" id="nname">…</div></div>
        <div class="row"><span class="spacer"></span><button class="btn ghost" id="ncancel">Skip this picture</button><button class="btn primary" id="nsave">Add to the library</button></div></div></div>`;
      const m = modal('Name this picture', box, { onClose: () => resolve(false) });
      const val = () => { const k = $('#nk', box).value, t = parseTc($('#nt', box).value);
        if (t != null && !$('#ns', box).value) { const s = [...T.scenes].reverse().find(x => t >= x.t); if (s) $('#ns', box).value = s.n; }
        return { kind: k === 'film' ? (t != null ? 'frame' : 'still') : k, film: k === 'film' ? 'tower' : null, scene: k === 'film' && $('#ns', box).value ? +$('#ns', box).value : null, t: k === 'film' ? t : null,
          subject: $('#nsub', box).value, title: $('#ntitle', box).value, caption: $('#ncap', box).value, tags: $('#ntags', box).value.split(',').map(x => x.trim()).filter(Boolean) }; };
      let nt; const rename = () => { clearTimeout(nt); $('#filmbits', box).style.display = $('#nk', box).value === 'film' ? '' : 'none';
        nt = setTimeout(async () => { const r = await api('media/rule', { body: val() }).catch(e => ({ name: e.message })); $('#nname', box).textContent = r.name + '.jpg'; }, 200); };
      $$('input,select', box).forEach(el => el.oninput = el.onchange = rename); rename();
      $('#ncancel', box).onclick = () => m.close();
      $('#nsave', box).onclick = async () => { try { await api('media', { body: { ...val(), data } }); toast('Added to the library'); m.close(); resolve(true); } catch (e) { toast(e.message, true); } };
    });
  }
  function openImage(x) {
    const box = document.createElement('div');
    box.innerHTML = `<div style="display:grid;grid-template-columns:minmax(0,1.4fr) minmax(280px,1fr);gap:20px"><div><img src="${IMG(x.file, x.rev)}" id="big" style="width:100%;border-radius:10px;display:block">
        ${canEdit ? `<div class="row" style="margin-top:10px"><label class="btn small">Replace the picture<input type="file" id="rep" accept="image/jpeg,image/png,image/webp,image/heic" hidden></label><span class="muted mini">Keeps the name, so every card using it updates.</span></div>` : ''}</div>
      <div><div class="fld"><label>File name</label><div class="namecode">${esc(x.file)}.jpg</div><div class="hint">${esc(KIND_LABEL[x.kind] || x.kind)}${x.scene ? ` · Scene ${x.scene}${x.sceneTitle ? ' · ' + esc(x.sceneTitle) : ''}` : ''}${x.t != null ? ` · ${tc(x.t)} into the film` : ''}</div></div>
        <div class="fld"><label>Title</label><input class="in" id="mt" value="${esc(x.title)}" ${canEdit ? '' : 'disabled'}></div>
        <div class="fld"><label>Caption</label><textarea class="in" id="mc" rows="2" ${canEdit ? '' : 'disabled'}>${esc(x.caption)}</textarea></div>
        <div class="fld"><label>Tags</label><input class="in" id="mg" value="${esc(x.tags.join(', '))}" ${canEdit ? '' : 'disabled'} placeholder="people, places, objects"></div>
        ${canEdit ? '<div class="row"><span class="spacer"></span><button class="btn primary" id="msave">Save</button></div>' : ''}
        <h3>Used by</h3>${x.usedBy.length ? `<ul class="list box">${x.usedBy.map(u => `<li data-h="${editorHref(u)}"><div class="t"><b>${esc(u.title)}</b><span>${esc(u.typeLabel)}</span></div></li>`).join('')}</ul>` : '<p class="muted">Not used yet.</p>'}
        ${x.t != null ? `<p style="margin-top:12px"><a href="#/film/tower/timeline?t=${x.t}">See this moment in the timeline →</a></p>` : ''}</div></div>`;
    const m = modal(esc(x.title || x.file), box);
    $$('[data-h]', box).forEach(li => li.onclick = () => { m.close(); location.hash = li.dataset.h; });
    const sv = $('#msave', box); if (sv) sv.onclick = async () => {
      await tryDo(() => api('media/' + x.file, { method: 'PUT', body: { title: $('#mt', box).value, caption: $('#mc', box).value, tags: $('#mg', box).value.split(',').map(t => t.trim()).filter(Boolean) } }), 'Saved');
      media = await api('media'); G.cache.media = media; m.close(); draw();
    };
    const rp = $('#rep', box); if (rp) rp.onchange = async () => {
      const f = rp.files[0]; if (!f) return; if (!confirm(`Replace ${x.file}.jpg? Every card, scene and article using it will show the new picture.`)) return;
      const data = await readFile(f); const r = await tryDo(() => api('media/' + x.file, { method: 'PUT', body: { data } }), 'Picture replaced everywhere it is used'); if (!r) return;
      $('#big', box).src = IMG(x.file, r.rev); media = await api('media'); G.cache.media = media; draw();
    };
  }
  draw();
}

/* ---------- sources: one list of every reference, so each is named the same way everywhere ---------- */
async function pageSources(params) {
  const page = shell('Sources', 'sources');
  const list = await api('sources?film=tower'); G.cache.sources = list;
  let q = params.get('q') || '', onlyIssues = params.get('issues') === '1';
  const draw = () => {
    const shown = list.filter(x => (!onlyIssues || x.issues.length) && (!q || (x.ref + ' ' + x.passage).toLowerCase().includes(q.toLowerCase())));
    const kinds = [...new Set(shown.map(x => x.kind))];
    const nIssues = list.filter(x => x.issues.length).length;
    page.innerHTML = `<p class="muted" style="margin-top:0">Every reference used in the cards and articles of The Tower of the Flock. When writers type a reference, the Studio suggests these, so the same source is written the same way everywhere.</p>
      <div class="filters"><input id="q" placeholder="Search references and passages" value="${esc(q)}"><label class="row mini"><input type="checkbox" id="oi" ${onlyIssues ? 'checked' : ''}> Only ones to tidy (${nIssues})</label><span class="spacer"></span><span class="muted">${shown.length} of ${list.length}</span></div>
      ${kinds.map(k => `<h3>${esc(k)}</h3><table class="grid"><tr><th style="width:30%">Reference</th><th>Used in</th><th style="width:30%">Passage</th></tr>
        ${shown.filter(x => x.kind === k).map(x => `<tr><td><b>${esc(x.ref)}</b>${x.issues.map(i => `<div class="mini" style="color:var(--warn);margin-top:3px">${esc(i)}</div>`).join('')}</td>
          <td>${x.uses.map(u => `<a href="${editorHref(u)}">${esc(u.title)}</a>`).join(', ')}</td><td class="mini muted">${esc((x.passage || '').slice(0, 160))}${(x.passage || '').length > 160 ? '…' : ''}</td></tr>`).join('')}</table>`).join('') || '<div class="empty">Nothing matches.</div>'}`;
    $('#q', page).oninput = e => { q = e.target.value; const p = e.target.selectionStart; draw(); const i = $('#q', page); i.focus(); i.setSelectionRange(p, p); };
    $('#oi', page).onchange = e => { onlyIssues = e.target.checked; draw(); };
  };
  draw();
}
