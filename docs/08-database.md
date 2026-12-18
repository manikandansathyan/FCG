# 08 · Database

All platform data lives in one SQLite file, `data/fcg.db`, opened with Node's built-in `node:sqlite` in WAL mode with foreign keys on (`server/db.js:10-12`). There are seven tables: films, items, versions, events, users, sessions and media. Content is stored as JSON in versions. An item points to the version that is live on the site and to at most one version in progress, so the site never shows wording that has not been approved. The events table is both the audit log and the review trail. The seed script builds the database from `data/extracted.json` (the merged v2.6 content) and creates the demo accounts. This document lists every table and column, how the tables relate, each content type and its JSON shape, how versioning works, the audit log, and how the seed works. All paths are relative to `reference/studio-and-api-v3/`.

## Location and set-up

| Item | Value |
|---|---|
| File | `data/fcg.db`, or the path in `FCG_DB` (`db.js:10`) |
| Engine | SQLite through `node:sqlite` (`DatabaseSync`) |
| Pragmas | `journal_mode = WAL`, `foreign_keys = ON` (`db.js:12`) |
| Schema | `CREATE TABLE IF NOT EXISTS` on every start (`db.js:14-67`). There are no migrations. |
| Transactions | `tx(fn)` wraps `BEGIN` / `COMMIT` / `ROLLBACK` (`db.js:79`) |

## Tables

### films (`db.js:15-17`)

| Column | Type | Notes |
|---|---|---|
| `id` | TEXT, primary key | Short id, e.g. `tower` |
| `title` | TEXT, not null | |
| `sort` | INTEGER, default 0 | Film number. Used in image names (`FCG01_...`). |
| `status` | TEXT, default `planned` | The seed sets `released` |

### items (`db.js:18-29`)

One row per piece of content.

| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER, primary key | |
| `film_id` | TEXT, references `films.id` | NULL for platform-wide settings |
| `type` | TEXT, not null | `film`, `card`, `scene`, `article`, `person`, `frame`, `caption`, `group`, `backstory`, `setting` |
| `key` | TEXT, not null | Stable id inside the film, e.g. `lamp`. Cannot change. |
| `sort` | REAL, default 0 | Order within its type |
| `live_id` | INTEGER | Version shown on the site. NULL means not live yet. |
| `work_id` | INTEGER | Version in progress. NULL means none. |
| `signed` | INTEGER, default 1 | 0 means live but still waiting for the approver's sign-off |
| `created_at` | TEXT | `datetime('now')`, UTC |
| | | Unique on (`film_id`, `type`, `key`) |

`live_id` and `work_id` are not declared as foreign keys, but always hold `versions.id` values.

### versions (`db.js:30-39`)

Every saved state of every item.

| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER, primary key | |
| `item_id` | INTEGER, not null, references `items.id` | |
| `data` | TEXT, not null | The content, as JSON |
| `status` | TEXT, not null | `draft`, `factcheck`, `theology`, `approval`, `live`, `superseded`, `withdrawn` |
| `author` | INTEGER, references `users.id` | NULL for imported content and for drafts opened by "Ask for a change" |
| `from_id` | INTEGER | The version this one was edited from |
| `created_at`, `updated_at` | TEXT | UTC |

### events (`db.js:40-46`)

Audit log and review trail.

| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER, primary key | |
| `item_id` | INTEGER | NULL for events not about an item (login, users, media) |
| `version_id` | INTEGER | |
| `user_id` | INTEGER | Who did it. NULL for the seed. |
| `action` | TEXT, not null | See "The audit log" |
| `note` | TEXT | Reviewer notes, change requests, details |
| `at` | TEXT | UTC |

### users (`db.js:47-51`)

| Column | Type | Notes |
|---|---|---|
| `id` | INTEGER, primary key | |
| `email` | TEXT, unique, not null | Stored lower-case |
| `name` | TEXT, not null | |
| `role` | TEXT, not null | `superadmin`, `admin`, `tech`, `approver`, `reviewer`, `contributor`, `translator`, `analyst` (`rules.js:3-12`) |
| `lang` | TEXT | Two-letter language for translators; NULL otherwise |
| `pass` | TEXT, not null | `salt:hash`, scrypt (`db.js:70`) |
| `active` | INTEGER, default 1 | 0 means switched off. Users are never deleted. |
| `created_at` | TEXT | |

### sessions (`db.js:52-54`)

| Column | Type | Notes |
|---|---|---|
| `token` | TEXT, primary key | 48 hex characters |
| `user_id` | INTEGER, not null, references `users.id` | |
| `expires` | TEXT, not null | 12 hours after sign-in. Expired rows are ignored, not deleted. |

### media (`db.js:55-63`)

One row per image file in `site/img/`.

