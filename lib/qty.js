// Ingredient amounts (Batch 3, B3.1; Implementation Plan v0.2 AC-2.1, Batch 3 plan AC-3.1): reads the amount at the
// start of an ingredient line ("1 1/2 cups", "½ tsp", "2–3", "1 (14 oz) can", "500g", "1 cup plus 2 tablespoons",
// "juice of 1 lime") and writes the line again at another scale, changing only the amounts and the unit word
// (cup -> cups). Nothing else in the line is touched, and a line it can't read comes back exactly as it was, marked.
// Plain functions, no network and no screen. lib/convert.js uses it for units; the app will copy it in like the other
// libs (tools/sync_caption.py) once Batch 3's screens are built.
//
//   YQty.parse(line)            -> {kind, parts, size, approx, line}
//                                  kind: 'heading' | 'amount' (has a unit) | 'count' (eggs, onions) | 'fuzzy' (to taste,
//                                  a pinch) | 'none' (nothing to scale)
//                                  parts: [{start, end, lo, hi, unit, fam, text}] in the line, in order
//   YQty.scaleLine(line, f)     -> {text, changed, ok, kind, note}   ok false = left as written
//   YQty.fmt(n, {unit, uni})    -> a kitchen-friendly number: "1 1/2", "⅓", "250", "1.2"
//   YQty.UNITS                  -> unit table (kitchen values from NIST's Metric Kitchen chart: 1 cup = 240 ml,
//                                  1 tbsp = 15 ml, 1 tsp = 5 ml; weights exact: 1 oz = 28.35 g, 1 lb = 453.6 g)
/* ---- qty: ingredient amounts ---- */
const YQty = (function () {
  'use strict';
  // id: [family, size in ml or g, singular word, plural word, names (lower case unless the case matters)]
  const UNITS = {
    tsp: ['vol', 5, 'teaspoon', 'teaspoons', ['tsp', 'tsps', 'tsp.', 'teaspoon', 'teaspoons', 'teasp', 't']],
    tbsp: ['vol', 15, 'tablespoon', 'tablespoons', ['tbsp', 'tbsps', 'tbsp.', 'tbs', 'tbs.', 'tbl', 'tbl.', 'tablespoon', 'tablespoons', 'T']],
    cup: ['vol', 240, 'cup', 'cups', ['cup', 'cups', 'c', 'c.', 'C']],
    floz: ['vol', 30, 'fluid ounce', 'fluid ounces', ['fl oz', 'fl. oz.', 'fl.oz.', 'fl oz.', 'floz', 'fluid ounce', 'fluid ounces']],
    pint: ['vol', 480, 'pint', 'pints', ['pint', 'pints', 'pt', 'pt.', 'pts']],
    quart: ['vol', 960, 'quart', 'quarts', ['quart', 'quarts', 'qt', 'qt.', 'qts']],
    gallon: ['vol', 3840, 'gallon', 'gallons', ['gallon', 'gallons', 'gal', 'gal.']],
    ml: ['vol', 1, 'milliliter', 'milliliters', ['ml', 'mL', 'ml.', 'milliliter', 'milliliters', 'millilitre', 'millilitres', 'mls']],
    l: ['vol', 1000, 'liter', 'liters', ['l', 'L', 'liter', 'liters', 'litre', 'litres', 'lt']],
    oz: ['wt', 28.3495, 'ounce', 'ounces', ['oz', 'oz.', 'ounce', 'ounces', 'ozs']],
    lb: ['wt', 453.592, 'pound', 'pounds', ['lb', 'lb.', 'lbs', 'lbs.', 'pound', 'pounds', '#']],
    g: ['wt', 1, 'gram', 'grams', ['g', 'g.', 'gr', 'gram', 'grams', 'gramme', 'grammes', 'grs']],
    kg: ['wt', 1000, 'kilogram', 'kilograms', ['kg', 'kg.', 'kgs', 'kilo', 'kilos', 'kilogram', 'kilograms']],
  };
  // a name -> unit id; single letters keep their case (t = teaspoon, T = tablespoon, c and C = cup, l and L = liter)
  const NAME = {};
  Object.keys(UNITS).forEach(id => UNITS[id][4].forEach(n => { NAME[n.length <= 1 ? n : n.toLowerCase()] = id; }));
  const forms = new Set();
  Object.keys(NAME).forEach(n => { if (n.length <= 1) forms.add(n); else { forms.add(n); forms.add(n.charAt(0).toUpperCase() + n.slice(1)); forms.add(n.toUpperCase()); } });
  const unitNames = Array.from(forms).sort((a, b) => b.length - a.length).map(n => n.replace(/[.#]/g, m => '\\' + m));
  // full unit words (singular or plural follows the new number); abbreviations stay exactly as written
  const WORD_FORMS = {};
  Object.keys(UNITS).forEach(id => { [UNITS[id][2], UNITS[id][3]].forEach(w => { WORD_FORMS[w] = id; }); });
  ['litre', 'litres', 'millilitre', 'millilitres', 'gramme', 'grammes', 'kilo', 'kilos'].forEach(w => { WORD_FORMS[w] = unitOfName(w); });
  function unitOfName(w) { return NAME[w] || ''; }
  // words counted like items that follow the number: "1 clove garlic" -> "2 cloves garlic"
  // foods counted one by one whose name can follow the number: "1 large onion, diced" -> "2 large onions, diced".
  // Changed only when the word ends the name (then a comma, a bracket, "or", "and", or the end): "2 lemon wedges" stays.
  const NOUNS = { egg: 'eggs', onion: 'onions', shallot: 'shallots', lemon: 'lemons', lime: 'limes', orange: 'oranges', apple: 'apples',
    banana: 'bananas', carrot: 'carrots', potato: 'potatoes', tomato: 'tomatoes', avocado: 'avocados', jalapeño: 'jalapeños',
    jalapeno: 'jalapenos', pepper: 'peppers', tortilla: 'tortillas', yolk: 'yolks', white: 'whites', cucumber: 'cucumbers',
    leaf: 'leaves', chile: 'chiles', bun: 'buns', zucchini: 'zucchini', pear: 'pears', peach: 'peaches', egg_: '' };
  const NOUN_OF = {}; Object.keys(NOUNS).forEach(k => { if (NOUNS[k]) { NOUN_OF[k] = k; NOUN_OF[NOUNS[k]] = k; } });
  const COUNTERS = ['clove', 'slice', 'sprig', 'stalk', 'rib', 'head', 'bunch', 'piece', 'strip', 'fillet', 'filet', 'breast', 'thigh', 'drumstick', 'link', 'sheet', 'scoop', 'knob', 'pinch', 'dash'];
  // containers whose size sits in brackets: "1 (14 oz) can". They count like items and get a plural.
  const CONTAINERS = ['can', 'jar', 'package', 'pkg', 'box', 'bag', 'bottle', 'packet', 'envelope', 'carton', 'container', 'block', 'stick', 'tub', 'pouch', 'tin', 'loaf', 'bar', 'sleeve'];
  const UNI = { '½': 1 / 2, '⅓': 1 / 3, '⅔': 2 / 3, '¼': 1 / 4, '¾': 3 / 4, '⅕': 1 / 5, '⅖': 2 / 5, '⅗': 3 / 5, '⅘': 4 / 5, '⅙': 1 / 6, '⅚': 5 / 6, '⅛': 1 / 8, '⅜': 3 / 8, '⅝': 5 / 8, '⅞': 7 / 8 };
  const UNI_CH = Object.keys(UNI).join('');
  const WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, half: 0.5, dozen: 12 };
  const FUZZY = /^(?:a\s+)?(?:pinch|dash|splash|drizzle|handful|sprinkle|few|some|bit)\b|\b(?:to taste|as needed|as desired|for (?:garnish|serving|frying|greasing|dusting|topping))\b/i;

  // one number: "1 1/2", "1½", "1 ½", "1/2", "½", "1.5", "1,5"
  const NUM = '(?:\\d+-\\d+/\\d+|\\d+\\s+\\d+\\s*/\\s*\\d+|\\d+\\s*[' + UNI_CH + ']|\\d+\\s*/\\s*\\d+|\\d+(?:[.,]\\d+)?|[' + UNI_CH + ']|\\.\\d+)';
  const RANGE_SEP = '\\s*(?:-|–|—|to|or)\\s*';
  const QUAL = '(?:about|approx\\.?|approximately|around|roughly|scant|heaping|heaped|rounded|generous|level|up to)';
  const UNIT_RE = '(?:' + unitNames.join('|') + ')';
  // amount [range] [unit] at a position; the unit must end at a word boundary ("cups", not "cupcakes"; "g" not "garlic")
  const AMT = new RegExp('^(' + QUAL + '\\s+)?(' + NUM + ')(?:' + RANGE_SEP + '(' + NUM + '))?(?:\\s*-?\\s*(' + UNIT_RE + ')(?![A-Za-z]))?');

  function num(s) {
    s = String(s).trim().replace(',', '.');
    let m;
    if ((m = s.match(/^(\d+)(?:\s+|-)(\d+)\s*\/\s*(\d+)$/))) return +m[1] + (+m[3] ? m[2] / m[3] : 0);
    if ((m = s.match(new RegExp('^(\\d+)\\s*([' + UNI_CH + '])$')))) return +m[1] + UNI[m[2]];
    if ((m = s.match(/^(\d+)\s*\/\s*(\d+)$/))) return +m[2] ? m[1] / m[2] : NaN;
    if (UNI[s] != null) return UNI[s];
    return parseFloat(s);
  }
  const unitOf = u => { if (!u) return ''; const k = u.length <= 1 ? u : u.toLowerCase(); return NAME[k] || NAME[k.replace(/\.$/, '')] || ''; };

  // read one amount at index i of line; returns null or {start, end, lo, hi, unit, fam, qual}
  function amountAt(line, i) {
    const m = line.slice(i).match(AMT);
    if (!m) return null;
    const lo = num(m[2]), hi = m[3] != null ? num(m[3]) : null;
    if (!isFinite(lo) || (hi != null && !isFinite(hi))) return null;
    let unit = unitOf(m[4]);
    let end = i + m[0].length;
    // a lone capital C or T needs to be followed by a space or the end ("1 T butter"), so "2 Tomatoes" isn't a tablespoon
    // (a closing bracket or a comma counts too: "2 cups (250 g) flour")
    if (m[4] && m[4].length === 1 && !/^(?:\s|$|\.|\)|,|;)/.test(line.slice(end))) { unit = ''; end = i + m[0].length - m[4].length; while (end > i && /\s|-/.test(line[end - 1])) end--; }
    return { start: i + (m[1] ? m[1].length : 0), end: end, lo: lo, hi: hi, unit: unit, fam: unit ? UNITS[unit][0] : 'count', qual: m[1] ? m[1].trim() : '', text: line.slice(i + (m[1] ? m[1].length : 0), end) };
  }

  function parse(line) {
    const raw = String(line == null ? '' : line);
    const out = { kind: 'none', parts: [], size: null, counter: null, approx: false, line: raw };
    if (/^\s*#/.test(raw)) { out.kind = 'heading'; return out; }
    let i = raw.search(/\S/);
    if (i < 0) return out;
    // a bullet or a list number in front: "- 2 cups", "• 1 tsp", "1. 2 cups"
    const lead = raw.slice(i).match(/^(?:[-•*·–]\s+|\d{1,2}[.)]\s+(?=\d|[½⅓⅔¼¾⅛]))/);
    if (lead) i += lead[0].length;
    let first = amountAt(raw, i);
    // number words: "a cup of", "one onion", "half an onion", "a dozen eggs"
    if (!first) {
      const w = raw.slice(i).match(/^(a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|half)(?:\s+(dozen)|(?:\s+(an?))?)?\b/i);
      if (w && !FUZZY.test(raw.slice(i))) {
        const n = WORDS[w[1].toLowerCase()] * (w[2] ? 12 : 1);
        const after = raw.slice(i + w[0].length).match(new RegExp('^\\s+(' + UNIT_RE + ')(?![A-Za-z])'));
        const unit = after ? unitOf(after[1]) : '';
        const end = i + w[0].length + (after ? after[0].length : 0);
        // "a" or "an" only counts in front of a unit ("a cup of milk"), never in front of a food ("an onion" stays)
        if (unit || w[2] || !/^an?$/i.test(w[1])) first = { start: i, end: end, lo: n, hi: null, unit: unit, fam: unit ? UNITS[unit][0] : 'count', qual: '', text: raw.slice(i, end), word: true };
      }
    }
    if (!first) {
      // "juice of 1 lime", "zest of 2 oranges": a count in the middle
      const mid = raw.match(/\b(?:juice|zest|juice and zest|zest and juice) of (?=\d|[½⅓¼¾])/i);
      if (mid) {
        const a = amountAt(raw, mid.index + mid[0].length);
        if (a && !a.unit) { out.kind = 'count'; out.parts.push(a); out.noun = nounAfter(raw, a.end); return out; }
      }
      // the amount after the food: "Ground beef - 1 lb", "Chicken thighs, 2 lb", "Milk: 1 cup", "Butter (2 tbsp)"
      const tail = raw.match(/(?:,|:|\s[-–—]|\()\s*(?=\d|[½⅓⅔¼¾⅛])/);
      if (tail) {
        const a = amountAt(raw, tail.index + tail[0].length);
        if (a && a.unit) { out.kind = 'amount'; out.parts.push(a); return out; }
      }
      out.kind = FUZZY.test(raw) ? 'fuzzy' : 'none';
      out.hasNumber = /\d|[½⅓⅔¼¾⅛]/.test(raw);
      return out;
    }
    out.parts.push(first);
    out.approx = !!first.qual;
    let j = first.end;
    // a size: "1 (14 oz) can", "2 (14.5-ounce) cans" -> the count scales, the size doesn't
    const sm = raw.slice(j).match(/^\s*\(\s*([^)]*?)\s*\)\s*/);
    if (!first.unit && sm && amountAt(sm[1], 0) && amountAt(sm[1], 0).unit) {
      const after = raw.slice(j + sm[0].length).match(/^([A-Za-z]+)/);
      if (after && isContainer(after[1])) { out.size = { start: j, end: j + sm[0].length, text: sm[1] }; out.counter = { start: j + sm[0].length, word: after[1] }; out.kind = 'count'; return out; }
    }
    // "2 14.5 oz cans": a count, then a size with a unit, then a container word
    if (!first.unit) {
      const s2 = amountAt(raw, j + raw.slice(j).match(/^\s*/)[0].length);
      if (s2 && s2.unit) {
        const after = raw.slice(s2.end).match(/^\s*([A-Za-z]+)/);
        if (after && isContainer(after[1])) {
          out.size = { start: s2.start, end: s2.end, text: s2.text };
          out.counter = { start: s2.end + after[0].length - after[1].length, word: after[1] };
          out.kind = 'count'; return out;
        }
      }
      // "1 clove garlic", "2 cans beans": the word after the count follows the number
      const cw = raw.slice(j).match(/^\s+([A-Za-z]+)/);
      if (cw && (isContainer(cw[1]) || COUNTERS.indexOf(singular(cw[1])) >= 0)) out.counter = { start: j + cw[0].length - cw[1].length, word: cw[1] };
      else out.noun = nounAfter(raw, j);
      const orm = raw.slice(j).match(/\bor\s+(?=\d)/);
      if (orm) { const b = amountAt(raw, j + orm.index + orm[0].length); if (b && !b.unit) out.alsoOr = b; }
    }
    out.kind = first.unit ? 'amount' : 'count';
    // the same amount in other units right after: "1 cup (240 ml) milk", "500 g / 1 lb beef" -> scaled too
    const alt = raw.slice(j).match(/^\s*(\(\s*|\/\s*)/);
    if (first.unit && alt) {
      const a = amountAt(raw, j + alt[0].length);
      if (a && a.unit) { out.parts.push(a); j = a.end; if (alt[1][0] === '(') { const close = raw.slice(j).match(/^\s*\)/); if (close) j += close[0].length; } }
    }
    // "1 cup plus 2 tablespoons", "1 lb + 4 oz", "1 cup and 2 tbsp"
    const plus = raw.slice(j).match(/^\s*(?:plus|\+|and)\s+/i);
    if (first.unit && plus) {
      const b = amountAt(raw, j + plus[0].length);
      if (b && b.unit && b.fam === first.fam) out.parts.push(Object.assign(b, { plus: true }));
    }
    return out;
  }
  // the food's name within the next 4 words, when it ends the name: {start, word}
  function nounAfter(raw, j) {
    const re = /([A-Za-zñÑ]+)/g; re.lastIndex = j;
    let m, k = 0, hit = null;
    while ((m = re.exec(raw)) && k < 4) {
      if (raw.slice(j, m.index).match(/[,;:()]/)) break;
      const lower = m[0].toLowerCase();
      if (NOUN_OF[lower] && !(lower === 'white' || lower === 'whites' || lower === 'yolk' || lower === 'yolks') || ((lower === 'white' || lower === 'whites' || lower === 'yolk' || lower === 'yolks') && /egg\s+$/i.test(raw.slice(0, m.index)))) {
        const rest = raw.slice(m.index + m[0].length);
        if (/^\s*(?:$|[,;:()\-–—]|or\b|and\b|\+)/i.test(rest)) hit = { start: m.index, word: m[0] };
      }
      k++; j = m.index + m[0].length;
    }
    return hit;
  }
  function singular(w) { const l = String(w).toLowerCase(); return /(box|pouch|bunch|pinch|dash)es$/.test(l) ? l.slice(0, -2) : l.replace(/s$/, ''); }
  function isContainer(w) { return CONTAINERS.indexOf(singular(w)) >= 0; }

  // ---- numbers in kitchen style ----
  const FRAC = [[1, 8], [1, 4], [1, 3], [3, 8], [1, 2], [5, 8], [2, 3], [3, 4], [7, 8]];
  const UNI_OF = { '1/2': '½', '1/3': '⅓', '2/3': '⅔', '1/4': '¼', '3/4': '¾', '1/8': '⅛', '3/8': '⅜', '5/8': '⅝', '7/8': '⅞' };
  // fractions allowed for each kind of amount: spoons and cups to the eighth, items to the half, pounds and ounces to the quarter
  const DENOMS = { vol: [2, 3, 4, 8], count: [2], lbz: [2, 4] };
  function fmt(n, o) {
    o = o || {};
    if (!isFinite(n)) return '';
    const unit = o.unit || '';
    const metric = unit === 'ml' || unit === 'g';
    if (metric) {
      if (n >= 50) return String(Math.round(n / 5) * 5);
      if (n >= 10) return String(Math.round(n));
      return String(Math.round(n * 10) / 10).replace(/\.0$/, '');
    }
    if (unit === 'l' || unit === 'kg') return String(Math.round(n * 100) / 100);
    const dens = (typeof DENS !== 'undefined' && DENS[unit]) || (unit ? DENOMS.vol : DENOMS.count);
    // under 1/8 teaspoon: an exact small fraction stays exact (1/16, 1/32, 1/64, 1/128, 3/64…); anything else goes to
    // the nearest of the small spoons and is marked "about" by rewrite(), never rounded to 1/8 or to 0
    // (corrective patches, Dec 24-25, 2026: 1/16 tsp used to come out as 1/8 tsp, and 1/64 tsp as 1/32 tsp)
    if (unit === 'tsp' && n > 0 && n < 0.125 - 1e-9) return tinyTsp(n);
    let whole = Math.floor(n), rest = n - whole, best = null;
    if (n >= 10 && !unit) return String(Math.round(n));
    for (const d of dens) {
      const k = Math.round(rest * d);
      const err = Math.abs(rest - k / d);
      if (!best || err < best.err - 1e-9) best = { k: k, d: d, err: err };
    }
    let k = best.k, d = best.d;
    if (k === d) { whole += 1; k = 0; }
    if (k === 0) return String(whole || (n > 0 ? fmtTiny(n, dens) : 0));
    // reduce 2/4 -> 1/2, 6/8 -> 3/4
    const g = gcd(k, d); k /= g; d /= g;
    const f = k + '/' + d;
    const fs = o.uni && UNI_OF[f] ? UNI_OF[f] : f;
    return whole ? whole + (o.uni && UNI_OF[f] ? '' : ' ') + fs : fs;
  }
  function fmtTiny(n, dens) { const d = dens[dens.length - 1]; return '1/' + d; }
  // teaspoons under 1/8: k/d exactly when it is (d up to 256 since 2.9.3, so 1/128 tsp halved is 1/256), else the nearest
  // of 1/16, 1/32, 1/64, 1/128. rewrite() keeps a line as written, with a warning, when the amount is under 1/128 and not
  // exactly 1/256 (tooSmall), so nothing is ever shown at twice the amount it should be
  function tinyTsp(n) {
    for (const d of [16, 32, 64, 128, 256]) { const k = Math.round(n * d); if (k > 0 && Math.abs(n - k / d) < 1e-9) { const g = gcd(k, d); return (k / g) + '/' + (d / g); } }
    let best = 128, err = Infinity;
    [16, 32, 64, 128].forEach(d => { const e = Math.abs(n - 1 / d); if (e < err - 1e-12) { err = e; best = d; } });
    return '1/' + best;
  }
  function exactTiny(n) { for (const d of [16, 32, 64, 128, 256]) { const k = Math.round(n * d); if (k > 0 && Math.abs(n - k / d) < 1e-9) return true; } return false; }
  function gcd(a, b) { return b ? gcd(b, a % b) : a; }
  function near(n, dens) { const w = Math.floor(n), r = n - w; let e = 1; dens.forEach(d => { e = Math.min(e, Math.abs(r - Math.round(r * d) / d)); }); return e; }

  // the unit's word for an amount, in the recipe's own style: abbreviations stay as they were, words get singular/plural
  function unitWord(orig, unit, n) {
    const o = String(orig || ''), lower = o.toLowerCase(), U = UNITS[unit];
    if (!U || !WORD_FORMS[lower]) return o;
    const one = n > 0 && n <= 1;
    let w;
    if (/^(litre|millilitre|gramme|kilo)s?$/.test(lower)) w = lower.replace(/s$/, '') + (one ? '' : 's');
    else w = one ? U[2] : U[3];
    if (o === o.toUpperCase() && o.length > 1) return w.toUpperCase();
    return /^[A-Z]/.test(o) ? w.charAt(0).toUpperCase() + w.slice(1) : w;
  }
  // a counted word for a number: "can" -> "cans", "boxes" -> "box"; anything else stays
  function plural(word, n) {
    const one = n > 0 && n <= 1, base = singular(word);
    let w = one ? base : (/(x|ch|sh)$/.test(base) ? base + 'es' : base + 's');
    if (word === word.toUpperCase() && word.length > 1) return w.toUpperCase();
    return /^[A-Z]/.test(word) ? w.charAt(0).toUpperCase() + w.slice(1) : w;
  }

  // ---- choosing the unit for a new amount ----
  // fractions shown for each unit: spoons and cups to the eighth (tablespoons to the half), pounds and ounces to the
  // quarter, items to the half
  const DENS = { tsp: [2, 4, 8], tbsp: [2], cup: [2, 3, 4, 8], floz: [2], pint: [2, 4], quart: [2, 4], gallon: [2, 4], oz: [2, 4], lb: [2, 4] };
  const ABBR = { tsp: 'tsp', tbsp: 'tbsp', cup: 'cup', floz: 'fl oz', pint: 'pt', quart: 'qt', gallon: 'gal', ml: 'ml', l: 'L', oz: 'oz', lb: 'lb', g: 'g', kg: 'kg' };
  // the units a system writes, largest first, with the smallest amount each is used for, and where it's comfortable
  const SYS = {
    us: { vol: [['cup', 0.25], ['tbsp', 1], ['tsp', 0]], wt: [['lb', 1], ['oz', 0]] },
    metric: { vol: [['l', 1], ['ml', 0]], wt: [['kg', 1], ['g', 0]] },
  };
  const COMFY = { tsp: v => v < 3, tbsp: v => v >= 1 && v < 8, cup: v => v >= 0.25, oz: v => v < 32, lb: v => v >= 0.25,
    g: v => v < 1000, kg: v => v >= 1, ml: v => v < 1000, l: v => v >= 1, floz: () => true, pint: () => true, quart: () => true, gallon: () => true };
  const METRIC = { ml: 1, l: 1, g: 1, kg: 1 };
  function shown(v, unit) { return num(fmt(v, { unit: unit })); }
  function errOf(v, unit) { const s = shown(v, unit); return v > 0 ? Math.abs(v - s) / v : 0; }
  // base: the amount in ml or g. keep: the unit the recipe used (kept when it still reads well)
  function chooseUnit(base, fam, sys, keep, tol) {
    if (keep && UNITS[keep] && UNITS[keep][0] === fam && (sys === (METRIC[keep] ? 'metric' : 'us'))) {
      const v = base / UNITS[keep][1];
      if (COMFY[keep](v) && errOf(v, keep) <= tol) return keep;
      if (!SYS[sys][fam].some(c => c[0] === keep)) return keep; // fl oz, pints, quarts and gallons stay as written
    }
    const list = SYS[sys][fam];
    for (const [u, min] of list) { const v = base / UNITS[u][1]; if (v >= min && errOf(v, u) <= tol) return u; }
    let best = null;
    for (const [u, min] of list) { const v = base / UNITS[u][1]; if (v < min && u !== list[list.length - 1][0]) continue; const e = errOf(v, u); if (!best || e < best.e) best = { u: u, e: e }; }
    return best ? best.u : list[list.length - 1][0];
  }
  // the unit word in the recipe's style: its own word if the unit didn't change; else a full word if it wrote words,
  // an abbreviation if it wrote abbreviations
  function unitText(orig, oldUnit, unit, n) {
    if (unit === oldUnit) return unitWord(orig, unit, n);
    const o = String(orig || ''), lower = o.toLowerCase(), one = n > 0 && n <= 1;
    let w;
    if (METRIC[unit]) return ABBR[unit]; // metric is always written short: ml, L, g, kg
    if (unit === 'cup') w = one ? 'cup' : 'cups'; // cup has no short form
    else if (WORD_FORMS[lower] && lower !== 'cup' && lower !== 'cups') w = one ? UNITS[unit][2] : UNITS[unit][3];
    else w = ABBR[unit];
    if (/^[A-Z][a-z]/.test(o)) w = w.charAt(0).toUpperCase() + w.slice(1);
    return w;
  }

  // write the line again with every amount times f (and, with o.system 'us' or 'metric', in that system's units);
  // unit words and counted words follow the new number; nothing else in the line changes. The noun itself is changed
  // only for the foods in NOUNS. o.density: grams per ml of this food (from lib/convert.js's cited list), which allows
  // cups <-> grams; o.cross: 'wt' or 'vol', the family to write.
  function rewrite(line, o) {
    o = o || {};
    const f = o.f == null ? 1 : +o.f;
    const p = parse(line);
    const res = { text: p.line, changed: false, ok: true, kind: p.kind, note: '' };
    const sysWanted = o.system === 'us' || o.system === 'metric' ? o.system : '';
    if (p.kind === 'heading' || !(f > 0) || p.kind === 'fuzzy') return res;
    if (p.kind === 'none') { if (p.hasNumber && (f !== 1 || sysWanted)) { res.ok = false; res.note = 'as written'; } return res; }
    if (f === 1 && !sysWanted) return res;
    const uni = new RegExp('[' + UNI_CH + ']').test(p.line);
    const tol = sysWanted ? 0.07 : 0.05;
    const edits = [];
    let about = false, tooSmall = false;
    p.parts.forEach((a, idx) => {
      // a second amount in other units ("(240 ml)") is dropped when converting: the first one, converted, says it
      if (idx > 0 && !a.plus && sysWanted) { edits.push({ start: a.start, end: a.end, text: '', dropAlt: true }); return; }
      const lo = a.lo * f, hi = a.hi != null ? a.hi * f : null;
      if (!a.unit) {
        let txt = fmt(lo, { uni: uni });
        if (hi != null) txt += (a.text.match(/\s*(?:-|–|—|\bto\b|\bor\b)\s*/) || ['-'])[0] + fmt(hi, { uni: uni });
        if (f !== 1) edits.push({ start: a.start, end: a.end, text: txt });
        if (near(lo, [2]) > 0.01) about = true;
        return;
      }
      // at 1x, an amount already in the chosen system stays exactly as the recipe wrote it (1/3 tsp stays 1/3 tsp);
      // teaspoons and tablespoons count as metric too (corrective patch 2.9.2)
      const inSys = METRIC[a.unit] ? 'metric' : 'us';
      const spoon = a.unit === 'tsp' || a.unit === 'tbsp';
      if (f === 1 && !(o.density > 0 && o.cross) && sysWanted === inSys) return;
      let fam = UNITS[a.unit][0], base = lo * UNITS[a.unit][1], baseHi = hi != null ? hi * UNITS[a.unit][1] : null;
      // cups <-> grams only with a density from the cited list, and always "about"
      if (o.density > 0 && o.cross && o.cross !== fam) {
        if (fam === 'vol') { base *= o.density; if (baseHi != null) baseHi *= o.density; }
        else { base /= o.density; if (baseHi != null) baseHi /= o.density; }
        fam = o.cross; about = true;
      }
      const sys = sysWanted || (METRIC[a.unit] ? 'metric' : 'us');
      const keep = fam === UNITS[a.unit][0] ? a.unit : '';
      const low = baseHi != null ? Math.min(base, baseHi) : base;
      let unit;
      // teaspoons and tablespoons are metric-sized too (5 and 15 ml): metric keeps them, unless they add up to cups
      if (sys === 'metric' && (a.unit === 'tsp' || a.unit === 'tbsp') && fam === 'vol') {
        unit = chooseUnit(low, fam, 'us', keep, tol);
        if (unit === 'cup') unit = chooseUnit(low, fam, 'metric', '', tol);
      } else unit = chooseUnit(low, fam, sys, keep, tol);
      // spoons at 1x keep their own words in either system, unless they add up to cups (16 tbsp -> 1 cup / 240 ml)
      if (f === 1 && spoon && unit === a.unit && !(o.density > 0 && o.cross)) return;
      const v = base / UNITS[unit][1], vHi = baseHi != null ? baseHi / UNITS[unit][1] : null;
      // too small to show truly (2.9.3, after ChatGPT's QA of 2.9.2: 1/128 tsp halved came out as "about 1/128 tsp"):
      // under 1/128 tsp and not exactly 1/256, or anything that would show as 0, keeps the whole line as written
      if (v > 0 && ((unit === 'tsp' && v < 1 / 128 - 1e-12 && !exactTiny(v)) || !(shown(v, unit) > 0))) tooSmall = true;
      if (unit !== a.unit && sysWanted && errOf(v, unit) > 0.03) about = true;
      // a scaled amount that no kitchen measure shows closely (1/3 tsp halved is 1/6: "about 1/8 tsp"); and any amount
      // shown bigger than it really is says "about", so nothing is ever increased silently (2.9.2)
      if (f !== 1 && errOf(v, unit) > 0.03) about = true;
      if ((f !== 1 || unit !== a.unit) && shown(v, unit) > v * 1.01 + 1e-12) about = true;
      let txt = fmt(v, { unit: unit, uni: uni });
      if (vHi != null) txt += (a.text.match(/\s*(?:-|–|—|\bto\b|\bor\b)\s*/) || ['-'])[0] + fmt(vHi, { unit: unit, uni: uni });
      const um = a.text.match(new RegExp('(\\s*-?\\s*)(' + UNIT_RE + ')$'));
      const space = um ? um[1] : ' ';
      const ut = unitText(um ? um[2] : '', a.unit, unit, shown(vHi != null ? vHi : v, unit)); // singular or plural for the number shown
      txt += (unit !== a.unit && !space && /^[a-z]{3,}/i.test(ut) ? ' ' : (unit !== a.unit && !space && !METRIC[unit] ? ' ' : space)) + ut;
      edits.push({ start: a.start, end: a.end, text: txt });
    });
    // drop the brackets or slash that held a dropped second amount: "2 cups (480 ml) milk" -> "2 cups milk"
    edits.forEach(e => {
      if (!e.dropAlt) return;
      const before = p.line.slice(0, e.start), after = p.line.slice(e.end);
      const ob = before.match(/\s*(\(\s*|\/\s*)$/), cb = after.match(/^\s*\)/);
      if (ob) e.start -= ob[0].length;
      if (ob && ob[1][0] === '(' && cb) e.end += cb[0].length;
    });
    if (f !== 1 && p.noun) {
      const a = p.parts[0], n = (a.hi != null ? a.hi : a.lo) * f, w = p.noun.word, base = NOUN_OF[w.toLowerCase()];
      let nw = n > 0 && n <= 1 ? base : NOUNS[base];
      if (/^[A-Z]/.test(w)) nw = nw.charAt(0).toUpperCase() + nw.slice(1);
      edits.push({ start: p.noun.start, end: p.noun.start + w.length, text: nw });
    }
    if (f !== 1 && p.counter) {
      const a = p.parts[0], n = (a.hi != null ? a.hi : a.lo) * f;
      edits.push({ start: p.counter.start, end: p.counter.start + p.counter.word.length, text: plural(p.counter.word, n) });
    }
    if (f !== 1 && p.alsoOr) edits.push({ start: p.alsoOr.start, end: p.alsoOr.end, text: fmt(p.alsoOr.lo * f, { uni: uni }) });
    if (tooSmall) { res.ok = false; res.note = 'as written'; res.why = 'tiny'; return res; }
    let s = p.line, shift = 0;
    edits.sort((a, b) => a.start - b.start).forEach(e => { s = s.slice(0, e.start + shift) + e.text + s.slice(e.end + shift); shift += e.text.length - (e.end - e.start); });
    if (about && !p.approx) { s = s.replace(/^(\s*(?:[-•*·–]\s+)?)/, '$1about '); res.note = 'about'; }
    res.text = s.replace(/ {2,}/g, ' ');
    res.changed = res.text !== p.line;
    return res;
  }
  function scaleLine(line, f) { return rewrite(line, { f: f }); }

  return { UNITS, parse, rewrite, scaleLine, chooseUnit, fmt, num, unitOf, CONTAINERS, COUNTERS, NOUNS, unitWord, plural };
})();
/* ---- end qty ---- */

if (typeof module !== 'undefined') module.exports = YQty;
