# 07 · Backend and API

The backend is one Node.js process with no npm dependencies. It uses Node 24's built-in `node:sqlite` for storage and `node:http` for the web server. It serves three things from one port: the viewer site at `/`, the Studio at `/admin/`, and a JSON API at `/api/`. Sign-in uses a random session token in an HttpOnly cookie. Every write is checked against the role rules in `server/rules.js` and recorded in the `events` table, which is both the audit log and the review trail. This document explains how to run it, the environment variables, the session model, every route, the error format, logging, and the result of the automated flow test. It also lists what must change before the server faces the internet. All paths are relative to `reference/studio-and-api-v3/`.

## Files

| File | Role |
|---|---|
| `server/server.js` | HTTP server, static files, sessions, the API, workflow actions, media, live updates. |
| `server/db.js` | Opens the SQLite file, creates the tables, small query helpers, password hashing, and `bundleJS()` which builds the viewer's data file. |
| `server/rules.js` | Roles, write rights, workflow steps, translator limits, content checks. |
| `server/translate.js` | AI draft translation through Google Gemini. |
| `server/seed.js` | Builds the database from `data/extracted.json` and creates demo accounts. |
| `tools/flowtest.js` | 26 end-to-end checks of roles and the approval cycle, through the API. |
| `tools/extract.js` | One-time: ran the v2.6 site's data files in a sandbox and wrote `data/extracted.json`. Needs the old v2.6 data scripts in `site/`, which are no longer in this folder. |
| `tools/rename_media.js` | One-time: renamed images to the naming rule. See `06-studio-cms.md`. |

## Running it

Requirements: Node 24 (tested with v24.12.0). No `npm install`.

```sh
cd reference/studio-and-api-v3
node server/seed.js            # once: builds data/fcg.db and the demo accounts
node server/server.js          # starts on http://localhost:8830/
node server/server.js 8900     # or on another port
```

- The seed does nothing if the database already has content. Use `node server/seed.js --reset` to delete `data/fcg.db` (and its WAL files) and rebuild (`seed.js:7`, `seed.js:11`).
- The seed creates ten demo accounts with random passwords. Run the seed; logins are written to `docs/DEMO_ACCOUNTS.md` locally. Do not commit or share that file.
- The server prints the site and CMS addresses on start (`server.js:571`).
- The server always binds to `127.0.0.1` (`server.js:571`). It cannot be reached from another machine without a reverse proxy.

### Environment variables

These are every environment variable the code reads.

| Variable | Read in | Default | Effect |
|---|---|---|---|
| `PORT` | `server.js:14` | `8830` | Port to listen on. A port given as the first command-line argument wins. |
| `FCG_DEMO` | `server.js:11` | on | Demo sign-in. Any value other than `0` keeps it on. Set `FCG_DEMO=0` on any server that faces the internet. |
| `FCG_DB` | `db.js:10` | `data/fcg.db` | Path of the SQLite file. Note that `seed.js --reset` always deletes `data/fcg.db`, not the `FCG_DB` path (`seed.js:7`). |
| `GEMINI_API_KEY` | `translate.js:21` | none | Gemini key for AI translation drafts. Takes priority over key files. |
| `FCG_GEMINI_KEY_FILE` | `translate.js:20` | none | Path of a file holding the key on one line. Checked first; if missing, `~/.fcg/gemini.key` is used. |
| `GEMINI_MODEL` | `translate.js:22` | `gemini-2.5-pro` | Gemini model id. |

If no key is found, translation answers 412 and the Studio explains how to add one. The key is never sent to the browser or stored in the database.

## What is served

| Path | Served from | Notes |
|---|---|---|
| `/api/...` | `api()` in `server.js:354-558` | JSON, except `bundle.js` and `live`. |
| `/admin`, `/admin/...` | `admin/` | `/admin` redirects to `/admin/` (`server.js:340`). |
| `/...` | `site/` (the older v3 viewer, superseded by `reference/viewer-v4`) | Images are at `/img/<name>.jpg`. |

