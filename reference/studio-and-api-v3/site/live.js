/* The First Century Genesis · live updates.
   When the approver approves something in the CMS, the server announces it. This page then fetches the
   latest approved content and swaps it in place, without a reload and without interrupting the film. */
(function () {
  if (!window.EventSource) return;
  const swapObject = (target, src) => { for (const k of Object.keys(target)) delete target[k]; Object.assign(target, src); };
  const swapArray = (target, src) => { target.length = 0; target.push(...src); };
  let pending = false, busy = false;

  async function refresh() {
    if (busy) { pending = true; return; }
    busy = true;
    try {
      const text = await (await fetch('/api/bundle.js?film=tower', { cache: 'no-store' })).text();
      const g = new Function(text + '\n;return {TOWER, KINDS, GROUP, LANGS, UI, TR, SUBS, CATS, COMING};')();
      swapObject(TOWER, g.TOWER);
      for (const k of ['GROUP', 'UI', 'TR']) swapObject(window.eval(k), g[k]);
      for (const k of ['KINDS', 'LANGS', 'SUBS', 'CATS', 'COMING']) swapArray(window.eval(k), g[k]);
      swapArray(CARDS, [...TOWER.cards].sort((a, b) => a.t - b.t));
      swapObject(CARD, Object.fromEntries(CARDS.map(c => [c.id, c])));
      // Redraw the page unless the film is on screen: the player picks up new cards and captions as it goes.
      if (S.view !== 'watch') { const y = window.scrollY; render(); window.scrollTo(0, y); }
    } catch (e) { console.warn('Live update skipped:', e); }
    busy = false;
    if (pending) { pending = false; refresh(); }
  }

  const src = new EventSource('/api/live');
  src.addEventListener('live', e => {
    try { const d = JSON.parse(e.data); if (d.media && typeof IMGV !== 'undefined') IMGV[d.media] = d.stamp; } catch (x) {}
    refresh();
  });
})();
