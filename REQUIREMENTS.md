# The First Century Genesis — product requirements

**For:** the development team · **Version:** 1.0, 12 December 2026 · **Approver for content:** Dr. Victoria Sarvadi

## 1. Summary

The First Century Genesis is a streaming platform for reverent, cinematic films set in the land and the years of the Gospels. Each film shows the events through the eyes of an ordinary person who was there. When the viewer pauses, the platform shows what lies behind the moment: the people, places, customs, Hebrew words and Scripture. Film 1, *The Tower of the Flock*, is finished. The platform must grow to a season of films in several languages, on web, mobile and TV.

We are asking the team to build the production platform from the working prototypes in this package: a viewer app, a Studio for the content team, an API, a media and agent pipeline, and a publisher that puts each film on a CDN.

## 2. Goals

| # | Goal | Measured by |
| --- | --- | --- |
| G1 | Viewers watch films without distraction and learn when they choose to | Nothing appears over the film during play; every pause shows the scene's cards |
| G2 | A new film goes from editor delivery to a draft release with no hand timing | Delivery to draft timeline in under 1 working day |
| G3 | Every word viewers read is approved; every fact is checkable | 100% of written content approved before publish; Scripture from licensed Bibles only |
| G4 | The platform works in many languages | A language ships only when complete; adding one needs no code change |
| G5 | Calm, premium, Apple-grade quality on every screen | Design review against `docs/12-design-system.md` |

## 3. Users

| User | Needs |
| --- | --- |
| Viewer (individual or family) | Find a film, watch it, pause to learn, switch language |
| Group leader (church, class) | Watch together, use study material per scene |
| Content team | Write and edit cards, articles, profiles and translations |
| Approver (Dr. Victoria Sarvadi only) | Review written content quickly, one item at a time |
| Tech team | Ingest films, check timing and placement, publish |

## 4. Scope

**In scope (this build):** viewer for web, then iOS, Android and TV; Studio (CMS); API and database; media intake and HLS encoding; pipeline with AI agents; publisher and CDN layout; languages; roles and sign-in.

**Out of scope for now:** payments and subscriptions; social features; immersive 360° tours and walkable places (planned later; keep the data model open for them); live streaming.

## 5. Functional requirements

Priority: **M** = must for launch, **S** = should, **C** = could.

### 5.1 Viewer

| ID | Requirement | Pri |
| --- | --- | --- |
| V1 | Home shows the featured film, Season One's films with status, people of the story, scenes, topics and group study, as in `reference/viewer-v4` | M |
| V2 | Film page: synopsis, cast, scenes, learning topics, languages | M |
| V3 | Films not yet released show as "in the making" with only confirmed facts; no dates unless confirmed | M |
| V4 | Player streams HLS (fMP4, 20 s segments) on all target platforms | M |
| V5 | During play, only the film and subtitles are shown | M |
| V6 | On pause: scene title and time, "On screen" cards, "In this scene" cards, hotspots on the picture | M |
| V7 | Opening a card shows its full text, images and sources | M |
| V8 | Seeking or frame-stepping while paused updates the panel for the new moment | M |
| V9 | One globe control switches UI, subtitles and cards together; only complete languages are listed | M |
| V10 | Season page: timeline of the story and how the films connect | S |
| V11 | Topics browse across films (Scriptures, people, land, daily life, Hebrew, history) | S |
| V12 | Continue watching per viewer | S |
| V13 | Group mode: study prompts per scene for a leader | C |

### 5.2 Timed layer

| ID | Requirement | Pri |
| --- | --- | --- |
| T1 | Timeline and cards are separate files per film (`schemas/`) | M |
| T2 | All times in milliseconds, snapped to 24 fps frames; 0 = first frame of the stream | M |
| T3 | Placements anchor to a time, a subtitle line, a shot or a scene | M |
| T4 | The video's own clock drives the layer; no separate timers | M |
| T5 | Hotspot positions are fractions of the picture and stay correct at any size and in fullscreen | M |
| T6 | The DOM or view updates only when the active set changes | M |
| T7 | Subtitles exportable as WebVTT for native players | M |
| T8 | Same logic on web, iOS, Android and TV (port of `fcg-timeline.js`) | M |

### 5.3 Studio (CMS)

