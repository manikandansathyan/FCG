// The First Century Genesis · prototype v4 · local server. Self-contained: everything it needs is in this folder.
const h=require('http'),f=require('fs'),p=require('path');
const R=__dirname, FILM=p.join(__dirname,'..','..','media','film') /* handover: shared media folder */;
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.jpg':'image/jpeg','.png':'image/png','.mp4':'video/mp4','.txt':'application/vnd.apple.mpegurl','.m3u8':'application/vnd.apple.mpegurl','.webp':'image/webp'};
const want=+process.argv[2]||8850;
const app=(q,s)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u.includes('..')){s.writeHead(400);return s.end()}
 const fp=u.startsWith('/film/')?p.join(FILM,u.slice(6)):p.join(R,u==='/'?'index.html':u);
 f.readFile(fp,(e,d)=>{if(e){s.writeHead(404);return s.end('not found')}s.writeHead(200,{'Content-Type':T[p.extname(fp)]||'application/octet-stream','Cache-Control':'no-store'});s.end(d)})};
/* If the port is already in use (for example the prototype is already open), use the next free one */
(function start(port){ const srv=h.createServer(app);
  srv.on('error',e=>{ if(e.code==='EADDRINUSE'&&port<want+20){ console.log('Port '+port+' is in use (the prototype may already be running there). Trying '+(port+1)+'…'); start(port+1); } else { console.error(e.message); process.exit(1); } });
  srv.listen(port,()=>console.log('\nThe First Century Genesis prototype v4 is running.\nOpen http://localhost:'+port+'\nPress Ctrl+C to stop.\n'));
})(want);
