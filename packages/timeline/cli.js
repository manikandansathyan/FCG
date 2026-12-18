#!/usr/bin/env node
// Command line for the timed layer. No dependencies.
//
//   node packages/timeline/cli.js validate <timeline.json> [cards.json]   exit 1 if any error
//   node packages/timeline/cli.js vtt <timeline.json> [lang]              WebVTT to stdout
//   node packages/timeline/cli.js cards-from-bundle <bundle.js> [lang]    cards file from the Studio's published bundle
const fs = require('fs');
const T = require('./fcg-timeline');
const [cmd, a, b] = process.argv.slice(2);
const json = f => JSON.parse(fs.readFileSync(f, 'utf8'));

if (cmd === 'validate') {
  const { errors, warnings } = T.validate(json(a), b ? json(b) : null);
  warnings.slice(0, 40).forEach(w => console.log('warning  ' + w));
  if (warnings.length > 40) console.log(`warning  … and ${warnings.length - 40} more`);
  errors.forEach(e => console.log('ERROR    ' + e));
  console.log(`\n${errors.length} errors, ${warnings.length} warnings`);
  process.exit(errors.length ? 1 : 0);
} else if (cmd === 'vtt') {
  process.stdout.write(T.toVTT(json(a), b || 'en'));
} else if (cmd === 'cards-from-bundle') {
  // bundle.js is what the Studio publishes for the viewer (const TOWER = {...}; ...)
  const TOWER = new Function(fs.readFileSync(a, 'utf8') + ';return TOWER;')();
  const cards = {};
  for (const c of TOWER.cards) {
    const { id, t, ...rest } = c;                 // a card holds no time: the timeline places it
    cards[id] = rest;
  }
  const out = { schema: 'fcg.cards/1', film: TOWER.id, lang: b || 'en',
    note: 'Generated from the Studio bundle. Written text here is approved by Dr. Victoria Sarvadi before publishing.', cards };
  process.stdout.write(JSON.stringify(out, null, 1));
} else {
  console.log('Usage: cli.js validate <timeline.json> [cards.json] | vtt <timeline.json> [lang] | cards-from-bundle <bundle.js> [lang]');
  process.exit(2);
}