| ID | Requirement | Pri |
| --- | --- | --- |
| S1 | Roles as in the prototype: super admin, admin, tech, approver, reviewer, writer, translator, analyst (see `docs/06-studio-cms.md`) | M |
| S2 | Edit cards, articles, backstories, profiles, groups and UI text, with version history | M |
| S3 | Written content goes draft → fact-check → theological review → waiting for approval → live; film data publishes directly | M |
| S4 | Approver queue: one item at a time, in film order, with the film frame beside it; A approves, C asks for a change | M |
| S5 | Place cards on the real player: pause, pin, drag the hotspot; accept or move agent suggestions | M |
| S6 | Subtitles as a video plus line list; English locked, translate line by line | M |
| S7 | Machine translation creates drafts only; Scripture fields are left for the licensed Bible text | M |
| S8 | Every preview has a language switch | S |
| S9 | Audit log of every change and approval | M |

### 5.4 Pipeline and agents

| ID | Requirement | Pri |
| --- | --- | --- |
| P1 | Nine stages: intake, encode, shots, scenes, transcript, English subtitles, placement, translation, release (`packages/pipeline/pipeline.json`) | M |
| P2 | Intake accepts the final master and scene markers (EDL optional) and removes the 01:00:00:00 offset | M |
| P3 | Agents get only `[{id, text}]` or stills; never timecodes. Outputs must match their schema or are rejected | M |
| P4 | Eight agent configs (transcript, subtitles, scenes, card placement, hotspots, translation, Scripture guard, QA) | M |
| P5 | Each stage shows status and can be re-run alone | S |
| P6 | Any validation error blocks release | M |

### 5.5 Publishing and delivery

| ID | Requirement | Pri |
| --- | --- | --- |
| D1 | Each publish writes a new version folder `/films/<film>/v<n>/`; a small pointer file selects the live version | M |
| D2 | Viewer apps read only from the CDN | M |
| D3 | Rollback = point to the previous version | M |
| D4 | Video segments cached long; pointer file cached short | M |

## 6. Non-functional requirements

| Area | Requirement |
| --- | --- |
| Performance | Video starts in under 3 s on a good connection; pause panel opens in under 100 ms; no dropped frames from the layer on a 2020-era TV |
| Accessibility | WCAG 2.1 AA; text contrast 4.5:1; full keyboard and remote control; captions on by default where the device asks |
| Security | Real sign-in for the Studio; demo sign-in off in production (`FCG_DEMO=0`); keys only in server environment; least-privilege roles |
| Privacy | Collect only what playback and accounts need; no third-party trackers without approval |
| Reliability | A failed publish never affects the live version |
| Design | Sans only; ministry logo used unchanged; tokens from `design/tokens.json`; night theme default |
| Content | Scripture never machine-translated; only verifiable facts; reverent tone |

## 7. Acceptance for launch

1. Film 1 plays on web, iOS, Android and one TV platform from CDN files only.
2. Pausing anywhere shows the correct scene and cards; seeking while paused updates them.
3. `node packages/timeline/cli.js validate` passes with 0 errors for every published language.
4. A test film goes through all nine pipeline stages to a draft release.
5. Dr. Victoria Sarvadi can approve a full film's written content from the queue.
6. English plus at least one more complete language, switched by the globe.

## 8. Phases

| Phase | Delivers |
| --- | --- |
| 1 | Shared packages, publisher, web viewer on Film 1 |
| 2 | API, database and Studio on the new formats |
| 3 | Media service, job runner, agents |
| 4 | Languages at scale; iOS, Android, TV apps |

## 9. Open questions

| # | Question | Owner |
| --- | --- | --- |
| Q1 | Which speech-to-text provider? (benchmark on Film 1 audio) | Tech |
| Q2 | Licensed Bible for each language beyond English (BSB) | Content team |
| Q3 | Where agents and the job runner are hosted | Tech |
| Q4 | Vector originals of the logo from the ministry's designers | Ministry |
| Q5 | Is the shin symbol alone allowed as the app icon? | Dr. Victoria Sarvadi |
| Q6 | Which TV platforms first? | Product |
| Q7 | Accounts at launch: required, optional or none? | Product |
| Q8 | Should loglines, synopses, scene titles and topic names need approval? Viewers read them, but the prototype treats them as film data | Dr. Victoria Sarvadi |
| Q9 | Is sending content to Google (Gemini) for draft translation acceptable? | Ministry |

## 10. Where to find everything

Start with `README.md` and run `node start.js`. Detailed docs are in `docs/`; formats in `schemas/`; shared code in `packages/`; the working prototypes in `reference/`.
