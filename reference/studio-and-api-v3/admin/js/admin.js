/* Studio — home, history, people and access. */
'use strict';
const row = s => `<li data-h="${editorHref(s)}"><div class="t"><b>${esc(s.title)}</b><span>${esc(s.typeLabel)} · ${esc(s.stateLabel)}${s.by ? ' · ' + esc(s.by) : ''}${s.updated ? ' · ' + ago(s.updated) : ''}</span></div></li>`;
const bindRows = page => $$('[data-h]', page).forEach(li => li.onclick = () => location.hash = li.dataset.h);

async function pageHome() {
  const page = shell('Home', 'home');
  const [d, films] = await Promise.all([api('dashboard'), api('films')]);
  const r = G.me.role, first = G.me.name.split(' ')[0].replace(/^Dr\.?$/, G.me.name.split(' ')[1] || '');
  let top = '';
  if (r === 'approver' || r === 'reviewer') {
    const n = badge;
    top = `<div class="hero-ask"><div class="num">${n}</div><div style="flex:1"><b style="font-size:18px">${n ? (r === 'approver' ? 'pieces of written content wait for your approval' : 'pieces wait for your check') : 'Nothing waits for you'}</b>
      <p>${r === 'approver' ? 'Card wording, articles and character profiles. One at a time, with the frame from the film beside each. Press A to approve, C to ask for a change.' : 'Check the facts and the theology, then pass each one on to Dr. Victoria Sarvadi.'}</p></div>
      ${n ? '<a class="btn primary" href="#/review">Start review</a>' : ''}</div>`;
  } else if (r === 'contributor' || r === 'translator') {
    const back = d.queue.forYou.filter(x => x.state === 'draft');
    top = `<div class="hero-ask"><div class="num">${back.length}</div><div style="flex:1"><b style="font-size:18px">${r === 'translator' ? 'drafts to translate or finish' : 'drafts open, including ones sent back to you'}</b>
      <p>${r === 'translator' ? `Open a card or article and switch to ${esc(langName(G.me.lang || 'es'))}. The English sits above each field.` : 'Open a film, choose a card or article, and write. Changes save as you type; submit when ready.'}</p></div>
      <a class="btn primary" href="#/film/tower/cards">Open the cards</a></div>`;
  } else if (r === 'tech') {
    top = `<div class="hero-ask"><div style="flex:1"><b style="font-size:18px">The film's timeline</b><p>Place cards at the right moment, set hotspots on frames, and keep the pictures named. Film data publishes straight away; written content goes to Victoria.</p></div>
      <a class="btn primary" href="#/film/tower/timeline">Open the timeline</a><a class="btn" href="#/media">Images</a></div>`;
  } else if (r === 'analyst') {
    top = `<div class="hero-ask"><div style="flex:1"><b style="font-size:18px">Read-only access</b><p>You can open every film, card and article, and see history. Nothing can be changed from this account.</p></div></div>`;
  }
  const c = d.counts;
  const tiles = [['Waiting for sign-off', (c.unsigned || 0) + (c.approval || 0), '#/review'], ['Drafts', c.draft || 0, ''], ['With reviewers', (c.factcheck || 0) + (c.theology || 0), ''], ['Live', c.live || 0, '']];
  page.innerHTML = `${top}
    <div class="tiles">${tiles.map(([l, n, h]) => `<div class="box tile" ${h && (r === 'approver' || r === 'admin' || r === 'superadmin') ? `data-go="${h}"` : ''}><b>${n}</b><span>${l}</span></div>`).join('')}</div>
    <div class="two"><div>
      <h3>Films</h3><div class="films">${films.map(f => `<a class="film box" href="#/film/${f.id}/timeline" style="display:flex;gap:14px;padding:12px;text-decoration:none;color:inherit;margin-bottom:10px">
        ${f.hero ? `<div style="width:120px;height:68px;flex:none;border-radius:6px;background:#000 url(${IMG(f.hero)}) center/cover"></div>` : ''}
        <div><b>${esc(f.title)}</b><div class="mini muted">${f.cards} cards · ${f.articles} articles${f.runtime ? ' · ' + tc(f.runtime) : ''}</div>${f.waiting ? `<div class="mini" style="color:var(--gold);margin-top:3px">${f.waiting} waiting for sign-off</div>` : ''}</div></a>`).join('')}</div>
      ${d.queue.forYou.length && r !== 'approver' && r !== 'reviewer' ? `<h3>For you</h3><ul class="list box">${d.queue.forYou.slice(0, 12).map(row).join('')}</ul>` : ''}
    </div><div>
      <h3>Recent activity</h3><ul class="list box feed">${d.recent.map(e => `<li ${e.item_id ? `data-h="#/item/${e.item_id}"` : ''}><div class="t"><b>${esc(e.name || 'System')} ${esc((typeof ACTION !== 'undefined' && ACTION[e.action]) || e.action.replace(/_/g, ' '))}</b><span style="white-space:normal">${e.title ? esc(e.title) + ' · ' : ''}${e.note ? '“' + esc(e.note) + '” · ' : ''}${ago(e.at)}</span></div></li>`).join('') || '<li class="muted">Nothing yet.</li>'}</ul>
    </div></div>`;
  $$('[data-go]', page).forEach(t => t.onclick = () => location.hash = t.dataset.go);
  bindRows(page);
}

