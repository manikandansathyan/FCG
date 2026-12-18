#!/usr/bin/env node
// Measures a delivered HLS film without ffprobe: frame rate from the fMP4 timescale, segment count, runtime.
// Usage: node packages/media/probe.js media/film
const fs = require('fs'), path = require('path');
const dir = process.argv[2] || path.join(__dirname, '..', '..', 'media', 'film');
const pl = fs.readFileSync(path.join(dir, 'film.txt'), 'utf8');
const durs = [...pl.matchAll(/#EXTINF:([\d.]+)/g)].map(m => +m[1]);
// read the video track timescale from init.mp4 ('mdhd' box) and the sample duration from the first segment ('trex'/'tfhd'/'trun')
const init = fs.readFileSync(path.join(dir, 'init.mp4'));
const i = init.indexOf('mdhd'), ver = init[i + 4];
const timescale = init.readUInt32BE(i + (ver === 1 ? 24 : 16));
const seg = fs.readFileSync(path.join(dir, 'seg000.mp4'));
const t = seg.indexOf('trun'), flags = seg.readUInt32BE(t + 4) & 0xffffff, count = seg.readUInt32BE(t + 8);
let o = t + 12; if (flags & 1) o += 4; if (flags & 4) o += 4;
const tfhdDefault = () => { const h = seg.indexOf('tfhd'), f = seg.readUInt32BE(h + 4) & 0xffffff; let q = h + 12;
  if (f & 1) q += 8; if (f & 2) q += 4; return f & 8 ? seg.readUInt32BE(q) : 0; };
const trexDefault = () => { const x = init.indexOf('trex'); return init.readUInt32BE(x + 16); };
const sampleDur = (flags & 0x100 ? seg.readUInt32BE(o) : 0) || tfhdDefault() || trexDefault();
console.log(`segments ${durs.length} · runtime ${durs.reduce((a, b) => a + b, 0).toFixed(3)} s · timescale ${timescale} · ${sampleDur} per frame · ${(timescale / sampleDur).toFixed(3)} fps · ${count} samples in seg000`);
