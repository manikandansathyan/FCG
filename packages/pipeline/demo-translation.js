#!/usr/bin/env node
// Demo of the agent contract: models see only [{id, text}], never times.
//
//   node packages/pipeline/demo-translation.js            mock translator (no key needed)
//   node packages/pipeline/demo-translation.js es --live  real Gemini call (key in GEMINI_API_KEY or ~/.fcg/gemini.key)
//
// Steps: take the English lines from the sample timeline → strip to {id, text} → translate → check the ids
// came back exactly → merge onto the English times → validate → print a few lines.
const fs = require('fs'), path = require('path'), os = require('os');
const T = require('../timeline/fcg-timeline');
const lang = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'es';
const live = process.argv.includes('--live');
const tl = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'samples', 'film-01-tower', 'timeline.json'), 'utf8'));
const en = tl.subtitles.en.slice(0, 12);                                   // a short batch for the demo

const items = en.map(l => ({ id: l.id, text: l.text }));                    // 1. only ids and text leave the building

async function translate(items, lang) {
  if (!live) return items.map(x => ({ id: x.id, text: `[${lang}] ${x.text}` }));   // mock
  const key = process.env.GEMINI_API_KEY || (() => { try { return fs.readFileSync(path.join(os.homedir(), '.fcg', 'gemini.key'), 'utf8').trim(); } catch { return ''; } })();
  if (!key) throw new Error('No key. Put it in GEMINI_API_KEY or ~/.fcg/gemini.key (never in code or chat).');
  const instructions = fs.readFileSync(path.join(__dirname, 'agents', 'translation', 'instructions.md'), 'utf8');
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || 'gemini-2.5-pro'}:generateContent`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: `${instructions}\n\nTarget language: ${lang}\n\nItems:\n${JSON.stringify({ items })}` }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.2 } }),
  });
  const j = await res.json();
  if (!res.ok) throw new Error((j.error && j.error.message) || res.status);
  return JSON.parse(j.candidates[0].content.parts.map(p => p.text).join('')).items;
}

(async () => {
  const out = await translate(items, lang);
  // 2. the ids must come back exactly: same set, same order
  const sent = items.map(x => x.id).join(','), got = out.map(x => x.id).join(',');
  if (sent !== got) throw new Error('Rejected: the model changed, dropped or reordered ids.');
  // 3. code puts the English times back on
  const byId = Object.fromEntries(out.map(x => [x.id, x.text]));
  const draft = { ...tl, subtitles: { en, [lang]: en.map(l => ({ id: l.id, start: l.start, end: l.end, text: byId[l.id] })) } };
  // 4. validate
  const { errors, warnings } = T.validate({ ...draft, placements: [] }, null);
  console.log(`${live ? 'Gemini' : 'Mock'} translation to ${lang}: ${out.length} lines, ${errors.length} errors, ${warnings.length} warnings\n`);
  draft.subtitles[lang].slice(0, 4).forEach(l => console.log(`${l.id}  ${T.tc(l.start)}  ${l.text}`));
  console.log('\nThis is a draft. It reaches viewers only after a translator checks it and Dr. Victoria Sarvadi approves the language.');
})().catch(e => { console.error(e.message); process.exit(1); });
