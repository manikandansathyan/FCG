// End-to-end test of roles and the approval cycle, through the API, using the one-click demo sign-in.
// Usage: node tools/flowtest.js [port]      Run it on a fresh seed: it edits content (Reset Demo Content.command restores it).
'use strict';
const B = `http://localhost:${process.argv[2] || 8830}`;
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  · ' + extra : ''}`); };

async function as(role, name) {
  const users = (await (await fetch(B + '/api/demo')).json()).users;
  const u = users.find(x => x.role === role && (!name || x.name.includes(name)));
  const r = await fetch(B + '/api/demo/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: u.id }) });
  const cookie = (r.headers.get('set-cookie') || '').split(';')[0];
  const call = async (path, { method = 'GET', body } = {}) => {
    const res = await fetch(B + '/api/' + path, { method: body && method === 'GET' ? 'POST' : method, headers: { Cookie: cookie, 'Content-Type': 'application/json', Origin: B }, body: body ? JSON.stringify(body) : undefined });
    const j = await res.json().catch(() => ({})); return { status: res.status, ...j, _list: Array.isArray(j) ? j : null };
  };
  return call;
}

(async () => {
  const writer = await as('contributor'), fact = await as('reviewer', 'Fact'), theo = await as('reviewer', 'Theolog'), vic = await as('approver');
  const tech = await as('tech'), es = await as('translator', 'Spanish'), analyst = await as('analyst');
  const cards = (await writer('items?film=tower&type=card'))._list, lamp = cards.find(x => x.key === 'lamp');
  const base = (await writer('items/' + lamp.id)).live.data;

  // written content goes through review
  const edit = { ...base, sub: 'Light before the sun comes up, test edit' };
  ok('writer saves a draft', (await writer('items/' + lamp.id, { method: 'PUT', body: { data: edit } })).state === 'draft');
  ok('analyst cannot edit', (await analyst('items/' + lamp.id, { method: 'PUT', body: { data: edit } })).status === 403);
  ok('tech cannot edit card wording', (await tech('items/' + lamp.id, { method: 'PUT', body: { data: edit } })).status === 403);
  ok('writer cannot move the card in time', (await writer('items/' + lamp.id, { method: 'PUT', body: { data: { ...edit, t: 5 } } })).work.data.t === base.t);
  ok('writer submits', (await writer('items/' + lamp.id + '/submit', { method: 'POST', body: {} })).state === 'factcheck');
  ok('writer cannot approve', (await writer('items/' + lamp.id + '/approve', { method: 'POST', body: {} })).status === 403);
  ok('fact-check passes', (await fact('items/' + lamp.id + '/pass', { method: 'POST', body: { note: 'Sources checked' } })).state === 'theology');
  ok('theology passes', (await theo('items/' + lamp.id + '/pass', { method: 'POST', body: {} })).state === 'approval');
  ok('site still shows the old wording', !(await (await fetch(B + '/api/bundle.js')).text()).includes('test edit'));
  ok('Victoria approves', (await vic('items/' + lamp.id + '/approve', { method: 'POST', body: { note: 'Good' } })).state === 'live');
  ok('site shows the new wording', (await (await fetch(B + '/api/bundle.js')).text()).includes('test edit'));

  // Victoria signs off live content as it is, or asks for a change
  const rv = await vic('review');
  const two = rv.items.filter(x => x.mode === 'signoff').slice(0, 2);
  ok('review list has items grouped by scene', rv.items.length > 30 && !!rv.items[0].group, `${rv.items.length} items`);
  ok('Victoria approves as it is', (await vic('items/' + two[0].id + '/signoff', { method: 'POST', body: {} })).signed === true);
  const req = await vic('items/' + two[1].id + '/request', { method: 'POST', body: { note: 'Please shorten the second paragraph' } });
  ok('Victoria asks for a change: a draft opens for the writer', req.state === 'draft', req.error || '');

  // film data publishes straight away; placement belongs to tech
  const caps = (await tech('items?film=tower&type=caption'))._list, cap = await tech('items/' + caps[0].id);
  ok('writer cannot edit captions (film data)', (await writer('items/' + cap.id, { method: 'PUT', body: { data: cap.live.data } })).status === 403);
  ok('tech edits a caption: live at once', (await tech('items/' + cap.id, { method: 'PUT', body: { data: { ...cap.live.data } } })).state === 'live');
  const moved = await tech('items/' + lamp.id + '/place', { method: 'POST', body: { t: base.t + 1 } });
  ok('tech moves a card in time without review', moved.live && moved.live.data.t === base.t + 1, moved.error || '');
  ok('writer cannot place', (await writer('items/' + lamp.id + '/place', { method: 'POST', body: { t: 10 } })).status === 403);
  await tech('items/' + lamp.id + '/place', { method: 'POST', body: { t: base.t } });

  // translators change only their language
  const cur = (await es('items/' + lamp.id)).live.data;
  ok('Spanish translator cannot change English', (await es('items/' + lamp.id, { method: 'PUT', body: { data: { ...cur, sub: 'changed' } } })).status === 403);
  const withEs = { ...cur, i18n: { ...(cur.i18n || {}), es: { ...((cur.i18n || {}).es || {}), sub: 'Luz antes del alba' } } };
  ok('Spanish translator edits Spanish', (await es('items/' + lamp.id, { method: 'PUT', body: { data: withEs } })).state === 'draft');
  const withHi = { ...withEs, i18n: { ...withEs.i18n, hi: { title: 'x' } } };
  ok('Spanish translator cannot touch Hindi', (await es('items/' + lamp.id, { method: 'PUT', body: { data: withHi } })).status === 403);
  await es('items/' + lamp.id + '/withdraw', { method: 'POST', body: {} });

  // rules and safety
  const nosrc = await writer('items/' + lamp.id, { method: 'PUT', body: { data: { ...cur, sources: [] } } });
  ok('a card with no source cannot be submitted', (await writer('items/' + lamp.id + '/submit', { method: 'POST', body: {} })).status === 400, nosrc.state);
  await writer('items/' + lamp.id + '/withdraw', { method: 'POST', body: {} });
  const xs = await fetch(B + '/api/items/' + lamp.id + '/submit', { method: 'POST', headers: { Origin: 'http://evil.example', 'Content-Type': 'application/json' }, body: '{}' });
  ok('cross-site post refused', xs.status === 403 || xs.status === 401);
  ok('no sign-in, no content', (await fetch(B + '/api/items')).status === 401);
  ok('media naming rule', (await tech('media/rule', { method: 'POST', body: { kind: 'frame', film: 'tower', scene: 3, t: 218, subject: 'Shepherd boy' } })).name === 'FCG01_S03_0338_shepherd-boy');
  ok('translation without a key explains how to add one', (await vic('translate', { method: 'POST', body: { id: lamp.id, lang: 'es' } })).status === 412);

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