| Column | Type | Notes |
|---|---|---|
| `file` | TEXT, primary key | File name without `.jpg`, following the naming rule, e.g. `FCG01_S03_0218_pillar` |
| `title`, `caption` | TEXT, default `''` | |
| `tags` | TEXT, default `'[]'` | JSON list: people, places, objects |
| `kind` | TEXT, default `still` | `frame`, `still`, `poster`, `concept`, `site` |
| `film_id` | TEXT | NULL when not from a film. Not a declared foreign key. |
| `scene` | INTEGER | Scene number, 1-based |
| `t` | REAL | Seconds into the film |
| `width`, `height` | INTEGER | Present in the schema; not filled by any code |
| `rev` | INTEGER, default 1 | Goes up when the picture is replaced |
| `added_by` | INTEGER | User id; not a declared foreign key |
| `created_at`, `updated_at` | TEXT | |

### Indexes (`db.js:64-66`)

`ix_items_film` on `items(film_id, type)`, `ix_versions_item` on `versions(item_id)`, `ix_events_item` on `events(item_id)`.

## Relationships

```
films 1 ──< items >── 1 versions (live_id)
                  >── 1 versions (work_id)
items 1 ──< versions            (versions.item_id)
items 1 ──< events              (events.item_id, not enforced)
users 1 ──< versions            (versions.author)
users 1 ──< events, sessions
media ··· referenced by name from JSON fields img, hero, poster, homeHero, pic, thumb.img
```

Content items refer to each other by key inside the JSON, not by foreign key: a card's `article`, `back` and `rel`, a hotspot's `card`, a scene's `cards`, an article block `["card", key]`, group study `cards` and `article`. Nothing checks these links on save.

## Content types and keys

| Type | Kind | Key used by the seed | Count after seed |
|---|---|---|---|
| `film` | Film data | `tower` | 1 |
| `scene` | Film data | `s01` ... `s10` | 10 |
| `caption` | Film data | `c001` ... `c192` | 192 |
| `frame` | Film data | The frame's image name | 36 |
| `card` | Written | The card id, e.g. `rachel`, `lamp` | 39 |
| `article` | Written | The article key, e.g. `migdaleder` | 11 |
| `backstory` (extra) | Written | e.g. `making` | 1 |
| `person` (character profile) | Written | The cast id, e.g. `elazar` | 8 |
| `group` (group study) | Written | `group` | 1 |
| `setting` `ui.<lang>` | Written (needs approval) | `ui.en`, `ui.es`, `ui.hi` | 3 |
| `setting` `tr` | Written (needs approval) | `tr` | 1 |
| `setting` other | Publishes directly | `langs`, `cats`, `coming`, `kinds`, `homeGlow` | 5 |

The seed reported 308 items. Settings have `film_id` NULL.

## JSON shapes

These are the shapes stored in `versions.data`, taken from the seeded content and the Studio's blank templates (`admin/js/films.js:213-221`). Fields marked optional appear on some items only.

### film

```json
{ "id": "tower", "status": "released", "order": 0, "label": "An original film",
  "title": "The Tower of the Flock", "year": 2026, "runtime": 1695, "languages": 5,
  "hero": "FCG01_cover-tower", "heroPos": "70% 60%", "poster": "FCG01_cover-tower", "posterPos": "...",
  "homeHero": "...", "homePos": "...", "logline": "...", "synopsis": "...",
  "setting": { "place": "...", "time": "...", "span": "..." },
  "path": { "title": "...", "lesson": ["..."], "quiz": [{ "q": "...", "a": ["..."], "c": 0, "why": "..." }] },
  "glow": "#...", "amb": "#...", "stream": "<path to the HLS playlist>" }
```

`runtime` is in seconds. The timeline route serves `stream` as `/` + `stream`.

### scene

```json
{ "t": 0, "title": "Rachel's Tomb", "img": "FCG01_S01_0018_pillar", "pos": "50% 50%",
  "place": "The Jerusalem road", "time": "Before dawn", "desc": "...", "cards": ["rachel", "elazar"] }
```

### caption

```json
{ "t": 10.95, "d": 6.48, "en": "...", "es": "optional", "hi": "optional" }
```

`t` and `d` are seconds. One key per language.

### frame (hotspots)

```json
{ "t": 18, "img": "FCG01_S01_0018_pillar",
  "points": [ { "x": 39, "y": 48, "card": "rachel" } ] }
```

`x` and `y` are percentages of the picture, 0 to 100. Every point must open a card (`rules.js:95-98`).

### card

