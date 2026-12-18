# Known issues in the prototypes

What a full review of the prototypes found, on 12 December 2026. The prototypes are references, not the product: fix these in the rebuild rather than patching the prototypes. Details and file:line citations are in `docs/05-viewer-frontend.md`, `docs/05b-viewer-data-contract.md`, `docs/07-backend-api.md` and `docs/08-database.md`.

## Content (for the content team)

| # | Issue |
| --- | --- |
| C1 | Film 1 Scripture references and texts are KJV on all 39 cards, article sources and the English group-study reading. The decided standard is BSB |
| C2 | Spanish and Hindi are only partly translated: card bodies, articles, profiles and all 192 subtitle lines are still English. Four cards lack a translated title (`wayjerusalem`, `ex132`, `gen228`, `luke222`) |
| C3 | The Bible version used for Spanish and Hindi group-study readings is not recorded |
| C4 | About 100 English subtitle lines need splitting into two rows or a 2-frame gap (`cli.js validate` lists them) |

## Rules not yet enforced by code

| # | Issue |
| --- | --- |
| R1 | Viewer: a partly translated language can be chosen (subtitle button reads "CC: Español"). Only complete languages may be offered |
| R2 | Studio: `bundle.js` publishes every language, not only complete ones |
| R3 | Studio: an admin can give the approver role to anyone; "only Dr. Victoria Sarvadi approves" is a habit, not a rule in code |
| R4 | Studio: the approver can approve from any step, skipping fact-check and theological review (logged) |
| R5 | Studio: restoring an old version of film data waits for the approver, and tech cannot restore. Film data should publish directly |
| R6 | Viewer: the pause card row lists every card in the scene, including ones not reached yet (possible spoilers) |
| R7 | Viewer: the progress ring's percentage uses a serif font (sans only) |
| R8 | Decision needed: logline, synopsis, setting, quiz, scene titles and descriptions, and topic names are classed as film data and publish without approval, although viewers read them |
| R9 | `season.js` (Season One data) is hand-written and never goes through review or approval; it also overrides the Studio's topic list |

## Security (before anything is public)

| # | Issue |
| --- | --- |
| S1 | Demo sign-in is on unless `FCG_DEMO=0`: anyone who reaches the server can sign in as any account, including admin and approver |
| S2 | The server listens only on 127.0.0.1; the session cookie has no `Secure` flag; the Origin check assumes `http://`, so writes fail behind HTTPS |
| S3 | No sign-in rate limit, no password change or reset, expired sessions never cleared |
| S4 | Static path check lacks a trailing separator; malformed URLs return 500; a batch call with an unknown id returns a raw error |
| S5 | Image conversion uses macOS-only `sips`; uploads up to 40 MB are held in memory and written into the old viewer's folder |
| S6 | Translation sends content to Google: confirm this is acceptable before switching it on |

## Viewer

| # | Issue |
| --- | --- |
| F1 | URLs never change: links cannot be shared and Back leaves the app; `#season` does not work as a link |
| F2 | No fallback to native HLS when hls.js is unsupported (older iPhones) |
| F3 | A missing or failed stream may never show the error panel; retry may not reload the playlist |
| F4 | Accessibility: drawers lack `aria-modal` and focus trap; toast has no live region; TV Back keys not mapped; no right-to-left support |
| F5 | Home "Foretold and Fulfilled" shows 36 where the data has 33 pairs; `TOWER.languages` says 5 where 3 are ready; settings shows "v3.0" |
| F6 | One film per bundle, under the fixed name `TOWER`; the data format must change for many films (the target format is in `docs/03-data-model.md`) |
| F7 | Unused or stale data: `COMING` holds 6 old titles, `LIBRARY`, `KINDS` and card `glyph` unused; the framework page describes old files |

## Studio and API (minor)

Writers' new cards lose their time and picture; moving a card keeps no version history; a failed first save leaves an orphan item shown as live; the analyst can add comments; `tower` is hard-coded; `/api/filmbook` unused; some read routes accept any method; queue sorts on `'settings'` instead of `'setting'`; `seed.js --reset` ignores `FCG_DB`; `tools/extract.js` needs v2.6 files not included; media `width`/`height` never filled.
