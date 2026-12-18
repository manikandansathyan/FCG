# Product and rules

The First Century Genesis is a streaming platform for reverent, cinematic films set in the land and the years of the Gospels. Each film is told through the eyes of someone beside the events. Around every film sits a learning layer: the people, places, customs, Hebrew words and Scripture behind each scene, shown when the viewer pauses. This page lists what the product is and the rules that are already decided. Treat the rules as requirements; ask before changing any of them.

## What exists today

| Thing | State | Where in this package |
| --- | --- | --- |
| Film 1, *The Tower of the Flock* | Released. 28 min 15 s, 24 fps, 10 scenes, English subtitles, 39 cards | `media/film`, `samples/film-01-tower` |
| Viewer design | Prototype v4 (approved direction) | `reference/viewer-v4` |
| Studio (CMS) and API | v3.0, working, Node + SQLite | `reference/studio-and-api-v3` |
| Timed layer | Specified, reference player and SDK working | `packages/`, `reference/timed-layer-player` |
| Film 2, *The Passover Lamb* | Screenplay draft 1 | Not in this package |
| Films 3 to 12 | Working titles, in research | Shown as "in the making" in the viewer |

## The people

| Role | Who | What they do |
| --- | --- | --- |
| Approver | Dr. Victoria Sarvadi (the only approver) | Approves written content before it goes live |
| Content team | Writers, researchers, translators | Write cards, articles, profiles, translations in the Studio |
| Tech team | Developers | Film data, timing, placement, publishing, the apps |
| Viewers | Individuals, families, church groups | Watch, pause to learn, study together |

## Decided rules

**Approval**
- Dr. Victoria Sarvadi is the only approver.
- Approval covers **written content only**: cards, articles, backstories, character profiles, groups, UI text, and translated subtitles.
- **Film data publishes directly** without approval: scenes, captions' timing, frames, shots, placements and hotspots. The tech team owns placement.
- Her review must be fast: one item at a time; A approves, C asks for a change.

**The viewing experience**
- **Cards show only on pause.** Nothing pops up during play. On pause: the scene, what is on screen now, the rest of the scene, hotspots on the picture.
- The film is never covered or burned in. The learning layer is data on top of the video.
- Viewers see **only complete languages**, chosen from one globe icon that switches everything (UI, subtitles, cards).

**Scripture and facts**
- **Scripture is never machine-translated.** English uses the BSB; Old Testament study adds JPS 1917 and the Hebrew. Each other language needs a licensed Bible, inserted by code.
- Only verifiable facts. Nothing invented: no fake ratings, counts or statuses.
- Faith-led, reverent tone. Never commercial framing ("binge", "unlimited", countdowns).

**Brand**
- Name: **The First Century Genesis**. Never use the names iSALT or iLight.
- Logo: the ministry's own logo, used exactly as supplied (files in `design/logos`).
- Typography: **sans only** (SF Pro Display for titles, SF Pro Text or Inter for everything else). The only serif is the lettering inside the logo artwork.
- Night (dark) theme is the default for the app and TV.

**Engineering**
- The video is the only clock for the timed layer.
- Times are whole milliseconds, snapped to 24 fps frames.
- AI models only ever receive `[{id, text}]`; they never see or produce timecodes. Code does all timing and validation.
- Viewers read only from the CDN, never from the Studio or its database.
- No API keys in code, chat or the browser. Keys live in environment variables or `~/.fcg/` on the server.

## Image naming

`FCG01_S03_0218_subject`: film number, scene number, minutes and seconds, subject. `CONCEPT_` for future films, `SITE_` for platform artwork.
