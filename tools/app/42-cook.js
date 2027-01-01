/* ---------- what can I cook: your kitchen, checked against your recipes and the recipe sites ---------- */
const pantryStore = () => { const p = Store.settings.pantry || {}; return {items:Array.isArray(p.items) ? p.items.filter(x => x && x.id) : [], basics:Array.isArray(p.basics) ? p.basics : DEFAULT_BASICS.slice()}; };
const pantrySig = () => { const p = pantryStore(); return p.items.map(x => x.id).sort().join(',') + '|' + p.basics.slice().sort().join(','); };
let PANTRY_P = {sig:'', P:null};
function myPantry(){ const sig = pantrySig(); if (PANTRY_P.sig !== sig || !PANTRY_P.P) { const p = pantryStore(); PANTRY_P = {sig:sig, P:makePantry(p.items, p.basics)}; } return PANTRY_P.P; }
const hasKitchen = () => pantryStore().items.length > 0;
const MATCHES = new Map();
function kitchenMatch(r){
  const k = (r.id || r.url) + '|' + (r.updatedAt || '') + '|' + pantrySig();
  let m = MATCHES.get(k);
  if (!m) { if (MATCHES.size > 1500) MATCHES.clear(); m = matchRecipe(r.ingredients || [], myPantry(), r.title); MATCHES.set(k, m); }
  return m;
}
function putPantry(u){ putSettings({pantry:Object.assign({}, pantryStore(), u)}); redrawCook(); scheduleCook(); }
function addPantry(text){
  const parts = String(text || '').split(/[,\n;]+/).map(s => s.replace(/^\s*(and|or)\s+/i, '').trim()).filter(Boolean).slice(0, 30);
  const items = pantryStore().items.slice(), added = [];
  parts.forEach(t => splitFoods(t.slice(0, 120)).forEach(f => { if (!f || items.some(x => x.id === f.id)) return; items.push({id:f.id, name:f.name.slice(0, 40), t:now()}); added.push(f.name); }));
  if (added.length) putPantry({items:items});
  return added;
}
function addPantryId(id){ const items = pantryStore().items; if (!items.some(x => x.id === id)) putPantry({items:items.concat([{id:id, name:LABEL[id] || id, t:now()}])}); }
function removePantry(id){
  const before = pantryStore().items; const x = before.find(y => y.id === id); if (!x) return;
  putPantry({items:before.filter(y => y.id !== id)});
  toast('Took out ' + x.name.toLowerCase(), {label:'Undo', fn:() => { const now0 = pantryStore().items; if (!now0.some(y => y.id === id)) putPantry({items:now0.concat([x])}); }});
}
function togglePantry(id){ if (pantryStore().items.some(x => x.id === id)) removePantry(id); else addPantryId(id); }
function toggleBasic(id){ const b = pantryStore().basics; putPantry({basics:b.indexOf(id) >= 0 ? b.filter(x => x !== id) : b.concat([id])}); }
function clearPantry(){
  const before = pantryStore().items; if (!before.length) return;
  putPantry({items:[]});
  toast('Kitchen cleared', {label:'Undo', fn:() => putPantry({items:before})});
}
const lc = s => /^[A-Z][a-z]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s;
// how much you like a recipe's name, from the taste profile
function tasteOf(title, P){
  let s = 0;
  termsOf(title).forEach(t => { s += P.w[t] || 0; });
  const cu = guessCuisine({title:title}); if (cu) s += (P.w['cuisine:' + cu.toLowerCase()] || 0) * 0.8;
  return s;
}

