/* ---------- taste: learns what you like from what you save, cook, rate, open, and skip ---------- */
// [word used in searches, how to spot it in a recipe name, kind] kinds: p protein, d dish, s style, f flavor
const TASTE_TERMS = [
  ['chicken', /\bchicken\b/, 'p'], ['beef', /\b(beef|brisket|chuck roast|short ribs?)\b/, 'p'], ['steak', /\b(steaks?|ribeye|sirloin|flank|carne asada)\b/, 'p'],
  ['pork', /\b(pork|carnitas|al pastor)\b/, 'p'], ['bacon', /\bbacon\b/, 'p'], ['sausage', /\b(sausages?|chorizo|kielbasa|andouille|brats?)\b/, 'p'],
  ['ham', /\bham\b/, 'p'], ['turkey', /\bturkey\b/, 'p'], ['lamb', /\blamb\b/, 'p'], ['shrimp', /\b(shrimp|prawns?)\b/, 'p'], ['salmon', /\bsalmon\b/, 'p'],
  ['fish', /\b(fish|cod|tilapia|halibut|mahi|catfish|snapper)\b/, 'p'], ['tuna', /\btuna\b/, 'p'], ['crab', /\bcrab\b/, 'p'], ['tofu', /\btofu\b/, 'p'],
  ['eggs', /\beggs?\b(?! rolls?)/, 'p'], ['beans', /\b(beans?|chickpeas?|lentils?)\b/, 'p'],
  ['meatballs', /\bmeatballs?\b/, 'd'], ['tacos', /\btacos?\b/, 'd'], ['enchiladas', /\benchiladas?\b/, 'd'], ['burritos', /\bburritos?\b/, 'd'], ['quesadillas', /\bquesadillas?\b/, 'd'],
  ['fajitas', /\bfajitas?\b/, 'd'], ['tamales', /\btamales?\b/, 'd'], ['pozole', /\b(pozole|posole)\b/, 'd'], ['birria', /\bbirria\b/, 'd'], ['nachos', /\bnachos\b/, 'd'],
  ['tostadas', /\btostadas?\b/, 'd'], ['empanadas', /\bempanadas?\b/, 'd'], ['soup', /\bsoups?\b/, 'd'], ['stew', /\bstews?\b/, 'd'],
  ['chili', /\bchili\b(?! (powder|flakes|oil|crisp|sauce|lime))/, 'd'], ['curry', /\bcurr(y|ies)\b/, 'd'], ['chowder', /\bchowder\b/, 'd'],
  ['pasta', /\b(pasta|spaghetti|penne|rigatoni|fettuccine|linguine|ziti|orzo|tortellini|ravioli|gnocchi)\b/, 'd'], ['lasagna', /\blasagna\b/, 'd'],
  ['mac and cheese', /\bmac(aroni)? (and|&|n) cheese\b/, 'd'], ['noodles', /\b(noodles?|lo mein|chow mein|pad thai|pancit)\b/, 'd'], ['ramen', /\bramen\b/, 'd'], ['pho', /\bpho\b/, 'd'],
  ['fried rice', /\bfried rice\b/, 'd'], ['stir fry', /\bstir[- ]?fr(y|ied)\b/, 'd'], ['bowls', /\bbowls?\b/, 'd'], ['salad', /\bsalads?\b/, 'd'],
  ['sandwiches', /\b(sandwich(es)?|sliders?|hoagies?|panini|grilled cheese|sloppy joes?)\b/, 'd'], ['burgers', /\bburgers?\b/, 'd'], ['pizza', /\b(pizzas?|flatbreads?)\b/, 'd'],
  ['casserole', /\b(casseroles?|bake)\b/, 'd'], ['dumplings', /\b(dumplings?|potstickers?|gyoza|wontons?)\b/, 'd'], ['wings', /\bwings?\b/, 'd'], ['meatloaf', /\bmeatloaf\b/, 'd'],
  ['pot pie', /\bpot pies?\b/, 'd'], ['gumbo', /\b(gumbo|jambalaya|etouffee|étouffée)\b/, 'd'], ['ribs', /\bribs\b/, 'd'], ['pot roast', /\b(pot roast|roast beef)\b/, 'd'],
  ['dip', /\bdips?\b/, 'd'], ['potatoes', /\bpotato(es)?\b/, 'd'], ['cornbread', /\bcornbread\b/, 'd'], ['biscuits', /\bbiscuits?\b/, 'd'], ['bread', /\b(bread|rolls|focaccia|naan)\b/, 'd'],
  ['egg rolls', /\b((egg|spring) rolls?|lumpia)\b/, 'd'], ['kabobs', /\b(kabobs?|kebabs?|skewers?|satay|souvlaki)\b/, 'd'], ['gyros', /\b(gyros?|shawarma)\b/, 'd'], ['risotto', /\brisotto\b/, 'd'],
  ['pancakes', /\b(pancakes?|waffles?|french toast|crepes?)\b/, 'd'], ['breakfast', /\b(breakfast|brunch|omelets?|omelettes?|frittatas?|quiche)\b/, 'd'], ['oatmeal', /\boat(meal|s)\b/, 'd'],
  ['cake', /\bcakes?\b/, 'd'], ['cookies', /\bcookies?\b/, 'd'], ['pie', /\bpies?\b/, 'd'], ['brownies', /\b(brownies?|blondies?)\b/, 'd'], ['cheesecake', /\bcheesecakes?\b/, 'd'],
  ['muffins', /\b(cupcakes?|muffins?)\b/, 'd'], ['cobbler', /\b(cobblers?|crumbles?)\b/, 'd'], ['pudding', /\b(pudding|flan|custard|tres leches)\b/, 'd'], ['churros', /\bchurros?\b/, 'd'],
  ['smoothies', /\b(smoothies?|milkshakes?)\b/, 'd'], ['drinks', /\b(margaritas?|cocktails?|mocktails?|lemonade|agua fresca|horchata|sangria|punch)\b/, 'd'],
  ['air fryer', /\bair[- ]?fr(yer|ied)\b/, 's'], ['slow cooker', /\b(slow[- ]cooker|crock[- ]?pot)\b/, 's'], ['instant pot', /\b(instant pot|pressure cooker)\b/, 's'],
  ['one pot', /\bone[- ](pot|pan|skillet)\b/, 's'], ['sheet pan', /\bsheet[- ]pan\b/, 's'], ['grilled', /\bgrill(ed|ing)?\b/, 's'], ['smoked', /\bsmoked?\b/, 's'],
  ['fried', /\b(deep[- ]?)?fried\b(?! rice)/, 's'], ['no bake', /\bno[- ]bake\b/, 's'], ['healthy', /\b(healthy|low[- ]carb|keto|high[- ]protein|skinny)\b/, 's'],
  ['vegetarian', /\b(vegetarian|veggie|meatless|vegan)\b/, 's'],
  ['spicy', /\b(spicy|jalape[nñ]os?|chipotle|sriracha|habanero|buffalo|nashville hot)\b/, 'f'], ['garlic', /\bgarlic\b/, 'f'], ['lemon', /\blemons?\b/, 'f'], ['honey', /\bhoney\b/, 'f'],
  ['bbq', /\b(bbq|barbecue)\b/, 'f'], ['cajun', /\b(cajun|creole)\b/, 'f'], ['teriyaki', /\bteriyaki\b/, 'f'], ['creamy', /\b(creamy|alfredo|marry me|tuscan)\b/, 'f'],
  ['cheesy', /\b(cheesy|parmesan|queso|cheddar)\b/, 'f'], ['coconut', /\bcoconut\b/, 'f'], ['peanut', /\bpeanut\b/, 'f'], ['chocolate', /\bchocolate\b/, 'f'], ['pumpkin', /\bpumpkin\b/, 'f'],
  ['apple', /\bapples?\b/, 'f'], ['cinnamon', /\bcinnamon\b/, 'f'], ['strawberry', /\bstrawberr(y|ies)\b/, 'f'], ['pesto', /\bpesto\b/, 'f'], ['ranch', /\branch\b/, 'f']
];
const TERM_KIND = {}; TASTE_TERMS.forEach(t => { TERM_KIND[t[0]] = t[2]; });
function termsOf(text){ const t = ' ' + String(text || '').toLowerCase() + ' '; return TASTE_TERMS.filter(x => x[1].test(t)).map(x => x[0]); }
function recipeCuisine(r){ const c = (r.cuisine || guessCuisine(r) || '').trim(); return c ? c.toLowerCase() : ''; }
const tasteStore = () => Object.assign({w:{}, hide:[], never:[]}, Store.settings.taste || {});
// weight of every food word, cuisine, and site, from the recipe box plus what you've tapped and skipped
function tasteProfile(){
  const w = {}, ex = {}, exW = {};
  const add = (k, v, title) => { w[k] = (w[k] || 0) + v; if (title && v > (exW[k] || 0)) { exW[k] = v; ex[k] = title; } };
  const t0 = Date.now();
  list().forEach(r => {
    if (r.sample) return;
    let s = 1 + (r.fav ? 1 : 0) + Math.min(r.madeCount || 0, 3) * 0.7;
    if ((r.rating || 0) >= 4) s += (r.rating - 3) * 0.6; else if (r.rating && r.rating <= 2) s -= 1.6;
    const age = Math.max(0, (t0 - Date.parse(r.createdAt || 0)) / 864e5);
    if (isFinite(age)) s *= 1 + 0.5 * Math.exp(-age / 45);
    const own = termsOf([r.title, (r.tags || []).join(' ')].join(' '));
    own.forEach(k => add(k, s * (TERM_KIND[k] === 'd' || TERM_KIND[k] === 'p' ? 1.5 : 0.8), r.title));
    termsOf((r.ingredients || []).slice(0, 12).join(' ')).filter(k => TERM_KIND[k] === 'p' && own.indexOf(k) < 0).forEach(k => add(k, s * 0.35, r.title));
    const c = recipeCuisine(r); if (c) add('cuisine:' + c, s * 1.2, r.title);
    if (r.platform === 'web') { const h = hostOf(r.url); if (h) add('site:' + h, s * 0.3); }
  });
  const T = tasteStore();
  Object.keys(T.w).forEach(k => add(k, T.w[k]));
  return {w:w, ex:ex};
}
function learn(it, amount){
  const T = tasteStore(); const w = Object.assign({}, T.w);
  const bump = (k, v) => { w[k] = Math.max(-6, Math.min(6, Math.round(((w[k] || 0) + v) * 100) / 100)); };
  termsOf(it.title).forEach(k => bump(k, amount * (TERM_KIND[k] === 'd' || TERM_KIND[k] === 'p' ? 1 : 0.5)));
  const c = guessCuisine({title:it.title}); if (c) bump('cuisine:' + c.toLowerCase(), amount * 0.6);
  bump('site:' + hostOf(it.url), amount * 0.3);
  putSettings({taste:Object.assign({}, T, {w:w})});
}
const SEASONS = [['winter', ['soup', 'chili', 'casserole']], ['winter', ['soup', 'stew', 'chocolate']], ['spring', ['stew', 'lemon', 'pasta']],
  ['spring', ['lemon', 'salad', 'easter']], ['spring', ['grilled', 'salad', 'tacos']], ['summer', ['grilled', 'salad', 'no bake']],
  ['summer', ['grilled', 'bbq', 'salad']], ['summer', ['grilled', 'corn', 'peach']], ['fall', ['soup', 'chili', 'apple']],
  ['fall', ['soup', 'pumpkin', 'chili']], ['fall', ['slow cooker', 'thanksgiving', 'soup']], ['winter', ['holiday cookies', 'soup', 'casserole']]];
