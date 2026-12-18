# CLAUDE.md — guidance for Claude Code (same as AGENTS.md)

You are helping developers build The First Century Genesis platform. This folder is the source of truth.

## Answering questions

- Answer from this folder. Start at `README.md`, `REQUIREMENTS.md` and `docs/`; check the code in `reference/` and `packages/` before stating how something works, and cite `file:line`.
- If the folder does not answer it, say so and list it as an open question. Do not invent facts, dates, film details or Scripture.

## Rules that must not be broken

1. Cards, hotspots and panels appear only when the film is paused.
2. The video's own time is the only clock (`requestVideoFrameCallback` / player time). No separate timers for the layer.
3. Times are whole milliseconds snapped to 24 fps frames; 0 = first frame of the stream.
4. Timeline (when) and cards (what) stay in separate files; placements reference card ids.
5. Dr. Victoria Sarvadi is the only approver, for written content only. Film data publishes directly.
6. Scripture is never machine-translated. English Scripture is BSB.
7. AI models receive only `[{id, text}]` (or stills) and return the same ids; they never see or produce times.
8. A language is shown to viewers only when complete.
9. Sans-only typography. The ministry logo is used exactly as supplied.
10. Never use the names iSALT or iLight. Never put API keys in code, logs, the browser or the database.

## Working in the code

- `node start.js` runs everything; `node packages/timeline/test.js` and `cli.js validate` must pass after changes to the timed layer.
- Keep `packages/timeline/fcg-timeline.js` dependency-free; it is ported to Swift and Kotlin.
- Update the matching doc in `docs/` whenever behaviour changes.
