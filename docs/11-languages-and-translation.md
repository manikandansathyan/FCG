# Languages and translation

The platform is built for many languages from the start. English is the source. Each other language has its own subtitles (same line ids) and cards file (same card ids). A language is shown to viewers only when it is complete and approved, and one globe control switches the whole app.

## Rules

- **Complete or hidden.** Every subtitle line, card and UI string must exist and be approved before the language appears in the globe menu.
- **Same ids everywhere.** Translations are keyed by the English ids; times always come from English.
- **Scripture is never machine-translated.** The Scripture guard flags each quote; code inserts the text from the licensed Bible for that language. No licensed Bible: the language is blocked.
- **Machine translation makes drafts.** A translator corrects; Dr. Victoria Sarvadi approves each language.
- **Subtitle rules apply per language** (42 characters a row, 2 rows, 20 characters a second).

## Bibles

| Language | Bible | Status |
| --- | --- | --- |
| English | BSB (Berean Standard Bible); JPS 1917 and Hebrew for Old Testament study | Decided |
| Others | A licensed Bible per language | Open: chosen by the content team |

## In the prototype

- Studio: `server/translate.js` calls Gemini (`gemini-2.5-pro` by default, `GEMINI_MODEL` to change). The key is read from `GEMINI_API_KEY` or `~/.fcg/gemini.key` on the server, never from the browser or the database. Scripture passages are left empty and marked for the team.
- Viewer v4: languages and the globe are described in `docs/05-viewer-frontend.md`.

## Fonts for scripts

Inter and SF Pro cover Latin, Greek and Cyrillic. Fall back to Noto Sans Devanagari, Tamil, Telugu, Malayalam, Kannada and Bengali for Indian languages, and Noto Sans Hebrew for Hebrew words. Right-to-left layout must be supported for Hebrew text in cards.