// what to look for: your top dish, your top cuisine with your top protein, and one seasonal pick for something new
function forYouQueries(P){
  const top = kind => Object.keys(P.w).filter(k => (kind === 'c' ? k.indexOf('cuisine:') === 0 : TERM_KIND[k] === kind) && P.w[k] >= 0.8 && !neverHit(k.replace(/^cuisine:/, ''))).sort((a, b) => P.w[b] - P.w[a]);
  const dishes = top('d'), prots = top('p'), styles = top('s'), cuis = top('c');
  const q = [];
  if (dishes[0]) q.push(dishes[0]);
  if (cuis[0]) q.push(cuis[0].slice(8) + ' ' + (prots[0] || 'dinner'));
  if (prots[0]) q.push(prots[0] + ' ' + (dishes[1] || styles[0] || 'dinner'));
  if (dishes[1] && q.length < 3) q.push(dishes[1]);
  if (!q.length) q.push('easy dinner', 'chicken');
  const season = SEASONS[new Date().getMonth()];
  const picks = season[1].filter(x => !neverHit(x));
  const pick = picks.length ? picks[new Date().getDate() % picks.length] : season[1][0];
  const out = q.filter((x, i) => q.indexOf(x) === i).slice(0, 3);
  if (!out.some(x => x.indexOf(pick) >= 0)) out.push(pick);
  return {queries:out, seasonal:pick, season:season[0], protein:prots[0] || ''};
}
const cap1 = s => s.charAt(0).toUpperCase() + s.slice(1);
const shortT = s => { s = String(s || ''); return s.length > 34 ? s.slice(0, 32).replace(/\s+\S*$/, '') + '…' : s; };
function dayJitter(s){ let h = 0; const k = s + new Date().toDateString(); for (let i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) | 0; return ((h >>> 0) % 1000) / 2000; }
// best first, with a mix of sites and dishes, and a short reason for each pick
function rankItems(items, P, opts){
  opts = opts || {};
  const saved = new Set(list().map(r => r.url ? normUrl(r.url) : '').filter(Boolean));
  const hide = new Set(tasteStore().hide);
  const qWords = opts.q ? opts.q.toLowerCase().split(/\s+/).filter(x => x.length > 2).map(x => x.length > 4 ? x.replace(/(es|s)$/, '') : x) : [];
  const scored = [];
  items.forEach(it => {
    const k = normUrl(it.url);
    if (saved.has(k) || hide.has(k) || !it.title || neverHit(it.title)) return;
    const low = it.title.toLowerCase();
    const terms = termsOf(it.title);
    const cu = guessCuisine({title:it.title});
    if (cu) terms.push('cuisine:' + cu.toLowerCase());
    let s = 0;
    terms.forEach(t => { s += (P.w[t] || 0) * (t.indexOf('cuisine:') === 0 ? 0.8 : 1); });
    // the reason names the most specific thing you like about it: a dish or cuisine before a plain ingredient
    const rankOf = t => t.indexOf('cuisine:') === 0 ? 3 : TERM_KIND[t] === 'd' ? 4 : TERM_KIND[t] === 'p' ? 1 : 2;
    let best = '', bv = 0;
    terms.filter(t => (P.w[t] || 0) >= 1).forEach(t => { if (!best || rankOf(t) > rankOf(best) || (rankOf(t) === rankOf(best) && P.w[t] > P.w[best])) best = t; });
    if (best) bv = P.w[best];
    s += (P.w['site:' + hostOf(it.url)] || 0) * 0.3;
    if (qWords.length) { const m = qWords.filter(x => low.indexOf(x) >= 0).length; s += m * 40 + (m === qWords.length ? 60 : 0); }
    s += Math.min(it.hits || 0, 3) * 0.5;
    if (!it.image) s -= 2;
    s += dayJitter(it.url);
    // why: short, for cards. whyLong: for the preview
    let why = '', whyLong = '';
    if (bv >= 1) {
      const ex = P.ex[best];
      if (best.indexOf('cuisine:') === 0) { why = 'More ' + cap1(best.slice(8)); whyLong = why + (ex ? ', like your ' + ex : ''); }
      else if (TERM_KIND[best] === 'p') { why = 'You like ' + best; whyLong = 'You save a lot of ' + best + ' recipes'; }
      else if (ex) { why = 'Like your ' + shortT(ex); whyLong = 'Because you saved ' + ex; }
      else { why = 'You like ' + best; whyLong = why; }
    } else if (opts.seasonal && it.q === opts.seasonal) { why = 'Good for ' + opts.season; whyLong = 'Something new for ' + opts.season; }
    scored.push({it:it, s:s, terms:terms, why:why, whyLong:whyLong, key:low.replace(/[^a-z0-9]+/g, ' ').trim()});
  });
  scored.sort((a, b) => b.s - a.s);
  // keep a mix: each pick from the same site, or sharing the same ingredient or dish as ones above it, counts a little less
  const out = [], perSrc = {}, perTerm = {}, names = new Set();
  while (scored.length && out.length < 240) {
    let bi = 0, bs = -1e9;
    for (let i = 0; i < Math.min(scored.length, 40); i++) {
      const x = scored[i];
      let pen = (perSrc[x.it.source] || 0) * 0.9 + (names.has(x.key) ? 3 : 0);
      x.terms.forEach(t => { pen += (perTerm[t] || 0) * 0.18 * Math.max(1, Math.min(P.w[t] || 0, 8)); });
      if (x.s - pen > bs) { bs = x.s - pen; bi = i; }
    }
    const x = scored.splice(bi, 1)[0];
    out.push(Object.assign({}, x.it, {why:x.why, whyLong:x.whyLong}));
    perSrc[x.it.source] = (perSrc[x.it.source] || 0) + 1;
    x.terms.forEach(t => { perTerm[t] = (perTerm[t] || 0) + 1; });
    names.add(x.key);
  }
  return out;
}

