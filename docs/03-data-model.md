# Data model: timeline and cards

Each film is published as two kinds of file. `timeline.json` says **when** (scenes, shots, subtitles, placements). `cards.<lang>.json` says **what** (the text and images of each card, one file per language). A placement links the two by card id. The schemas are in `schemas/`; real Film 1 files are in `samples/film-01-tower/`.

## Units and the zero point

- Every time is a whole number of **milliseconds**.
- Every time sits on a **frame** at 24 fps (one frame = 41.667 ms). Use `snap()` from `packages/timeline/fcg-timeline.js`.
- **0 ms = the first frame of the streamed master.** Editors' timelines usually start at 01:00:00:00; that offset is removed at intake.
- Measured on Film 1's stream: video timescale 12288 with 512 per frame (24.000 fps), 20 s segments, 85 segments, 1,695 s. Check any film with `node packages/media/probe.js media/film`.

## timeline.json

```json
{
  "schema": "fcg.timeline/1",
  "film": "tower",
  "version": 1,
  "fps": 24,
  "durationMs": 1695000,
  "zeroPoint": "0 ms = first frame of the streamed master",
  "scenes":    [{ "id": "s02", "start": 94000, "end": 427000, "title": "The Fold at Dawn", "place": "The fold at Migdal Eder", "time": "First light" }],
  "shots":     [{ "id": "sh04", "start": 242000, "end": 337000, "still": "FCG01_S02_0402_lamb" }],
  "subtitles": { "en": [{ "id": "L006", "start": 174000, "end": 177708, "text": "Closer with the lamp, not the flame, bring the light down here." }] },
  "placements": [
    { "id": "p003", "card": "elazar", "anchor": "time", "start": 130000, "end": 138000, "scene": "s02", "hotspot": { "x": 0.43, "y": 0.45 } },
    { "id": "p040", "card": "sehtamim", "anchor": "scene", "scene": "s02" }
  ]
}
```

| Part | Rules |
| --- | --- |
| `scenes` | Cover the whole film from 0 to `durationMs`, in order, no gaps or overlaps. Ids `s01`, `s02`… |
| `shots` | In order, no overlaps. `still` is the image used for the Studio and hotspot work. |
| `subtitles` | Keyed by language. Every language reuses the English line ids (`L001`…). Text up to 2 rows of 42 characters joined with `\n`. |
| `placements` | Point at a card id. Never repeat card text here. |

### The four anchors

| `anchor` | Needs | Active when | Use for |
| --- | --- | --- | --- |
| `time` | `start`, `end` | `start` ≤ now < `end` | Something seen at an exact moment |
| `line` | `line` | That subtitle line is on screen | A word or object named in dialogue |
| `shot` | `shot` | That shot is on screen | Something visible for the whole shot |
| `scene` | `scene` | Anywhere in the scene | Background: the place, a custom, a verse |

A line or shot anchor moves with its line or shot when the film is re-timed. `scene` placements appear only in the pause panel ("In this scene") and never get a hotspot. Film 1 has 39 timed placements and 26 scene-wide ones.

### Hotspots

`hotspot.x` and `hotspot.y` are fractions (0 to 1) of the **picture**, not the player box. The player works out where the picture sits inside the element (letterboxing included). See `docs/04-timed-layer.md`.

## cards.<lang>.json

```json
{
  "schema": "fcg.cards/1",
  "film": "tower",
  "lang": "en",
  "cards": {
    "sehtamim": {
      "kind": "Word",
      "title": "Seh tamim",
      "sub": "A lamb without blemish",
      "glyph": "שׂ",
      "overview": ["Seh means a lamb or a young goat. Tamim means whole, complete, without defect."],
      "sources": [{ "ref": "Genesis 6:9", "ctx": "…", "text": "…" }]
    }
  }
}
```

| Field | Meaning |
| --- | --- |
| `kind` | Film 1 uses Place, Geography, Person, Dress, Object, Scripture, Word, Nature, Source, Custom, Timeline |
| `title`, `sub` | The two lines in the pause panel |
| `thumb` | `{ img, z, pos }`: image name, zoom, crop position |
| `glyph` | Hebrew letter for Word cards |
| `overview` | Paragraphs of the opened card |
| `onscreen` | What the viewer sees at this moment |
| `sources` | Scripture and ancient sources: `ref`, `ctx`, `text`. Scripture `text` comes from a licensed Bible, never a machine translation |

Translated files keep the same ids and structure. A language ships only when every card and every subtitle line in it is complete and approved.

> Note on Film 1 sample data: card sources still carry "(KJV)" references from the first content pass. The decided standard is BSB for English (with JPS 1917 and Hebrew for Old Testament study). Switching the text is a content task, not a code task.

## Tools

```bash
node packages/timeline/cli.js validate samples/film-01-tower/timeline.json samples/film-01-tower/cards.en.json
node packages/timeline/cli.js vtt samples/film-01-tower/timeline.json en > subtitles.en.vtt
node packages/timeline/cli.js cards-from-bundle reference/viewer-v4/bundle.js en > cards.en.json
node packages/timeline/test.js
```

The Film 1 sample validates with 0 errors and about 100 warnings. Most warnings are subtitle lines over 42 characters that have not yet been split into two rows, and a few lines that need the 2-frame gap. These are real content fixes for the subtitle pass.
