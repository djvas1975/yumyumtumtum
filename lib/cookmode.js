// Cooking helpers (Batch 3, B3.6, AC-2.3 to 2.5): the "Before you start" prep list and which ingredients each step
// uses. Plain functions with no network and no screen (tests/cookmode.test.js); the app shows them in cooking mode.
//
// Prep list rules (Implementation Plan v1.0, B3.6; 3.1 added cutting up and quartering): only chop, dice, mince, cut into
// (chunks, strips, half...), quarter, juice, zest, thaw, soften, heat the oven (preheat) and measure out, and only where the recipe says so. Each item keeps the recipe's own words and amounts
// ("Mince 2 cloves garlic") and says where it came from (the ingredient line or the step), so the app can show the
// amount at the chosen servings. Canned or bought-ready foods ("1 can diced tomatoes", "1/2 cup lime juice") are not
// prep. Nothing is guessed: a recipe that says none of these gets an empty list.

/* ---- cook mode: prep list and step ingredients ---- */
const YCook = (function () {
  const P = typeof foodsIn === 'function' ? { foodsIn: foodsIn, foodName: foodName, coreName: coreName, FAMILY: FAMILY, SPICE: SPICE, readIngredient: readIngredient } : require('./pantry');

  // [verb, what the line says]: the first that matches a line wins
  const VERBS = [
    ['Thaw', /\b(thawed|defrosted|thaw|defrost)\b/i],
    ['Soften', /\b(softened|at room temp(erature)?|room temperature)\b/i],
    ['Zest', /\b(zest(ed)?|grated (lemon|lime|orange) (peel|rind))\b/i],
    ['Juice', /\b(juiced|juice of)\b/i],
    ['Mince', /\bminced\b/i],
    ['Dice', /\bdiced\b/i],
    ['Chop', /\b(chopped|chop)\b/i],
    ['Cut', /\bcut (?:up )?(?:into|in) (?!season|until)/i],
    ['Quarter', /\bquartered\b/i],
  ];
  const CUTS = ['Mince', 'Dice', 'Chop', 'Cut', 'Quarter']; // the same knife work: the first one a line asks for
  // "pork shoulder, cut into 2-inch chunks, patted dry" -> "into 2-inch chunks"
  const shape = l => { const m = String(l).match(/\bcut (?:up )?((?:into|in) [^,;()]+)/i); return m ? m[1].split(/\s(?:and|then|for|if|or so)\s/i)[0].replace(/\s+/g, ' ').trim() : ''; };
  // bought ready to use: a can, jar or package of it, or the juice itself
  const READY = /\b(cans?|canned|jars?|jarred|packages?|pkgs?|cartons?|bottled|frozen (diced|chopped)|store[- ]bought)\b/i;
  const TASTE = /\b(to taste|as needed|for serving|pinch)\b/i;
  const HEAD = /^\s*##/;
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  // "2 cloves garlic, minced" -> "2 cloves garlic"; "1/4 cup chopped fresh cilantro" -> "1/4 cup fresh cilantro"
  function what(line, verb) {
    let s = String(line).replace(/\([^)]*\)/g, ' ').split(/,|;| - | – /)[0];
    if (verb === 'Juice') s = s.replace(/\bjuice of\b/i, ' ');
    if (verb === 'Cut') s = s.replace(/\bcut (?:up )?(?:into|in) .*$/i, ' ');
    if (verb === 'Zest') s = s.replace(/\b(grated\s+)?(zest(ed)?|peel|rind)(\s+of)?\b/gi, ' ');
    s = s.replace(/\b(finely|roughly|coarsely|thinly|freshly|very|well)\s+/gi, ' ')
      .replace(/\b(diced|chopped|minced|quartered|juiced|zested|softened|thawed|defrosted)\b/gi, ' ').replace(/\s+and\s*$|^\s*and\s+/gi, ' ').replace(/\s+/g, ' ').trim();
    return s;
  }
  function prepList(r) {
    const out = [], ings = (r && r.ingredients) || [];
    let under = '';
    ings.forEach((line, i) => {
      const l = String(line || '');
      if (HEAD.test(l)) { under = l.replace(/^\s*#+\s*/, ''); return; }
      if (!l.trim() || TASTE.test(l) && !/\bjuice of|zest\b/i.test(l)) return;
      // a line can ask for more than one ("1 lime, zested and juiced"); knife work counts once
      VERBS.filter(x => x[1].test(l)).filter((x, k, all) => CUTS.indexOf(x[0]) < 0 || !all.some(y => CUTS.indexOf(y[0]) >= 0 && CUTS.indexOf(y[0]) < CUTS.indexOf(x[0]))).forEach(v => {
      const verb = v[0];
      if (READY.test(l) && verb !== 'Thaw') return;                                       // canned diced tomatoes aren't prep
      if (verb === 'Juice' && !/\b(juiced|juice of)\b/i.test(l)) return;
      if (verb === 'Zest' && /\bzest\b/i.test(l) && !P.foodsIn(l).some(id => /lemon|lime|orange|grapefruit|citrus/.test(id))) return;
      const w = what(l, verb).replace(/\s+and\s*$/i, '');
      if (!/[a-z]{3}/i.test(w)) return;
      const opt = P.readIngredient(l, /garnish|topping|to serve|for serving|optional/i.test(under)).optional;
      let text = verb + ' ' + w + (verb === 'Cut' ? ' ' + shape(l) : '');
      if (verb === 'Zest' && !/\b(zest(ed)?|peel|rind) of\b|\bzested\b/i.test(l)) { // "1 tsp lemon zest" -> "Zest the lemon (1 tsp zest)"
        const id = P.foodsIn(l).find(x => /lemon|lime|orange|grapefruit|citrus/.test(x)), name = id ? P.foodName(l, id).toLowerCase() : '';
        const at = name ? w.toLowerCase().lastIndexOf(name) : -1, amt = at > 0 ? w.slice(0, at).trim() : '';
        if (name) text = 'Zest the ' + name + (amt ? ' (' + amt + ' zest)' : '');
      }
      out.push({ id: 'i' + i + (verb === 'Cut' ? 'k' : verb.charAt(0).toLowerCase()), verb, text: text + (verb === 'Thaw' && /if frozen/i.test(l) ? ' (if frozen)' : '') + (verb === 'Soften' ? ' (leave it out to reach room temperature)' : ''),
        from: 'ingredient', line: i, optional: opt, card: verb === 'Thaw' ? 'thaw-safely' : '' });
      });
    });
    // from the steps: heating the oven or another appliance, measuring out, and thawing a step asks for
    const seen = new Set();
    ((r && r.steps) || []).forEach((st, i) => {
      const s = String(st || '');
      const heat = s.match(/\b(?:pre-?heat|heat)\s+(?:the\s+|your\s+)?(oven|air fryer|grill|smoker|griddle)\s+to\s+(\d{2,3})\s*(?:°|degrees|º)?\s*([FC])?\b/i);
      if (heat && !seen.has(heat[1].toLowerCase())) {
        seen.add(heat[1].toLowerCase());
        out.push({ id: 's' + i + 'h', verb: 'Heat', text: 'Heat the ' + heat[1].toLowerCase() + ' to ' + heat[2] + '°' + (heat[3] ? heat[3].toUpperCase() : (/oven|air fryer/i.test(heat[1]) && +heat[2] > 120 ? 'F' : '')), from: 'step', step: i, optional: false, card: '' });
      }
      const meas = s.match(/\bmeasure out ([^.;]+)/i);
      if (meas) out.push({ id: 's' + i + 'm', verb: 'Measure', text: 'Measure out ' + meas[1].trim(), from: 'step', step: i, optional: false, card: '' });
      const th = s.match(/\b(?:thaw|defrost)\s+(?:the\s+)?([a-z][a-z ]{2,30}?)(?:\s+(?:in|overnight|completely|first|before)\b|[.,;]|$)/i);
      if (th && !out.some(x => x.verb === 'Thaw' && x.text.toLowerCase().indexOf(th[1].toLowerCase().trim()) >= 0)) out.push({ id: 's' + i + 't', verb: 'Thaw', text: 'Thaw the ' + th[1].trim(), from: 'step', step: i, optional: false, card: 'thaw-safely' });
    });
    // heating the oven first, then thawing (it takes longest), then the rest in recipe order
    const rank = x => x.verb === 'Thaw' ? 0 : x.verb === 'Heat' ? 1 : 2;
    return out.map((x, k) => [x, k]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(a => a[0]);
  }

  // which ingredient lines each step uses (by the kitchen matcher's foods, food families, and plain names it doesn't
  // know), plus "the sauce ingredients" -> that group, and "the spices" -> the spice lines
  function stepUses(r) {
    const ings = (r && r.ingredients) || [], groups = [], info = [];
    let g = -1;
    ings.forEach((line, i) => {
      const l = String(line || '');
      if (HEAD.test(l)) { groups.push({ name: l.replace(/^\s*#+\s*/, '').replace(/^(for )?(the )?/i, '').toLowerCase().trim(), lines: [] }); g = groups.length - 1; return; }
      const ids = P.foodsIn(l);
      const core = ids.length ? '' : P.coreName(l);
      info.push({ i, ids, fams: ids.map(id => P.FAMILY[id]).filter(Boolean), core: core ? core.split(' ').filter(w => w.length > 2).pop() : '', spice: ids.length && ids.every(id => P.SPICE.has(id)) });
      if (g >= 0) groups[g].lines.push(i);
    });
    return ((r && r.steps) || []).map(st => {
      const s = String(st || ''), low = ' ' + s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ') + ' ', foods = new Set(P.foodsIn(s)), used = new Set();
      info.forEach(x => {
        if (x.ids.some(id => foods.has(id)) || x.fams.some(f => foods.has(f)) || x.core && low.indexOf(' ' + x.core + ' ') >= 0) used.add(x.i);
      });
      groups.forEach(gr => { const key = gr.name.split(/\s+/).pop(); if (key && new RegExp('\\b' + key + '\\b[^.]{0,20}\\bingredients\\b|\\ball (?:of )?the ' + key + '\\b', 'i').test(s)) gr.lines.forEach(i => used.add(i)); });
      if (/\b(spices|seasonings)\b/i.test(s)) info.filter(x => x.spice).forEach(x => used.add(x.i));
      return Array.from(used).sort((a, b) => a - b);
    });
  }

  return { prepList, stepUses, what };
})();
/* ---- end cook mode ---- */

if (typeof module !== 'undefined') module.exports = YCook;
