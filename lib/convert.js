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
  // A staple is used only when the ingredient's name (after the amount, before any comma or bracket) is exactly one of
  // its names: "water chestnuts", "butter beans", "butter lettuce", "peanut butter", "sugar snap peas", "self-rising
  // flour" or "coconut water" are other foods and never cross (corrective patch, Dec 24, 2026, after ChatGPT's QA). A
  // line that says "sift" anywhere doesn't cross either: sifted flour and sifted powdered sugar weigh less per cup, and
  // which way the recipe measured isn't certain.
  const STAPLES = [
    { id: 'flour', names: ['flour', 'all purpose flour', 'ap flour', 'plain flour', 'unbleached all purpose flour', 'unbleached flour', 'white flour', 'harina', 'harina de trigo', 'harina comun', 'harina para todo uso'], gPerCup: 125, source: 'USDA FoodData Central, SR Legacy FDC 169761 (wheat flour, white, all-purpose): 1 cup = 125 g; King Arthur Baking uses 120 g, so it is shown as about', via: 'FDC API, Dec 24, 2026', status: 'checked' },
    { id: 'sugar', names: ['sugar', 'granulated sugar', 'white sugar', 'white granulated sugar', 'granulated white sugar', 'azucar', 'azucar blanca', 'azucar granulada'], gPerCup: 200, source: 'USDA, granulated sugar: about 200 g per US cup (USDA FoodData Central SR Legacy FDC 169655)', via: 'approved by ChatGPT\'s QA (Dec 24, 2026) from official USDA publications; the FDC record itself could not be opened directly', status: 'checked' },
    { id: 'brown-sugar', names: ['brown sugar', 'packed brown sugar', 'light brown sugar', 'dark brown sugar'], gPerCup: null, source: 'USDA FoodData Central: sugars, brown, 1 cup packed', status: 'draft' },
    { id: 'powdered-sugar', names: ['powdered sugar', 'confectioners sugar', 'confectioner s sugar', 'confectioners sugar', 'icing sugar', 'azucar glass', 'azucar glas', 'azucar impalpable', 'azucar en polvo'], gPerCup: 120, source: 'USDA FoodData Central, SR Legacy FDC 169656 (sugars, powdered): 1 cup unsifted = 120 g', via: 'FDC API, Dec 24, 2026', status: 'checked' },
    { id: 'butter', names: ['butter', 'unsalted butter', 'salted butter', 'cold butter', 'softened butter', 'cold unsalted butter', 'softened unsalted butter', 'mantequilla', 'mantequilla sin sal'], gPerCup: 227, source: 'USDA, butter: about 227 g per US cup (USDA FoodData Central SR Legacy FDC 173410)', via: 'approved by ChatGPT\'s QA (Dec 24, 2026) from official USDA publications; the FDC record itself could not be opened directly', status: 'checked' },
    { id: 'rice', names: ['rice', 'white rice', 'long grain rice', 'long grain white rice', 'arroz'], gPerCup: null, source: 'USDA FoodData Central: rice, white, long-grain, raw, 1 cup', status: 'draft' },
    { id: 'oats', names: ['oats', 'rolled oats', 'old fashioned oats', 'avena'], gPerCup: null, source: 'USDA FoodData Central: oats, 1 cup', status: 'draft' },
    { id: 'cocoa', names: ['cocoa', 'cocoa powder', 'unsweetened cocoa powder'], gPerCup: null, source: 'USDA FoodData Central: cocoa, dry powder, unsweetened, 1 cup', status: 'draft' },
    { id: 'honey', names: ['honey', 'miel'], gPerCup: null, source: 'USDA FoodData Central: honey, 1 cup', status: 'draft' },
    { id: 'milk', names: ['milk', 'whole milk', 'leche'], gPerCup: null, source: 'USDA FoodData Central: milk, whole, 1 cup', status: 'draft' },
    { id: 'water', names: ['water', 'cold water', 'warm water', 'hot water', 'boiling water', 'lukewarm water', 'ice cold water', 'tap water', 'filtered water', 'room temperature water', 'agua', 'agua tibia', 'agua fria', 'agua caliente'], gPerCup: 240, source: 'water: 1 ml = 1 g (density of water); 1 cup = 240 ml (NIST metric kitchen chart)', via: 'physical constant', status: 'checked' },
  ];
  // lower case, no accents or apostrophes, hyphens as spaces: "Confectioners' Sugar" -> "confectioners sugar"
  function norm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['\u2019`]/g, ' ').replace(/[-\u2010-\u2014]/g, ' ').replace(/\s+/g, ' ').trim(); }
  // the ingredient's own name: what follows the amount, without brackets, up to the first comma, dash, "or" or "plus"
  function nameOf(text) {
    const p = Q.parse(text);
    if (p.kind !== 'amount' || !p.parts.length) return '';
    let rest = p.line.slice(p.parts[p.parts.length - 1].end);
    rest = rest.replace(/^[\s)\]]+/, '').replace(/\([^)]*\)/g, ' ').split(/[,;:]|\s[-\u2013\u2014]\s|\s(?:or|plus|and)\s/)[0];
    return norm(rest).replace(/^(?:of|the)\s+/, '').replace(/^(?:of|the)\s+/, '').replace(/\s+/g, ' ').trim();
  }
  function staple(text, list) {
    const t = String(text || '');
    if (/\bsift/i.test(t)) return null;
    const name = nameOf(t);
    if (!name) return null;
    for (const s of (list || STAPLES)) {
      if (s.status !== 'checked' || !(s.gPerCup > 0)) continue;
      if ((s.names || []).indexOf(name) >= 0) return s;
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
  // Oven heat is rounded the way recipes write it. Anything cooler (a safe internal temperature, holding food hot) is a
  // limit, so it's never rounded the unsafe way: a minimum goes up to the next degree (160 °F = 71.1 °C -> 72 °C), and a
  // maximum ("40 °F or below", "under 40 °F") goes down. The recipe's own number always stays in brackets.
  function round(v, toC, oven, max) { if (oven) { const step = toC ? 5 : 25; return Math.round(v / step) * step; } const r = Math.round(v * 1e6) / 1e6; return max ? Math.floor(r) : Math.ceil(r); }
  const MAX_BEFORE = /\b(?:below|under|less than|lower than|colder than|cooler than|no (?:higher|warmer|more) than|not (?:above|over|exceed(?:ing)?)|at most|max(?:imum)?(?: of)?)\s*$/i;
  const MAX_AFTER = /^\s*(?:or|and) (?:below|lower|less|colder|cooler|under)\b/i;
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
      const max = !oven && (MAX_BEFORE.test(t.slice(Math.max(0, off - 30), off)) || MAX_AFTER.test(t.slice(off + m.length, off + m.length + 20)));
      const x = round(conv(+a), isF, oven, max), y = b != null ? round(conv(+b), isF, oven, max) : null;
      changed = true;
      return x + (y != null ? '–' + y : '') + '°' + (isF ? 'C' : 'F') + ' (' + m.trim() + ')';
    });
    return { text: out, changed: changed };
  }

  // ---- amounts in a recipe's steps (corrective patch, Dec 24, 2026, after ChatGPT's QA) ----
  // step(text, ingredients, {f, system, scale}) -> {parts: [{t, k}], text, plain, marks, changed}
  //   k 'p' = plain text (temperatures converted, nothing else), 's' = an amount that was scaled or converted,
  //   'a' = an amount YumYum can't tie to an ingredient, left as written (marked when it would have changed).
  //   text: for print, with " (as written)" after each marked amount; plain: no marks (prep list, step ingredients).
  // An amount is scaled only when it's identifiable: a measure or a count followed by a food that's in the recipe's
  // ingredient list ("2 tablespoons of the butter", "2 eggs"). Times, temperatures, pan and piece sizes, oven settings,
  // step numbers and proportions ("1/2 of the sauce") are never amounts. Anything else with a number and a word after it
  // ("12 muffin cups", "1 cup water" when water isn't an ingredient) is ambiguous: it stays exactly as written and is
  // marked "as written".
  const FRAC_CH = '\u00bd\u2153\u2154\u00bc\u00be\u215b\u215c\u215d\u215e';
  const NUM = '(?:\\d+\\s+\\d+\\/\\d+|\\d+-\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:\\.\\d+)?[' + FRAC_CH + ']?|[' + FRAC_CH + '])';
  const WORDNUM = '(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)';
  const AMT_RE = new RegExp('(?<![\\w\u00b0/.,\u00d7#-])(' + NUM + '(?:\\s*(?:-|\u2013|to)\\s*' + NUM + ')?|' + WORDNUM + ')(?![\\d/' + FRAC_CH + '])', 'gi');
  const UNIT_WORDS = (function () {
    const w = new Set();
    Object.keys(Q.UNITS).forEach(id => Q.UNITS[id][4].forEach(n => { if (n.length > 1) w.add(n.toLowerCase().replace(/\.$/, '')); }));
    Q.CONTAINERS.concat(Q.COUNTERS).forEach(n => { w.add(n); w.add(n + 's'); w.add(n + 'es'); });
    ['pinches', 'dashes', 'boxes', 'pouches', 'bunches', 'handful', 'handfuls'].forEach(n => w.add(n));
    return w;
  })();
  const TIME_AFTER = /^\s*(?:-\s*)?(?:seconds?|secs?|minutes?|mins?|hours?|hrs?|days?|weeks?|times?|overnight)\b/i;
  const TEMP_AFTER = /^\s*(?:\u00b0|\u00ba|\u02da|degrees?\b|deg\b)/i;
  const SIZE_AFTER = /^\s*(?:-\s*|\s)?(?:inch(?:es)?\b|in\.(?!\w)|in\b(?=\s*(?:pieces?|cubes?|chunks?|thick|slices?|strips?|rounds?|squares?|balls?|long|wide|deep|apart|diameter|lengths?))|"|cm\b|mm\b|centimet|millimet|%|percent\b|x\s*\d|\u00d7\s*\d|-(?:cup|quart|qt|inch|in|ounce|oz|liter|litre|l)\b|(?:quart|qt\.?|liter|litre|l)\s+(?:slow|pot|dutch|baking|casserole|sauce|stock|instant|pressure|pan|dish|bowl|crock))/i;
  const BEFORE_NOT = /(?:\bstep|\bsteps|\bsetting|\bspeed|\blevel|\bnumber|\bno\.|#|\bpage|\bmark|\bpower|\bhigh|\blow|\bmedium|\bposition|\bshelf|\brack)\s*$/i;
  const STOP = /^(?:and|or|with|to|into|in|on|onto|until|over|for|at|then|while|so|if|plus|from|by|as|but|per|each|until|before|after|when|of)$/i;
  const SKIP_LEAD = /^(?:of|the|your|reserved|remaining|additional|more|extra|another|a|an|about)$/i;
  const ADJ = new Set('fresh large small medium big whole chopped minced diced sliced grated shredded melted softened cold warm hot packed heaping level ground crushed finely roughly thinly dried frozen cooked raw boneless skinless divided optional room temperature beaten peeled seeded halved quartered toasted unsalted salted plain extra virgin light dark lean good quality'.split(' '));
  function sing(w) { w = w.toLowerCase(); if (/ies$/.test(w)) return w.slice(0, -3) + 'y'; if (/(oes|ches|shes|sses|xes)$/.test(w)) return w.slice(0, -2); if (/ves$/.test(w)) return w.slice(0, -3) + 'f'; if (/[^s]s$/.test(w)) return w.slice(0, -1); return w; }
  // the words of the recipe's ingredient names ("2 cups shredded cheddar cheese" -> cheddar, cheese)
  function ingWords(ingredients) {
    const set = new Set();
    (ingredients || []).forEach(l => {
      if (!l || /^##\s/.test(l)) return;
      const p = Q.parse(l);
      let rest = p.parts && p.parts.length ? p.line.slice(p.parts[p.parts.length - 1].end) : p.line;
      rest = norm(rest.replace(/\([^)]*\)/g, ' ').split(/[,;:]/)[0]);
      rest.split(/\s+/).forEach(w => { w = w.replace(/[^a-z]/g, ''); if (w.length >= 3 && !ADJ.has(w) && !UNIT_WORDS.has(w) && !STOP.test(w)) set.add(sing(w)); });
    });
    return set;
  }
  // words that follow an amount, up to the first stop: [{w, end}] (end = index in the step text after the word)
  function wordsAfter(text, from) {
    const out = [], re = /\s*([A-Za-z\u00c0-\u024f'\u2019-]+)|\s*([,.;:!?()]|$)/y;
    re.lastIndex = from;
    for (let n = 0; n < 6; n++) {
      const m = re.exec(text);
      if (!m || m[2] !== undefined) break;
      out.push({ w: m[1], end: re.lastIndex });
    }
    return out;
  }
  function step(text, ingredients, o) {
    o = o || {};
    const t = String(text || ''), f = o.f == null ? 1 : +o.f;
    const system = o.system === 'us' || o.system === 'metric' ? o.system : '';
    const parts = [];
    if (/^##\s/.test(t) || ((f === 1 || !(f > 0)) && !system)) return { parts: [{ t: t, k: 'p' }], text: t, plain: t, marks: 0, changed: false };
    const ING = Array.isArray(ingredients) ? ingWords(ingredients) : (ingredients || new Set());
    let last = 0, marks = 0;
    const plain = s2 => { if (s2) parts.push({ t: system ? temps(s2, system).text : s2, k: 'p' }); };
    AMT_RE.lastIndex = 0;
    let m;
    while ((m = AMT_RE.exec(t))) {
      const start = m.index, numEnd = start + m[0].length, after = t.slice(numEnd);
      if (start < last) continue; // inside an amount already taken ("1 (15 oz) can")
      const isWord = /^[a-z]/i.test(m[0]);
      if (TIME_AFTER.test(after) || TEMP_AFTER.test(after) || SIZE_AFTER.test(after) || BEFORE_NOT.test(t.slice(Math.max(0, start - 14), start))) continue;
      if (/^\s*[FC]\b/.test(after) && +m[0] >= 32) continue; // 350F
      // a bracketed size, then a measure or a container: "1 (14 oz) can"
      let pos = numEnd; const br = after.match(/^\s*\([^)]{1,25}\)/); if (br) pos += br[0].length;
      const ws = wordsAfter(t, pos);
      let unit = '', i = 0;
      if (ws.length && UNIT_WORDS.has(ws[0].w.toLowerCase().replace(/\.$/, ''))) { unit = ws[0].w; i = 1; }
      if (!unit && ws.length && /^of$/i.test(ws[0].w)) continue; // "1/2 of the sauce": a share, not an amount
      // the food: skip "of the", then words up to a stop; the last one is the food's name
      let head = null, k = i;
      while (k < ws.length && SKIP_LEAD.test(ws[k].w)) k++;
      for (; k < ws.length && k < i + 5; k++) { if (STOP.test(ws[k].w)) break; head = ws[k]; }
      const headW = head ? sing(head.w.replace(/['\u2019]s$/i, '').replace(/[^A-Za-z]/g, '')) : '';
      if (!unit && !head) continue; // a lone number ("bake 20")
      if (isWord && !(unit || (head && ING.has(headW)))) continue; // "one at a time", "two forks"
      const end = head ? head.end : (ws[i - 1] ? ws[i - 1].end : pos);
      const frag = t.slice(start, end);
      plain(t.slice(last, start));
      last = end; AMT_RE.lastIndex = end;
      const known = head && ING.has(headW) && !ADJ.has(headW);
      if (known) {
        let r = null; try { r = line(frag, { f: f, system: system, scale: o.scale }); } catch (e) { r = null; }
        if (r && r.ok !== false && r.text) { parts.push({ t: r.text, k: r.text === frag ? 'p' : 's', o: frag }); continue; }
      }
      // ambiguous: kept as written; marked when scaling, or when it has a measure the chosen system would change
      const u = unit ? Q.unitOf(unit.toLowerCase().replace(/\.$/, '')) : '';
      const metricU = u && /^(?:ml|l|g|kg)$/.test(u);
      const wouldChange = f !== 1 || (system && u && ((system === 'metric') !== metricU) && !/^(?:tsp|tbsp)$/.test(u));
      if (wouldChange) { parts.push({ t: frag, k: 'a' }); marks++; } else parts.push({ t: frag, k: 'p' });
    }
    plain(t.slice(last));
    // join neighbouring plain parts
    const out = [];
    parts.forEach(p => { const prev = out[out.length - 1]; if (prev && prev.k === 'p' && p.k === 'p') prev.t += p.t; else out.push(Object.assign({}, p)); });
    const plainText = out.map(p => p.t).join('');
    return { parts: out, text: out.map(p => p.k === 'a' ? p.t + ' (as written)' : p.t).join(''), plain: plainText, marks: marks, changed: plainText !== t || marks > 0 };
  }

  return { STAPLES, staple, nameOf, line, temps, step, ingWords };
})();
/* ---- end convert ---- */

if (typeof module !== 'undefined') module.exports = YConv;
