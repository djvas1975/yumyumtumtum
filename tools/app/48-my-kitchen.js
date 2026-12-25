/* ---------- my kitchen: the equipment you have (Batch 3, B3.3) ---------- */
// Me > My kitchen: a checklist in three groups, saved as `settings.gear` (an array of ids, synced as one value, newer
// wins: it changes rarely). Once the list is set, it decides the Just for you equipment lanes (no more guessing from
// saved names), What you'll need marks "You have it" or what to use instead, tips for your gear come first, and with a
// kitchen scale ticked, Metric shows grams for the staples. Suggestions come from the names of saved recipes and are
// never added without a tap; "Not now" is remembered (`settings.gearNo`).
const KITCHEN_GROUPS = [
  ['Appliances', [['pressure', 'Pressure cooker or Instant Pot'], ['slow', 'Slow cooker'], ['air', 'Air fryer'], ['mixer', 'Stand mixer'], ['handmixer', 'Hand mixer'], ['processor', 'Food processor'], ['blender', 'Blender'], ['immersion', 'Stick blender'], ['ricecooker', 'Rice cooker']]],
  ['Cooking', [['grill', 'Grill'], ['smoker', 'Smoker'], ['dutch', 'Dutch oven'], ['castiron', 'Cast iron'], ['wok', 'Wok'], ['sheet', 'Sheet pans'], ['9x13', '9×13 pan'], ['loaf', 'Loaf pan'], ['muffin', 'Muffin tin']]],
  ['Tools', [['thermometer', 'Thermometer'], ['scale', 'Kitchen scale']]]
];
const KITCHEN_NAME = {}; KITCHEN_GROUPS.forEach(g => g[1].forEach(x => { KITCHEN_NAME[x[0]] = x[1]; }));
// the What you'll need ids (lib/kitchen.js GEAR) each checklist item answers for
const KITCHEN_GEAR = {pressure: ['pressure'], slow: ['slow'], air: ['air'], mixer: ['mixer'], handmixer: ['mixer'], processor: ['processor'], blender: ['blender'], immersion: ['immersion'], ricecooker: ['ricecooker'], grill: ['grill'], smoker: ['smoker'], dutch: ['dutch'], wok: ['wok'], sheet: ['sheet'], loaf: ['loaf'], muffin: ['muffin'], thermometer: ['thermometer'], scale: ['scale']};
// Just for you's methods (lib/foryou.js METHODS) for the equipment lanes
const KITCHEN_LANE = {pressure: 'instant pot', slow: 'slow cooker', air: 'air fryer', sheet: 'sheet pan', grill: 'grill'};
function gearList(){ const g = Store.settings && Store.settings.gear; return Array.isArray(g) ? g.filter(x => KITCHEN_NAME[x]) : null; }
function gearSet(){ const g = Store.settings && Store.settings.gear; return Array.isArray(g); }
function haveGear(id){ const g = gearList(); return !!(g && g.indexOf(id) >= 0); }
// for a What you'll need item (a GEAR id): true = you have it, false = you don't, null = YumYum doesn't know
function gearOwned(gearId){
  if (!gearSet()) return null;
  const mine = gearList(), ids = Object.keys(KITCHEN_GEAR).filter(k => KITCHEN_GEAR[k].indexOf(gearId) >= 0);
  if (!ids.length) return null;
  return ids.some(k => mine.indexOf(k) >= 0);
}
// the lanes Just for you shows: the methods you ticked, once the list is set; before that, guessed from saved names
function gearLanes(titles){
  if (gearSet()) return gearList().map(k => KITCHEN_LANE[k]).filter(Boolean).slice(0, 2);
  return YFor.gearFromSaved(titles, []);
}
// "Looks like you use an air fryer (5 recipes). Add it?": from saved names, 3 or more, not ticked and not turned down
function gearSuggest(){
  const n = {}, mine = gearList() || [], no = (Store.settings && Store.settings.gearNo) || [];
  list().forEach(r => { if (r.sample) return; const m = YFor.methodOf({title: r.title || ''}); const id = m && Object.keys(KITCHEN_LANE).find(k => KITCHEN_LANE[k] === m.m); if (id) n[id] = (n[id] || 0) + 1; });
  const id = Object.keys(n).filter(k => n[k] >= 3 && mine.indexOf(k) < 0 && no.indexOf(k) < 0).sort((a, b) => n[b] - n[a])[0];
  return id ? {id: id, n: n[id]} : null;
}
const KITCHEN_SAY = {pressure: 'a pressure cooker or Instant Pot', slow: 'a slow cooker', air: 'an air fryer', sheet: 'sheet pans', grill: 'a grill'};
function kitchenSuggestHTML(where){
  const s = gearSuggest(); if (!s) return '';
  return '<div class="gsug"><b>Looks like you use ' + esc(KITCHEN_SAY[s.id] || KITCHEN_NAME[s.id].toLowerCase()) + ' (' + s.n + ' of your recipes). Add it?</b>'
    + '<div class="acts"><button class="btn primary sm" data-act="gearyes" data-gear="' + s.id + '">Add it</button><button class="btn ghost sm" data-act="gearno" data-gear="' + s.id + '">Not now</button></div></div>';
}
V.kitchen = () => {
  const mine = gearList() || [];
  return backBar('<div class="ph-t"><h1 class="title sm">My kitchen</h1></div>')
    + '<div class="wrap"><p class="dhint">Tick what you have. YumYum uses it for ideas, What you\'ll need, and tips. Same on your phone and tablet.</p>'
    + kitchenSuggestHTML('kitchen')
    + KITCHEN_GROUPS.map(g => '<p class="kgrp">' + esc(g[0]) + '</p><ul class="ing kgear">' + g[1].map(x => '<li><label><input type="checkbox" data-gearck="' + x[0] + '"' + (mine.indexOf(x[0]) >= 0 ? ' checked' : '') + '><span>' + esc(x[1]) + '</span></label></li>').join('') + '</ul>').join('')
    + '<div class="svnote soft kwhat">' + icon('bulb') + '<span><b>What this changes.</b> Just for you shows lanes for your gear. What you\'ll need marks "You have it", or what to use instead. Tips for your gear come first. With a kitchen scale ticked, Metric shows grams for flour and a few other staples.</span></div></div>';
};
function gearToggle(id, on){
  if (!KITCHEN_NAME[id]) return;
  const cur0 = gearList() || [];
  const next = on ? Array.from(new Set(cur0.concat([id]))) : cur0.filter(x => x !== id);
  putSettings({gear: next});
}
Object.assign(B3_ACTS, {
  kitchen: () => go({name: 'kitchen'}),
  gearyes: t => { gearToggle(t.dataset.gear, true); toast('Added ' + KITCHEN_NAME[t.dataset.gear] + ' to My kitchen', {label: 'Undo', fn: () => gearToggle(t.dataset.gear, false)}); },
  gearno: t => { const no = (Store.settings.gearNo || []).filter(x => x !== t.dataset.gear).concat([t.dataset.gear]); putSettings({gearNo: no}); }
});
function kitchenPanel(){
  const order = Object.keys(KITCHEN_NAME), mine = gearList() && gearList().slice().sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return '<section class="panel"><h2>My kitchen</h2><p>' + (mine && mine.length ? esc(mine.slice(0, 4).map(k => KITCHEN_NAME[k]).join(', ') + (mine.length > 4 ? ' and ' + (mine.length - 4) + ' more' : '')) : 'Tell YumYum what equipment you have, for better ideas and tips.') + '</p>'
    + kitchenSuggestHTML('me')
    + '<div class="acts"><button class="btn ghost" data-act="kitchen">' + icon('pot') + (mine && mine.length ? 'Change' : 'Set it up') + '</button></div></section>';
}
