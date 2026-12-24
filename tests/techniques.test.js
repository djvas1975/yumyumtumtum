// Offline checks for the technique and troubleshooting cards (lib/techniques.js): every card has what AC-2.6 and
// AC-2.7 ask for, safety lines carry a food-safety source, and a draft says what is left to confirm.
//     node tests/techniques.test.js
const T = require('../lib/techniques.js');
const K = require('../lib/kitchen.js');
const GEAR_IDS = new Set([].concat(K.GEAR, K.TOOLS).map(x => Array.isArray(x) ? x[0] : x && x.id));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const SAFETY_ORGS = /USDA|FSIS|FoodSafety\.gov|FDA|CDC|Extension|HGIC|Instant Brands|manual|Fire Administration|NFPA/i;
const ids = new Set();

T.CARDS.forEach(c => {
  const name = c.id || '(no id)';
  ok(c.id && !ids.has(c.id), name + ': has its own id'); ids.add(c.id);
  ok(c.kind === 'technique' || c.kind === 'trouble', name + ': kind is technique or trouble');
  ok(c.title && c.steps && c.steps.length >= 2, name + ': title and at least 2 steps');
  ok(c.match && ((c.match.words && c.match.words.length) || (c.match.gear && c.match.gear.length)), name + ': matched by words or cookware');
  ok((c.match.gear || []).every(g => GEAR_IDS.has(g)), name + ': its cookware ids are ones lib/kitchen.js knows');
  ok(Array.isArray(c.sources) && c.sources.length && c.sources.every(s => s.org && s.title && /^https:\/\//.test(s.url)), name + ': every source has an org, a title and an https link');
  ok(/^\d{4}-\d{2}-\d{2}$/.test(c.reviewed), name + ': last-checked date');
  ok(c.status === 'draft' || c.status === 'checked', name + ': status is draft or checked');
  ok(c.status !== 'draft' || (c.note && c.note.length > 20), name + ': a draft says what is left to confirm');
  ok(!(c.safety && c.safety.length) || c.sources.some(s => SAFETY_ORGS.test(s.org + ' ' + s.title)), name + ': safety lines come with a food-safety or maker source');
  const text = JSON.stringify(c);
  ok(!/\b(always safe|never unsafe|guaranteed)\b/i.test(text), name + ': no absolute safety promises');
});
ok(T.PLAN.length >= 25 && T.PLAN.every(p => p.length === 4), 'plan lists the next cards with a source to start from');
ok(T.PLAN.every(p => !ids.has(p[0])), 'plan and written cards don\'t overlap');

console.log(fails ? '\n' + fails + ' failed' : '\nall passed');
process.exit(fails ? 1 : 0);
