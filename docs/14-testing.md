# Testing

| Test | Command | Covers |
| --- | --- | --- |
| Timeline unit tests | `node packages/timeline/test.js` | Frame maths, lookups, anchors, validation rules, WebVTT |
| Film 1 validation | `node packages/timeline/cli.js validate samples/film-01-tower/timeline.json samples/film-01-tower/cards.en.json` | 0 errors expected; warnings are subtitle content fixes |
| Stream probe | `node packages/media/probe.js media/film` | 85 segments, 24.000 fps |
| Agent contract demo | `node packages/pipeline/demo-translation.js` | Ids in, ids out, times merged by code |
| Studio role and flow checks | see `docs/07-backend-api.md` (testing section) | 26 role and workflow checks on a fresh seed |
| Player by hand | `node start.js`, open the SDK example, pause at several points, seek while paused, resize, fullscreen | The pause-only layer and hotspots |

For production add: schema validation of every published file in CI; a headless browser test that plays to set times, pauses and checks the panel; device tests on each TV platform; accessibility checks (keyboard, remote, screen reader, contrast).