/* foods you don't eat: never suggested anywhere */
const NEVER_GROUPS = {
  'seafood':{ids:['shrimp', 'salmon', 'tuna', 'fish', 'crab', 'shellfish', 'fish sauce', 'oyster sauce'], words:['seafood', 'fish', 'shrimp', 'prawns?', 'salmon', 'tuna', 'crab', 'lobster', 'scallops?', 'clams?', 'mussels', 'calamari', 'poke', 'ceviche', 'sushi', 'scampi']},
  'shellfish':{ids:['shrimp', 'crab', 'shellfish', 'oyster sauce'], words:['shrimp', 'prawns?', 'crab', 'lobster', 'scallops?', 'clams?', 'mussels', 'oysters?', 'calamari', 'shellfish', 'scampi']},
  'pork':{ids:['pork', 'bacon', 'ham', 'ground pork', 'sausage'], words:['pork', 'bacon', 'ham', 'carnitas', 'chorizo', 'pancetta', 'prosciutto', 'al pastor']},
  'red meat':{ids:['beef', 'beefy', 'ground beef', 'lamb', 'pork', 'ground pork'], words:['beef', 'steaks?', 'burgers?', 'lamb', 'brisket', 'meatballs?', 'meatloaf', 'pork', 'carne asada', 'bulgogi', 'short ribs']},
  'spicy food':{ids:['chiles', 'hot sauce', 'sriracha', 'red pepper flakes', 'cayenne', 'gochujang', 'chipotle in adobo', 'chili oil'], words:['spicy', 'buffalo', 'nashville hot', 'diablo', 'jalapenos?', 'habaneros?', 'chipotle', 'sriracha', 'firecracker', 'hot sauce', 'hot honey']},
  'nuts':{ids:['nuts', 'peanuts', 'peanut butter'], words:['nuts?', 'peanuts?', 'almonds?', 'walnuts?', 'pecans?', 'cashews?', 'pistachios?', 'hazelnuts?', 'praline']},
  'dairy':{ids:['milk', 'cheese', 'mozzarella', 'parmesan', 'feta', 'goat cheese', 'cotija', 'ricotta', 'heavy cream', 'sour cream', 'cream cheese', 'yogurt', 'butter', 'buttermilk', 'canned milk', 'ice cream', 'whipped cream'], words:['cheesy', 'cheese', 'creamy', 'alfredo', 'queso', 'cheesecake']},
  'mushrooms':{ids:['mushrooms', 'cream of mushroom'], words:['mushrooms?']}
};
const NEVER_QUICK = ['Mushrooms', 'Seafood', 'Shellfish', 'Pork', 'Red meat', 'Spicy food', 'Nuts', 'Dairy', 'Olives', 'Cilantro', 'Onion', 'Coconut'];
const neverList = () => tasteStore().never || [];
let NEVER_R = {sig:null};
function neverRules(){
  const list = neverList(); const sig = list.join('|');
  if (NEVER_R.sig === sig) return NEVER_R;
  const ids = new Set(), words = [];
  list.forEach(n => {
    const k = normFood(n); const g = NEVER_GROUPS[k];
    if (g) { g.ids.forEach(i => ids.add(i)); words.push(...g.words); return; }
    const f = lookupFood(k);
    if (f && f.id.indexOf('x:') !== 0) ids.add(f.id);
    else { const w = singularWords(k).join(' ').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); if (w) words.push(w + '(e?s)?'); }
  });
  NEVER_R = {sig:sig, ids:ids, re:words.length ? new RegExp('(?<![a-z])(' + words.join('|') + ')(?![a-z])') : null, cache:new Map()};
  return NEVER_R;
}
// the food you don't eat that's in this recipe, or ''
function neverHit(title, ingredients){
  const R = neverRules(); if (!R.sig) return '';
  const text = [title].concat(ingredients || []).join(' ; ');
  if (R.cache.has(text)) return R.cache.get(text);
  let hit = '';
  const m = R.re && normFood(text).match(R.re);
  if (m) hit = m[1];
  else { const id = foodsIn(text).find(x => R.ids.has(x) || (FAMILY[x] && R.ids.has(FAMILY[x]))); if (id) hit = LABEL[id].toLowerCase(); }
  if (R.cache.size > 3000) R.cache.clear();
  R.cache.set(text, hit);
  return hit;
}
function addNever(text){
  const t = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 40); if (!t) return;
  const T = tasteStore(); const list = T.never || [];
  if (list.some(x => x.toLowerCase() === t.toLowerCase())) return;
  putSettings({taste:Object.assign({}, T, {never:list.concat([t])})});
  toast("Won't suggest " + t.toLowerCase() + ' anymore');
}
function removeNever(t){ const T = tasteStore(); putSettings({taste:Object.assign({}, T, {never:(T.never || []).filter(x => x !== t)})}); }

