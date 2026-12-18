// Backend demo server. Serves this folder, and reads the film, pictures and player
// library from FCG_Platform_v3.0/site WITHOUT changing anything there.
const http = require('http'), fs = require('fs'), path = require('path');
const HERE = __dirname;
const SITE = path.join(HERE, '..', '..', 'media');   // handover: film/ and hls.min.js
const PORT = +process.argv[2] || 8841;
const TYPES = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.jpg':'image/jpeg', '.webp':'image/webp', '.mp4':'video/mp4', '.txt':'application/vnd.apple.mpegurl', '.json':'application/json' };
http.createServer((q, s) => {
  if (q.method !== 'GET' && q.method !== 'HEAD') { s.writeHead(405); return s.end(); }
  let u = decodeURIComponent(q.url.split('?')[0]);
  let root = HERE;
  if (u.startsWith('/media/')) { root = SITE; u = u.slice(6); }
  else if (u === '/') u = '/player.html';
  const fp = path.join(root, path.normalize(u));
  if (!fp.startsWith(root)) { s.writeHead(403); return s.end(); }
  fs.stat(fp, (e, st) => {
    if (e || !st.isFile()) { s.writeHead(404); return s.end('not found'); }
    s.writeHead(200, { 'Content-Type': TYPES[path.extname(fp)] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-store' });
    if (q.method === 'HEAD') return s.end();
    fs.createReadStream(fp).pipe(s);
  });
}).listen(PORT, '127.0.0.1', () => console.log('Timed layer demo on http://127.0.0.1:' + PORT));
