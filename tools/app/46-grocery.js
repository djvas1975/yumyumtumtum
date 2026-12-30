/* ---------- grocery list: add from recipes (what you have is checked off for you) or type anything ---------- */
const groceryList = () => (Array.isArray(Store.settings.grocery) ? Store.settings.grocery : []).filter(x => x && x.id);
function putGrocery(items){ putSettings({grocery:items}); redrawList(); }
const capWord = t => { t = String(t || '').trim(); return t.charAt(0).toUpperCase() + t.slice(1); };
// the words to search a store for: "Chicken thighs" -> "chicken thighs", a recipe line -> its food
function groceryTerm(x){ return String(x.name || '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 40); }
function addGroceryText(text){
  const parts = String(text || '').split(/[,\n;]+/).map(s => s.trim()).filter(Boolean).slice(0, 30);
  const items = groceryList().slice(), added = [];
  parts.forEach(p => {
    const name = capWord(p.slice(0, 60));
    const f = lookupFood(p) || {id:''};
    if (items.some(x => !x.done && x.name.toLowerCase() === name.toLowerCase())) return;
    items.push({id:uid(), name:name, food:f.id, detail:'', recipes:[], done:false, t:now()});
    added.push(name);
  });
  if (added.length) putGrocery(items);
  return added;
}
// rows from a recipe: [{food, name, detail}]; the same food already on the list gets the recipe added to it
function addGroceryRows(rows, recipe){
  const items = groceryList().slice(); let n = 0;
  rows.forEach(r => {
    const same = items.find(x => !x.done && ((r.food && x.food === r.food && r.food.indexOf('x:') !== 0) || x.name.toLowerCase() === r.name.toLowerCase()));
    if (same) {
      const i = items.indexOf(same);
      const recipes = (same.recipes || []).concat(recipe && !(same.recipes || []).some(q => q.title === recipe.title) ? [recipe] : []);
      items[i] = Object.assign({}, same, {recipes:recipes, detail:[same.detail, r.detail].filter(Boolean).filter((v, k, a) => a.indexOf(v) === k).join('; ').slice(0, 200)});
    } else { items.push({id:uid(), name:r.name, food:r.food, detail:r.detail || '', recipes:recipe ? [recipe] : [], done:false, t:now()}); n++; }
  });
  putGrocery(items);
  return n;
}
function toggleGrocery(id){ putGrocery(groceryList().map(x => x.id === id ? Object.assign({}, x, {done:!x.done, doneAt:x.done ? null : now()}) : x)); }
function removeGrocery(id){
  const before = groceryList(); const x = before.find(y => y.id === id); if (!x) return;
  putGrocery(before.filter(y => y.id !== id));
  toast('Took ' + x.name.toLowerCase() + ' off the list', {label:'Undo', fn:() => { if (!groceryList().some(y => y.id === id)) putGrocery(groceryList().concat([x])); }});
}
// done shopping: what you checked off goes into your kitchen (for What can I cook) and off the list
async function doneShopping(){
  const done = groceryList().filter(x => x.done); if (!done.length) return;
  const ok = await confirmBox({title:'Done shopping?', msg:'Takes the ' + plural(done.length, 'item') + ' you checked off off the list and adds them to your kitchen, so What can I cook knows you have them.', ok:'Done', danger:false});
  if (!ok) return;
  const kitchen = pantryStore().items.slice();
  done.forEach(x => { if (x.food && KIND[x.food] !== 'b' && !kitchen.some(k => k.id === x.food)) kitchen.push({id:x.food, name:x.food.indexOf('x:') === 0 ? x.name : (LABEL[x.food] || x.name), t:now()}); });
  putSettings({pantry:Object.assign({}, pantryStore(), {items:kitchen})});
  putGrocery(groceryList().filter(x => !x.done));
  toast('Put away. Your kitchen is up to date.');
}
function listText(){
  const items = groceryList().filter(x => !x.done);
  const by = {}; items.forEach(x => { const a = aisleOf(x.food, x.name); (by[a] = by[a] || []).push(x); });
  return AISLES.filter(a => by[a]).map(a => a + '\n' + by[a].map(x => '- ' + x.name).join('\n')).join('\n\n');
}
async function shareList(){
  const text = 'Grocery list\n\n' + listText();
  closeSheet();
  if (navigator.share) { try { await navigator.share({title:'Grocery list', text:text}); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  copyText(text);
}
function redrawList(){ const r = cur(); if (r.name === 'list') { const b = $('#glist'); if (b) b.innerHTML = listBodyHTML(r); } updateNav(); }
function gitemHTML(x){
  const recipes = (x.recipes || []).map(r => r.title).filter(Boolean);
  const sub = [x.detail && x.detail.toLowerCase() !== x.name.toLowerCase() ? x.detail : '', recipes.length ? 'for ' + joinList(recipes.map(t => shortT(t))) : ''].filter(Boolean).join(' · ');
  return '<div class="gitem' + (x.done ? ' done' : '') + '"><button class="gcheck" data-gtoggle="' + esc(x.id) + '" aria-pressed="' + !!x.done + '" aria-label="' + (x.done ? 'Uncheck ' : 'Check off ') + esc(x.name) + '">' + icon('check') + '</button>'
    + '<div class="gtext" data-gtoggle="' + esc(x.id) + '"><b>' + esc(x.name) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>'
    + '<button class="gx" data-grm="' + esc(x.id) + '" aria-label="Remove ' + esc(x.name) + '">' + icon('x') + '</button></div>';
}
V.list = (rt) => {
  return rootHead('Grocery list', '', '<button class="iconbtn" data-act="listmenu" aria-label="List options">' + icon('more') + '</button>')
    + '<div class="wrap"><form class="searchbox addbox" id="gform" autocomplete="off">' + icon('plus') + '<input id="gq" type="text" enterkeyhint="done" autocomplete="off" maxlength="200" placeholder="Add milk, paper towels…" aria-label="Add an item"><button type="submit" class="btn sm primary">Add</button></form>'
    + '<div id="glist">' + listBodyHTML(rt) + '</div></div>';
};
const listView = rt => rt.lview || Store.settings.listView || 'aisle';
function gitemsHTML(items){ return items.map(gitemHTML).join(''); }
function listBodyHTML(rt){
  const all = groceryList(); const todo = all.filter(x => !x.done), done = all.filter(x => x.done);
  if (!all.length) return '<div class="empty small"><span class="eart">' + icon('cart') + '</span><h3>Your list is empty</h3><p>Add things here, or tap <b>Add to list</b> on any recipe. What you already have gets checked off for you.</p></div>';
  const withRecipes = all.some(x => (x.recipes || []).length);
  const v = withRecipes ? listView(rt) : 'aisle';
  let h = '<div class="gprog"><p class="gsum">' + (todo.length ? plural(todo.length, 'thing') + ' to get' : 'Everything\'s in the cart') + (done.length ? ' · ' + done.length + ' in the cart' : '') + '</p><span class="bkbar" aria-hidden="true"><i style="width:' + Math.round(done.length / all.length * 100) + '%"></i></span></div>';
  if (withRecipes) h += '<div class="chips lview">' + [['aisle', 'By aisle'], ['recipe', 'By recipe']].map(x => '<button class="chip' + (v === x[0] ? ' on' : '') + '" data-lview="' + x[0] + '" aria-pressed="' + (v === x[0]) + '">' + x[1] + '</button>').join('') + '</div>';
  if (v === 'recipe') {
    const groups = []; const other = [];
    todo.forEach(x => {
      const rs = (x.recipes || []).filter(q => q && q.title);
      if (!rs.length) { other.push(x); return; }
      rs.forEach(q => { const key = q.id || q.title; let g = groups.find(y => y.key === key); if (!g) { g = {key:key, id:q.id && Store.recipes.has(q.id) ? q.id : '', title:q.title, items:[]}; groups.push(g); } g.items.push(x); });
    });
    groups.forEach(g => { h += '<section class="gsec grp' + (rt.focus && rt.focus === g.id ? ' focus' : '') + '" data-grp="' + esc(g.key) + '"><div class="grhead"><h2>' + esc(g.title) + '</h2>' + (g.id ? '<button class="linkbtn sm" data-open="' + esc(g.id) + '">Open recipe</button>' : '') + '</div>' + gitemsHTML(g.items) + '</section>'; });
    if (other.length) h += '<section class="gsec"><h2>Other things</h2>' + gitemsHTML(other) + '</section>';
  } else {
    const by = {}; todo.forEach(x => { const a = aisleOf(x.food, x.name); (by[a] = by[a] || []).push(x); });
    AISLES.filter(a => by[a]).forEach(a => { h += '<section class="gsec"><h2>' + esc(a) + '</h2>' + gitemsHTML(by[a]) + '</section>'; });
  }
  if (done.length) h += '<section class="gsec gdone"><h2>In the cart</h2>' + done.map(gitemHTML).join('') + '</section>'
    + '<div class="morebar"><button class="btn primary" data-act="gdone">' + icon('check') + 'Done shopping</button></div>';
  return h;
}
function mountList(){
  const f = $('#gform'); if (!f) return;
  f.addEventListener('submit', e => { e.preventDefault(); const i = $('#gq'); const v = i.value; if (!v.trim()) { i.focus(); return; } const added = addGroceryText(v); i.value = ''; if (!added.length) toast('That\'s already on your list'); });
  const r = cur();
  if (r.focus) { const g = document.querySelector('[data-grp="' + CSS.escape(r.focus) + '"]'); if (g) setTimeout(() => g.scrollIntoView({block:'start'}), 30); }
}
function listMenu(){
  const all = groceryList();
  menuSheet([all.some(x => !x.done) ? mi('glistshare', 'copy', 'Share or copy the list') : '', all.some(x => x.done) ? mi('glistclearc', 'check', 'Clear what\'s checked off') : '', all.length ? mi('glistclear', 'trash', 'Clear the whole list', '', 'danger') : ''].filter(Boolean), 'List options');
}
async function clearList(checkedOnly){
  closeSheet();
  const before = groceryList(); const keep = checkedOnly ? before.filter(x => !x.done) : [];
  if (!checkedOnly) { const ok = await confirmBox({title:'Clear the whole list?', msg:'Takes everything off your grocery list.', ok:'Clear'}); if (!ok) return; }
  putGrocery(keep);
  toast(checkedOnly ? 'Cleared what was checked off' : 'List cleared', {label:'Undo', fn:() => putGrocery(before)});
}

/* "Add to grocery list" from a recipe: what you have is already checked off, what you need is picked */
let TL = null;
function openToList(o){
  const P = myPantry(); const onList = groceryList().filter(x => !x.done);
  let extra = false;
  const rows = [];
  (o.ingredients || []).forEach((line, li) => {
    const l = String(line || '').trim(); if (!l) return;
    if (/^##\s/.test(l)) { extra = EXTRA_HEAD.test(l); rows.push({head:l.slice(3)}); return; }
    const r = readIngredient(l, extra);
    let food = r.ids[0] || '';
    if (!food && r.core) food = 'x:' + singularWords(r.core).join(' ');
    const have = r.ids.length ? (r.alt ? r.ids.some(id => pantryHas(P, id)) : r.ids.every(id => pantryHas(P, id))) : customHas(P, l);
    const name = r.ids.length ? r.ids.map(id => foodName(l, id)).join(r.alt ? ' or ' : ' and ') : capWord(r.core || l);
    const listed = onList.some(x => (food && x.food === food && food.indexOf('x:') !== 0) || x.name.toLowerCase() === name.toLowerCase());
    const sw = !have && swapFor(l); const so = sw && sw.o.find(o => swapHave(o, P));
    rows.push({line:(o.shown && o.shown[li]) || l, food:food, name:name, have:have, listed:listed, optional:r.optional, spice:r.ids.length && r.ids.every(id => SPICE.has(id)), add:!have && !listed && !r.optional, swap:so ? so.t : ''});
  });
  TL = {rows:rows, recipe:{id:o.id || '', title:o.title || ''}};
  openSheet(toListHTML(), {full:true, label:'Add to grocery list'});
}
function toListHTML(){
  const rows = TL.rows; const n = rows.filter(r => r.add).length; const nHave = rows.filter(r => r.have).length;
  const body = '<p class="dhint">' + (TL.recipe.title ? esc(TL.recipe.title) + '. ' : '') + (nHave ? 'What you already have is checked off. ' : '') + 'Tap to change what goes on the list.</p><div class="tl">'
    + rows.map((r, i) => r.head ? '<p class="kgrp">' + esc(r.head) + '</p>' : '<button class="tlrow' + (r.add ? ' on' : '') + (r.have ? ' have' : '') + '" data-tlrow="' + i + '" aria-pressed="' + r.add + '"><span class="tlbox">' + (r.add ? icon('plus') : r.have ? icon('check') : '') + '</span><span class="tltext">' + esc(r.line) + (r.swap && r.add ? '<small class="tlswap">' + icon('swap') + 'Or swap: ' + esc(r.swap) + ' (you have it)</small>' : '') + '</span>'
      + (r.have ? '<span class="tltag ok">Have it</span>' : r.listed ? '<span class="tltag">On your list</span>' : r.optional ? '<span class="tltag">Optional</span>' : r.spice ? '<span class="tltag">Spice</span>' : '')
      + '</button>').join('') + '</div>';
  return sheetHead('Add to grocery list') + '<div class="sh-body">' + body + '</div><div class="sh-foot"><button class="btn ghost" data-act="closesheet">Cancel</button><button class="btn primary" data-act="tladd"' + (n ? '' : ' disabled') + '>' + icon('cart') + (n ? 'Add ' + plural(n, 'item') : 'Nothing picked') + '</button></div>';
}
function tlToggle(i){ const r = TL && TL.rows[i]; if (!r || r.head) return; r.add = !r.add; const b = $('#sheet .sheet'); if (b) { const y = ($('.sh-body', b) || {}).scrollTop || 0; b.innerHTML = toListHTML(); const sb = $('.sh-body', b); if (sb) sb.scrollTop = y; } }
function tlAdd(){
  if (!TL) return;
  const rows = TL.rows.filter(r => r.add).map(r => ({food:r.food, name:r.food && r.food.indexOf('x:') !== 0 && !/ (or|and) /.test(r.name) ? r.name : capWord(r.name), detail:r.line}));
  const n = addGroceryRows(rows, TL.recipe.title ? TL.recipe : null);
  closeSheet();
  toast(n ? 'Added ' + plural(n, 'item') + ' to your list' : 'Already on your list', {label:'Open list', fn:() => go({name:'list'})});
  TL = null;
}

