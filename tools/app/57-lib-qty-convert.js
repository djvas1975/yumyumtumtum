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
  // a mixture or a choice is never one staple: "butter or margarine", "flour plus 2 tbsp cornstarch", "sugar and butter
  // mixed", "flour blend", "butter, melted, or oil" (corrective patch 2.9.2, after ChatGPT's QA of 2.9.1)
  const MIXED = /\b(?:or|and|plus|with|mix(?:ed|ture)?|blend|substitute|alternative|replacement|combined|combo)\b|[\/&+]/i;
  function staple(text, list) {
    const t = String(text || '');
    if (/\bsift/i.test(t)) return null;
    const name = nameOf(t);
    if (!name) return null;
    const p = Q.parse(t);
    const rest = p.parts && p.parts.length ? p.line.slice(p.parts[p.parts.length - 1].end).replace(/\([^)]*\)/g, ' ') : '';
    if (MIXED.test(rest)) return null;
    for (const s of (list || STAPLES)) {
      if (s.status !== 'checked' || !(s.gPerCup > 0)) continue;
      if ((s.names || []).indexOf(name) >= 0) return s;
    }
    return null;
  }

  const SYS_OF = u => (u === 'ml' || u === 'l' || u === 'g' || u === 'kg') ? 'metric' : 'us';
  // a second amount in the other units, either right after the first ("1 cup (125 g) flour", "2 cups/250 g flour", which
  // the amount reader takes as a second part) or in brackets later ("1 cup flour (125 g)", "250 g flour (about 2 cups)")
  function dualOf(p) {
    if (p.kind !== 'amount' || !p.parts.length || !p.parts[0].unit) return null;
    const a = p.parts[0];
    if (p.parts.length >= 2 && !p.parts[1].plus && p.parts[1].unit) return { a: a, b: p.parts[1], inline: true };
    const from = p.parts[p.parts.length - 1].end, after = p.line.slice(from);
    const m = after.match(/\(\s*((?:about|approx(?:\.|imately)?|~)\s*)?([^()]{1,24}?)\s*\)/i);
    if (!m) return null;
    const q = Q.parse(m[2] + ' x');
    if (q.kind !== 'amount' || q.parts.length !== 1 || !q.parts[0].unit || q.parts[0].end < m[2].length) return null;
    const start = from + m.index, end = start + m[0].length;
    return { a: a, b: q.parts[0], inline: false, br: { start: start, end: end, text: m[2], approx: !!m[1] } };
  }
  // one ingredient line in the chosen system; o.scale: the kitchen has a scale (My equipment), so metric shows grams for
  // staples; US shows cups for staples written in grams. o.staples: a different list (the tests use a checked one)
  function line(text, o) {
    o = o || {};
    const system = o.system === 'us' || o.system === 'metric' ? o.system : '';
    const f = o.f == null ? 1 : o.f;
    const p = Q.parse(text);
    // the recipe gave both a volume and a weight: use its own figure for the chosen system, scale both together, and
    // never show two amounts that disagree (2.9.2)
    const d = (f !== 1 || system) ? dualOf(p) : null;
    // another amount in the line, not this ingredient's own ("1/2 cup flour plus 2 tbsp cornstarch"): at another size the
    // whole line stays as written and marked, and with the Units switch it does when anything in it would change (2.9.3)
    const others = (f !== 1 || system) ? otherAmounts(p, d && !d.inline ? [[d.br.start, d.br.end]] : []) : [];
    const kept = () => ({ text: p.line, changed: false, ok: false, kind: p.kind, note: 'as written', why: 'multi' });
    if (others.length && f !== 1) return kept();
    const mixed = r => others.length && (r.changed || others.some(x => x.unit && SYS_OF(x.unit) !== system && !/^(?:tsp|tbsp)$/.test(x.unit)));
    if (d) {
      const r = dualLine(p, d, f, system);
      if (r) { r.text = temps(r.text, system).text; r.changed = r.text !== p.line; return mixed(r) ? kept() : r; }
      return { text: p.line, changed: false, ok: false, kind: p.kind, note: 'as written' };
    }
    let density = 0, cross = '';
    if (system && (p.kind === 'amount') && p.parts.length) {
      const st = staple(text, o.staples);
      const fam = Q.UNITS[p.parts[0].unit] ? Q.UNITS[p.parts[0].unit][0] : '';
      if (st) {
        if (system === 'metric' && o.scale && fam === 'vol' && p.parts[0].unit === 'cup') { density = st.gPerCup / 240; cross = 'wt'; }
        if (system === 'us' && fam === 'wt' && (p.parts[0].unit === 'g' || p.parts[0].unit === 'kg')) { density = st.gPerCup / 240; cross = 'vol'; }
      }
    }
    const r = Q.rewrite(text, { f: f, system: system, density: density, cross: cross });
    if (density) r.staple = true;
    r.text = temps(r.text, system).text;
    if (r.text !== p.line) r.changed = true;
    return mixed(r) ? kept() : r;
  }
  function dualLine(p, d, f, system) {
    const L = p.line, sa = SYS_OF(d.a.unit), sb = SYS_OF(d.b.unit);
    const cut = (s, i, j) => (s.slice(0, i) + s.slice(j)).replace(/\s*\/\s*(?=\s)/, ' ').replace(/ {2,}/g, ' ').replace(/\s+([,.;)])/g, '$1');
    if (system && sa !== sb) {
      // keep the amount the recipe already wrote in the chosen system; drop the other
      const keepA = system === sa;
      let s;
      if (d.inline) {
        const gapStart = d.a.end, gapEnd = d.b.end; // "1 cup (125 g)" / "2 cups/250 g": the second part and its bracket
        const close = L.slice(gapEnd).match(/^\s*\)/);
        const end2 = gapEnd + (close ? close[0].length : 0);
        s = keepA ? L.slice(0, d.a.end) + L.slice(end2) : L.slice(0, d.a.start) + L.slice(d.b.start, d.b.end) + L.slice(end2);
      } else {
        const btxt = d.br.text;
        s = keepA ? cut(L, d.br.start, d.br.end) : L.slice(0, d.a.start) + (d.br.approx ? 'about ' : '') + btxt + cut(L.slice(d.a.end), d.br.start - d.a.end, d.br.end - d.a.end);
      }
      s = s.replace(/ {2,}/g, ' ').replace(/\s+([,.;)])/g, '$1').replace(/\s+$/, '');
      const r = Q.rewrite(s, { f: f, system: system });
      if (r.ok === false) return null;
      return r;
    }
    if (system && sa === sb && sa !== system) {
      // both in the other system: convert the first, drop the second (no two converted figures to disagree)
      const s = (d.inline ? L : cut(L, d.br.start, d.br.end)).replace(/\s+$/, '');
      const r = Q.rewrite(s, { f: f, system: system });
      return r.ok === false ? null : r;
    }
    // scaling only (or both already in the chosen system): both amounts by the same factor
    if (d.inline) { const r = Q.rewrite(L, { f: f }); return r.ok === false ? null : r; }
    const r1 = Q.rewrite(L.slice(0, d.br.start), { f: f }), r2 = Q.rewrite(d.br.text + ' x', { f: f });
    if (r1.ok === false || r2.ok === false) return null;
    const b2 = r2.text.replace(/\s*x$/, '').replace(/^about\s+/, '');
    const about = /^about /.test(r2.text) && !/^\s*about /.test(r1.text);
    return { text: r1.text + L.slice(d.br.start, d.br.end).replace(d.br.text, (about ? 'about ' : '') + b2) + L.slice(d.br.end), changed: true, ok: true, kind: p.kind, note: r1.note || r2.note || '' };
  }

  // ---- weight mode (3.0, Dec 26, 2026) ----
  // weight(text, {f, unit: 'g' | 'oz'}) -> {text, ok, basis, why, about, orig, now, src}
  //   basis 'exact'   the recipe gave a weight (g, kg, lb, oz): changed exactly
  //         'source'  the recipe gave a volume and a weight ("1 cup flour (125 g)"): its own weight is used
  //         'density' a volume of a food in WEIGHTS: "about", from the cited household weight
  //         ''        not an amount, or kept as written; then `why` says which:
  //                   'count' (3 cloves), 'food' (no cited weight for this food), 'fluid' (ounces of a liquid: weight or
  //                   fluid ounces can't be told), 'measure' (heaping, scant, sifted, cooked, not packed…), 'multi' (more
  //                   than one amount), 'tiny' (too small to show), 'unread'
  //   orig: the recipe's own words for the amount; now: the same amount at this size in the recipe's own units
  // The amount is scaled once, from the recipe's own number, then changed, and rounded only when it's written. A line that
  // is kept still follows the servings chosen, in the recipe's own units. Nothing here changes a saved recipe.
  //
  // The weights: USDA Agricultural Research Service, Nutritive Value of Foods, Home and Garden Bulletin 72 (2002), Table 9
  // (a U.S. government work, public domain); `item` is the row's number there. g per US cup, or per teaspoon (`tsp`) when
  // that's the only row. Read Dec 26, 2026 from www.canr.msu.edu/uploads/236/66640/hg72_2002.pdf. Butter is two 113 g
  // sticks a cup; water is 1 g a ml. King Arthur Baking's chart (flour 120, sugar 198, packed brown sugar 213, lard 226,
  // honey 336, milk 227) differs a little, so these always say "about". Kosher and sea salt aren't table salt, and
  // brown sugar needs "packed" in the line: otherwise they stay as written.
  const WEIGHTS_VERSION = 'HG72-2002.1';
  const NAMES_OF = id => STAPLES.find(x => x.id === id).names;
  const WEIGHTS = [
    { id: 'flour', names: NAMES_OF('flour'), g: 125, item: '666' },
    { id: 'sugar', names: NAMES_OF('sugar'), g: 200, item: '1026' },
    { id: 'brown-sugar', names: NAMES_OF('brown-sugar').concat(['packed light brown sugar', 'packed dark brown sugar', 'firmly packed brown sugar', 'lightly packed brown sugar']), g: 220, item: '1021', need: /\bpacked\b/i, not: /\b(?:lightly|loosely) packed\b/i },
    { id: 'powdered-sugar', names: NAMES_OF('powdered-sugar'), g: 120, item: '1028' },
    { id: 'butter', names: NAMES_OF('butter').concat(['melted butter', 'melted unsalted butter']), g: 226, item: '151' },
    { id: 'lard', names: ['lard', 'manteca', 'manteca de cerdo', 'pork lard'], g: 205, item: '155' },
    { id: 'honey', names: ['honey', 'miel', 'miel de abeja'], g: 339, item: '1005' },
    { id: 'olive-oil', names: ['olive oil', 'extra virgin olive oil', 'extra virgin olive oil evoo', 'aceite de oliva'], g: 216, item: '175' },
    { id: 'canola-oil', names: ['canola oil', 'corn oil', 'soybean oil', 'sunflower oil', 'sesame oil'], g: 218, item: '171, 173, 181, 183, 187' },
    { id: 'peanut-oil', names: ['peanut oil'], g: 216, item: '177' },
    { id: 'milk', names: ['milk', 'whole milk', '2% milk', 'leche', 'leche entera'], g: 244, item: '118, 119', liquid: true },
    { id: 'buttermilk', names: ['buttermilk'], g: 245, item: '122', liquid: true },
    { id: 'heavy-cream', names: ['heavy cream', 'heavy whipping cream'], g: 238, item: '91', liquid: true },
    { id: 'half-and-half', names: ['half & half'], g: 242, item: '85', liquid: true },
    { id: 'sour-cream', names: ['sour cream'], g: 230, item: '95' },
    { id: 'rice', names: ['uncooked long grain white rice', 'long grain white rice', 'long grain rice', 'uncooked white rice', 'uncooked long grain rice'], g: 185, item: '635' },
    { id: 'cocoa', names: ['unsweetened cocoa powder', 'cocoa powder', 'unsweetened cocoa'], g: 86, item: '1239' },
    { id: 'cornstarch', names: ['cornstarch', 'corn starch', 'maicena'], g: 128, item: '555' },
    { id: 'salt', names: ['salt', 'table salt', 'sal'], tsp: 6, item: '1266' },
    { id: 'baking-powder', names: ['baking powder', 'double acting baking powder'], tsp: 5, item: '1226' },
    { id: 'baking-soda', names: ['baking soda', 'bicarbonate of soda'], tsp: 5, item: '1229' },
    { id: 'water', names: NAMES_OF('water'), g: 240, item: '', liquid: true, src: 'water: 1 ml weighs 1 g' },
  ];
  // foods written in "ounces" that are often fluid ounces
