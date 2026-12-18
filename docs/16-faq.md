# FAQ

**Do we recut the film into scenes?** No. The editor delivers one final master and scene markers. Scenes are time ranges in `timeline.json`.

**Where does the time come from when the player draws a card?** From the video element itself (`requestVideoFrameCallback` → `mediaTime`). Never from a timer.

**Why milliseconds and not frames?** Every platform's player reports time, not frame numbers. We store milliseconds and snap them to 24 fps frames so they are exact.

**Why are cards and timeline separate files?** Re-timing never touches approved text, and translations never touch times.

**What if a subtitle is re-timed?** Placements anchored to that line move with it automatically.

**Can a card appear during play?** No. Cards show only on pause. This is a product decision.

**Can AI translate Scripture?** No. Scripture comes from a licensed Bible per language, inserted by code.

**Who approves?** Only Dr. Victoria Sarvadi, and only written content. Film data publishes directly.

**Do we have to keep Node and SQLite?** No. The prototypes use them to run with zero installs. Keep the file formats, rules and behaviour; choose the production stack you prefer.

**Why is `bundle.js` different from `timeline.json`?** `bundle.js` is how the prototype Studio feeds the prototype viewer today. The target is the versioned per-film files described in `docs/03-data-model.md`. `cli.js cards-from-bundle` shows the mapping.

**The film does not play.** Check `media/film/film.txt` exists. In Chrome and Firefox playback needs `media/hls.min.js`; Safari plays HLS natively.

**A port is busy.** `start.js` picks the next free port and prints the addresses it used.
