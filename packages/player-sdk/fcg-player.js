/*
 * fcg-player.js — the timed layer for any <video>. Needs fcg-timeline.js loaded first.
 *
 *   const fp = new FCGPlayer(video, { timeline, cards, lang: 'en' });
 *   fp.on('subtitle', line => …)          a line starts or ends (null)
 *   fp.on('pause',    state => …)         paused: { ms, scene, onScreen, inScene } — draw the pause panel
 *   fp.on('play',     () => …)            playing: hide every card and hotspot
 *   fp.on('change',   state => …)         anything active changed (for debug readouts)
 *   fp.hotspots(state.onScreen)           [{ placement, card, left, top }] in pixels inside the video element
 *   fp.destroy()
 *
 * Rules built in: the video is the only clock; the DOM is touched only when something changes;
 * cards are delivered only while paused (nothing pops up during play).
 */
(function (root) {
  'use strict';
  const T = root.FCGTimeline;

  class FCGPlayer {
    constructor(video, { timeline, cards, lang = 'en' }) {
      this.video = video; this.cards = cards.cards || cards; this.lang = lang;
      this.r = T.resolve(timeline, lang);
      this.handlers = {}; this.key = ''; this.state = null; this.alive = true;
      this._tick = this._tick.bind(this);
      this._onPause = () => { this._compute(this._now(), true); this._emit('pause', this.state); };
      this._onPlay = () => this._emit('play');
      this._onSeeked = () => { this._compute(this._now(), true); if (video.paused) this._emit('pause', this.state); };
      video.addEventListener('pause', this._onPause);
      video.addEventListener('play', this._onPlay);
      video.addEventListener('seeked', this._onSeeked);
      this._schedule();
    }
    on(evt, fn) { (this.handlers[evt] = this.handlers[evt] || []).push(fn); return this; }
    _emit(evt, arg) { (this.handlers[evt] || []).forEach(fn => fn(arg)); }
    _now(meta) { return Math.round((meta && meta.mediaTime != null ? meta.mediaTime : this.video.currentTime) * 1000); }

    _compute(ms, force) {
      const scene = this.r.sceneOf(ms);
      const line = T.activeOne(this.r.lines, ms);
      const onScreen = T.activeAll(this.r.timed, ms);
      const key = [scene && scene.id, line && line.id, ...onScreen.map(p => p.id)].join('|');
      const lineChanged = !this.state || (this.state.line && this.state.line.id) !== (line && line.id);
      if (!force && key === this.key) { this.state.ms = ms; return false; }
      this.key = key;
      const nowCards = new Set(onScreen.map(p => p.card));
      const inScene = scene ? this.r.byScene(scene.id).filter(p => !nowCards.has(p.card)) : [];
      // one row per card: on-screen first, then the rest of the scene
      const seen = new Set();
      const dedupe = arr => arr.filter(p => !seen.has(p.card) && seen.add(p.card));
      this.state = { ms, scene, line, onScreen: dedupe(onScreen), inScene: dedupe(inScene) };
      if (lineChanged) this._emit('subtitle', line);
      this._emit('change', this.state);
      return true;
    }

    _tick(now, meta) {
      if (!this.alive) return;
      const changed = this._compute(this._now(meta));
      if (changed && this.video.paused) this._emit('pause', this.state);
      this._schedule();
    }
    _schedule() {
      if ('requestVideoFrameCallback' in HTMLVideoElement.prototype) this.video.requestVideoFrameCallback(this._tick);
      else requestAnimationFrame(t => this._tick(t, null));
    }

    /** Where the picture really is inside the element (object-fit: contain), in CSS pixels. */
    pictureRect() {
      const v = this.video, W = v.clientWidth, H = v.clientHeight;
      const vw = v.videoWidth || 16, vh = v.videoHeight || 9, s = Math.min(W / vw, H / vh);
      return { left: (W - vw * s) / 2, top: (H - vh * s) / 2, width: vw * s, height: vh * s };
    }
    hotspots(placements) {
      const r = this.pictureRect();
      return placements.filter(p => p.hotspot).map(p => ({
        placement: p, card: this.cards[p.card],
        left: r.left + p.hotspot.x * r.width, top: r.top + p.hotspot.y * r.height,
      }));
    }
    card(id) { return this.cards[id]; }
    destroy() {
      this.alive = false;
      this.video.removeEventListener('pause', this._onPause);
      this.video.removeEventListener('play', this._onPlay);
      this.video.removeEventListener('seeked', this._onSeeked);
    }
  }
  root.FCGPlayer = FCGPlayer;
})(typeof self !== 'undefined' ? self : this);