```json
{ "id": "rachel", "t": 5, "kind": "Place", "title": "...", "sub": "...",
  "thumb": { "img": "FCG01_stone", "z": "cover", "pos": "40% 60%" },
  "overview": ["paragraph", "paragraph"], "onscreen": "...",
  "sources": [ { "ref": "Genesis 35:18-20 (KJV)", "ctx": "why it matters here", "text": "the passage" } ],
  "details": [ ["label", "value"] ], "ask": ["question"],
  "article": "rachel", "back": "optional extra key", "rel": ["related card keys"],
  "convo": "optional", "composite": "optional", "glyph": "optional",
  "i18n": { "es": { "title": "...", "sub": "...", "overview": ["..."], "onscreen": "...",
                    "ask": ["..."], "details": [["...", "..."]],
                    "sources": [ { "ref": "...", "ctx": "...", "text": "", "textNeeded": true } ],
                    "_ai": { "by": "Google Gemini · <model>", "at": "<ISO time>" } } } }
```

`t` and `thumb` are placement, set by tech. A card needs a title and at least one source with a reference. `i18n.<lang>.sources[i].text` is the Scripture passage pasted from the chosen Bible; it is never machine translated. `_ai` marks an unchecked AI draft and is removed when someone edits it.

### article

```json
{ "title": "...", "img": "FCG01_S10_2804_dawn",
  "sources": ["Genesis 35:16-21 (KJV)", "Mishnah Shekalim 7:4"],
  "body": [ ["p", "text"], ["h", "heading"], ["card", "migdaleder"], ["map"],
            ["quote", "text", "who"], ["verse", "ref", "passage"], ["img", "file", "caption"] ],
  "words": 0, "mins": 1,
  "i18n": { "es": { "title": "...", "body": [["p", "..."]], "_ai": {} } } }
```

`sources` is a list of strings (unlike cards). The seeded articles use `p`, `h`, `card` and `map` blocks; the editor also offers `quote`, `verse` and `img`.

### backstory (extra)

```json
{ "title": "Building the world", "kind": "Making of", "dur": "7:10", "img": "FCG01_making", "desc": "...",
  "i18n": { "es": { "title": "...", "kind": "...", "desc": "..." } } }
```

### person (character profile)

```json
{ "id": "elazar", "name": "Elazar", "role": "Chief shepherd", "composite": true, "after": "optional",
  "profile": { "pic": ["FCG01_S03_0808_ear", "210%", "20% 25%"], "about": ["paragraph"], "facts": [["label", "value"]] },
  "appearances": [ [11, "Alone at Rachel's grave before dawn."] ],
  "i18n": { "es": { "role": "...", "profile": { "about": ["..."] } } } }
```

`pic` is `[image, size, position]`. `appearances` is `[seconds, text]`. The seed merges the v2.6 `cast`, `profiles` and `appearances` into this one item (`seed.js:39`), and `assemble()` splits them again for the viewer (`db.js:100-103`).

### group (group study)

```json
{ "en": { "title": "Group study", "sub": "...", "prepare": ["..."],
          "steps": [ { "name": "Open", "min": 10, "body": "...", "reading": { "ref": "...", "text": "..." }, "ask": "..." },
                     { "name": "Explore", "min": 15, "body": "...", "cards": ["sehtamim"] },
                     { "name": "Read", "min": 10, "body": "...", "article": "manger" },
                     { "name": "Discuss", "min": 20, "body": "...", "questions": ["..."] } ],
          "next": "..." },
  "es": { "...": "same shape" }, "hi": { "...": "same shape" } }
```

One top-level key per language. A translator may change only their language's key.

### settings

| Key | Shape |
|---|---|
| `ui.<lang>` | Object of interface strings, e.g. `{ "home": "Home", "film": "The Film", ... }` (217 keys in English) |
| `langs` | `[{ "code": "en", "name": "English", "native": "English", "group": "Global", "ready": true, "audio": true }, ...]`. Only languages with `ready: true` are complete and shown to viewers. |
| `tr` | `{ "<lang>": { "title", "logline", "synopsis", "scenes": [...], "kinds": { "Scripture": "..." } } }`. Card, article and extra titles are not kept here; they are rebuilt from each item's `i18n` when the bundle is made. |
| `cats` | `[{ "id", "kinds": [...], "name": { "<lang>": "..." }, "d": { "<lang>": "..." } }]` |
| `coming` | `[{ "id", "img", "pos", "z"?, "tint", "title": { "<lang>": "..." }, "about": { "<lang>": "..." }, "glow", "amb" }]` |
| `kinds` | `[{ "k": "Scripture", "d": "The verse behind the scene" }, ...]` |
| `homeGlow` | A colour string, e.g. `"#000000"` |

## Versioning

Each item has at most two versions that matter at any time:

| Pointer | Meaning |
|---|---|
| `items.live_id` | The version on the site. Only this version reaches `bundle.js` (`db.js:86-91`). |
| `items.work_id` | The version in progress, if any. Its status is the workflow step. |
| `items.signed` | 0 when the live version still waits for the approver's sign-off |

What happens to versions:

