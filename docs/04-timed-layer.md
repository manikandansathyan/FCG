# The timed layer (player)

The timed layer is everything drawn on top of the film: subtitles, and on pause the scene panel, the cards and the hotspots. It works on one idea: **the video is the clock**. Each frame the player reads the time of the frame on screen, looks it up in the timeline with a binary search, and touches the screen only when the answer changed. Nothing runs on its own timer, so seeking, scrubbing, frame-stepping and slow devices are always correct. The working code is `packages/timeline/fcg-timeline.js` (pure logic) and `packages/player-sdk/fcg-player.js` (browser wrapper); the example page is `packages/player-sdk/example.html`.

## The loop

```javascript
// fcg-player.js (simplified)
_tick(now, meta) {
  const ms = Math.round((meta?.mediaTime ?? video.currentTime) * 1000);  // time of the frame on screen
  const scene    = activeOne(scenes, ms);           // binary search
  const line     = activeOne(lines, ms);
  const onScreen = activeAll(timedPlacements, ms);   // placements may overlap
  const key = [scene?.id, line?.id, ...onScreen.map(p => p.id)].join('|');
  if (key !== lastKey) { lastKey = key; emit('change', …); if (line changed) emit('subtitle', line); }
  video.requestVideoFrameCallback(_tick);            // fallback: requestAnimationFrame + currentTime
}
```

- `requestVideoFrameCallback` gives `mediaTime`, the exact time of the presented frame. Safari, Chrome and Edge support it; Firefox falls back to `requestAnimationFrame`, which is within one frame.
- It does not fire while paused, so `seeked` is handled separately (a seek while paused redraws the panel).

## Pause and play

| Event | What the viewer sees |
| --- | --- |
| Playing | The film and subtitles only. No cards, hotspots or markers on the picture |
| `pause` | Scene title and timecode, **On screen** cards (time, line, shot anchors), **In this scene** cards (scene anchors and the rest), hotspots on the picture |
| `seeked` while paused | The panel and hotspots redraw for the new time |
| `play` | Panel and hotspots hide at once (exit is faster than entrance) |

```javascript
const fp = new FCGPlayer(video, { timeline, cards, lang: 'en' });
fp.on('subtitle', line => subs.textContent = line ? line.text : '');
fp.on('pause', s => drawPanel(s.scene, s.onScreen, s.inScene, fp.hotspots(s.onScreen)));
fp.on('play', () => hidePanelAndHotspots());
```

## Lookups

```javascript
// Last item whose start <= t, if t is before its end. Sorted, non-overlapping arrays.
function activeOne(items, t) {
  let lo = 0, hi = items.length - 1, k = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (items[m].start <= t) { k = m; lo = m + 1; } else hi = m - 1; }
  return k >= 0 && t < items[k].end ? items[k] : null;
}
```

`activeAll` finds the last start ≤ t the same way, then walks back (up to 2 minutes) collecting every item still active. `resolve()` first turns line, shot and scene anchors into real start and end times, so the player only ever deals with times.

## Hotspots on the picture

```javascript
pictureRect() {                       // where the picture is inside the element (object-fit: contain)
  const W = video.clientWidth, H = video.clientHeight;
  const s = Math.min(W / video.videoWidth, H / video.videoHeight);
  return { left: (W - video.videoWidth * s) / 2, top: (H - video.videoHeight * s) / 2,
           width: video.videoWidth * s, height: video.videoHeight * s };
}
// left = rect.left + hotspot.x * rect.width; top = rect.top + hotspot.y * rect.height
```

Redraw on resize and fullscreen. Put the layer inside the element that goes fullscreen, so the layer travels with the picture.

## Subtitles

House rules, checked by `validate()`:

| Rule | Value |
| --- | --- |
| Characters per row | 42 at most |
| Rows | 2 at most |
| Reading speed | 20 characters per second at most |
| Time on screen | 5/6 s (833 ms) to 7 s |
| Gap between lines | 2 frames at least |
| Times | On frames |

Subtitles can be drawn by the SDK (as in the example) or exported to WebVTT (`cli.js vtt`) for native players on TV and mobile.

## Native apps and TV

The logic is small and has no browser dependencies apart from the clock. Port `fcg-timeline.js` to Swift or Kotlin as is (about 150 lines). The clock on each platform:

| Platform | Clock |
| --- | --- |
| Web | `requestVideoFrameCallback` → `mediaTime`; fallback `requestAnimationFrame` + `currentTime` |
| iOS, tvOS | `AVPlayer.addPeriodicTimeObserver` at 1/24 s, plus pause and seek notifications |
| Android, Android TV | ExoPlayer `currentPosition` polled each frame via `Choreographer`, plus player listener events |

On TV there is no pointer: the remote moves focus between hotspots and panel rows; Select opens a card.

## Debugging

`reference/timed-layer-player` (port 8841 from `start.js`) has a readout: press **D** for time, frame, scene, shot, subtitle id and active placements; arrow keys step one frame; **F** for fullscreen.