Static files (`serveStatic`, `server.js:333-352`): `index.html` for folder paths, `Last-Modified` and 304 support, `Cache-Control: no-cache`. `.mp4` and `.txt` files get `public, max-age=3600`. Only `GET` and `HEAD` are allowed outside `/api/` (405 otherwise). Paths that leave the folder get 403. There is no range-request support for video.

All API responses carry `Cache-Control: no-store` and `X-Content-Type-Options: nosniff` (`server.js:327-330`).

## Authentication and sessions

- **Passwords** are hashed with scrypt, a 16-byte random salt and a 32-byte key, stored as `salt:hash` (`db.js:70-72`). Checking uses a constant-time compare.
- **Sign-in** `POST /api/login` with `{ email, password }`. Email is trimmed and lower-cased. On failure the server waits 400 ms and answers 401 (`server.js:375-383`).
- **Session**: a 24-byte random hex token stored in `sessions` with an expiry 12 hours ahead. It is sent as cookie `fcg` with `HttpOnly; SameSite=Strict; Path=/; Max-Age=43200`. The cookie has no `Secure` flag.
- **Each request** looks up the token, checks it has not expired and that the user is active (`server.js:31-35`). The role is read fresh each time, so a role change takes effect at once.
- **Sign-out** `POST /api/logout` deletes the session row and clears the cookie.
- **Switching an account off** deletes all its sessions (`server.js:498`).
- **Demo sign-in**: when `FCG_DEMO` is not `0`, `GET /api/demo` lists every active account (id, name, role, language) without sign-in, and `POST /api/demo/login` with `{ id }` signs in as that account with no password (`server.js:389-399`).
- Expired sessions are never deleted from the table; they are only ignored.

### Cross-site protection

Every request to `/api/` that is not `GET` must (`server.js:358-362`):

- have no `Origin` header, or an `Origin` equal to `http://<Host header>` (otherwise 403 "Cross-site request refused."), and
- have `Content-Type` containing `application/json` (otherwise 415).

Together with `SameSite=Strict` this blocks cross-site form posts. Behind an HTTPS proxy the browser's `Origin` is `https://...`, which this check refuses; it must be changed before deployment.

### Permissions

Every route below "Signed in" requires a valid session (401 otherwise, `server.js:401`). Role rules come from `rules.js`:

| Rule | Roles | Source |
|---|---|---|
| `can.write(type)` | See the write table in `06-studio-cms.md` | `rules.js:35-44`, `rules.js:54` |
| `can.editAtStep` | Anyone at `draft`; superadmin, admin, approver, reviewer at later steps | `rules.js:56` |
| `can.review` | reviewer, superadmin | `rules.js:57` |
| `can.approve` | approver | `rules.js:58` |
| `can.place` | superadmin, admin, tech | `rules.js:59` |
| `can.media` | superadmin, admin, tech, contributor, approver | `rules.js:60` |
| `can.restore` | approver, admin, superadmin | `rules.js:61` |
| `can.users` | superadmin, admin | `rules.js:62` |
| `can.audit` | superadmin, admin, tech, approver, analyst | `rules.js:63` |

## Routes

Every route the server answers. "Any method" means the code does not check the method; for non-`GET` calls the cross-site and JSON rules above still apply. An unknown `/api/` path answers 404 "Unknown address." (`server.js:557`).

Common objects:

- **Summary**: `{ id, film_id, type, typeLabel, key, sort, title, state, stateLabel, isLive, signed, updated, by }` (`server.js:41-48`). `state` is the working version's status (`draft`, `factcheck`, `theology`, `approval`), or `live`, or `unsigned` (live, waiting for sign-off).
- **Detail**: a summary plus `live` and `work` (each `{ id, data, status, author, from_id, created_at, updated_at }` or `null`; `work.problems` lists failed content checks), `history` (all versions, newest first, with `by` and `statusLabel`) and `events` (the item's last 100 events) (`server.js:49-57`).

### Public

| Method | Path | Request | Response | Code |
|---|---|---|---|---|
| GET | `/api/bundle.js?film=<id>` | `film` defaults to `tower` | JavaScript defining `TOWER`, `LIBRARY`, `KINDS`, `GROUP`, `LANGS`, `UI`, `TR`, `SUBS`, `CATS`, `COMING`, `HOME_GLOW`, from live versions only | `server.js:365`, `db.js:123` |
| GET | `/api/live` | none | Server-sent events. `hello` on connect, then `live` with `{ film?, items?, media?, stamp }`. Comment ping every 25 s. | `server.js:366-372` |
| POST | `/api/login` | `{ email, password }` | `{ ok: true }` and the `fcg` cookie; 401 on mismatch | `server.js:375-383` |
| POST | `/api/logout` | `{}` | `{ ok: true }`, cookie cleared | `server.js:384-387` |
| GET | `/api/demo` | none | `{ on, users: [{ id, name, role, lang, roleLabel, about }] }`; `users` is empty when demo is off | `server.js:389-390` |
| POST | `/api/demo/login` | `{ id }` | `{ ok: true }` and the cookie; 403 when demo is off, 404 for an unknown or inactive id | `server.js:391-399` |

### Signed in: session and reference data

| Method | Path | Role | Request | Response | Code |
|---|---|---|---|---|---|
| Any | `/api/me` | Any | none | `{ id, email, name, role, lang, roleLabel, roleAbout, demo, can: { approve, review, users, audit, restore, place, media, write: [types] } }` | `server.js:403-406` |
| Any | `/api/meta` | Any | none | `{ roles, types, steps, stepLabels, written, film, langs (ready only), translate: { provider, model, configured, howTo }, films }` | `server.js:407-410` |
| Any | `/api/dashboard` | Any | none | `{ counts: { <state>: n }, queue: { forYou, unsigned, inProgress }, recent: [{ action, note, at, item_id, name, title }] }` | `server.js:412-417` |
| Any | `/api/films` | Any | none | `[{ id, title, sort, status, hero, logline, runtime, cards, articles, frames, waiting }]` | `server.js:512-518` |
| Any | `/api/films/<id>/timeline` | Any | none | `{ film: { id, title, runtime, stream, hero }, scenes: [{ id, n, t, end, title, place, time, img }], cards: [{ id, key, t, title, kind, sub, thumb, state, stateLabel }], frames: [{ id, t, img, points }], captions: [{ id, t, d, en, ... }] }`; 404 for an unknown film | `server.js:233-247`, `server.js:511` |
| Any | `/api/filmbook?film=<id>` | Any | none | `{ film, scenes, cards, captions, people, articles }`, each a summary plus `data`, `liveData`, `changed`. Not used by the Studio. | `server.js:195-201`, `server.js:477` |
| Any | `/api/sources?film=<id>` | Any | none | `[{ ref, kind, uses: [{ id, type, title }], passage, issues: [] }]` | `server.js:301-324`, `server.js:545` |
| Any | `/api/review?film=<id>` | approver, admin, superadmin, reviewer | none | `{ items: [summary + { mode: "change" or "signoff", before, after, group, order, t, frame, last }], scenes: [{ n, title, t }] }` | `server.js:216-230`, `server.js:509` |
| Any | `/api/audit` | `can.audit` | none | Last 400 events except `imported`: `[{ id, action, note, at, item_id, version_id, name, role, title }]` | `server.js:478-482` |

### Signed in: content items

| Method | Path | Role | Request | Response | Code |
|---|---|---|---|---|---|
| GET | `/api/items` | Any | Query: `film` (`tower` default; `platform` for settings), `type`, `q` (text search over title, key and data), `state`, `full=1` (adds `data`) | `[summary]` | `server.js:418-427` |
| POST | `/api/items` | `can.write(type)`, not translator | `{ type, key, film?, data }`. `key` is cleaned to `a-z0-9_-`. `film` is ignored for `setting`. | 201 detail. 409 if the key is used. Written types start as a draft; film data goes live at once. | `server.js:428-440` |
| GET | `/api/items/<id>` | Any | none | detail | `server.js:444` |
| PUT | `/api/items/<id>` | `can.write(type)`; translator limits; `editAtStep` | `{ data }` | detail. Film data and non-wording settings are published at once (and announced); written content saves to the working version. | `server.js:445`, `server.js:65-92` |
| POST | `/api/items/<id>/submit` | `can.write(type)` | `{ note? }` | detail; 400 if not a draft or checks fail | `server.js:130-135` |
| POST | `/api/items/<id>/pass` | `can.review` | `{ note? }` | detail; 400 if not at a review step or checks fail | `server.js:136-141` |
| POST | `/api/items/<id>/sendback` | review or approve; at `approval` approver only | `{ note }` (required) | detail | `server.js:142-147` |
| POST | `/api/items/<id>/approve` | approver | `{ note? }` | detail; announced | `server.js:148-156` |
| POST | `/api/items/<id>/withdraw` | author, admin, superadmin, approver | `{ note? }` | detail | `server.js:157-161` |
| POST | `/api/items/<id>/signoff` | approver | `{ note? }` | detail; 400 if nothing to sign off; announced | `server.js:111-117` |
| POST | `/api/items/<id>/request` | approver or `can.review` | `{ note }` (required) | detail; 400 if a draft already exists | `server.js:118-126` |
| GET | `/api/items/<id>/versions/<versionId>` | Any | none | `{ id, data, status, author, created_at, updated_at, by, statusLabel }` | `server.js:455-459` |
| POST | `/api/items/<id>/restore` | `can.restore` | `{ version }` | detail; new working version at `approval`; 400 if a draft is in progress | `server.js:165-173`, `server.js:460-463` |
| POST | `/api/items/<id>/comment` | Any | `{ note }` (required) | detail | `server.js:464-469` |
| POST | `/api/items/<id>/place` | `can.place`; cards only | `{ t?: number, thumb?: object }` | detail; announced | `server.js:96-106`, `server.js:503-507` |
| POST | `/api/batch` | approver (checked per item) | `{ action: "approve" or "signoff", ids: [], note? }`, up to 500 ids | `{ done: [ids], failed: [{ id, error }] }` | `server.js:470-476` |

### Signed in: people

| Method | Path | Role | Request | Response | Code |
|---|---|---|---|---|---|
| GET | `/api/users` | `can.users` | none | `[{ id, email, name, role, lang, active, created_at }]` | `server.js:483` |
| POST | `/api/users` | `can.users`; only superadmin may add a superadmin | `{ name, email, role, lang?, password }` (8+ characters; `lang` kept only for translators) | 201 `{ id }`; 409 if the email exists | `server.js:484-492` |
| PUT | `/api/users/<id>` | `can.users`; only superadmin may change a superadmin | `{ role?, lang?, active? }` | `{ ok: true }`; 400 if you switch yourself off | `server.js:493-500` |

There is no route to change a name, email or password, or to delete an account.

### Signed in: media and translation

| Method | Path | Role | Request | Response | Code |
|---|---|---|---|---|---|
| GET | `/api/media` | Any | none | `[{ file, title, caption, tags: [], kind, film_id, scene, t, width, height, rev, added_by, created_at, updated_at, sceneTitle, usedBy: [{ id, type, typeLabel, title }] }]` | `server.js:263-267`, `server.js:521` |
| POST | `/api/media/rule` | Any | `{ kind?, film?, scene?, t?, subject?, title? }` | `{ name }`; 400 for an unknown film | `server.js:269-278`, `server.js:522` |
| POST | `/api/media` | `can.media` | `{ data: "data:image/(jpeg/png/webp/heic);base64,...", title?, caption?, tags?, kind?, film?, scene?, t?, subject? }`. Body up to 40 MB, picture up to 30 MB. | 201 media row; 409 if the name exists | `server.js:523-532` |
| PUT | `/api/media/<file>` | `can.media` | `{ data?, title?, caption?, tags?, kind? }` | media row. With `data` the picture is replaced, `rev` goes up and it is announced. | `server.js:533-542` |
| POST | `/api/translate` | `can.write(type)`, not analyst; translator only in own language | `{ id, lang }` (two letters, not `en`) | `{ lang, draft }`. Not saved: the Studio puts it in `data.i18n.<lang>` and saves it as a draft. | `server.js:548-556`, `translate.js:42-61` |

## Errors

All API errors are JSON: `{ "error": "<plain message>" }`. Expected errors are thrown as `Fail(code, message)` (`server.js:61-62`). Anything else answers 500 "Something went wrong on the server." and is printed to the console (`server.js:566-569`).

| Code | When |
|---|---|
| 400 | Bad input, wrong workflow step, failed content checks (messages joined), bad JSON, unknown action |
| 401 | Not signed in, or wrong email and password |
| 403 | Role not allowed; cross-site request; demo sign-in off |
| 404 | Unknown item, version, film, user, image or address |
| 409 | Item key, email or image name already used |
| 412 | Translation asked for but no Gemini key is set |
| 413 | Body over the limit (5 MB default, 40 MB for media) or picture over 30 MB |
| 415 | Non-GET request without a JSON content type |
| 500 | Unexpected error |
| 502 | Gemini error, unreadable reply, or a type with no translatable fields |

## Logging and audit

- **Console**: the start-up message and unexpected errors only. There is no request log.
- **Audit log**: every meaningful action writes a row to `events` through `log()` (`db.js:80-81`): who, what, which item and version, a note, and the time. Actions written by the code: `imported`, `login`, `created`, `edited`, `submitted`, `passed`, `sent_back`, `approved`, `signed_off`, `withdrawn`, `restored`, `published`, `placed`, `comment`, `user_added`, `role_changed`, `media_added`, `media_replaced`, `media_edited`. Field details are in `08-database.md`.
- `GET /api/audit` returns the last 400 (without `imported`). Each item's detail carries its last 100 events. The dashboard shows the last 15 (without `login` and `imported`).
- Nothing deletes events.

## Testing

`tools/flowtest.js` runs 26 checks through the API with the demo sign-in: the full written workflow (writer, fact-check, theology, approver), that the site keeps old wording until approval, sign-off and change requests, that film data publishes directly, placement by tech only, translator limits, the source rule, cross-site refusal, no access without sign-in, the media naming rule, and the 412 answer when no translation key is set. It edits content, so run it on a fresh seed.

```sh
node server/seed.js --reset
node server/server.js 8871 &
node tools/flowtest.js 8871
```

**Result on 12 December 2026** (fresh copy of the folder, fresh seed, Node v24.12.0, port 8871, no Gemini key): **26 passed, 0 failed.** The review list held 63 items.

## Before going public

These items are in the code as it stands. They are fine for a local demo and must be dealt with before the server faces the internet.

| Item | Where | Why it matters |
|---|---|---|
| Demo sign-in is on by default | `server.js:11`, `server.js:389-399` | Anyone who can reach the server can list every account and sign in as any of them, including Super Admin and the approver, with no password. Set `FCG_DEMO=0`, or better, remove the demo routes from production builds. |
| Bound to `127.0.0.1` | `server.js:571` | Needs a reverse proxy or a configurable host. |
| No HTTPS, cookie not `Secure` | `server.js:382` | Add TLS at the proxy and the `Secure` flag. |
| Origin check expects `http://` | `server.js:360` | Behind HTTPS every write would be refused. Compare against a configured public origin. |
| No rate limit on sign-in | `server.js:375-383` | Only a 400 ms delay. Add rate limiting or lockout. |
| No password change or reset | none | Admins set temporary passwords that are never forced to change. |
| Expired sessions never purged | `sessions` table | Grows without limit. |
| Image conversion uses macOS `sips` | `server.js:287` | PNG, WebP and HEIC uploads fail on Linux. JPEG uploads work. |
| Images written into `site/img/` | `server.js:250` | That is the old v3 viewer's folder. Point it at the new viewer's image store. |
| Large uploads held in memory | `server.js:331`, `server.js:525` | 40 MB JSON bodies with base64 images. |
| Malformed URL encoding answers 500 | `server.js:336` | `decodeURIComponent` throws; harmless but noisy. |
| Static path check without separator | `server.js:339` | `startsWith(dir)` would also accept a sibling folder whose name starts the same way. Add a trailing separator. |
| Batch with an unknown id returns a raw JavaScript error | `server.js:473` | Message leaks internals ("Cannot read properties of undefined"). |
| Translation sends content to Google | `translate.js:46` | Confirm this is acceptable for the content before turning it on. |