// (3.0 preview 3, after ChatGPT's review: also things sold or measured by volume that pour or spoon, like honey, yogurt,
  // mayonnaise, soup and spirits, and anything melted. "8 oz honey" can be 227 g or a cup, which weighs 339 g)
  const LIQUID_NAME = /\b(?:water|milk|leche|buttermilk|cream|crema|creamer|half and half|broth|stock|consomme|bouillon|caldo|juice|jugo|nectar|lemonade|limeade|cider|wine|vino|sherry|marsala|vermouth|port|champagne|prosecco|sake|mirin|beer|cerveza|cola|coke|soda|seltzer|kombucha|coffee|espresso|tea|vinegar|vinagre|oil|aceite|syrup|honey|miel|molasses|agave|liquor|liqueur|tequila|mezcal|rum|vodka|gin|bourbon|whiske?y|brandy|cognac|salsa|sauce|marinara|gravy|glaze|marinade|dressing|vinaigrette|ketchup|catsup|mustard|mayo|mayonnaise|sriracha|tamari|yogurt|yoghurt|kefir|soup|smoothie|puree|extract|egg whites?|melted|agua)\b/i;
  const NOT_LIQUID = /\b(?:cream cheese|sour cream|ice cream|(?:milk|dark|white) chocolate\b.*|(?:coffee|tea|cocoa) (?:beans?|leaves|powder)|(?:milk|juice|coffee|broth|stock) powder|powdered milk|water chestnuts?|mustard (?:greens?|seeds?|powder)|(?:dry|ground) mustard|espresso (?:beans?|powder)|honey(?: ham|nut)|(?:soup|gravy|dressing|sauce|marinade) (?:mix|packet|bones?)|melted cheese)\b/g;
  const LOOSE = /\b(?:sift\w*|cooked|leftover|heaping|heaped|scant|rounded|generous|unpacked|whipped|toasted)\b/i;
  // a way of preparing it, or a version of it, that the cited weight isn't for: browned butter has lost its water, a cup of
  // frozen or crushed anything isn't packed the same, light sour cream isn't sour cream
  const CHANGED = /\b(?:brown(?:ed)|carameli[sz]ed|clarified|reduced|cooked down|creamed|crystalli[sz]ed|frozen|condensed|evaporated|concentrated|crushed|ground|blended|pur[e\u00e9]ed|soaked|popped|puffed|crumbled|grated|shredded|shaved|aerated|foamed|instant|light|lite|low(?:er)?[- ]?fat|reduced[- ]?fat|fat[- ]?free|non-?fat|sugar[- ]?free|substitute)\b/i;
  const altered = t => CHANGED.test(String(t || '').replace(/\blight brown\b/gi, ' '));
  const G_OZ = Q.UNITS.oz[1];
  function weightOf(text, list) {
    const t = String(text || ''), name = nameOf(t);
    if (!name || LOOSE.test(t) || altered(t)) return null;
    const p = Q.parse(t), rest = p.parts.length ? p.line.slice(p.parts[p.parts.length - 1].end).replace(/\([^)]*\)/g, ' ') : '';
    const hh = /\bhalf\s*(?:-|and|&)\s*(?:and\s*-?\s*)?half\b/i.test(rest) && !MIXED.test(rest.replace(/\bhalf\s*(?:-|and|&)\s*(?:and\s*-?\s*)?half\b/i, ' '));
    if (!hh && MIXED.test(rest)) return null;
    const nm = hh ? 'half & half' : name;
    for (const w of (list || WEIGHTS)) {
      if (w.names.indexOf(nm) < 0) continue;
      if (w.need ? !w.need.test(t) : /\bpacked\b/i.test(t)) return null;
      if (w.not && w.not.test(t)) return null;
      return w;
    }
    return null;
  }
  const trim0 = s => s.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
  // grams as a kitchen scale shows them: whole from 10 g, one decimal under that, two under 1 g; '' when too small to show
  function gText(g) { return g >= 10 ? String(Math.round(g)) : g >= 0.95 ? trim0(g.toFixed(1)) : g >= 0.1 ? trim0(g.toFixed(2)) : ''; }
  function ozNum(g) { const o = g / G_OZ; return o >= 0.95 ? trim0(o.toFixed(1)) : o >= 0.01 ? trim0(o.toFixed(2)) : ''; }
  function wText(lo, hi, unit) {
    const one = unit === 'oz' ? ozNum : gText, a = one(lo), b = hi != null ? one(hi) : null;
    if (!a || (hi != null && !b)) return '';
    let s = a + (b != null && b !== a ? '\u2013' + b : '') + ' ' + unit;
    if (unit === 'oz' && hi == null && +a >= 16) { // a pound and up says the pounds too
      const lb = Math.floor(+a / 16), r = trim0((+a - lb * 16).toFixed(1));
      s += ' (' + lb + ' lb' + (+r ? ' ' + r + ' oz' : '') + ')';
    }
    return s;
  }
  function weight(text, o) {
    o = o || {};
    const f = o.f == null ? 1 : +o.f, unit = o.unit === 'oz' ? 'oz' : 'g';
    const p = Q.parse(text), L = p.line;
    const keep = why => {
      // kept in the recipe's own units, at the servings chosen
      const r = f !== 1 ? line(text, { f: f }) : { text: L, ok: true };
      return { text: r.text, ok: !why, basis: '', why: why, about: /^\s*about /.test(r.text), orig: '', now: '', src: '', unscaled: r.ok === false, scaleWhy: r.ok === false ? r.why || '' : '' };
    };
    if (p.kind === 'heading' || p.kind === 'fuzzy' || !(f > 0)) return keep('');
    if (p.kind === 'none') return keep(p.hasNumber ? 'unread' : '');
    if (p.kind === 'count') return keep(LOOSE.test(L) && Q.unitOf((L.slice(p.parts[0].end).match(/^\s*[a-z]+\s+([a-z]+)/i) || [])[1]) ? 'measure' : 'count');
    const d = dualOf(p);
    if (otherAmounts(p, d && !d.inline ? [[d.br.start, d.br.end]] : []).length) return keep('multi');
    const a = p.parts[0], fam = x => Q.UNITS[x.unit][0], base = x => Q.UNITS[x.unit][1];
    const w = weightOf(text, o.weights), perMl = w ? (w.g ? w.g / 240 : w.tsp / 5) : 0;
    let start = a.start, end = a.end, use = null, basis = '', cutBr = null;
    const lines = [a].concat(p.parts.filter(x => x.plus));
    if (d) {
      if (d.inline) { const cl = L.slice(d.b.end).match(/^\s*\)/); end = d.b.end + (cl ? cl[0].length : 0); } else cutBr = d.br;
      // two weights ("1 lb / 450 g"): the recipe's own number in the unit shown
      const both = fam(d.a) === 'wt' && fam(d.b) === 'wt';
      const wt = both ? (SYS_OF(d.b.unit) === (unit === 'g' ? 'metric' : 'us') ? d.b : d.a) : fam(d.a) === 'wt' ? d.a : fam(d.b) === 'wt' ? d.b : null, vol = fam(d.a) === 'vol' ? d.a : fam(d.b) === 'vol' ? d.b : null;
      if (wt && vol && wt.unit === 'oz') {
        // "1 cup (8 oz) broth": 8 oz is also what a cup measures in fluid ounces. Only a cited weight that agrees tells them apart
        const fl = vol.lo * base(vol) / 30, same = Math.abs(wt.lo - fl) <= fl * 0.03;
        if (same && !(perMl && !w.liquid && Math.abs(vol.lo * base(vol) * perMl - wt.lo * G_OZ) <= wt.lo * G_OZ * 0.05)) { if (perMl) use = null; else return keep('fluid'); }
        else use = wt;
      } else use = wt;
      if (use) basis = vol ? 'source' : 'exact';
    } else if (lines.length > 1) end = lines[lines.length - 1].end;
    if (!use && !basis && fam(a) === 'wt') {
      const after = L.slice(end).replace(/\([^)]*\)/g, ' ').split(/[,;]/)[0];
      if (a.unit === 'oz' && LIQUID_NAME.test(norm(after).replace(NOT_LIQUID, ' '))) return keep('fluid');
      basis = 'exact';
    }
    let lo = 0, hi = null;
    if (basis) {
      const src = use ? [use] : lines;
      if (src.length > 1 && src.some(x => x.hi != null)) return keep('unread');
      lo = src.reduce((n, x) => n + x.lo * base(x), 0) * f;
      if (src[0].hi != null) hi = src[0].hi * base(src[0]) * f;
    } else {
      if (/^(?:scant|heap|rounded|generous|up to)/i.test(a.qual || '') || LOOSE.test(L)) return keep('measure');
      if (!w && altered(L) && weightOf(L.replace(new RegExp(CHANGED.source, 'gi'), ' '), o.weights)) return keep('measure');
      if (!w) return keep(/\bbrown sugar\b/i.test(L) || /\bpacked\b/i.test(L) ? 'measure' : 'food');
      const v = d ? (fam(d.a) === 'vol' ? [d.a] : [d.b]) : lines;
      if (v.length > 1 && v.some(x => x.hi != null)) return keep('unread');
      if (w.tsp && v.some(x => !/^(?:tsp|tbsp)$/.test(x.unit))) return keep('measure'); // a teaspoon's weight isn't stretched to cups
      lo = v.reduce((n, x) => n + x.lo * base(x), 0) * perMl * f;
      if (v[0].hi != null) hi = v[0].hi * base(v[0]) * perMl * f;
      basis = 'density';
    }
    const orig = (L.slice(a.start, end) + (cutBr ? ' ' + L.slice(cutBr.start, cutBr.end) : '')).replace(/\s+/g, ' ').trim();
    const scaled = f !== 1 ? line(text, { f: f }) : null;
    // the amount at this size in the recipe's own units ("4 lb"), when the line can be written that way
    let now = f === 1 ? orig : '';
    if (scaled && scaled.ok !== false) { const q = Q.parse(scaled.text.replace(/^\s*about /, '')), qd = dualOf(q); if (q.parts.length) { let e2 = q.parts[q.parts.length - 1].end; const c2 = q.line.slice(e2).match(/^\s*\)/); if (qd && qd.inline && c2) e2 += c2[0].length; now = (/^\s*about /.test(scaled.text) ? 'about ' : '') + q.line.slice(q.parts[0].start, e2).trim(); } }
    const same = f === 1 && basis === 'exact' && !cutBr && end === a.end && a.unit === unit;
    if (same) return { text: L, ok: true, basis: 'exact', why: '', about: !!a.qual, orig: '', now: '', src: '', g: lo };
    const amt = wText(lo, hi, unit);
    if (!amt) return keep('tiny');
    const about = basis === 'density' || (cutBr && cutBr.approx);
    let tail = L.slice(end);
    if (cutBr) tail = L.slice(end, cutBr.start) + L.slice(cutBr.end);
    const s = (L.slice(0, start) + (about && !a.qual ? 'about ' : '') + amt + (/^[\s,;.)]/.test(tail) || !tail ? '' : ' ') + tail).replace(/ {2,}/g, ' ').replace(/\s+([,.;)])/g, '$1').replace(/\s+$/, '');
    return { text: s, ok: true, basis: basis, why: '', about: about || !!a.qual, orig: orig, now: now, g: lo,
      src: basis === 'density' ? (w.src || 'USDA household weight: ' + (w.g ? w.g + ' g a cup' : w.tsp + ' g a teaspoon')) : '' };
  }

  // temperatures: "350°F", "350 °F", "350 degrees F", "350F", "180 °C", "180ºC", "350-375°F", and since 2.9.2 signed and
  // one-digit ones: "-18 °C", "−18°C", "minus 18 °C", "0 °F", "4 °C" (a one-digit or signed one needs a degree mark or word)
  const T_RE = /(^|[^\w°º˚.\d\u2212-])((?:-|\u2212|minus\s*)?)(\d{1,3})(?:\s*(?:-|–|to)\s*((?:-|\u2212|minus\s*)?)(\d{1,3}))?\s*(°|º|˚|\s?degrees?|\s?deg\.?)?\s*(F|C)(?:ahrenheit|elsius)?\b(?!\s*\()/g;
  // How a converted temperature is rounded depends on what it's for, and the recipe's own number always stays in brackets:
  //   oven or frying heat (250 °F / 120 °C and up): the way recipes write it, 25 °F or 5 °C steps;
  //   a cold limit (fridge, freezer, chilling, "or below", "under", or anything at 41 °F / 5 °C or colder): rounded down,
  //     never up (40 °F -> 4 °C, -18 °C -> -1 °F);
  //   a minimum (a safe internal temperature, reheating, holding hot: "until", "reaches", "at least", "or above",
  //     "internal", "thermometer", "cook to"…): rounded up, never down (160 °F -> 72 °C);
  //   a warm liquid or the room (water, milk, yeast, proofing, room temperature): to the nearest degree;
  //   anything else, or signals both ways: left exactly as written (the step marks it "as written").
  const MAX_BEFORE = /\b(?:below|under|less than|lower than|colder than|cooler than|no (?:higher|warmer|more) than|not (?:above|over|exceed(?:ing)?)|at most|max(?:imum)?(?: of)?|up to)\s*$/i;
  const MAX_AFTER = /^\s*(?:or|and) (?:below|lower|less|colder|cooler|under)\b/i;
  const COLD = /\b(?:refrigerat\w*|fridge|freez\w*|frozen|chill\w*|cold|cool(?:ed|ing)?\s+(?:to|below|under)|ice|storage|store[ds]?)\b/i;
  const MIN_BEFORE = /\b(?:at least|reach(?:es|ed)?|until(?: it)?(?: reaches| registers| reads)?|internal(?: temperature)?(?: of)?|min(?:imum|\.)?(?: of)?|safe(?:ly)?(?: at| to)?|cook(?:ed)? to|heat(?:ed)? to|reheat(?:ed)? to|hold(?:ing)?(?: it)?(?: at)?|keep(?: it)? (?:hot|warm)(?: at)?|above|over|registers?|reads?|thermometer(?: reads| registers)?|done at|doneness(?: of)?)\s*$/i;
  const MIN_AFTER = /^\s*(?:or (?:above|higher|more|hotter|warmer|over)|and (?:above|up)|minimum|internal)\b/i;
  const MIN_SENT = /\b(?:internal|thermometer|doneness|reheat\w*|hold(?:ing)? hot|keep hot|safe minimum)\b/i;
  const LIQUID = /\b(?:water|milk|liquid|yeast|proof\w*|lukewarm|bath|room temperature|broth|cream|syrup|chocolate|butter)\b/i;
  function sentenceAround(t, i, j) {
    let a = i, b = j;
    while (a > 0 && !/[.!?;\n]/.test(t[a - 1])) a--;
    while (b < t.length && !/[.!?;\n]/.test(t[b])) b++;
    return t.slice(a, b);
  }
  function classOf(t, off, end, vF) {
    if (vF >= 250) return 'oven';
    const before = t.slice(Math.max(0, off - 40), off), after = t.slice(end, end + 30), sent = sentenceAround(t, off, end);
    // "between 40 °F and 140 °F" is a range of meanings, not a limit: both stay as written
    if (/\bbetween\s*$/i.test(before) || /\bbetween\s+[-\u2212]?\d{1,3}\s*(?:°|º|˚|degrees?)?\s*[FC]?\s+and\s*$/i.test(before)) return '';
    const max = MAX_BEFORE.test(before) || MAX_AFTER.test(after) || (COLD.test(sent) && vF <= 50) || vF <= 41;
    // "cook the beef to 160 °F": a hot target after "to" is a minimum
    const min = MIN_BEFORE.test(before) || MIN_AFTER.test(after) || (MIN_SENT.test(sent) && vF >= 100) || (/\bto\s*$/i.test(before) && vF >= 100 && !COLD.test(sent));
    if (max && min) return '';
    if (max) return 'max';
    if (min) return 'min';
    if (LIQUID.test(sent) && vF > 41 && vF < 250) return 'near';
    return '';
  }
  function roundT(v, toC, how) {
    if (how === 'oven') { const st = toC ? 5 : 25; return Math.round(v / st) * st; }
    const r = Math.round(v * 1e6) / 1e6;
    return how === 'max' ? Math.floor(r) : how === 'min' ? Math.ceil(r) : Math.round(r);
  }
  const signOf = s => (s && /[-\u2212]|minus/i.test(s) ? -1 : 1);
  // the text in parts: [{t, k}] with k 'p' (plain or converted) or 'a' (a temperature kept as written because what it's for
  // isn't clear); used by step() so a kept one can be marked
  function tempParts(text, system) {
    const t = String(text || '');
    if (system !== 'us' && system !== 'metric') return { parts: [{ t: t, k: 'p' }], changed: false, kept: 0 };
    const parts = []; let last = 0, changed = false, kept = 0, m;
    T_RE.lastIndex = 0;
    while ((m = T_RE.exec(t))) {
      const lead = m[1], s1 = m[2], a = m[3], s2 = m[4], b = m[5], mark = m[6], u = m[7];
      const start = m.index + lead.length, end = m.index + m[0].length, body = t.slice(start, end);
      // a bare "350F" needs the number right against the F, or a degree mark or word; "2 C" (cups) is never a
      // temperature; a one-digit or signed number always needs the degree mark or word
      if (!mark) {
        if (!new RegExp('^\\d{2,3}' + u).test(body.replace(/\s+/g, '')) || s1 || a.length < 2) continue;
      }
      const isF = u === 'F';
      if ((isF && system === 'us') || (!isF && system === 'metric')) continue;
      const conv = v => isF ? (v - 32) * 5 / 9 : v * 9 / 5 + 32;
      const va = signOf(s1) * +a, vb = b != null ? signOf(s2) * +b : null;
      const vF = isF ? Math.max(va, vb != null ? vb : va) : conv(Math.max(va, vb != null ? vb : va));
      const how = classOf(t, start, end, vF);
      if (start > last) parts.push({ t: t.slice(last, start), k: 'p' });
      last = end;
      if (!how) { parts.push({ t: body, k: 'a' }); kept++; continue; }
      const x = roundT(conv(va), isF, how), y = vb != null ? roundT(conv(vb), isF, how) : null;
      const neg = n => (n < 0 ? '-' + Math.abs(n) : String(n));
      changed = true;
      parts.push({ t: neg(x) + (y != null ? '–' + neg(y) : '') + '°' + (isF ? 'C' : 'F') + ' (' + body.trim() + ')', k: 'p' });
    }
    if (last < t.length) parts.push({ t: t.slice(last), k: 'p' });
    return { parts: parts.length ? parts : [{ t: t, k: 'p' }], changed: changed, kept: kept };
  }
  function temps(text, system) {
    const r = tempParts(text, system);
    return { text: r.parts.map(p => p.t).join(''), changed: r.changed, kept: r.kept };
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
  // amounts in an ingredient line that the amount reader didn't take as this ingredient's own (2.9.3, after ChatGPT's QA
  // of 2.9.2): another ingredient's ("1/2 cup flour plus 2 tbsp cornstarch", "1 tsp salt and 1/2 tsp pepper"), a share or
  // an extra ("1/2 cup sugar, divided (1/4 cup for the sauce)", "3 eggs plus 1 yolk"), or a weight for a count ("2 chicken
  // breasts (about 1 1/2 lb)"). One factor can't be applied to these safely ("1 lb shrimp (31-40 count)" must not double),
  // so the line is kept and marked. Not counted: what the reader took (the amounts, a can's size, the counted word), a
  // size in brackets right after the amount or the counted word ("1 package (8 oz)"), sizes and cuts ("cut into 1 inch
  // pieces", "into 8 wedges"), temperatures, times, percents, ratios ("80/20") and size grades ("16-20 count")
  function otherAmounts(p, skip) {
    const L = p.line || '', taken = (skip || []).slice(), out = [];
    if (p.kind === 'heading' || !L) return out;
    (p.parts || []).forEach(a => taken.push([a.start, a.end]));
    if (p.size) taken.push([p.size.start, p.size.end]);
    if (p.counter) taken.push([p.counter.start, p.counter.start + p.counter.word.length]);
    if (p.noun) taken.push([p.noun.start, p.noun.start + p.noun.word.length]);
    if (p.alsoOr) taken.push([p.alsoOr.start, p.alsoOr.end]);
    const ends = (p.parts || []).map(a => a.end);
    if (p.counter) ends.push(p.counter.start + p.counter.word.length);
    if (p.size) ends.push(p.size.end);
    ends.forEach(e => { const m = L.slice(e).match(/^\s*\([^)]{1,25}\)/); if (m) taken.push([e, e + m[0].length]); });
    const re = new RegExp(AMT_RE.source, 'gi');
    let m;
    while ((m = re.exec(L))) {
      const s0 = m.index, e0 = s0 + m[0].length, aft = L.slice(e0), bef = L.slice(Math.max(0, s0 - 14), s0);
      if (taken.some(r => s0 < r[1] && e0 > r[0])) continue;
      if (TIME_AFTER.test(aft) || TEMP_AFTER.test(aft) || SIZE_AFTER.test(aft) || BEFORE_NOT.test(bef)) continue;
      if (/\b(?:into|in)\s*$/i.test(bef)) continue; // "cut into 8 wedges", "in 2 batches"
      if (/^\s*(?:count|ct)\b/i.test(aft)) continue; // shrimp sizes
      const fr = m[0].match(/^(\d+)\s*\/\s*(\d+)$/);
      if (fr && +fr[1] >= +fr[2]) continue; // "80/20", "16/20"
      const wm = aft.match(/^\s*([A-Za-z.]+)/), w = wm ? wm[1].toLowerCase().replace(/\.$/, '') : '';
      if (/^[a-z]/i.test(m[0]) && !(UNIT_WORDS.has(w) || /^(?:eggs?|yolks?|whites?|cloves?)$/.test(w))) continue; // "one at a time"
      out.push({ start: s0, end: e0, unit: UNIT_WORDS.has(w) ? Q.unitOf(w) || '' : '' });
    }
    return out;
  }
  const STOP = /^(?:and|or|with|to|into|in|on|onto|until|over|for|at|then|while|so|if|plus|from|by|as|but|per|each|until|before|after|when|of)$/i;
  const SKIP_LEAD = /^(?:of|the|your|reserved|remaining|additional|more|extra|another|a|an|about)$/i;
  const ADJ = new Set('fresh large small medium big whole chopped minced diced sliced grated shredded melted softened cold warm hot packed heaping level ground crushed finely roughly thinly dried frozen cooked raw boneless skinless divided optional room temperature beaten peeled seeded halved quartered toasted unsalted salted plain extra virgin light dark lean good quality'.split(' '));
  function sing(w) { w = w.toLowerCase(); if (/ies$/.test(w)) return w.slice(0, -3) + 'y'; if (/(oes|ches|shes|sses|xes)$/.test(w)) return w.slice(0, -2); if (/ves$/.test(w)) return w.slice(0, -3) + 'f'; if (/[^s]s$/.test(w)) return w.slice(0, -1); return w; }
  // the recipe's ingredient NAMES, as phrases ("2 cups shredded cheddar cheese" -> "cheddar cheese"; "1 cup butter or
  // margarine" -> "butter or margarine", "butter", "margarine"). Since 2.9.2 a step's amount is tied to an ingredient only
  // when the words after it are one of these names, whole: "almond butter" never matches "butter", nor the other way
  // round (ChatGPT's QA of 2.9.1).
  // words that only describe a food without making it another one ("all-purpose flour" is flour, "kosher salt" is salt);
  // colours and kinds are not here: "brown sugar", "red pepper", "cheddar cheese" and "almond butter" stay themselves
  const DESC = new Set('all purpose allpurpose unbleached bleached granulated kosher fine coarse sea table low reduced sodium homemade store bought storebought organic freshly chilled'.split(' '));
  // a word after an ingredient's name that can't be more of the name: how it's prepared or added, an article or an adverb
  const AFTER_FOOD = /^(?:the|a|an|your|it|them|all|everything|together|evenly|well|again|first|now|then|just|too|also|instead|only|mixture?)$/i;
  function ENDS_FOOD(w) {
    const x = String(w || '').toLowerCase();
    if (ADJ.has(x) || AFTER_FOOD.test(x)) return !/^mixture$/.test(x);
    if (/^[a-z]{3,}ly$/.test(x) && !/^(?:jelly|belly|chilly)$/.test(x)) return true; // slowly, gradually
    if (/^[a-z]{3,}ed$/.test(x) && !/^(?:seed|reed|weed)$/.test(x)) return true; // drained, rinsed, reserved
    return false;
  }
  function phraseKey(words) { return words.map(w => sing(String(w).toLowerCase().replace(/['\u2019]s$/, '').replace(/[^a-z]/g, ''))).filter(w => w.length >= 2 && !ADJ.has(w) && !DESC.has(w)).join(' '); }
  function ingNames(ingredients) {
    const set = new Set();
    (ingredients || []).forEach(l => {
      if (!l || /^##\s/.test(l)) return;
      const p = Q.parse(l);
      let rest = p.parts && p.parts.length ? p.line.slice(p.parts[p.parts.length - 1].end) : p.line;
      rest = norm(rest.replace(/\([^)]*\)/g, ' ').split(/[,;:]|\s[-\u2013\u2014]\s/)[0]);
      const words = rest.split(/\s+/).filter(w => w && !UNIT_WORDS.has(w) && !SKIP_LEAD.test(w));
      const whole = phraseKey(words.filter(w => !STOP.test(w) || /^(?:and|or|of|with)$/.test(w)));
      if (whole) set.add(whole);
      words.join(' ').split(/\s+(?:or|and|plus|&)\s+|\s*\/\s*/).forEach(piece => { const k = phraseKey(piece.split(/\s+/).filter(w => !STOP.test(w))); if (k) set.add(k); });
    });
    return set;
  }
  // words that follow an amount, up to the first stop: [{w, end}] (end = index in the step text after the word)
  function wordsAfter(text, from) {
    const out = [], re = /\s*([A-Za-z\u00c0-\u024f'\u2019-]+)|\s*([,.;:!?()/]|$)/y;
    re.lastIndex = from;
    for (let n = 0; n < 7; n++) {
      const m = re.exec(text);
      if (!m || m[2] !== undefined) break;
      out.push({ w: m[1], end: re.lastIndex });
    }
    return out;
  }
  const MEAS = (function () {
    const w = [];
    Object.keys(Q.UNITS).forEach(id => Q.UNITS[id][4].forEach(n => w.push(String(n).toLowerCase().replace(/\.$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))));
    return '(?:' + w.sort((a, b) => b.length - a.length).join('|') + ')\\.?';
  })();
  // a second amount right after the measure ("1 cup (125 g) flour", "2 cups / 250 g flour") or after the food ("1 cup
  // flour (125 g)"): taken with the first, so the two never disagree
  const PAIR_AFTER_UNIT = new RegExp('^\\s*(?:\\(\\s*(?:about\\s+)?' + NUM + '\\s*' + MEAS + '\\s*\\)|\\/\\s*' + NUM + '\\s*' + MEAS + '(?![a-z]))', 'i');
  const PAIR_AFTER_FOOD = new RegExp('^\\s*\\(\\s*(?:about\\s+|approx(?:\\.|imately)?\\s+)?' + NUM + '\\s*' + MEAS + '\\s*\\)', 'i');
  function step(text, ingredients, o) {
    o = o || {};
    const t = String(text || ''), f = o.f == null ? 1 : +o.f;
    const system = o.system === 'us' || o.system === 'metric' ? o.system : '';
    const wt = o.system === 'weight'; // 3.0: amounts tied to an ingredient become weights; temperatures stay as they are
    const parts = [];
    if (/^##\s/.test(t) || ((f === 1 || !(f > 0)) && !system && !wt)) return { parts: [{ t: t, k: 'p' }], text: t, plain: t, marks: 0, changed: false };
    const NAMES = Array.isArray(ingredients) ? ingNames(ingredients) : (ingredients || new Set());
    let last = 0, marks = 0;
    // plain text: temperatures converted; one whose purpose isn't clear stays as written and is marked
    const plain = s2 => { if (!s2) return; if (!system) { parts.push({ t: s2, k: 'p' }); return; } tempParts(s2, system).parts.forEach(q => { parts.push(q); if (q.k === 'a') marks++; }); };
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
      let ws = wordsAfter(t, pos), unit = '', paired = false, foodFrom = pos;
      if (ws.length && UNIT_WORDS.has(ws[0].w.toLowerCase().replace(/\.$/, ''))) {
        unit = ws[0].w; foodFrom = ws[0].end;
        const pr = t.slice(foodFrom).match(PAIR_AFTER_UNIT);
        if (pr) { foodFrom += pr[0].length; paired = true; }
        ws = wordsAfter(t, foodFrom);
      }
      if (!unit && ws.length && /^of$/i.test(ws[0].w)) continue; // "1/2 of the sauce": a share, not an amount
      // the food: skip "of the", then words up to a stop; the longest run of them that is one of the ingredient names
      let k = 0;
      while (k < ws.length && SKIP_LEAD.test(ws[k].w)) k++;
      const run = [];
      for (; k < ws.length && run.length < 5; k++) { if (STOP.test(ws[k].w)) break; run.push(ws[k]); }
      let head = null, hj = 0;
      for (let j = run.length; j > 0 && !head; j--) { const key = phraseKey(run.slice(0, j).map(x => x.w)); if (key && NAMES.has(key)) { head = run[j - 1]; hj = j; } }
      // a name followed by a word that may be more of a food's name is another food ("butter beans" isn't "butter",
      // "chicken broth" isn't "chicken", "milk chocolate chips" isn't "milk"): not tied, so kept as written (2.9.3)
      if (head && hj < run.length && !ENDS_FOOD(run[hj].w)) head = null;
      const anyWord = run.length ? run[run.length - 1] : null;
      if (!unit && !anyWord) continue; // a lone number ("bake 20")
      if (isWord && !(unit || head)) continue; // "one at a time", "two forks"
      let end = head ? head.end : anyWord ? anyWord.end : foodFrom;
      if (head) { const pf = t.slice(end).match(PAIR_AFTER_FOOD); if (pf) { end += pf[0].length; paired = true; } }
      const frag = t.slice(start, end);
      plain(t.slice(last, start));
      last = end; AMT_RE.lastIndex = end;
      if (head) {
        // a paired amount comes along in the fragment, and line() keeps the two in step
        let r = null; try { r = wt ? weight(frag, { f: f, unit: o.unit }) : line(frag, { f: f, system: system, scale: o.scale }); } catch (e) { r = null; }
        if (wt && r) r = r.unscaled ? null : { ok: true, text: r.text }; // no weight for it: the recipe's own units, at this size
        if (r && r.ok !== false && r.text) { parts.push({ t: r.text, k: r.text === frag ? 'p' : 's', o: frag }); continue; }
      }
      // not tied to an ingredient, or it couldn't be read: kept exactly as written; marked when scaling, or when it has
      // a measure the chosen system would change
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
  // kept for older callers: the name phrases (2.9.2; it used to be single words)
  const ingWords = ingNames;

  return { STAPLES, staple, nameOf, line, weight, weightOf, WEIGHTS, WEIGHTS_VERSION, temps, tempParts, step, ingNames, ingWords };
})();
/* ---- end convert ---- */

