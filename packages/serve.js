// Static server for the handover folder (SDK example, samples, schemas, docs). Port 8860.
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), PORT = +process.argv[2] || 8860;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8', '.vtt': 'text/vtt; charset=utf-8', '.css': 'text/css; charset=utf-8', '.mp4': 'video/mp4',
  '.txt': 'application/vnd.apple.mpegurl', '.png': 'image/png', '.jpg': 'image/jpeg', '.yaml': 'text/yaml; charset=utf-8' };
http.createServer((q, s) => {
  let u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/') u = '/packages/player-sdk/example.html';
  const fp = path.normalize(path.join(ROOT, u));
  if (!fp.startsWith(ROOT)) { s.writeHead(403); return s.end(); }
  fs.stat(fp, (e, st) => {
    if (e || !st.isFile()) { s.writeHead(404); return s.end('not found'); }
    s.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-store' });
    fs.createReadStream(fp).pipe(s);
  });
}).listen(PORT, '127.0.0.1', () => console.log('SDK example on http://localhost:' + PORT));
