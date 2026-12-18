// Draft translations by AI. A draft only: a translator corrects it and Victoria's team approves it like any wording.
// Provider is swappable. Default: Google Gemini. The key is read from the environment or a file on this Mac,
// never from the browser and never stored in the database:
//   GEMINI_API_KEY=...            or  ~/.fcg/gemini.key  (one line, the key)
//   GEMINI_MODEL=gemini-2.5-pro   (optional; any current Gemini model id)
// Scripture passages are NOT machine translated: the passage is left empty and marked, so the team pastes it
// from the Bible version Victoria's team has chosen for that language.
const fs = require('fs'), path = require('path'), os = require('os');

const LANG_NAME = { es: 'Spanish (Latin American, neutral)', hi: 'Hindi (Devanagari script)', pt: 'Portuguese (Brazil)', fr: 'French' };
// Which written fields are translated for each kind of content.
const FIELDS = {
  card: d => ({ title: d.title, sub: d.sub, overview: d.overview, onscreen: d.onscreen, ask: d.ask, details: d.details,
    sources: (d.sources || []).map(s => ({ ref: s.ref, ctx: s.ctx })) }),
  article: d => ({ title: d.title, body: d.body }),
  backstory: d => ({ title: d.title, kind: d.kind, desc: d.desc }),
  person: d => ({ role: d.role, about: d.profile && d.profile.about }),
};

function keyFile() { return [process.env.FCG_GEMINI_KEY_FILE, path.join(os.homedir(), '.fcg', 'gemini.key')].filter(Boolean).find(f => fs.existsSync(f)); }
function apiKey() { if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY.trim(); const f = keyFile(); return f ? fs.readFileSync(f, 'utf8').trim() : ''; }
const model = () => process.env.GEMINI_MODEL || 'gemini-2.5-pro';
const status = () => ({ provider: 'Google Gemini', model: model(), configured: !!apiKey(),
  howTo: 'Save the Gemini API key on this Mac in ~/.fcg/gemini.key (one line), then restart the platform.' });

function prompt(type, src, lang) {
  return `You translate written study content for "The First Century Genesis", a Christian film-learning platform about the Nativity.
Translate the JSON values below from English into ${LANG_NAME[lang] || lang}.
Rules:
- Return JSON with exactly the same keys and structure. Translate string values only.
- Plain, warm, reverent language that a church study group would read aloud. No added commentary.
- Keep names of people and places in their usual form in ${LANG_NAME[lang] || lang} Bibles (for example Bethlehem, Migdal Eder, Elazar).
- Bible references ("ref"): translate the book name the way ${LANG_NAME[lang] || lang} Bibles write it; keep chapter and verse numbers.
  Drop "(KJV)" and write "(VERSION)" in its place; the team fills in the chosen Bible version.
- Do not translate or quote Scripture passages yourself.
- Keep numbers, units and dates accurate.
Content type: ${type}.
JSON:
${JSON.stringify(src)}`;
}

async function translate(type, data, lang) {
  const pick = FIELDS[type]; if (!pick) throw new Error('This kind of content has no written fields to translate.');
  const key = apiKey(); if (!key) { const e = new Error('No translation key yet. ' + status().howTo); e.code = 412; throw e; }
  const src = pick(data);
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model())}:generateContent`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt(type, src, lang) }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.2 } }),
    signal: AbortSignal.timeout(120000),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error('The translation service said: ' + ((j.error && j.error.message) || res.status)); e.code = 502; throw e; }
  const text = (((j.candidates || [])[0] || {}).content || { parts: [] }).parts.map(p => p.text || '').join('');
  let out; try { out = JSON.parse(text); } catch (e) { const er = new Error('The translation came back in a form we could not read. Try again.'); er.code = 502; throw er; }
  // shape it like data.i18n.<lang>, mark it as an AI draft, and leave Scripture passages for the chosen Bible
  if (type === 'card') out.sources = (data.sources || []).map((s, i) => ({ ref: ((out.sources || [])[i] || {}).ref || s.ref, ctx: ((out.sources || [])[i] || {}).ctx || '', text: '', textNeeded: !!s.text }));
  if (type === 'person') { out = { role: out.role, profile: { about: out.about } }; }
  out._ai = { by: `${status().provider} · ${model()}`, at: new Date().toISOString() };
  return out;
}

module.exports = { translate, status, FIELDS, LANG_NAME };