async function pageHistory() {
  const page = shell('History', 'history');
  const ev = await api('audit');
  let who = '', what = '';
  const names = [...new Set(ev.map(e => e.name).filter(Boolean))], acts = [...new Set(ev.map(e => e.action))];
  const label = a => (typeof ACTION !== 'undefined' && ACTION[a]) || a.replace(/_/g, ' ');
  const draw = () => {
    const list = ev.filter(e => (!who || e.name === who) && (!what || e.action === what));
    page.innerHTML = `<div class="filters"><select id="w"><option value="">Everyone</option>${names.map(n => `<option ${n === who ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      <select id="a"><option value="">Every action</option>${acts.map(a => `<option value="${a}" ${a === what ? 'selected' : ''}>${esc(label(a))}</option>`).join('')}</select><span class="spacer"></span><span class="muted">${list.length} entries</span></div>
      <table class="grid"><tr><th style="width:150px">When</th><th style="width:200px">Who</th><th>What</th></tr>${list.map(e => `<tr ${e.item_id ? `data-h="#/item/${e.item_id}" style="cursor:pointer"` : ''}><td class="mini muted">${new Date(e.at.replace(' ', 'T') + (e.at.includes('Z') ? '' : 'Z')).toLocaleString()}</td>
        <td>${esc(e.name || 'System')}</td><td><b>${esc(label(e.action))}</b>${e.title ? ' · ' + esc(e.title) : ''}${e.note ? `<div class="mini muted">“${esc(e.note)}”</div>` : ''}</td></tr>`).join('')}</table>`;
    $('#w', page).onchange = e => { who = e.target.value; draw(); };
    $('#a', page).onchange = e => { what = e.target.value; draw(); };
    bindRows(page);
  };
  draw();
}

async function pageUsers() {
  const page = shell('People and access', 'users');
  const users = await api('users'), roles = G.meta.roles, sup = G.me.role === 'superadmin';
  const roleOpts = cur => Object.entries(roles).filter(([k]) => sup || k !== 'superadmin' || cur === 'superadmin').map(([k, r]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${esc(r.label)}</option>`).join('');
  page.innerHTML = `<div class="two"><div><table class="grid"><tr><th>Name</th><th>Email</th><th>Role</th><th></th></tr>${users.map(u => `<tr><td>${esc(u.name)}${u.active ? '' : ' <span class="pill">Off</span>'}</td><td class="mini">${esc(u.email)}</td>
      <td><select class="in" data-u="${u.id}" ${u.role === 'superadmin' && !sup ? 'disabled' : ''}>${roleOpts(u.role)}</select>${u.lang ? ` <span class="muted mini">${u.lang.toUpperCase()}</span>` : ''}</td>
      <td>${u.id !== G.me.id ? `<button class="btn small" data-act="${u.id}" data-on="${u.active ? 0 : 1}">${u.active ? 'Switch off' : 'Switch on'}</button>` : ''}</td></tr>`).join('')}</table></div>
    <div><div class="box pad"><h3 style="margin-top:0">Add a person</h3>
      <div class="fld"><label>Name</label><input class="in" id="nn"></div><div class="fld"><label>Email</label><input class="in" id="ne"></div>
      <div class="fld"><label>Role</label><select class="in" id="nr">${roleOpts('contributor')}</select></div>
      <div class="fld" id="nlw" hidden><label>Language</label><select class="in" id="nl">${(G.meta.langs || []).filter(l => l.code !== 'en').map(l => `<option value="${l.code}">${esc(l.name || langName(l.code))}</option>`).join('') || '<option value="es">Spanish</option><option value="hi">Hindi</option>'}</select></div>
      <div class="fld"><label>Temporary password (8 or more characters)</label><input class="in" id="np"></div><button class="btn primary" id="nadd">Add</button></div>
      <h3>What each role can do</h3><ul class="list box feed">${Object.values(roles).map(r => `<li><div class="t"><b>${esc(r.label)}</b><span style="white-space:normal">${esc(r.about)}</span></div></li>`).join('')}</ul></div></div>`;
  $('#nr', page).onchange = e => $('#nlw', page).hidden = e.target.value !== 'translator';
  $('#nadd', page).onclick = async () => { await tryDo(() => api('users', { body: { name: $('#nn').value, email: $('#ne').value, role: $('#nr').value, lang: $('#nl').value, password: $('#np').value } }), 'Added'); pageUsers(); };
  $$('[data-u]', page).forEach(s => s.onchange = async () => { await tryDo(() => api('users/' + s.dataset.u, { method: 'PUT', body: { role: s.value } }), 'Role changed'); pageUsers(); });
  $$('[data-act]', page).forEach(b => b.onclick = async () => { await tryDo(() => api('users/' + b.dataset.act, { method: 'PUT', body: { active: b.dataset.on === '1' } }), 'Updated'); pageUsers(); });
}
