# 06 · Studio (the CMS)

The Studio is the content management system for The First Century Genesis. It is a plain HTML and JavaScript app with no build step, served by the Node server at `/admin/`. The team uses it to write and translate the written content (cards, articles, character profiles, extras, group study, interface text), to keep the film data right (scenes, captions, hotspot frames, film details, card timing), and to manage images. Written content moves through draft, fact-check, theological review and approval; only the approver, Dr. Victoria Sarvadi, can put it live. Film data publishes at once and is logged. Whatever is live is turned into one JavaScript file, `/api/bundle.js`, which the viewer loads. This document covers every screen, what each role can do there, the workflow, publishing, review, translation and media. The code is in `reference/studio-and-api-v3/admin/` (front end) and `reference/studio-and-api-v3/server/` (rules and API).

All paths below are relative to `reference/studio-and-api-v3/`.

## Where the code lives

| File | What it holds |
|---|---|
| `admin/index.html` | Styles and the page shell. Loads the scripts below in order, then calls `boot()` (`admin/index.html:379-387`). |
| `admin/js/core.js` | API helper, sign-in screen, side navigation, modal, hash router (`core.js:142-166`). |
| `admin/js/admin.js` | Home, History, People and access. |
| `admin/js/review.js` | Review and approve (the approver's screen) and the reviewers' queue. |
| `admin/js/films.js` | Films list and the film workspace tabs (timeline, cards, articles, profiles, extras, captions, languages). |
| `admin/js/editors.js` | Card editor, article editor, generic editor, hotspot editor, image picker, AI draft button. |
| `admin/js/content.js` | Viewer-style preview, word diff, workflow buttons (`actionsFor`, `content.js:126-139`). |
| `admin/js/library.js` | Images library (upload, rename, replace) and Sources. |
| `server/rules.js` | Roles, who may write what, workflow steps, content checks. Every rule the server enforces is here. |
| `server/server.js` | The API the Studio calls. See `07-backend-api.md`. |

The Studio only hides what a role cannot do. The server enforces every rule again (`core.js:2`, `server.js:62`).

## Roles

Roles are defined in `server/rules.js:3-12`. Write rights per content type are in `rules.js:35-44`. Other rights are in `rules.js:52-64`.

| Role (label) | Can write | Other rights |
|---|---|---|
| `superadmin` (Super Admin) | All written types, all film data, settings | Fact-check and theology steps (`can.review`), restore, place cards, images, users (can add or change a Super Admin), history. Cannot approve. |
| `admin` (Admin) | All written types, all film data, settings | Restore, place cards, images, users (not Super Admins), history. Cannot pass review steps or approve. |
| `tech` (Tech) | Film data (film, scene, caption, frame) and settings | Place cards on the timeline, images, history. Cannot change card wording. |
| `approver` (Approver) | All written types and settings | The only role that can approve or sign off (`rules.js:58`). Restore, images, history. |
| `reviewer` (Reviewer) | All written types | Pass or send back at fact-check and theology. |
| `contributor` (Writer) | All written types | Images. Submits drafts for review. |
| `translator` (Translator) | Written types and settings, but only their own language inside them (`rules.js:67-81`) | None. Cannot create items (`server.js:431`). |
| `analyst` (Analyst) | Nothing | History. Can read everything. |

Written types are `card`, `article`, `backstory`, `person`, `group` (`rules.js:32`). Film data types are `film`, `scene`, `caption`, `frame` (`rules.js:33`). Settings whose key starts with `ui.`, and the `tr` setting, count as written content and need approval; other settings publish at once (`rules.js:34`).

The seed creates one approver account, Dr. Victoria Sarvadi. The code does not stop an admin from giving the approver role to someone else (`server.js:497`). Keeping a single approver is an operating rule, not a code rule.

## Signing in

`showLogin()` (`core.js:63-81`) asks the server whether demo mode is on (`GET /api/demo`).

- Demo mode on (the default; see `07-backend-api.md`): the screen lists every active account, grouped as "Victoria and her team", "Writers and translators" and "Platform team". One click signs in as that person (`POST /api/demo/login`). An email and password form is also offered.
- Demo mode off: only the email and password form is shown (`POST /api/login`).

Run the seed to create the demo accounts. Their logins are written to `docs/DEMO_ACCOUNTS.md` inside the code folder, on your machine only. Do not commit or share that file.

When demo mode is on, the side bar also has a "View as" menu that switches account in one step (`core.js:114`, `core.js:122`).

## Navigation and screens

The side bar is built by `NAV()` (`core.js:95-106`). Routes are hash routes handled by `route()` (`core.js:151-163`).

| Side bar item | Route | Shown to | Notes |
|---|---|---|---|
| Home | `#/home` | Everyone | |
| Review and approve / Review queue | `#/review` | Approver, reviewer, admin, superadmin | Badge shows how many items wait (`core.js:108-111`). |
| Films | `#/films`, `#/film/<id>/<tab>` | Everyone | |
| Images | `#/media` | Everyone except translators | Upload and edit only with `can.media`. |
| Sources | `#/sources` | Everyone except tech | |
| History | `#/history` | `can.audit`: superadmin, admin, tech, approver, analyst | |
| People and access | `#/users` | `can.users`: superadmin, admin | |
| Open the live site | `/` (new tab) | Everyone | |

Editor routes, opened from lists: `#/card/<id>`, `#/article/<id>`, `#/frame/<id>`, `#/item/<id>`. Which editor opens is decided by `editorHref()` (`core.js:170`). Any editor accepts `?lang=<code>` to open in a language.

### Home (`admin.js:6-41`)

Calls `GET /api/dashboard` and `GET /api/films`.

- Approver and reviewer: a large count of items waiting for them, with "Start review".
- Writer and translator: count of open drafts, with a link to the cards.
- Tech: links to the timeline and Images.
- Analyst: a note that the account is read-only.
- Everyone: four tiles (waiting for sign-off, drafts, with reviewers, live), the films, "For you" (from the server's queue; hidden for approver and reviewer), and the last 15 actions.

### Review (`review.js`)

See "Review flow for the approver" below.

### Films (`films.js:3-10`)

A card per film from `GET /api/films`, with counts of cards, articles, hotspot frames and items waiting for approval. A fixed "Coming soon" tile is drawn after the real films.

### Film workspace (`films.js:12-26`)

Seven tabs.

| Tab | Function | What it shows | Who can change things |
|---|---|---|---|
| Timeline | `filmTimeline` (`films.js:31-137`) | The film (HLS stream) with lanes for scenes, cards, hotspot frames and captions. A side panel shows the scene at the playhead, or the selected card or frame. Hotspots are drawn over the picture only while the video is paused (`films.js:118-122`), the same way viewers see them. | Tech, admin and superadmin (`can.place`) can drag a card marker or type a time to move a card. This calls `POST /api/items/<id>/place` and is live at once. |
| Cards | `filmCards` (`films.js:140-158`) | Cards grouped by scene, with search and a status filter. | "New card" for roles that write cards, except translators. |
| Articles | `filmList` (`films.js:161-169`) | List of articles with status. | "New article" for writers of articles, except translators. |
| Character profiles | `filmList` | List of `person` items. | "New character profile", same rule. |
| Extras and study | `filmExtras` (`films.js:170-177`) | Two lists: written extras and group study (approved by Victoria), and film details and scenes (film data). | Opens the generic editor. |
| Captions | `filmCaptions` (`films.js:180-187`) | All captions in every language present. | Rows open the generic editor only for roles that write captions (tech, admin, superadmin). |
| Languages | `filmLanguages` (`films.js:190-210`) | A grid of cards, articles, extras and profiles against each language: translated, partly translated, AI draft not yet checked, or not started. Translators see only their own language. | Each cell opens the editor in that language. |

"New ..." (`films.js:222-229`) asks for a short name. The name becomes the item key and cannot change later. It then calls `POST /api/items` with a blank shape for that type (`films.js:213-221`).

### Card editor (`editors.js:93-198`)

- English mode: title, subtitle, kind, overview paragraphs, on-screen text, sources (reference, why it matters, passage), facts, questions, related cards, linked article, linked extra, placement (time and picture framing).
- Language mode: the English sits above each field and the translation is typed below. Scripture passages have their own field with the hint to paste from the chosen Bible version.
- Written content saves itself as a draft 1.2 seconds after typing stops (`autosaver`, `editors.js:8-29`). Nothing reaches the site until the approver approves.
- The time a card appears and its picture framing are placement, not wording. For a live card, roles with `can.place` change them through `POST /api/items/<id>/place`; for everyone else the server keeps the existing values (`server.js:70`).
- Source references autocomplete from the Sources list. Picking a known reference fills an empty passage from it (`editors.js:174`).
- The right side shows the workflow panel, a viewer-style preview in the chosen language, and the history with "Compare", "Restore" and notes.

### Article editor (`editors.js:235-312`)

Block editor. Block kinds: paragraph `p`, heading `h`, quotation `quote`, Scripture `verse`, picture `img`, inline card `card`, map `map` (`editors.js:234`). Word count and minutes to read are recalculated on save (220 words a minute, `editors.js:240-241`). Language mode shows each English block with a translation field; card and map blocks have no wording.

### Generic editor (`editors.js:317-340`)

Used for character profiles, extras, group study, interface text and other settings, scenes, captions and film details. It builds a form from the JSON (`form()`, `editors.js:344-395`): image fields get a picker, `t` and `runtime` are shown as mm:ss, `card` fields are a card picker.

- Written types save as drafts as you type.
- Film data and non-wording settings show a "Publish" button. Nothing is saved until Publish; then the change is live at once (`editors.js:326-328`).
- Translators can edit only their language's fields (`editors.js:329`).

### Hotspot editor (`editors.js:401-436`)

Shows the paused frame. Click to add a hotspot, drag to move it, choose which card it opens, delete it. A warning appears above five hotspots. "Publish hotspots" sends `PUT /api/items/<id>`; frames are film data, so this is live at once. The server rejects a hotspot outside the frame or without a card (`rules.js:95-98`).

### Images (`library.js:6-90`)

See "Images: upload and naming" below.

### Sources (`library.js:93-110`)

One list of every reference used in cards and articles of the film, grouped as Scripture, Torah, Mishnah and Talmud, Targum and Midrash, History, Other reference (`server.js:294-300`). Each shows where it is used and the passage. Flags: a Scripture reference with no Bible version, and the same reference written two ways (`server.js:316-321`). Read-only.

### History (`admin.js:43-60`)

The last 400 audit events (`GET /api/audit`), filterable by person and action. Rows link to the item.

### People and access (`admin.js:62-79`)

List of accounts, change a role, switch an account off or on, add a person (name, email, role, language for translators, temporary password of 8 or more characters). Only a Super Admin can add or change a Super Admin. You cannot switch off your own account. There is no password change or reset screen.

## The content workflow

There are two kinds of content (`rules.js:28-34`).

| Kind | Types | Path to the site |
|---|---|---|
| Written content | `card`, `article`, `backstory`, `person`, `group`, settings `ui.*` and `tr` | Draft, fact-check, theological review, approval by the approver. Only then live. |
| Film data | `film`, `scene`, `caption`, `frame`, other settings | Saved and live at once. The old version is kept in history and the change is logged as `published` (`server.js:71-81`). |

### Written content states

The working version of an item has a status (`rules.js:48-50`). The live version is separate, so the site keeps showing the old wording until the new one is approved.

```
draft ──submit──▶ factcheck ──pass──▶ theology ──pass──▶ approval ──approve──▶ live
  ▲                   │                   │                  │
  └──────sendback─────┴───────────────────┴──────────────────┘
```

| Action | Endpoint | Who | From | Result | Code |
|---|---|---|---|---|---|
| Save | `PUT /api/items/<id>` | Roles that write the type. At steps past draft only superadmin, admin, approver, reviewer (`rules.js:56`). | none or draft | Creates or updates the working version. | `server.js:65-92` |
| Submit | `POST .../submit` | Roles that write the type | draft | `factcheck`. Blocked if the content checks fail. | `server.js:130-135` |
| Pass | `POST .../pass` | Reviewer or superadmin | factcheck, theology | Next step. Blocked if checks fail. | `server.js:136-141` |
| Send back | `POST .../sendback` | Reviewer or approver; at `approval` only the approver. A note is required. | any step except draft | `draft` | `server.js:142-147` |
| Approve | `POST .../approve` | Approver only | any step, including draft | Working version becomes live; old live becomes `superseded`. If not from `approval`, the log notes "Approved directly from ...". | `server.js:148-156` |
| Withdraw | `POST .../withdraw` | The author, admin, superadmin, approver | any step | Working version becomes `withdrawn`; the live version stays. | `server.js:157-161` |
| Sign off | `POST .../signoff` | Approver only | live but unsigned, no draft | Marks the live version as signed. | `server.js:111-117` |
| Ask for a change | `POST .../request` | Approver or reviewer. A note is required. | live, no draft | Opens a new draft copied from the live version, with no author. | `server.js:118-126` |
| Restore | `POST .../restore` | Approver, admin, superadmin | no draft in progress | Copies an earlier version into a new working version at `approval`. | `server.js:165-173` |
| Comment | `POST .../comment` | Any signed-in user | any | Adds a `comment` event. | `server.js:464-469` |

Content checks (`rules.js:84-100`): a card needs a title and at least one source with a reference; an article needs a title and at least one source; every hotspot must be inside the frame and open a card.

### Content imported by the seed

The seed puts all imported content live so the site works at once. Written items are marked `signed = 0`, so they wait in the approver's list as "Live, waiting for sign-off" (`seed.js:15-21`). She either signs each off as it is or asks for a change.

### Placement

Placement is when a card appears (`t`) and how its picture is framed (`thumb`). Only superadmin, admin and tech can change it (`rules.js:46`). `POST /api/items/<id>/place` patches both the live and the working version in place, without a review round, and logs `placed` (`server.js:96-106`). Writers' edits to `t` and `thumb` are ignored by the server (`server.js:70`).

### Translators

A translator has one language (`users.lang`). On written items the server compares the data with their language removed; if anything else changed, the save is refused (`rules.js:71-74`). On settings they may edit only `ui.<their language>`. On group study only the top-level key for their language may change. Translations are saved inside each item as `data.i18n.<lang>` and go through the same review and approval as English.

## Publishing: how the viewer gets its data

The viewer does not read the database. It loads one generated script:

```html
<script src="/api/bundle.js?film=tower"></script>
```

`GET /api/bundle.js` (`server.js:365`) calls `bundleJS(filmId)` (`db.js:123-138`), which calls `assemble(filmId)` (`db.js:92-122`). `assemble` reads only the version each item points to as live (`items.live_id`). Drafts and anything in review never reach the bundle (`db.js:84-85`).

The bundle defines these globals:

| Global | Built from |
|---|---|
| `TOWER` | The `film` item's data, plus `cards` (array), `scenes` (array), `articles` (by key), `backstories` (by key), `cast` (person data without profile, appearances and i18n), `profiles` and `appearances` (by person id), `shots` (frames without points) and `hotspots` (points by frame image). The `i18n` working data is stripped from cards, articles and extras (`db.js:117-119`). |
| `LIBRARY` | `{ films: [TOWER] }` |
| `KINDS`, `CATS`, `COMING`, `LANGS` | Platform settings `kinds`, `cats`, `coming`, `langs` |
| `GROUP` | The `group` item's data |
| `UI` | Settings `ui.<lang>`, keyed by language |
| `TR` | The `tr` setting, plus translated titles rebuilt from each card, article and extra's `i18n` (`db.js:111-116`). A language entry is added only when that item has a translated `title`. |
| `SUBS` | Captions, sorted by time |
| `HOME_GLOW` | Setting `homeGlow` (default `#000000`) |

`LANGS` in the bundle is the full language list, each with a `ready` flag. The Studio's own language list keeps only `ready` languages (`server.js:408`). The viewer must likewise show only ready, complete languages; the bundle does not filter them.

Scripture passages are never machine translated, and the viewer shows cards only on pause. The bundle supplies the data for both rules; the viewer applies them (see the viewer documents).

### Live updates

The server keeps a server-sent events stream at `GET /api/live` (`server.js:366-372`). It sends `event: live` when something goes live (`announce`, `server.js:23-27`):

- an approve or sign-off (`server.js:452`, `server.js:474`),
- film data saved through `PUT /api/items/<id>` (`server.js:445`),
- a card placed (`server.js:505`),
- an image replaced (`server.js:537`).

The v3 viewer's `site/live.js` listens, fetches `/api/bundle.js` again and swaps the data in place without a reload. A replaced image's new revision stamp is passed as `media` so the viewer can bust its cache.

## Review flow for the approver

Screen: `#/review` (`review.js`). Data: `GET /api/review?film=tower` (`server.js:216-230`).

What is in the list:

- For the approver, admin and superadmin: written items whose working version is at `approval` ("Changed wording"), and live items not yet signed off ("Already on the site").
- For reviewers: written items at `factcheck` or `theology`.
- Only written content (`needsApproval`). Film data never appears here.

How it is ordered: cards are grouped by scene, in film order, using the scene each card's time falls in. Then articles, character profiles, extras, group study and interface wording (`server.js:215`, `server.js:224-228`). Within a group, changed items come before sign-offs, then by time.

What she sees for each item:

- A preview, as viewers will see it, in any language (language switch at the top).
- For changed wording, "What changed": a word-level diff of the live version against the new one (`content.js:83-111`). In English the translations are left out of the diff.
- The film frame at the card's moment (`frameAt`, `server.js:211-214`) and a link to watch that moment.
- The last note from a reviewer or writer.
- A note when a language has no translation yet.

What she can do:

| Button | Key | Calls |
|---|---|---|
| Approve (changed) / Approve as it is (sign-off) | A | `.../approve` or `.../signoff` |
| Ask for a change | C | `.../sendback` (changed) or `.../request` (sign-off), with her note |
| Previous / Skip | Left / Right arrow | |
| Approve N (per group) | | `POST /api/batch`, after a confirm dialog |

Reviewers see "Fact-check passed" or "Theology passed" and "Send back". Admins can open the list but have no action buttons there. Approval puts the content live at once and the viewer updates through the live stream.

## Translation

Translation is triggered by a person, never automatically.

1. Open a card, article, extra or character profile and switch the language bar to a language other than English.
2. Press "Draft the <language> with AI" (`langBar`, `editors.js:74-79`). The button shows only to someone who can edit now and, for a translator, only in their language.
3. The Studio calls `POST /api/translate` with `{ id, lang }` (`editors.js:85`, `server.js:548-556`). The server reads the working version (or the live one), picks the written fields (`translate.js:12-18`) and sends them to Google Gemini (`translate.js:42-61`).
4. The draft comes back and is placed in `data.i18n.<lang>` in the editor. It is saved as a draft like any edit. It is marked `_ai` until someone edits it (`editors.js:155`), and the Languages tab shows it as "AI draft, not yet checked".
5. It then goes through fact-check, theology and approval like any wording.

Rules built into the code:

- Scripture passages are never machine translated. The prompt tells the model not to translate or quote Scripture (`translate.js:35`). For cards, every source's passage is returned empty with `textNeeded: true` when the English had a passage (`translate.js:57`). The team pastes the passage from the Bible version chosen for that language.
- Bible version labels like "(KJV)" are replaced with "(VERSION)" for the team to fill in (`translate.js:33-34`).
- Types with translatable fields: `card`, `article`, `backstory`, `person`. Others return an error.
- The key is read on the server only (environment or a key file). It is never sent to the browser or stored in the database. If no key is set, the server answers 412 with how to add one, and the Languages tab shows the same note.

## Images: upload and naming

Images live as JPEG files in `site/img/` and as rows in the `media` table. Content refers to an image by its file name without `.jpg` (fields `img`, `hero`, `poster`, `homeHero`, `pic`, `thumb.img`).

### Naming rule

`mediaName()` (`server.js:269-278`) builds the name from what the person says about the picture:

| Picture | Name | Example |
|---|---|---|
| Film frame at a known moment | `FCG<film>_S<scene>_<mmss>_<subject>` | `FCG01_S03_0338_shepherd-boy` |
| Film image, scene known | `FCG<film>_S<scene>_<subject>` | `FCG01_S03_pillar` |
| Film image, no scene | `FCG<film>_<subject>` | `FCG01_cover-tower` |
| Concept art for a film to come | `CONCEPT_<subject>` | `CONCEPT_tower` |
| Site artwork | `SITE_<subject>` | `SITE_study` |

`<film>` is the film's `sort` number, two digits. The subject is lower-cased, accents removed, non-letters replaced with hyphens, 40 characters at most.

### Upload

1. On the Images screen, drop files or choose them (JPEG, PNG, WebP or HEIC).
2. For each file a dialog asks where it is from (this film, concept art, site artwork), the scene, the moment (mm:ss), what it shows, a title, caption and tags. If a moment is given without a scene, the scene is filled in from the timeline.
3. The name is previewed live through `POST /api/media/rule`.
4. "Add to the library" sends `POST /api/media` with the picture as a base64 data URL (`library.js:63`).
5. The server refuses a name that already exists (409), writes `site/img/<name>.jpg` and adds a `media` row (`server.js:523-532`). JPEG files are written as they are, after a magic-byte check. PNG, WebP and HEIC are converted to JPEG with the macOS `sips` tool (`server.js:279-290`). Limit 30 MB per picture.

### Replace and edit

Opening an image shows its name, kind, scene and time, title, caption, tags and every item that uses it (`mediaUsage`, `server.js:251-262`). "Replace the picture" keeps the name, so every card, scene and article using it shows the new picture; the row's `rev` goes up and the viewer is told through the live stream (`server.js:537`). Title, caption and tags can be edited. The file name cannot be changed from the Studio.

### One-time rename tool

`tools/rename_media.js` was run once to give the old v2.6 images names that follow the rule. It renames files in `site/img/`, rewrites only image fields in `data/extracted.json`, keeps a copy as `data/extracted_v2.6_names.json`, and writes the old-to-new map to `data/media_names.json`. It does nothing if that map already exists. Four files named directly in the v3 viewer code were left as they were (`rename_media.js:17`).

## Things to know

- The Studio and parts of the server assume one film, `tower` (for example `review.js:6`, `editors.js:94`, `server.js:264`). Adding a second film needs these made film-aware.
- The video player in the timeline loads `/hls.min.js` from the viewer folder (`admin/index.html:379`).
- Approving from a step before `approval` is allowed for the approver and is logged as such. This means she can skip fact-check and theology.
- A restored version of film data goes to `approval` and needs the approver, unlike other film data changes. It does not appear on the review screen, only in the Home queue (`server.js:170`, `server.js:220`).
- New cards created by writers have no time and no picture until the tech team places them, because the server drops `t` and `thumb` from writers' saves (`server.js:70`).