/* searching the recipe sites for what you have */
const SEARCH_WORD = {'beef':'steak', 'chiles':'jalapeno', 'canned tomatoes':'tomatoes', 'pasta sauce':'marinara', 'cream of chicken':'cream of chicken', 'kale':'greens', 'squash':'squash', 'cotija':'cotija', 'biscuits':'biscuits', 'white beans':'white beans', 'berries':'berry', 'apple':'apple', 'banana':'banana', 'peaches':'peach'};
const PLAIN = new Set(['onion', 'garlic', 'ginger', 'lemon', 'lime', 'green onions', 'cilantro', 'parsley', 'basil', 'mint', 'dill', 'celery', 'carrots']);
const SWEET = new Set(['chocolate', 'cocoa', 'banana', 'apple', 'berries', 'peaches', 'pineapple', 'mango', 'orange', 'lemon', 'peanut butter', 'cream cheese', 'squash', 'oats', 'coconut', 'nuts', 'heavy cream', 'canned milk', 'whipped cream', 'maple syrup', 'honey', 'yogurt']);
const FRUIT = new Set(['banana', 'apple', 'berries', 'peaches', 'pineapple', 'mango', 'orange', 'lemon', 'lime']);
// (the category list is defined further down, so look it up when needed)
const catBy = k => CATS.find(c => c[0] === k);
const catLabel = k => (catBy(k) || [k, k])[1];
const CAT_MEMO = new Map();
// "Category: Main dishes · Change" on a recipe
function catLineHTML(r){
  const c = catsOf(r);
  return '<div class="catline"><span class="lbl2">Category</span>' + (c.length ? c.map(k => '<button class="chip" data-col="cat:' + k + '">' + esc(catLabel(k)) + '</button>').join('') : '<span class="cl-none">Not sorted</span>')
    + '<button class="linkbtn sm" data-act="setcat" data-id="' + esc(r.id) + '">' + (c.length ? 'Change' : 'Pick one') + '</button></div>';
}
let CS = null;
function openCatSheet(id){
  const r = Store.recipes.get(id); if (!r) return;
  CS = {id:id, sel:new Set(catsOf(r)), mine:Array.isArray(r.cats) && r.cats.length > 0};
  openSheet(catSheetHTML(), {label:'Category'});
}
function catSheetHTML(){
  const r = Store.recipes.get(CS.id) || {};
  return sheetHead('Category') + '<div class="sh-body"><p class="dhint">Where does <b>' + esc(r.title || 'this recipe') + '</b> go? Pick one or more.</p><div class="wrapchips">'
    + CATS.map(c => '<button class="chip' + (CS.sel.has(c[0]) ? ' on' : '') + '" data-rcat="' + c[0] + '" aria-pressed="' + CS.sel.has(c[0]) + '">' + esc(c[1]) + '</button>').join('') + '</div>'
    + (CS.mine ? '<button class="linkbtn sm catauto" data-act="catauto">Let the app pick again</button>' : '<p class="hint catauto">Right now the app picks from the recipe\'s name and details.</p>')
    + '</div><div class="sh-foot"><button class="btn ghost" data-act="closesheet">Cancel</button><button class="btn primary" data-act="catsave">Save</button></div>';
}
function catToggle(k){ if (!CS) return; if (CS.sel.has(k)) CS.sel.delete(k); else CS.sel.add(k); const b = $('#sheet .sheet'); if (b) b.innerHTML = catSheetHTML(); }
function catSave(auto){
  if (!CS) return; const r = Store.recipes.get(CS.id); if (!r) return;
  const cats = auto ? [] : CATS.map(c => c[0]).filter(k => CS.sel.has(k));
  putRecipe(Object.assign({}, r, {cats:cats}));
  closeSheet(); CS = null;
  toast(auto || !cats.length ? 'The app will pick the category' : 'Category saved');
}
function catsOf(r){
  if (Array.isArray(r.cats) && r.cats.length) return r.cats.filter(x => catBy(x));
  const k = (r.title || '') + '|' + (r.category || '') + '|' + (r.tags || []).join(',') + '|' + (r.meal || []).join(',');
  let c = CAT_MEMO.get(k);
  if (!c) { if (CAT_MEMO.size > 3000) CAT_MEMO.clear(); c = recipeCats(r); CAT_MEMO.set(k, c); }
  return c;
}
// cuisines you like most, so their specialist sites get asked too
function topCuisines(P){ return Object.keys(P.w).filter(k => k.indexOf('cuisine:') === 0 && P.w[k] >= 1 && !neverHit(k.slice(8))).sort((a, b) => P.w[b] - P.w[a]).slice(0, 2).map(k => k.slice(8)); }
// the searches for what you have, and for one kind of recipe if you picked one
function cookQueries(cat){
  const p = pantryStore(); const P = tasteProfile();
  const word = x => x.id.indexOf('x:') === 0 ? x.id.slice(2) : (SEARCH_WORD[x.id] || x.id);
  const like = x => termsOf(word(x) + ' ' + x.name).reduce((s, t) => s + (P.w[t] || 0), 0);
  const known = p.items.filter(x => !neverHit(x.name));
  // what you like most first; otherwise what you typed first. Veggies before starches before cheese, eggs after real meat.
  const byLike = (a, bonus) => a.map((x, i) => ({x:x, s:like(x) + (bonus ? bonus(x) : 0) - i * 0.01})).sort((a2, b2) => b2.s - a2.s).map(y => y.x);
  const LEGUME = /beans|chickpeas|lentils|tofu/;
  const meats = byLike(known.filter(x => KIND[x.id] === 'p' || x.id === 'eggs'), x => x.id === 'eggs' ? -0.6 : LEGUME.test(x.id) ? -0.4 : 0);
  const sides = byLike(known.filter(x => (KIND[x.id] === 'v' || KIND[x.id] === 'c' || x.id === 'cheese') && !PLAIN.has(x.id) && !SWEET.has(x.id)), x => KIND[x.id] === 'v' ? 0.3 : KIND[x.id] === 'c' ? 0.15 : 0);
  // "potato soup", not "potatoes soup"
  const one = w => ({'potatoes':'potato', 'sweet potatoes':'sweet potato', 'tomatoes':'tomato', 'carrots':'carrot', 'mushrooms':'mushroom', 'eggs':'egg', 'black beans':'black bean', 'pinto beans':'bean', 'green beans':'green bean', 'beans':'bean', 'tortillas':'tortilla', 'noodles':'noodle'})[w] || w;
  const m = meats.map(word), s = sides.map(word);
  const veg = sides.filter(x => KIND[x.id] === 'v').map(word).map(one), carb = sides.filter(x => KIND[x.id] === 'c').map(word).map(one);
  const sweet = byLike(known.filter(x => SWEET.has(x.id))).map(word), fruit = known.filter(x => FRUIT.has(x.id)).map(word);
  const other = byLike(known.filter(x => x.id.indexOf('x:') === 0)).map(word);
  const dish = Object.keys(P.w).filter(k => TERM_KIND[k] === 'd' && P.w[k] >= 1 && !neverHit(k)).sort((a, b) => P.w[b] - P.w[a]);
  const has = id => known.some(x => x.id === id);
  let q = [];
  if (!cat || cat === 'main') {
    // each meat on its own finds the most; then meat with a side, then the dishes you like
    m.slice(0, 3).forEach(x => q.push(x));
    m.slice(0, 2).forEach((x, i) => { const y = s[i] || s[0]; if (y) q.push(x + ' ' + y); });
    if (m[0] && dish[0]) q.push(m[0] + ' ' + dish[0]);
    if (m[1] && dish[1]) q.push(m[1] + ' ' + dish[1]);
    if (m[0]) q.push(m[0] + (cat === 'main' ? ' dinner' : ' casserole'));
    if (!m.length) { s.slice(0, 3).forEach(x => q.push(x)); if (s[1]) q.push(s[0] + ' ' + s[1]); }
    other.slice(0, 1).forEach(x => q.push(x));
    if (!q.length && known[0]) q.push(word(known[0]));
  } else if (cat === 'sides') {
    veg.slice(0, 3).concat(carb.slice(0, 2)).forEach(x => q.push(x + ' side dish'));
    if (q.length < 3) q.push('easy side dish', 'vegetable side dish');
  } else if (cat === 'soups') {
    m.slice(0, 2).forEach(x => q.push(one(x) + ' soup')); veg.slice(0, 2).forEach(x => q.push(x + ' soup'));
    if (has('ground beef')) q.push('chili'); if (m[0]) q.push(m[0] + ' stew');
    if (q.length < 3) q.push('easy soup');
  } else if (cat === 'apps') {
    m.slice(0, 2).forEach(x => q.push(one(x) + ' appetizer'));
    if (has('cheese') || has('cream cheese')) q.push('cheese dip'); q.push('dip');
    veg.slice(0, 1).forEach(x => q.push(x + ' appetizer'));
    if (has('tortillas') || has('tortilla chips')) q.push('nachos');
  } else if (cat === 'salads') {
    m.slice(0, 2).forEach(x => q.push(one(x) + ' salad')); veg.slice(0, 2).forEach(x => q.push(x + ' salad')); carb.slice(0, 1).forEach(x => q.push(x + ' salad'));
    if (q.length < 3) q.push('easy salad');
  } else if (cat === 'breakfast') {
    q.push('breakfast');
    m.slice(0, 2).forEach(x => q.push(x === 'eggs' ? 'eggs breakfast' : 'breakfast ' + x));
    if (has('tortillas')) q.push('breakfast burritos'); if (has('potatoes')) q.push('breakfast potatoes');
    q.push('breakfast casserole');
  } else if (cat === 'desserts') {
    sweet.slice(0, 3).forEach(x => q.push(one(x) + ' dessert')); q.push('easy dessert', 'no bake dessert');
  } else if (cat === 'baking') {
    sweet.slice(0, 2).forEach(x => q.push(x + ' muffins')); sweet.slice(0, 1).forEach(x => q.push(x + ' bread'));
    q.push('cookies', 'cake', 'muffins');
  } else if (cat === 'bread') {
    q.push('homemade bread', 'dinner rolls', 'biscuits', 'flatbread'); if (has('tortillas')) q.push('homemade tortillas'); if (has('cornmeal')) q.push('cornbread');
  } else if (cat === 'drinks') {
    fruit.slice(0, 2).forEach(x => q.push(x + ' smoothie')); q.push('agua fresca', 'lemonade', 'smoothie');
  } else if (cat === 'marinades') {
    m.filter(x => !/^ground |eggs|beans|lentils|chickpeas/.test(x)).slice(0, 3).forEach(x => q.push(one(x) + ' marinade'));
    if (has('soy sauce')) q.push('soy sauce marinade'); if (has('lime') || has('lemon') || has('orange')) q.push('citrus marinade');
    q.push('marinade', 'steak marinade');
  }
  return q.map(x => x.toLowerCase().replace(/[|#]/g, ' ').replace(/\s+/g, ' ').trim()).filter((x, i, a) => x && a.indexOf(x) === i).slice(0, 8);
}
const COOK = {key:'', qs:[], items:null, loading:false, error:'', t:0, cache:new Map()};
const COOK_LS = 'yyt-cook-v2';
let cookTimer = 0;
function scheduleCook(ms){ clearTimeout(cookTimer); cookTimer = setTimeout(() => { if (cur().name === 'cook') loadCook(false); }, ms == null ? 2000 : ms); }
async function loadCook(force){
  if (!canRead()) return;
  const rt = cur(); const cat = rt.name === 'cook' ? (rt.cat || '') : '';
  const p = pantryStore(); const P = tasteProfile();
  const qs = cookQueries(cat);
  const have = p.items.map(x => x.id.indexOf('x:') === 0 ? x.id.slice(2) : x.id).slice(0, 40);
  const xs = topCuisines(P);
  const key = qs.join('|') + '#' + have.slice().sort().join(',') + '#' + p.basics.slice().sort().join(',') + '#' + xs.join(',');
  if (!qs.length) { Object.assign(COOK, {key:'', qs:[], items:null, loading:false, error:''}); redrawCook(); return; }
  const hit = COOK.cache.get(key);
  if (!force && hit && Date.now() - hit.t < 6 * 3600e3) { Object.assign(COOK, {key:key, qs:qs, items:hit.items, t:hit.t, loading:false, error:''}); redrawCook(); return; }
  if (!force && key === COOK.key && COOK.loading) return;
  Object.assign(COOK, {key:key, qs:qs, loading:true, error:''});
  redrawCook();
  const ctrl = new AbortController(); const tm = setTimeout(() => ctrl.abort(), 45000);
  try {
    const url = READER + '/api/cook?q=' + encodeURIComponent(qs.join('|')) + '&have=' + encodeURIComponent(have.join(',')) + '&b=' + encodeURIComponent(p.basics.join(',')) + (xs.length ? '&x=' + encodeURIComponent(xs.join(',')) : '') + '&v=' + READER_V;
    const res = await fetch(url, {signal:ctrl.signal});
    const j = await res.json();
    if (!j.ok) throw new Error(j.error || "Couldn't search the recipe sites.");
    const items = remember((j.items || []).filter(x => x && x.url && x.title && Array.isArray(x.ingredients)));
    const t = Date.now();
    COOK.cache.set(key, {items:items, t:t});
    if (COOK.key !== key) return;
    Object.assign(COOK, {items:items, t:t});
    writeLS(COOK_LS, {key:key, qs:qs, t:t, items:items.slice(0, 48)});
  } catch (e) {
    if (COOK.key !== key) return;
    COOK.error = e && e.name === 'AbortError' ? 'The recipe sites took too long to answer.' : e instanceof TypeError ? "Couldn't reach the recipe finder. Check your connection." : ((e && e.message) || "Couldn't search the recipe sites.");
  } finally {
    clearTimeout(tm);
    if (COOK.key === key) { COOK.loading = false; redrawCook(); }
  }
}
function restoreCook(){ const s = readLS(COOK_LS); if (s && s.key && Array.isArray(s.items)) { const items = remember(s.items); Object.assign(COOK, {key:s.key, qs:s.qs || [], items:items, t:s.t || 0}); COOK.cache.set(s.key, {items:items, t:s.t || 0}); } }
function redrawCook(){
  const r = cur();
  if (r.name === 'cook') { const k = $('#pkit'), c = $('#cookres'), cc = $('#ccats'); if (k) k.innerHTML = kitchenHTML(r); if (cc) cc.innerHTML = cookCatsHTML(r); if (c) c.innerHTML = cookResultsHTML(r); return; }
  if (r.name === 'home') refresh();
  if (r.name === 'discover' && DISC.uw) redrawDiscover();
}

/* what you can make */
const CAT_TIP = {desserts:'Desserts need things like chocolate, fruit, cream cheese, or milk. Add what you have of those.', baking:'Add baking things you have, like chocolate chips, bananas, milk, or baking powder.',
  bread:'Add yeast, milk, or baking powder if you have them.', drinks:'Add fruit, milk, or juice you have.', marinades:'Add things like soy sauce, limes, garlic, vinegar, or orange juice if you have them.', breakfast:'Add eggs, bacon, sausage, or bread if you have them.',
  sides:'Add a few veggies, potatoes, rice, or beans.', soups:'Add broth, a meat, or a few veggies.', salads:'Add lettuce or veggies you have.', apps:'Add cheese, chips, or a meat.'};
// fewest real ingredients missing first, then fewest spices, then what you'd like, then what uses more of your kitchen
const byMatch = (a, b) => (a.m.missing.length - b.m.missing.length) || (a.m.spices.length - b.m.spices.length) || (b.s - a.s) || (b.m.have - a.m.have);
const inCat = (cats, cat) => !cat || cats.indexOf(cat) >= 0;
function savedMatches(cat){
  const P = tasteProfile();
  const all = list().filter(r => !r.sample);
  const withList = all.filter(r => countItems(r.ingredients) >= 2);
  const rows = withList.filter(r => inCat(catsOf(r), cat))
    .map(r => ({r:r, m:kitchenMatch(r), s:tasteOf(r.title, P) + (r.fav ? 2 : 0) + Math.min(r.madeCount || 0, 3) * 0.7 + Math.max(0, (r.rating || 0) - 3)}))
    .filter(x => x.m.uses.length && x.m.need).sort(byMatch);
  return {rows:rows, noList:all.length - withList.length};
}
function webMatches(cat){
  if (!COOK.items) return [];
  const P = tasteProfile();
  const saved = new Set(list().map(r => r.url ? normUrl(r.url) : '').filter(Boolean));
  const hide = new Set(tasteStore().hide);
  return COOK.items.filter(it => { const k = normUrl(it.url); return !hide.has(k) && (!saved.has(k) || DISC.savedNow.has(k)) && !neverHit(it.title, it.ingredients) && meetsBar(it); })
    .filter(it => { const c = catsOf(it); return inCat(c, cat) || (cat && !c.length); })
    .map(it => ({it:it, m:kitchenMatch(it), s:tasteOf(it.title, P)}))
    .filter(x => x.m.uses.length && x.m.need >= 2).sort(byMatch);
}
function kstatHTML(m){
  if (m.ready) return '<p class="kstat ok">' + icon('check') + 'Ready to cook</p>';
  if (m.main) return '<p class="kstat ok">' + icon('check') + 'Have the main stuff</p>';
  const miss = m.missing.map(lc);
  return '<p class="kstat need">Need ' + esc(miss.slice(0, 3).join(', ')) + (miss.length > 3 ? ' +' + (miss.length - 3) + ' more' : '') + '</p>';
}
function kmetaHTML(m, mins){
  const sp = m.spices.map(lc);
  const first = m.main && sp.length ? 'Check spices: ' + sp.slice(0, 3).join(', ') + (sp.length > 3 ? ' +' + (sp.length - 3) : '')
    : 'Have ' + m.have + ' of ' + m.need + (sp.length ? ' · plus ' + plural(sp.length, 'spice') : '');
  return '<p class="meta kmeta">' + esc([first, mins ? fmtTime(mins) : ''].filter(Boolean).join(' · ')) + '</p>';
}
function kcardSaved(x){
  const r = x.r, m = x.m;
  return '<article class="card kcard" data-open="' + esc(r.id) + '" tabindex="0" role="link" aria-label="' + esc(r.title || 'Untitled') + '">' + media(r)
    + '<button class="heart' + (r.fav ? ' on' : '') + '" data-fav="' + esc(r.id) + '" aria-pressed="' + (!!r.fav) + '" aria-label="' + (r.fav ? 'Remove from Favorites' : 'Add to Favorites') + '">' + icon(r.fav ? 'heartf' : 'heart') + '</button>'
    + '<div class="card-body"><h3>' + esc(r.title || 'Untitled') + '</h3>' + kstatHTML(m) + kmetaHTML(m, r.time) + '</div></article>';
}
function kcardWeb(x){
  const it = x.it, m = x.m;
  const sid = savedIdFor(it);
  const img = it.image ? '<img data-dimg src="' + esc(it.image) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">' : '';
  return '<article class="card dcard kcard" data-dopen="' + esc(it.id) + '" tabindex="0" role="link" aria-label="' + esc(it.title) + '">'
    + '<div class="media">' + artHTML(ART._) + img + '<span class="srcbadge">' + esc(it.sourceName || hostOf(it.url)) + '</span></div>'
    + '<button class="heart' + (sid ? ' on' : '') + '" data-dsave="' + esc(it.id) + '" aria-label="' + (sid ? 'Saved. Open it' : 'Save to your Yums') + '">' + icon(sid ? 'heartf' : 'heart') + '</button>'
    + (sid ? '' : '<button class="dnope" data-dnope="' + esc(it.id) + '" aria-label="Not for me">' + icon('x') + '</button>')
    + '<div class="card-body"><h3>' + esc(it.title) + '</h3>' + kstatHTML(m) + kmetaHTML(m, it.totalTime) + '</div></article>';
}
V.cook = (rt) => {
  const t = '<div class="ph-t"><h1 class="title sm">What can I cook?</h1><p class="ph-sub">With what\'s in your kitchen</p></div>';
  const head = stack.length > 1 ? backBar(t) : rootHead('Cook', 'What you can make with what you have', '<button class="btn ghost sm" data-act="timers">' + icon('timer') + 'Timers</button>');
  return head + '<div class="wrap">' + continueCookHTML()
    + '<form class="searchbox addbox" id="pqform" autocomplete="off">' + icon('plus') + '<input id="pq" type="text" enterkeyhint="done" autocomplete="off" autocapitalize="none" maxlength="200" placeholder="Add food, like chicken, rice, cheese" aria-label="Add food you have"><button type="submit" class="btn sm primary">Add</button></form>'
    + '<div id="psug" class="wrapchips psug"></div>'
    + '<div id="pkit">' + kitchenHTML(rt) + '</div>'
    + '<div id="ccats">' + cookCatsHTML(rt) + '</div>'
    + '<div id="cookres">' + cookResultsHTML(rt) + '</div></div>';
};
function kitchenHTML(rt){
  const p = pantryStore(); const has = new Set(p.items.map(x => x.id));
  let h = '';
  if (p.items.length) {
    h += '<div class="sec-h ksec"><h2>In your kitchen <span class="muted">' + p.items.length + '</span></h2><button class="link" data-act="pclear">Clear all</button></div>'
      + '<div class="wrapchips">' + p.items.map(x => '<button class="chip on kchip" data-prm="' + esc(x.id) + '" aria-label="Take out ' + esc(x.name) + '">' + esc(x.name) + icon('x') + '</button>').join('') + '</div>';
  } else h += '<p class="dhint kintro">Type what you have, or tap foods below. It checks your Yums and 40+ recipe sites for things you can make, with the ones you\'d probably like first.</p>';
  const open = !p.items.length || rt.quickOpen;
  h += '<details class="kquick" id="kquick"' + (open ? ' open' : '') + '><summary>' + (p.items.length ? 'Add more foods' : 'Tap what you have') + '</summary>'
    + QUICK_FOODS.map(g => '<p class="kgrp">' + esc(g[0]) + '</p><div class="wrapchips">' + g[1].map(id => '<button class="chip' + (has.has(id) ? ' on' : '') + '" data-pq="' + esc(id) + '" aria-pressed="' + has.has(id) + '">' + esc(LABEL[id]) + '</button>').join('') + '</div>').join('')
    + '</details>';
  const b = new Set(p.basics);
  h += '<details class="kquick" id="kbasics"' + (rt.basicsOpen ? ' open' : '') + '><summary><span class="ks-t">Always on hand<small class="kbl">' + esc(cap1(BASIC_CHOICES.filter(id => b.has(id)).map(id => LABEL[id].toLowerCase()).join(', ')) || 'Nothing yet') + '</small></span></summary>'
    + '<p class="hint">These count as things you have, so a recipe isn\'t marked short on salt or oil. Turn on Usual spices if you keep the common ones (cumin, paprika, garlic powder, and so on).</p><div class="wrapchips">'
    + BASIC_CHOICES.map(id => '<button class="chip' + (b.has(id) ? ' on' : '') + '" data-pb="' + esc(id) + '" aria-pressed="' + b.has(id) + '">' + esc(LABEL[id]) + '</button>').join('') + '</div></details>';
  return h;
}
// the kind of recipe you want
function cookCatsHTML(rt){
  if (!hasKitchen()) return '';
  const c = rt.cat || '';
  return '<div class="chips scroll-x ccats" data-sx="ccats"><button class="chip' + (!c ? ' on' : '') + '" data-cc="" aria-pressed="' + !c + '">All</button>'
    + CATS.map(x => '<button class="chip' + (c === x[0] ? ' on' : '') + '" data-cc="' + x[0] + '" aria-pressed="' + (c === x[0]) + '">' + esc(x[1]) + '</button>').join('') + '</div>';
}
function cookResultsHTML(rt){
  if (!hasKitchen()) return '';
  const only = !!rt.readyOnly, cat = rt.cat || '';
  const S0 = savedMatches(cat); const W0 = webMatches(cat);
  const S1 = only ? S0.rows.filter(x => x.m.main) : S0.rows, W1 = only ? W0.filter(x => x.m.main) : W0;
  const nReady = S0.rows.filter(x => x.m.main).length + W0.filter(x => x.m.main).length;
  const shown = rt.shown || 12, wshown = rt.wshown || 12;
  const what = cat ? catLabel(cat).toLowerCase() : 'recipes', mineSay = cat ? 'saved ' + what : 'Yums';
  let h = '<div class="chips"><button class="chip' + (only ? ' on' : '') + '" data-act="cookready" aria-pressed="' + only + '">' + icon('check') + 'Ready to cook only' + (nReady ? ' · ' + nReady : '') + '</button></div>';
  // your recipes
  h += '<section class="sec"><div class="sec-h"><h2>Your ' + esc(cat ? what : 'Yums') + '</h2>' + (S1.length ? '<span class="muted">' + S1.length + '</span>' : '') + '</div>';
  if (S1.length) h += '<div class="grid">' + S1.slice(0, shown).map(kcardSaved).join('') + '</div>' + (S1.length > shown ? '<div class="morebar"><button class="btn ghost" data-act="cookmore">Show more</button></div>' : '');
  else h += '<p class="dhint">' + (only && S0.rows.length ? 'None of your ' + esc(mineSay) + ' are ready with just these. Turn off Ready to cook only to see the close ones.' : list().some(r => !r.sample) ? 'None of your ' + esc(mineSay) + ' use these yet.' : 'Once you save recipes, the ones you can make show up here.') + '</p>';
  if (S0.noList && !cat) h += '<p class="hint">' + plural(S0.noList, 'Yum') + (S0.noList === 1 ? ' doesn\'t' : ' don\'t') + ' have an ingredient list yet, so ' + (S0.noList === 1 ? 'it isn\'t' : 'they aren\'t') + ' checked. Open one and tap ⋯ then Fill in missing details.</p>';
  h += '</section>';
  // new recipes from the sites
  h += '<section class="sec"><div class="sec-h"><h2>New ' + esc(what) + ' to try</h2>' + (W1.length ? '<span class="muted">' + W1.length + '</span>' : '') + '</div>';
  if (!canRead()) h += '<p class="dhint">Open YumYum from your home screen to search the recipe sites too.</p>';
  else {
    if (COOK.loading) h += '<p class="readst"><span class="spin sm"></span>' + (W1.length ? 'Looking for more…' : 'Checking 40+ recipe sites. This takes about 10 seconds…') + '</p>';
    if (COOK.error && !COOK.loading) h += '<div class="empty small"><h3>Couldn\'t search the sites</h3><p>' + esc(COOK.error) + '</p><button class="btn ghost" data-act="cookretry">Try again</button></div>';
    if (W1.length) h += '<div class="grid">' + W1.slice(0, wshown).map(kcardWeb).join('') + '</div>' + (W1.length > wshown ? '<div class="morebar"><button class="btn ghost" data-act="cookwmore">Show more</button></div>' : '');
    else if (COOK.loading) h += '<div class="grid">' + skelCards(4) + '</div>';
    else if (COOK.items && !COOK.error) h += '<p class="dhint">' + (only && W0.length ? 'Nothing from the sites is ready with just these. Turn off Ready to cook only to see the close ones.' : 'Nothing found that uses what you have' + (cat ? ' yet' : '') + '. ' + (CAT_TIP[cat] || 'Add a few more foods, like a meat and a veggie, or try another kind of recipe.')) + '</p>'
      + (COOK.items.length || W0.length ? '' : '<button class="btn ghost" data-act="cookretry">Search again</button>');
    if (COOK.qs.length && COOK.items && !COOK.loading) h += '<p class="hint kq">Searched for ' + esc(joinList(COOK.qs)) + '. Tap ' + icon('x') + ' on anything that\'s not your thing and it learns.</p>';
  }
  return h + '</section>';
}
function mountCook(r){
  const input = $('#pq'); if (!input) return;
  const f = $('#pqform'); if (f) f.addEventListener('submit', e => { e.preventDefault(); A.padd(); });
  input.addEventListener('input', () => drawSug(input.value));
  if (hasKitchen()) scheduleCook(COOK.items ? 300 : 0);
}
// suggestions while typing
function drawSug(v){
  const box = $('#psug'); if (!box) return;
  const t = normFood(v); if (t.length < 2) { box.innerHTML = ''; return; }
  const p = pantryStore(); const has = new Set(p.items.map(x => x.id).concat(p.basics));
  const out = foodsIn(v).filter(id => !has.has(id));
  // names that start with what you typed first, shortest first ("chick" -> Chicken before Chicken broth)
  const last = normFood(String(v).split(',').pop());
  if (last.length >= 2) FOODS.map(f => { const lab = f[1].toLowerCase(); return {id:f[0], lab:lab, r:lab.indexOf(last) === 0 ? 0 : lab.split(/\s+/).some(w => w.indexOf(last) === 0) ? 1 : 9}; })
    .filter(x => x.r < 9 && !has.has(x.id) && out.indexOf(x.id) < 0).sort((a, b) => a.r - b.r || a.lab.length - b.lab.length)
    .forEach(x => { if (out.length < 8) out.push(x.id); });
  box.innerHTML = out.slice(0, 8).map(id => '<button type="button" class="chip dashed" data-psug="' + esc(id) + '">' + icon('plus') + esc(LABEL[id]) + '</button>').join('');
}
// the Home card
function kitchenCardHTML(){
  const p = pantryStore();
  let sub = 'Tell it what\'s in your fridge and it finds recipes you can make';
  if (p.items.length) {
    const ready = list().filter(r => !r.sample && countItems(r.ingredients) >= 2 && kitchenMatch(r).main).length;
    sub = ready ? plural(ready, 'Yum') + ' ready to cook with what you have' : 'See what you can make with your ' + plural(p.items.length, 'food');
  }
  return '<button class="kitcard" data-go="cook"><span class="kc-ic">' + icon('pot') + '</span><span class="kc-t"><b>What can I cook?</b><small>' + esc(sub) + '</small></span>' + icon('back', 'flip') + '</button>';
}
// "You have 7 of 9" on a recipe
function khaveHTML(m){
  if (!m || !m.need) return '';
  const sp = m.spices.length ? ' Spices: ' + esc(joinList(m.spices.map(lc))) + '.' : '';
  if (m.ready) return '<p class="khave ok">' + icon('check') + 'You have everything for this</p>';
  if (m.main) return '<p class="khave ok">' + icon('check') + '<span>You have all the main ingredients.' + sp + '</span></p>';
  return '<p class="khave"><span>You have ' + m.have + ' of ' + m.need + '. Need ' + esc(joinList(m.missing.map(lc))) + '.' + sp + '</span></p>';
}
restoreCook();

