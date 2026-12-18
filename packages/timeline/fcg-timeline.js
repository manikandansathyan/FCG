/*
 * fcg-timeline.js — the shared core of the timed layer.
 * One file, no dependencies. Works in the browser (window.FCGTimeline) and in Node (require).
 *
 * Contents
 *   FPS, FRAME, snap()        frame maths (24 fps; all times are whole milliseconds on a frame)
 *   activeOne(), activeAll()  binary-search lookups used by every player
 *   resolve()                 turns a timeline into sorted arrays with real start/end for every placement
 *   validate()                the checks that block a release
 *   toVTT()                   WebVTT export of a subtitle track
 *   tc()                      HH:MM:SS:FF timecode for display
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FCGTimeline = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FPS = 24;
  const FRAME = 1000 / FPS;                       // 41.666… ms
  const snap = ms => Math.round(Math.round(ms / FRAME) * FRAME);
  const onFrame = ms => Math.abs(ms / FRAME - Math.round(ms / FRAME)) < 0.02;

  // Subtitle house rules (see docs/04-timed-layer.md)
  const SUB = { maxChars: 42, maxLines: 2, maxCps: 20, minMs: 833, maxMs: 7000, gapFrames: 2 };

  /** The last item whose start <= t, if t is before its end. Items sorted by start, not overlapping. */
  function activeOne(items, t) {
    let lo = 0, hi = items.length - 1, k = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (items[m].start <= t) { k = m; lo = m + 1; } else hi = m - 1; }
    return k >= 0 && t < items[k].end ? items[k] : null;
  }

  /** Every item active at t. Items sorted by start; they may overlap. Looks back at most `window` ms. */
  function activeAll(items, t, window = 120000) {
    let lo = 0, hi = items.length - 1, k = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (items[m].start <= t) { k = m; lo = m + 1; } else hi = m - 1; }
    const out = [];
    for (let i = k; i >= 0 && t - items[i].start <= window; i--) if (t < items[i].end) out.push(items[i]);
    return out.reverse();
  }

  /**
   * Give every placement a real start and end, whatever its anchor, and sort everything.
   * Returns { scenes, shots, lines, timed, sceneWide, sceneOf(t), byScene(id) }.
   */
  function resolve(tl, lang = 'en') {
    const byId = arr => Object.fromEntries(arr.map(x => [x.id, x]));
    const scenes = [...tl.scenes].sort((a, b) => a.start - b.start);
    const shots = [...(tl.shots || [])].sort((a, b) => a.start - b.start);
    const lines = [...((tl.subtitles || {})[lang] || [])].sort((a, b) => a.start - b.start);
    const S = byId(scenes), SH = byId(shots), L = byId(lines);

    const placed = (tl.placements || []).map(p => {
      const src = p.anchor === 'line' ? L[p.line] : p.anchor === 'shot' ? SH[p.shot] : p.anchor === 'scene' ? S[p.scene] : p;
      if (!src) return null;                                  // dangling reference: validate() reports it
      const start = src.start, end = src.end;
      const scene = p.scene || (activeOne(scenes, start) || {}).id;
      return { ...p, start, end, scene };
    }).filter(Boolean);

    const timed = placed.filter(p => p.anchor !== 'scene').sort((a, b) => a.start - b.start);
    const sceneWide = placed.filter(p => p.anchor === 'scene');
    return {
      scenes, shots, lines, timed, sceneWide,
      sceneOf: t => activeOne(scenes, t) || scenes[scenes.length - 1] || null,
      byScene: id => placed.filter(p => p.scene === id),
    };
  }

  /**
   * The release checks. Returns { errors: [...], warnings: [...] }; any error blocks publishing.
   * `cards` is the cards file object ({ cards: { id: {...} } }) or null to skip card checks.
   */
  function validate(tl, cards) {
    const errors = [], warnings = [];
    const E = (id, m) => errors.push(`${id}: ${m}`), W = (id, m) => warnings.push(`${id}: ${m}`);

    if (tl.schema !== 'fcg.timeline/1') E('file', `schema must be "fcg.timeline/1", got "${tl.schema}"`);
    if (tl.fps !== FPS) E('file', `fps must be ${FPS}`);
    if (!(tl.durationMs > 0)) E('file', 'durationMs missing');

    const ids = new Set();
    const uniq = x => { if (ids.has(x.id)) E(x.id, 'duplicate id'); ids.add(x.id); };
    const span = (x) => {
      if (!(x.start < x.end)) E(x.id, `start ${x.start} must be before end ${x.end}`);
      if (!onFrame(x.start) || !onFrame(x.end)) E(x.id, 'times must sit on a frame (use snap())');
      if (x.start < 0 || x.end > tl.durationMs) E(x.id, 'outside the film');
    };

    // Scenes and shots cover the film, in order, with no gaps or overlaps
    for (const key of ['scenes', 'shots']) {
      const arr = tl[key] || [];
      arr.forEach((x, i) => {
        uniq(x); span(x);
        const next = arr[i + 1];
        if (next && x.end !== next.start) E(x.id, `${key}: gap or overlap before ${next.id}`);
      });
      if (arr.length) {
        const say = key === 'scenes' ? E : W;   // scenes must cover the whole film; shot lists may start later
        if (arr[0].start !== 0) say(arr[0].id, `${key} should start at 0`);
        if (arr[arr.length - 1].end !== tl.durationMs) say(arr[arr.length - 1].id, `${key} should end at durationMs`);
      }
    }

    // Subtitles: errors for timing, warnings for reading speed and line length
    for (const [lang, list] of Object.entries(tl.subtitles || {})) {
      list.forEach((l, i) => {
        uniq({ id: `${lang}:${l.id}` }); span(l);
        const dur = l.end - l.start, rows = String(l.text).split('\n');
        if (!String(l.text).trim()) E(l.id, `${lang} empty line`);
        if (rows.length > SUB.maxLines) W(l.id, `${lang} ${rows.length} lines (max ${SUB.maxLines})`);
        if (rows.some(r => r.length > SUB.maxChars)) W(l.id, `${lang} a line is over ${SUB.maxChars} characters`);
        if (l.text.replace(/\n/g, ' ').length / (dur / 1000) > SUB.maxCps) W(l.id, `${lang} reads faster than ${SUB.maxCps} characters a second`);
        if (dur < SUB.minMs || dur > SUB.maxMs) W(l.id, `${lang} on screen ${dur} ms (want ${SUB.minMs}–${SUB.maxMs})`);
        const next = list[i + 1];
        if (next && next.start < l.end) E(l.id, `${lang} overlaps ${next.id}`);
        else if (next && next.start - l.end < SUB.gapFrames * FRAME - 1) W(l.id, `${lang} needs a ${SUB.gapFrames}-frame gap before ${next.id}`);
      });
      if (lang !== 'en') {
        const en = new Set((tl.subtitles.en || []).map(l => l.id));
        list.forEach(l => { if (!en.has(l.id)) E(l.id, `${lang} line has no English source line`); });
      }
    }

    // Placements point at real things
    const has = (arr, id) => (arr || []).some(x => x.id === id);
    for (const p of tl.placements || []) {
      uniq(p);
      if (cards && !(cards.cards || {})[p.card]) E(p.id, `card "${p.card}" is not in the cards file`);
      if (!['time', 'line', 'shot', 'scene'].includes(p.anchor)) E(p.id, `unknown anchor "${p.anchor}"`);
      if (p.anchor === 'time') span(p);
      if (p.anchor === 'line' && !has((tl.subtitles || {}).en, p.line)) E(p.id, `line ${p.line} not found`);
      if (p.anchor === 'shot' && !has(tl.shots, p.shot)) E(p.id, `shot ${p.shot} not found`);
      if (p.scene && !has(tl.scenes, p.scene)) E(p.id, `scene ${p.scene} not found`);
      if (p.hotspot) {
        const { x, y } = p.hotspot;
        if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) E(p.id, 'hotspot x and y must be between 0 and 1');
        if (p.anchor === 'scene') W(p.id, 'scene-wide placements are not shown on the picture; hotspot ignored');
      }
    }

    // Cards: every card is used; written text present
    if (cards) {
      const used = new Set((tl.placements || []).map(p => p.card));
      for (const [id, c] of Object.entries(cards.cards || {})) {
        if (!c.title) E(`card ${id}`, 'title missing');
        if (!used.has(id)) W(`card ${id}`, 'not placed anywhere in the film');
        for (const s of c.sources || []) if (s.machineTranslated) E(`card ${id}`, `Scripture ${s.ref} is machine-translated (not allowed)`);
      }
    }
    return { errors, warnings };
  }

  /** WebVTT text for one language track. */
  function toVTT(tl, lang = 'en') {
    const t = ms => { const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60, f = ms % 1000;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(f).padStart(3, '0')}`; };
    const lines = ((tl.subtitles || {})[lang] || []).slice().sort((a, b) => a.start - b.start);
    return 'WEBVTT\n\n' + lines.map(l => `${l.id}\n${t(l.start)} --> ${t(l.end)}\n${l.text}\n`).join('\n');
  }

  /** HH:MM:SS:FF for display only. */
  function tc(ms) {
    const f = Math.round(ms / FRAME), s = Math.floor(f / FPS);
    return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60, f % FPS].map(n => String(n).padStart(2, '0')).join(':');
  }

  return { FPS, FRAME, SUB, snap, onFrame, activeOne, activeAll, resolve, validate, toVTT, tc };
});
