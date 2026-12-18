# Architecture

The platform has two sides joined by a publish step. The **Studio side** is where people and agents prepare a film: media, timeline, cards, translations and approval. The **viewer side** is static: apps read versioned JSON files and the HLS stream from a CDN and never talk to the Studio's database. This page shows the parts, what each one owns, and the recommended build order. The code in `reference/` is a working prototype of most parts; `packages/` holds the clean, shared pieces to build on.

## The parts

```
                    STUDIO SIDE (private)                                   VIEWER SIDE (public)

  Editor ──master + scene markers──▶ [ media service ]──HLS──────────────┐
                                       ffmpeg, stills                     │
                                            │                             ▼
  Agents ◀──[{id,text}] only──▶ [ job runner ]──drafts──▶ [ API + DB ]   [ CDN ]
  (8 configs)                    pipeline stages          Studio data     /films/<film>/v<n>/
                                                              │              timeline.json
  Content team ──▶ [ Studio web app ] ◀──────────────────────┤              cards.<lang>.json
  Victoria (approve)                                          │              film/ (HLS)
                                                              ▼              ▲
                                                       [ publisher ]─────────┘
                                                       validate → write a new version folder
                                                                             │
                                                     Viewer apps (web, iOS, Android, TV) ◀┘
                                                     player SDK = fcg-timeline.js + fcg-player.js
```

## Modules

| Module | Kind | Owns | Starts from |
| --- | --- | --- | --- |
| `timeline-schema` | Shared package | The file formats | `schemas/*.json` |
| `validators` | Shared package | Release checks (block on any error) | `packages/timeline/fcg-timeline.js` `validate()` |
| `player-sdk` | Shared package | Clock, lookups, pause state, hotspot positions | `packages/player-sdk/fcg-player.js` |
| Viewer | App | Home, films, season, topics, player, languages | `reference/viewer-v4` |
| Studio | App | Editing, review, approval, translation, placement | `reference/studio-and-api-v3/admin` |
| API + DB | Service | Content items, versions, roles, audit log | `reference/studio-and-api-v3/server` |
| Media | Service | Intake, encode to HLS, stills, shot detection | `packages/media` |
| Job runner | Service | Runs the 9 pipeline stages, retries, status | `packages/pipeline/pipeline.json` |
| Agents | Configs | 8 agents: instructions, tools, output schema | `packages/pipeline/agents/*` |
| Publisher | Service | Validate, then write a new version folder to the CDN | `packages/timeline/cli.js validate` + docs/10 |

## Why it is split this way

- **Static viewer side.** Millions of plays cost only CDN bandwidth. A bad publish cannot break a film that is playing: each publish is a new folder, and the app switches by reading one small pointer file.
- **Cards and times are separate files.** Re-timing a film never touches approved text, and translated text never touches times.
- **Agents write drafts only.** Every agent output is checked by code against a schema, then by people where the rules require it.

## Build order (recommended)

1. **Shared packages and the publisher**, using Film 1 (`samples/film-01-tower`). Done when the viewer plays Film 1 from CDN files only.
2. **API and Studio** for the new file formats: edit cards, place them, approve, publish.
3. **Media, job runner and agents**: a new film goes from delivery to draft timeline with no manual timing.
4. **Languages and TV apps.**

## Today's prototype versus the target

| Area | Prototype (in `reference/`) | Target |
| --- | --- | --- |
| Data to viewer | Studio writes one `bundle.js` with all content | Versioned `timeline.json` + `cards.<lang>.json` per film on a CDN |
| Timing | Seconds on cards (`t`) | Milliseconds on placements, anchored to line, shot, scene or time |
| Database | SQLite (`node:sqlite`) | Any SQL database; Postgres suggested |
| Hosting | One Mac, 127.0.0.1 | Server for Studio/API; CDN for viewer files and video |
| Auth | Demo one-click accounts | Real sign-in; demo off (`FCG_DEMO=0`) |
