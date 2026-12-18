// Roles, permissions and the review workflow. Every rule the CMS enforces lives in this one file.

const ROLES = {
  superadmin:  { label: 'Super Admin',  about: 'Everything except final approval: users, settings, content, history.' },
  admin:       { label: 'Admin',        about: 'Runs the platform: users, films, content and the review queue.' },
  tech:        { label: 'Tech',         about: 'Places cards on the timeline, sets hotspots, manages images and film data. These publish straight away; no wording.' },
  approver:    { label: 'Approver',     about: 'Final say on every word viewers read: cards, articles, profiles and interface text.' },
  reviewer:    { label: 'Reviewer',     about: 'Fact-check and theological review of the written content: passes it on or sends it back.' },
  contributor: { label: 'Writer',       about: 'Writes and edits cards and articles, then submits them for review.' },
  translator:  { label: 'Translator',   about: 'Checks and corrects one language. Translations go to the approver like any wording.' },
  analyst:     { label: 'Analyst',      about: 'Read-only: dashboard, history and reports.' },
};

const TYPES = {
  film:      { label: 'Film details' },
  scene:     { label: 'Scene' },
  card:      { label: 'Card' },
  article:   { label: 'Article' },
  person:    { label: 'Character profile' },
  frame:     { label: 'Frame and hotspots' },
  caption:   { label: 'Caption' },
  group:     { label: 'Group study' },
  backstory: { label: 'Extra' },
  // images live in their own table (media), not as items
  setting:   { label: 'Platform text and settings' },
};

// Two kinds of content.
//  WRITTEN: the words viewers read on screen and on cards. Victoria's team approves every change.
//  FILM:    the film itself (already approved separately) and its technical data: scenes, captions, frames,
//           hotspot positions, film details. The tech team keeps these right; changes publish at once and are logged.
const WRITTEN = ['card', 'article', 'backstory', 'person', 'group'];
const FILM = ['film', 'scene', 'caption', 'frame'];
const needsApproval = (type, key) => WRITTEN.includes(type) || (type === 'setting' && /^(ui\.|tr$)/.test(key || ''));
const WRITE = {
  superadmin: [...WRITTEN, ...FILM, 'setting'],
  admin: [...WRITTEN, ...FILM, 'setting'],
  approver: [...WRITTEN, 'setting'],
  reviewer: WRITTEN,
  contributor: WRITTEN,
  tech: [...FILM, 'setting'],
  translator: [...WRITTEN, 'setting'],
  analyst: [],
};
// Placement (when a card appears, its picture framing) is not wording: tech and admins set it directly.
const PLACE = ['superadmin', 'admin', 'tech'];

const STEPS = ['draft', 'factcheck', 'theology', 'approval'];
const STEP_LABEL = { draft: 'Draft', factcheck: 'Fact-check', theology: 'Theological review', approval: 'Waiting for approval',
  live: 'Live', superseded: 'Replaced', withdrawn: 'Withdrawn' };

const can = {
  read: u => !!u,
  write: (u, type) => !!u && (WRITE[u.role] || []).includes(type),
  // editing a version that is already further along the review path
  editAtStep: (u, step) => step === 'draft' || ['superadmin', 'admin', 'approver', 'reviewer'].includes(u.role),
  review: u => ['reviewer', 'superadmin'].includes(u.role),          // fact-check and theology steps
  approve: u => u.role === 'approver',                                // only the approver puts written content live
  place: u => PLACE.includes(u.role),
  media: u => ['superadmin', 'admin', 'tech', 'contributor', 'approver'].includes(u.role),
  restore: u => ['approver', 'admin', 'superadmin'].includes(u.role),
  users: u => ['superadmin', 'admin'].includes(u.role),
  audit: u => ['superadmin', 'admin', 'tech', 'approver', 'analyst'].includes(u.role),
};

// Translators may change only their own language inside an item.
function translatorAllowed(u, item, before, after) {
  const L = u.lang; if (!L) return false;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  if (item.type === 'setting') return item.key === 'ui.' + L;
  if (WRITTEN.includes(item.type) && item.type !== 'group') {      // only data.i18n[their language] may change
    const strip = d => { const c = JSON.parse(JSON.stringify(d || {})); if (c.i18n) delete c.i18n[L]; return c; };
    return same(strip(before), strip(after));
  }
  if (item.type === 'caption' || item.type === 'group') {
    const keys = new Set([...Object.keys(before || {}), ...Object.keys(after || {})]);
    for (const k of keys) if (k !== L && !same((before || {})[k], (after || {})[k])) return false;
    return true;
  }
  return false;
}

// Checks run before content moves forward or goes live. Returns a list of problems (empty = fine).
function problems(type, data) {
  const out = [];
  if (type === 'card') {
    if (!data.title || !String(data.title).trim()) out.push('The card needs a title.');
    const src = (data.sources || []).filter(s => s && String(s.ref || '').trim());
    if (!src.length) out.push('Every card needs at least one source (Scripture, Torah, Mishnah, a named historical reference or geography).');
  }
  if (type === 'article') {
    if (!data.title) out.push('The article needs a title.');
    if (!(data.sources || []).filter(s => String(s || '').trim()).length) out.push('Every article needs at least one source.');
  }
  if (type === 'frame') for (const p of data.points || []) {
    if (!(p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100)) out.push('A hotspot sits outside the frame.');
    if (!p.card) out.push('Every hotspot must open a card.');
  }
  return out;
}

const titleOf = (type, key, d) => {
  if (!d) return key;
  const pick = v => v && typeof v === 'object' ? (v.en || Object.values(v)[0]) : v;
  if (type === 'caption') return d.en || key;
  if (type === 'frame') return `Frame at ${fmt(d.t)} (${(d.points || []).length} hotspots)`;
  if (type === 'group') return 'Group study guide';
  if (type === 'setting') return key.startsWith('ui.') ? `Interface text (${key.slice(3)})` : ({ langs: 'Languages', tr: 'Translated titles', cats: 'Card categories', coming: 'Coming soon', kinds: 'Card kinds', homeGlow: 'Home page glow colour' }[key] || key);
  return pick(d.title) || d.name || key;
};
const fmt = s => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

module.exports = { ROLES, TYPES, STEPS, STEP_LABEL, WRITTEN, FILM, needsApproval, can, translatorAllowed, problems, titleOf };
