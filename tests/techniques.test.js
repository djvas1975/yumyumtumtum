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

// ---- corrective patch 2.9.1 (Dec 24, 2026): the three cards rebuilt from the verified official sources ----
const C = id => T.CARDS.find(c => c.id === id);
const shown = c => [c.title].concat(c.steps, c.cues, c.mistakes, c.safety).join(' | ');
['thaw-safely', 'slow-cooker-safety', 'pressure-cooker-burn'].forEach(id => {
  const c = C(id);
  ok(c && c.status === 'checked' && c.reviewed === '2026-12-24', id + ': checked against the verified sources on Dec 24, 2026');
  ok(c && Array.isArray(c.hidden) && c.hidden.length >= 1, id + ': says what was left out on purpose (never shown)');
});
const thaw = shown(C('thaw-safely')), slow = shown(C('slow-cooker-safety')), burn = shown(C('pressure-cooker-burn'));
ok(/three safe ways: in the refrigerator, in cold water, or in the microwave/.test(thaw) && /about 50% longer/.test(thaw), 'thawing: the three safe ways, and cooking from frozen takes about 50% longer (FSIS)');
ok(/Change the water every 30 minutes/.test(thaw) && /1 pound can thaw in an hour or less, 3 to 4 pounds in 2 to 3 hours/.test(thaw) && /30 minutes a pound/.test(thaw), 'thawing: cold water changed every 30 minutes, with FSIS times');
ok(/every 4 to 5 pounds/.test(thaw) && /pound of ground meat needs a full day/.test(thaw), 'thawing: refrigerator times from FSIS (turkey 24 hours per 4 to 5 pounds)');
ok(/within a day or two/.test(thaw) && /within 3 to 5 days/.test(thaw) && /refrozen without cooking/.test(thaw) && /cooked before it's refrozen/.test(thaw), 'thawing: after-thaw days and refreezing as FSIS says');
ok(!/ice crystals/i.test(thaw) && !/minutes per pound in the microwave/i.test(thaw), 'thawing: the unverified "no ice crystals" cue is gone');
ok(/at least half full and no more than two-thirds full/.test(slow) && /vegetables in first/.test(slow) && /Thaw meat and poultry before/.test(slow), 'slow cooker: thaw first, vegetables first, half to two-thirds full (MSU, FoodSafety.gov)');
ok(/145°F with a 3-minute rest/.test(slow) && /160°F for ground meat/.test(slow) && /165°F for poultry/.test(slow), 'slow cooker: thermometer temperatures exactly as FoodSafety.gov gives them');
ok(/between 40°F and 140°F/.test(slow) && /140°F or above in a preheated slow cooker/.test(slow) && /Don't reheat leftovers in the slow cooker/.test(slow) && /within 2 hours \(1 hour if it's above 90°F\)/.test(slow), 'slow cooker: danger zone, 140°F hold, no reheating, 2-hour rule');
ok(!/steaming/i.test(slow) && !/power/i.test(slow), 'slow cooker: the unverified "heat until steaming" step and power-outage advice are hidden');
ok(/high temperature at the bottom of the inner pot/.test(burn) && /Starch stuck to the bottom/.test(burn) && /Turn the multicooker off, release the pressure the way the recipe says/.test(burn) && /wooden or silicone scraper/.test(burn), 'Instant Pot: Food burn steps as the Duo manual gives them');
ok(/float valve is up, and never force the lid open/.test(burn), 'Instant Pot: the manual\'s lid rule');
ok(!/\bmL\b|\bml\b|cups? of (thin )?liquid|Sealing|Venting|tomato sauce|OvHt/i.test(burn) && !C('pressure-cooker-burn').sources.some(s => /Test Kitchen/.test(s.org)), 'Instant Pot: no model-specific liquid amounts, Sealing restart, sauce-on-top tip or non-maker source');
ok(C('pressure-cooker-burn').sources.every(s => s.org === 'Instant Brands'), 'Instant Pot: only the maker\'s own manual');

ok(T.PLAN.every(p => !ids.has(p[0])), 'plan and written cards don\'t overlap');

console.log(fails ? '\n' + fails + ' failed' : '\nall passed');
process.exit(fails ? 1 : 0);