| Event | Versions | Item |
|---|---|---|
| First save of written content | New version, status `draft` | `work_id` set |
| Later saves of the same draft | The working version is updated in place | |
| Submit, pass, send back | The working version's status changes | |
| Approve | Old live version becomes `superseded`; working version becomes `live` | `live_id` = working version, `work_id` = NULL, `signed` = 1 |
| Withdraw | Working version becomes `withdrawn` | `work_id` = NULL |
| Ask for a change | New `draft` copied from the live version, `author` NULL | `work_id` set |
| Save of film data | Old live (and any working version) become `superseded`; new version inserted as `live` | `live_id` = new, `work_id` = NULL, `signed` = 1 |
| Restore | New version at `approval`, copied from the chosen version, `from_id` = that version | `work_id` set |
| Place a card | The live and working versions' `t` or `thumb` are changed in place; no new version | |
| Sign off | No version change | `signed` = 1 |

Old versions are never deleted. Every version can be read through `GET /api/items/<id>/versions/<versionId>` and compared in the Studio. Because placement edits versions in place, a card's earlier times are recorded only in the `placed` event notes.

## The audit log

Every action is written to `events` by `log(action, { item, version, user, note })` (`db.js:80-81`).

| Action | Written when | Code |
|---|---|---|
| `imported` | The seed puts an item live | `seed.js:20` |
| `login` | Sign-in, including demo switch (note "Demo switch") | `server.js:381`, `server.js:397` |
| `created` | A new draft is started | `server.js:90` |
| `edited` | A draft is saved again | `server.js:85` |
| `submitted` | Sent to fact-check | `server.js:135` |
| `passed` | A review step passed; note says which | `server.js:141` |
| `sent_back` | Sent back, or the approver asked for a change | `server.js:124`, `server.js:147` |
| `approved` | Approved and live | `server.js:155` |
| `signed_off` | Imported content approved as it is | `server.js:115` |
| `withdrawn` | Draft withdrawn | `server.js:161` |
| `restored` | Earlier version restored to `approval` | `server.js:172` |
| `published` | Film data saved and live | `server.js:78` |
| `placed` | Card time or picture framing changed | `server.js:104` |
| `comment` | A note added to an item | `server.js:467` |
| `user_added` | Account created | `server.js:490` |
| `role_changed` | Role changed, or account switched on or off | `server.js:497-498` |
| `media_added`, `media_replaced`, `media_edited` | Image added, replaced, or its title, caption or tags changed; the note is the file name | `server.js:530`, `server.js:537`, `server.js:540` |

The comment in `db.js:43` lists an older, shorter set of actions; the table above is what the code writes.

## How the seed works

`node server/seed.js [--reset]` (`server/seed.js`):

1. With `--reset`, deletes `data/fcg.db`, `fcg.db-wal` and `fcg.db-shm` (`seed.js:7`).
2. Opens the database (creating tables). If `items` already has rows, it stops with a message (`seed.js:11`).
3. Reads `data/extracted.json`: `TOWER`, `UI`, `SUBS`, `GROUP`, `LANGS`, `TR`, `CATS`, `COMING`, `KINDS` (plus `PRON`, `MAP_NAMES`, which the seed does not use).
4. In one transaction (`seed.js:23-68`):
   - Inserts the film `tower` with sort 1 and status `released`.
   - Moves translated titles for cards, articles and extras out of `TR` and into each item's `i18n.<lang>`, so a translation travels with its English and goes through the same approval (`seed.js:27-33`).
   - Inserts every item with one `live` version and an `imported` event (`put`, `seed.js:16-21`). Written items get `signed = 0` so they wait for the approver's sign-off; film data gets `signed = 1`.
   - Merges each cast member's profile and appearances into one `person` item, and each frame's hotspots into its `frame` item.
   - Inserts the settings (`ui.<lang>`, `langs`, `tr`, `cats`, `coming`, `kinds`, `homeGlow`).
   - Adds a `media` row for every `.jpg` in `site/img/`, reading kind, scene and time from the file name, and taking a title from the first card, scene or article that uses it (`seed.js:52-67`).
5. Creates ten demo accounts, one or more per role, including Dr. Victoria Sarvadi as the approver and one translator each for Spanish and Hindi. Each gets a random password. Run the seed; logins are written to `docs/DEMO_ACCOUNTS.md` locally (`seed.js:70-89`). That file must not be committed or shared.

The live bundle after a fresh seed matches the v2.6 content, because all imported content is live from the start.

## Notes

- `POST /api/items` inserts the item row before saving its first version, outside a transaction (`server.js:437-438`). If the first save fails a check, an item with no versions is left behind, and it shows as "Live" because `signed` defaults to 1.
- New items get `sort` = the highest `sort` of that type across all films, plus one (`server.js:436`).
- The `media` table and the files in `site/img/` can drift: nothing removes rows for deleted files, and the seed only reads files present at seed time.
