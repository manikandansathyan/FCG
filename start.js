#!/usr/bin/env node
// The First Century Genesis · developer handover · one-command local start.
//
//   node start.js            start everything
//   node start.js --reset    rebuild the Studio's demo database first
//
// Starts four local servers (this computer only):
//   Viewer  (prototype v4, the viewer design)           http://localhost:8850
//   Studio  (CMS + API, v3.0)                           http://localhost:8830/admin/
//   Timed-layer reference player (the sync model)       http://localhost:8841
//   Player SDK example (packages/player-sdk)            http://localhost:8860
// No npm install: everything uses Node's own modules. Needs Node 22.5 or newer (node:sqlite).

const { spawn, spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
const ROOT = __dirname;

const [maj, min] = process.versions.node.split('.').map(Number);
if (maj < 22 || (maj === 22 && min < 5)) {
  console.error(`Node ${process.versions.node} found. Please install Node 22.5 or newer (https://nodejs.org), then run: node start.js`);
  process.exit(1);
}
if (!fs.existsSync(path.join(ROOT, 'media', 'film', 'film.txt'))) {
  console.warn('Note: media/film is missing, so the film will not play. Everything else still runs.');
}

const STUDIO = path.join(ROOT, 'reference', 'studio-and-api-v3');
const db = path.join(STUDIO, 'data', 'fcg.db');
if (process.argv.includes('--reset') || !fs.existsSync(db)) {
  console.log('Building the Studio demo database…');
  for (const f of [db, db + '-wal', db + '-shm']) fs.rmSync(f, { force: true });
  const r = spawnSync(process.execPath, ['server/seed.js'], { cwd: STUDIO, stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status || 1);
}

const net = require('net');
// First free port at or after `want` (another program may already use the usual one).
const freePort = want => new Promise(ok => {
  const srv = net.createServer().once('error', () => ok(freePort(want + 1)))
    .once('listening', () => srv.close(() => ok(want))).listen(want, '127.0.0.1');
});

const apps = [
  { name: 'studio', port: 8830, cwd: STUDIO, file: 'server/server.js' },
  { name: 'viewer', port: 8850, cwd: path.join(ROOT, 'reference', 'viewer-v4'), file: 'serve.js' },
  { name: 'player', port: 8841, cwd: path.join(ROOT, 'reference', 'timed-layer-player'), file: 'serve.js' },
  { name: 'sdk', port: 8860, cwd: path.join(ROOT, 'packages'), file: 'serve.js' },
];
const kids = [];

(async () => {
  const used = new Set();
  for (const a of apps) {
    let p = await freePort(a.port);
    while (used.has(p)) p = await freePort(p + 1);
    used.add(p); a.port = p;
    const k = spawn(process.execPath, [a.file, String(p)], { cwd: a.cwd, env: process.env });
    const tag = `[${a.name}] `;
    const out = s => s.toString().split('\n').filter(Boolean).forEach(l => console.log(tag + l));
    k.stdout.on('data', out); k.stderr.on('data', out);
    k.on('exit', c => console.log(tag + 'stopped' + (c ? ` (code ${c})` : '')));
    kids.push(k);
  }
  const port = n => apps.find(a => a.name === n).port;
  setTimeout(() => console.log(`
  The First Century Genesis is running on this computer.

  Viewer   http://localhost:${port('viewer')}          the viewer design (prototype v4)
  Studio   http://localhost:${port('studio')}/admin/   CMS: pick a demo account (logins in reference/studio-and-api-v3/docs/DEMO_ACCOUNTS.md)
  Site v3  http://localhost:${port('studio')}/         the older viewer, fed live by the Studio
  Player   http://localhost:${port('player')}          timed-layer reference player (press D for the debug readout)
  SDK      http://localhost:${port('sdk')}          clean player SDK example with the sample files

  Start reading at README.md. Press Ctrl+C to stop everything.
`), 1200);
})();

const stop = () => { kids.forEach(k => k.kill()); process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
