# Pipeline and agents

A new film moves through nine stages from the editor's delivery to a release on the CDN. Code does everything that must be exact (times, frames, encoding, validation, publishing). Agents (AI models with fixed instructions) do the language and judgement work and write **drafts only**. People approve written text at two gates. The stage list is `packages/pipeline/pipeline.json`; the eight agent configs are in `packages/pipeline/agents/`.

## The stages

| # | Stage | Done by | Output | Gate |
| --- | --- | --- | --- | --- |
| 1 | Intake | Code | Checksums, probe, offset removed | |
| 2 | Encode | Code (ffmpeg) | HLS: `film.txt`, `init.mp4`, `seg###.mp4`, stills | |
| 3 | Shots | Code | `shots` from EDL or scene-change detection | |
| 4 | Scenes | Code + scenes agent | Times from the editor's markers; titles, place, time of day | |
| 5 | Transcript | Transcript agent | Words aligned to the script | |
| 6 | English subtitles | Subtitle agent + code | Lines (agent), frame-snapped times and gaps (code) | Victoria approves English text |
| 7 | Placement | Placement + hotspot agents, tech team | Placements and hotspots; people accept or move them | |
| 8 | Translation | Translation + Scripture guard agents | Subtitles and cards per language, by id | Victoria approves each language |
| 9 | Release | Code + QA agent | `validate` passes; QA report; new CDN version | |

The editor does **not** recut the film by scene. They deliver the final master plus scene markers (and optionally a video-only EDL for exact shot cuts). Watch for the 01:00:00:00 start offset in the markers.

## The agent contract

Every agent folder has three files:

| File | Purpose |
| --- | --- |
| `instructions.md` | The job, the inputs, the rules. Sent as the system prompt |
| `tools.json` | Read-only tools the harness gives it (read script, read still…) |
| `output.schema.json` | The only shape accepted back |

Rules the harness enforces:

1. **Models never see or produce timecodes.** They get `[{id, text}]` (or stills) and return the same ids.
2. Output is parsed and checked against `output.schema.json`. Wrong shape: one retry, then the stage fails with the reason.
3. Ids must come back exactly: same set, same order. Anything else is rejected.
4. Code merges results onto the timeline (for example, English times onto translated lines) and runs `validate()`.
5. Everything an agent writes is a draft until code validates it and, for written text, the approver approves it.

Run the demo of this contract (no key needed):

```bash
node packages/pipeline/demo-translation.js           # mock translator
node packages/pipeline/demo-translation.js es --live # real Gemini call; key in GEMINI_API_KEY or ~/.fcg/gemini.key
```

## The eight agents

| Agent | Job |
| --- | --- |
| `transcript` | Speech-to-text aligned to the script; marks changed and unclear words |
| `subtitles-en` | Splits the transcript into lines that meet the subtitle rules; returns word indexes, not times |
| `scenes` | Titles, place and time of day for each scene, from the script |
| `card-placement` | Proposes which card goes where, preferring line, shot or scene anchors |
| `hotspots` | Suggests x, y on the still; never on a face; none if unclear |
| `translation` | Translates `[{id, text}]` per language; skips Scripture |
| `scripture-guard` | Finds every Scripture quote; code inserts the licensed Bible text; blocks a language with no licensed Bible |
| `qa` | Reads validation results and a contact sheet; writes a short pass/fail report |

## Hosting the runner (open)

Any job queue works (for example a Postgres-backed queue or a managed workflow service). Each stage is idempotent and can be re-run alone. Store every agent input and output for audit. Model choice per agent is configuration; the prototype uses Gemini (`gemini-2.5-pro`) for translation. The speech-to-text provider is still to be chosen by benchmark on Film 1's audio.
