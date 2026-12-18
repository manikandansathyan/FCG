# The First Century Genesis — developer handover

Everything the development team needs to build the platform: the requirements, the decisions, the file formats, working reference code for the viewer, Studio and API, the timed layer, the AI pipeline, and Film 1 to test with. Come back to this folder whenever you have a question; it is meant to be the single source of truth.

## Run it (2 minutes)

Needs **Node 22.5 or newer** (https://nodejs.org). Nothing to install.

```bash
cd FCG_Developer_Handover
node start.js
```

Then open:

| App | Address | What it is |
| --- | --- | --- |
| Viewer | http://localhost:8850 | The viewer design (prototype v4): home, season, film, player, topics |
| Studio | http://localhost:8830/admin/ | The CMS: pick a demo account (no passwords in demo mode) |
| Site v3 | http://localhost:8830/ | The older viewer, fed live by the Studio |
| Timed-layer player | http://localhost:8841 | Reference player for the sync model; press **D** for the debug readout |
| Player SDK example | http://localhost:8860 | The clean SDK with Film 1's sample files |

If a port is busy, `start.js` takes the next free one and prints the addresses. `node start.js --reset` rebuilds the Studio's demo database. Press Ctrl+C to stop.

## Read in this order

1. [`REQUIREMENTS.md`](REQUIREMENTS.md) — what we are building and what "done" means
2. [`docs/01-product-and-rules.md`](docs/01-product-and-rules.md) — decided rules (approval, pause-only cards, Scripture, brand)
3. [`docs/02-architecture.md`](docs/02-architecture.md) — the parts and the build order
4. [`docs/03-data-model.md`](docs/03-data-model.md) and [`docs/04-timed-layer.md`](docs/04-timed-layer.md) — how time-synced cards work
5. The rest of `docs/` as you need it, and [`KNOWN-ISSUES.md`](KNOWN-ISSUES.md)

## What is in the folder

```
REQUIREMENTS.md            product requirements (IDs V1…, T1…, S1…, P1…, D1…)
KNOWN-ISSUES.md            what reviewing the prototypes found, to fix in the rebuild
start.js                   runs everything locally
docs/                      01–17: product, architecture, data, player, viewer, Studio, API, database,
                           pipeline, media, languages, design, security, testing, roadmap, FAQ, glossary
schemas/                   fcg.timeline.schema.json, fcg.cards.schema.json, openapi.yaml (Studio API)
packages/
  timeline/                fcg-timeline.js (lookups, validate, WebVTT), cli.js, test.js
  player-sdk/              fcg-player.js + example.html (pause-only layer, hotspots)
  pipeline/                pipeline.json (9 stages), agents/ (8 agent configs), demo-translation.js
  media/                   encode-hls.sh (ffmpeg), probe.js (measure a delivered stream)
  serve.js                 static server for the SDK example
samples/film-01-tower/     timeline.json, cards.en.json, subtitles.en.vtt (real Film 1 data)
design/                    tokens.json, tokens.css (sans only), logos/ (the ministry's logo, unchanged)
reference/
  viewer-v4/               prototype viewer (static HTML/JS)
  studio-and-api-v3/       prototype Studio + API (Node, node:sqlite, zero dependencies)
  timed-layer-player/      reference player with debug readout
media/                     Film 1 HLS stream (film.txt, init.mp4, 85 segments) + hls.min.js
AGENTS.md, CLAUDE.md       guidance for AI coding assistants working in this folder
```

## Quick checks

```bash
node packages/timeline/test.js                     # 10 unit tests
node packages/timeline/cli.js validate samples/film-01-tower/timeline.json samples/film-01-tower/cards.en.json
node packages/media/probe.js media/film            # 85 segments, 24.000 fps
node packages/pipeline/demo-translation.js         # agents see only [{id, text}]
```

## The rules that matter most

- Cards show **only on pause**. Nothing pops up during play.
- The video is the only clock. Times are milliseconds on 24 fps frames.
- Dr. Victoria Sarvadi is the only approver, for **written content only**. Film data publishes directly.
- Scripture is **never machine-translated**. English is BSB.
- Viewers see only **complete** languages, switched by one globe icon.
- **Sans only.** The ministry logo is used exactly as supplied.
- AI models get `[{id, text}]` only, never timecodes. Code does timing and validation.
- No keys in code, chat or the browser.

The prototypes use Node and SQLite so they run with zero installs. You may choose a different production stack; keep the file formats, rules and behaviour.
