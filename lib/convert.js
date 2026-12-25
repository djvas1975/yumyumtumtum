// Measurement conversions (Batch 3, B3.1; Batch 3 plan AC-3.2 and AC-3.3): the Units switch's rules, on top of
// lib/qty.js. As written / US / Metric:
//   - ingredient lines: volume to volume and weight to weight with NIST's kitchen values (YQty.rewrite);
//     teaspoons and tablespoons stay (they're 5 and 15 ml); cans, packages, cloves, pinches and pan sizes stay
//   - temperatures in ingredients and steps: °F <-> °C. Oven heat (250 °F / 120 °C and up) is rounded the way
//     recipes write it (to 25 °F or 5 °C); anything cooler, like a safe meat temperature, to the degree (165 °F = 74 °C)
//   - cups <-> grams only for the staples in STAPLES whose value has been checked against its source, always "about"
//     (Decision 2 in the Batch 3 plan). Until each value is confirmed, the list is drafts and nothing crosses.
// Plain functions, no network and no screen.
//
//   YConv.line(text, {system, f, scale})   -> YQty.rewrite result for an ingredient line (scale: has a kitchen scale)
//   YConv.temps(text, system)              -> {text, changed}: temperatures written in the other system, the
//                                             recipe's own one kept in brackets: "Bake at 175°C (350°F)"
//   YConv.staple(text)                     -> the checked staple a line is about, or null
/* ---- convert: units and temperatures ---- */
const YConv = (function () {
  'use strict';
  const Q = typeof YQty !== 'undefined' ? YQty : require('./qty.js');

  // Cups <-> grams for a few staples. Values are grams per US cup, each to be confirmed against its source before it's
  // used (status 'checked'). Sources: USDA FoodData Central household measures (primary); King Arthur Baking's
  // ingredient weight chart where bakers' practice differs (flour: USDA about 125 g, King Arthur 120 g).
  // Drafts are never used by the app. Checked Dec 24, 2026: flour, powdered sugar (FDC API), sugar, butter (FDC records as
  // republished with their FDC ids; to confirm on FDC itself), water. Still drafts: brown sugar, rice, oats, cocoa, honey, milk.
  const STAPLES = [
    { id: 'flour', words: /\b(?:all[- ]purpose flour|ap flour|plain flour|flour|harina)\b/i, not: /\b(?:almond|coconut|rice|corn|masa|bread|cake|whole[- ]wheat|tortilla)\b/i, gPerCup: 125, source: 'USDA FoodData Central, SR Legacy FDC 169761 (wheat flour, white, all-purpose): 1 cup = 125 g; King Arthur Baking uses 120 g, so it is shown as about', via: 'FDC API, Dec 24, 2026', status: 'checked' },
    { id: 'sugar', words: /\b(?:granulated sugar|white sugar|sugar|az[uú]car)\b/i, not: /\b(?:brown|powdered|confectioners|icing|coconut|moreno)\b/i, gPerCup: 200, source: 'USDA FoodData Central, SR Legacy FDC 169655 (sugars, granulated): 1 cup = 200 g', via: 'FDC record as republished with its FDC id (two sites agree), Dec 24, 2026; to confirm on FDC', status: 'checked' },
    { id: 'brown-sugar', words: /\bbrown sugar\b/i, gPerCup: null, source: 'USDA FoodData Central: sugars, brown, 1 cup packed', status: 'draft' },
    { id: 'powdered-sugar', words: /\b(?:powdered|confectioners'?|icing) sugar\b/i, gPerCup: 120, source: 'USDA FoodData Central, SR Legacy FDC 169656 (sugars, powdered): 1 cup unsifted = 120 g (sifted 100 g)', via: 'FDC API, Dec 24, 2026', status: 'checked' },
    { id: 'butter', words: /\b(?:butter|mantequilla)\b/i, not: /\b(?:peanut|almond|apple|cookie)\b/i, gPerCup: 227, source: 'USDA FoodData Central, SR Legacy FDC 173410 (butter, salted): 1 cup = 227 g (1 stick 113 g)', via: 'FDC record as republished with its FDC id (two sites agree), Dec 24, 2026; to confirm on FDC', status: 'checked' },
    { id: 'rice', words: /\b(?:white rice|long[- ]grain rice|rice|arroz)\b/i, not: /\b(?:cooked|vinegar|noodles|paper|flour|wine)\b/i, gPerCup: null, source: 'USDA FoodData Central: rice, white, long-grain, raw, 1 cup', status: 'draft' },
    { id: 'oats', words: /\b(?:rolled oats|old[- ]fashioned oats|oats|avena)\b/i, gPerCup: null, source: 'USDA FoodData Central: oats, 1 cup', status: 'draft' },
    { id: 'cocoa', words: /\bcocoa(?: powder)?\b/i, gPerCup: null, source: 'USDA FoodData Central: cocoa, dry powder, unsweetened, 1 cup', status: 'draft' },
    { id: 'honey', words: /\b(?:honey|miel)\b/i, gPerCup: null, source: 'USDA FoodData Central: honey, 1 cup', status: 'draft' },
    { id: 'milk', words: /\b(?:whole milk|milk|leche)\b/i, not: /\b(?:coconut|almond|oat|soy|condensed|evaporated|powder)\b/i, gPerCup: null, source: 'USDA FoodData Central: milk, whole, 1 cup', status: 'draft' },
    { id: 'water', words: /\b(?:water|agua)\b/i, gPerCup: 240, source: 'water: 1 ml = 1 g (density of water); 1 cup = 240 ml (NIST metric kitchen chart)', via: 'physical constant', status: 'checked' },
  ];
  function staple(text, list) {
    const t = String(text || '');
    for (const s of (list || STAPLES)) {
      if (s.status !== 'checked' || !(s.gPerCup > 0)) continue;
      if (s.words.test(t) && !(s.not && s.not.test(t))) return s;
    }
    return null;
  }

  // one ingredient line in the chosen system; o.scale: the kitchen has a scale (My equipment), so metric shows grams for
  // staples; US shows cups for staples written in grams. o.staples: a different list (the tests use a checked one)
  function line(text, o) {
    o = o || {};
    const system = o.system === 'us' || o.system === 'metric' ? o.system : '';
    const p = Q.parse(text);
    let density = 0, cross = '';
    if (system && (p.kind === 'amount') && p.parts.length) {
      const st = staple(text, o.staples);
      const fam = Q.UNITS[p.parts[0].unit][0];
      if (st) {
        if (system === 'metric' && o.scale && fam === 'vol' && p.parts[0].unit === 'cup') { density = st.gPerCup / 240; cross = 'wt'; }
        if (system === 'us' && fam === 'wt' && (p.parts[0].unit === 'g' || p.parts[0].unit === 'kg')) { density = st.gPerCup / 240; cross = 'vol'; }
      }
    }
    const r = Q.rewrite(text, { f: o.f == null ? 1 : o.f, system: system, density: density, cross: cross });
    if (density) r.staple = true;
    r.text = temps(r.text, system).text;
    if (r.text !== p.line) r.changed = true;
    return r;
  }

  // temperatures: "350°F", "350 °F", "350 degrees F", "350F", "180 °C", "180ºC", "350-375°F"
  const T_RE = /(\d{2,3})(?:\s*(?:-|–|to)\s*(\d{2,3}))?\s*(?:°|º|˚|\s?degrees?|\s?deg\.?)?\s*(F|C)(?:ahrenheit|elsius)?\b(?!\s*\()/g;
  function round(v, toC, oven) { const step = oven ? (toC ? 5 : 25) : 1; return Math.round(v / step) * step; }
  function temps(text, system) {
    const t = String(text || '');
    if (system !== 'us' && system !== 'metric') return { text: t, changed: false };
    let changed = false;
    const out = t.replace(T_RE, (m, a, b, u, off) => {
      // a bare "350F" needs the number right against the F, or a degree mark or word; "2 C" (cups) is never a temperature
      if (!/[°º˚]|deg/i.test(m) && !new RegExp('^\\d{2,3}' + u, 'i').test(m.replace(/\s+/g, ''))) return m;
      if (/^\d{2,3}\s+[FC]\b/.test(m)) return m;
      const isF = /f/i.test(u);
      if ((isF && system === 'us') || (!isF && system === 'metric')) return m;
      const conv = v => isF ? (v - 32) * 5 / 9 : v * 9 / 5 + 32;
      const oven = isF ? +a >= 250 : +a >= 120;
      const x = round(conv(+a), isF, oven), y = b != null ? round(conv(+b), isF, oven) : null;
      changed = true;
      return x + (y != null ? '–' + y : '') + '°' + (isF ? 'C' : 'F') + ' (' + m.trim() + ')';
    });
    return { text: out, changed: changed };
  }

  return { STAPLES, staple, line, temps };
})();
/* ---- end convert ---- */

if (typeof module !== 'undefined') module.exports = YConv;
