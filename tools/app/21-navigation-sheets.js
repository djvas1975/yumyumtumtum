/* ---------- navigation ---------- */
const TABS = ['home', 'yums', 'list']; // 3.0: Discover and Cook reset the stack with route.tab; Search, Me and the Inbox open on top, so Back returns
let stack = [{name:'home'}];
let past = []; // 3.1.1: the places left by tapping another one in the bar, oldest first (each is a whole stack), so the phone's Back goes back to them
const cur = () => stack[stack.length - 1];
// where this screen was left: the scroll, a recipe's own places and its servings (svPrune forgets those once it's out of sight),
// and what was searched for (a tag tapped on a Yum is another search on top of the first)
function leaveRoute(){ const c = cur(), sl = $('[data-sy]'); c.scroll = window.scrollY; c.ls = sl ? sl.scrollTop : 0; if (c.name === 'recipe') { c.pl = Object.assign({w:window.innerWidth}, RPL); c.sv = SCALE[c.id]; } if (c.name === 'search') c.S = clone(S); }
function go(route){
  const c = cur(); leaveRoute();
  if (!$('#sheet').hidden) closeSheet();
  if (TABS.indexOf(route.name) >= 0 || route.tab) {
    // Home is always the last stop. A place already in the trail moves to the end of it, so the trail never grows past the bar.
    if (route.name === 'home' || NAV.boot) past = [];
    else { past = past.filter(x => x[0].name !== route.name); if (stack[0].name !== route.name) past.push(stack); }
    stack = [route];
  } else {
    if (c.name === route.name && c.id === route.id && c.key === route.key) return;
    stack.push(route);
  }
  show(true); navSync();
}
// another screen in this one's place (out of cooking mode to its recipe): what's under it keeps its own scroll
function goInstead(route){ stack[stack.length - 1] = route; show(true); navSync(); }
// the Back button on the screen
function back(){
  if (!$('#modal').hidden) closeModal(false);
  if (!$('#sheet').hidden) closeSheet();
  if (stack.length <= 1) { go({name:'home'}); return; }
  popRoute(); navSync();
}
const routeGone = r => (r.name === 'recipe' || r.name === 'cookmode') ? !Store.recipes.has(r.id) : r.name === 'col' ? !colInfo(r.id) : false; // deleted since
function popRoute(){
  if (stack.length + past.length < 2) return false;
  do {
    if (stack.length > 1) stack.pop();
    else { stack = past.pop(); stack.forEach(r => { if (r.name === 'recipe' && r.sv && !SCALE[r.id]) SCALE[r.id] = r.sv; }); }
  } while (routeGone(cur()) && stack.length + past.length > 1);
  const r = cur(); if (r.S) S = clone(r.S); if (r.focus) r.focus = ''; // back at its own spot, not at the part it was opened for
  show(false); return true;
}

/* ---------- the phone's Back button (3.1.1) ----------
   One press closes one thing: what's on top first (an alarm, a question, a menu, a form), then the screen, then the place
   before it in the bar, and only from the first screen does it leave YumYum. Android closes the keyboard by itself before the
   page hears anything. Chrome gives a web app its Back presses as steps in the page's history, so the history is kept exactly
   as deep as what's open ({yb: how deep} in each step): navSync adds steps when something opens and takes them off when it's
   closed on the screen. Chrome also skips steps a page adds without a tap since the last Back (its history manipulation
   intervention), and that closes the app. So steps are only added after a tap; until then, CloseWatcher (Chrome 126+) hears Back. */
const NAV = {h:0, act:false, mine:null, t:0, mt:0, down:0, up:0, cw:null, boot:true};
const navH = () => { const s = history.state; return s && s.yb >= 0 ? s.yb : 0; };
// what's open over the screen, bottom to top (the same order as their z-index)
function navLayers(){
  const on = id => { const e = document.getElementById(id); return !!e && !e.hidden; }, l = [];
  if (sheetOn) l.push('sheet');
  if (on('cpprompt')) l.push('paste');
  if (TM_OPEN) l.push('timers');
  if (on('modal')) { l.push('modal'); if (modalUp) l.push('inner'); }
  if ($('#cmp')) l.push('cmp');
  if (on('talarm')) l.push('alarm');
  return l;
}
const navDepth = () => past.reduce((n, x) => n + x.length, 0) + stack.length - 1 + navLayers().length;
function navBack(){
  const l = navLayers(), top = l[l.length - 1];
  if (top === 'alarm') tmQuiet();
  else if (top === 'cmp') compareClose();
  else if (top === 'inner') { const f = modalUp; modalUp = null; f(); }
  else if (top === 'modal') closeModal(false);
  else if (top === 'timers') closeTimers();
  else if (top === 'paste') hideCpPrompt();
  else if (top === 'sheet') { if (formAsk()) return true; closeSheet(); } // asked: nothing has closed yet
  else { noteKeep(); popRoute(); }
  return false;
}
function navSync(){
  if (NAV.mine !== null) return; // a step of our own is on its way; popstate comes back here
  const d = navDepth(), h = navH(); clearTimeout(NAV.t); NAV.t = 0;
  if (d > h && NAV.act) { try { for (let i = h + 1; i <= d; i++) history.pushState({yb:i}, ''); } catch (e) {} }
  else if (d < h) NAV.t = setTimeout(navDrop, 420); // a menu that closes to open something else uses its step again
  NAV.h = navH(); navWatch(d > NAV.h);
}
// closed on the screen: take its steps off, so the next Back isn't an empty one
function navDrop(){
  NAV.t = 0; const d = navDepth(), h = navH(), t = Date.now();
  if (NAV.mine !== null || d >= h) { navSync(); return; }
  if ((NAV.down && t - NAV.down < 5000) || t - NAV.up < 350) { NAV.t = setTimeout(navDrop, 200); return; } // a tap is on its way
  NAV.mine = d;
  try { history.go(d - h); } catch (e) {}
  NAV.mt = setTimeout(() => { if (NAV.mine === null) return; NAV.mine = null; try { history.replaceState({yb:navDepth()}, ''); } catch (e) {} navSync(); }, 1500);
}
function navWatch(need){
  if (!need) { if (NAV.cw) { const w = NAV.cw; NAV.cw = null; try { w.destroy(); } catch (e) {} } return; }
  if (NAV.cw || typeof CloseWatcher !== 'function') return;
  try { const w = NAV.cw = new CloseWatcher(); w.onclose = () => { if (NAV.cw !== w) return; NAV.cw = null; navBack(); navSync(); }; } catch (e) { NAV.cw = null; }
}
window.addEventListener('popstate', () => {
  const h = navH(); let was = NAV.h; NAV.h = h; NAV.act = false;
  if (NAV.mine !== null) { was = NAV.mine; NAV.mine = null; clearTimeout(NAV.mt); }
  for (let i = h; i < was; i++) if (navBack()) break;
  navSync(); // also undoes a step forward: what was closed stays closed
});
['pointerdown', 'pointerup', 'pointercancel', 'mousedown', 'keydown', 'click'].forEach(k => window.addEventListener(k, e => {
  if (!e.isTrusted) return;
  if (k === 'pointerdown') NAV.down = Date.now(); else if (/^pointer/.test(k)) { NAV.down = 0; NAV.up = Date.now(); }
  if (k === 'pointercancel' || (k === 'pointerdown' && e.pointerType !== 'mouse') || (k === 'keydown' && /^(?:Escape|Unidentified|Process)$/.test(e.key))) return; // not a tap to Chrome
  NAV.act = true; if (NAV.cw) navSync();
}, true));
// every tap can open or close something
document.addEventListener('click', () => setTimeout(navSync, 0));
function navStart(){
  try { history.scrollRestoration = 'manual'; if (!(history.state && history.state.yb >= 0)) history.replaceState({yb:0}, ''); } catch (e) {} // YumYum puts every screen back itself
  NAV.h = navH(); navLeftovers();
}
// Android closes YumYum in the background and opens it again: the steps from before are still under this one, but they're pages
// of their own now, so each Back would only load Home again. Go to the first of them at once; from there Back leaves.
// (Not with a shared link or a shortcut in the address: those would be lost.)
function navLeftovers(){
  try {
    const n = window.navigation, c = n && n.currentEntry; if (!c || !(c.index > 0) || location.search || location.hash || window.top !== window) return;
    const all = n.entries(); let i = c.index; while (i > 0 && all[i - 1].url === location.href) i--;
    if (all.slice(i, c.index).some(e => !e.sameDocument)) history.go(i - c.index); // this page's own steps (a reload) are navSync's to take off
  } catch (e) {}
}
navStart();

function show(forward){
  const r = cur();
  document.body.setAttribute('data-route', r.name);
  try { stopForYou(r); } catch (e) {}
  try { svPrune(); } catch (e) {}
  try { cookRoute(r); } catch (e) {}
  try { readRoute(r); } catch (e) {}
  const v = $('#view');
  v.innerHTML = (V[r.name] || V.home)(r);
  mountView(r);
  updateNav();
  v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter');
  if (forward) window.scrollTo(0, 0); else scrollBack(r);
  if (!forward && r.ls && $('[data-sy]')) $('[data-sy]').scrollTop = r.ls;
  if (r.name === 'recipe') { RPL = forward ? {} : Object.assign({}, r.pl); if (!forward && r.pl && r.pl.w !== window.innerWidth) recipePlaceBack(); else recipePlace(); } // turned on another screen: by place, not by pixels
}
// back where it was left; a screen that's still filling in (ideas, photos) gets there once it's tall enough, unless it's touched first
let SCB = 0;
function scrollBack(r){
  const y = r.scroll || 0, n = ++SCB, end = Date.now() + 4000; window.scrollTo(0, y); const got = window.scrollY;
  const again = () => { if (n !== SCB || cur() !== r || Date.now() > end || NAV.down || window.scrollY !== got) return; if (document.documentElement.scrollHeight - window.innerHeight >= y) { window.scrollTo(0, y); return; } setTimeout(again, 60); };
  if (Math.abs(got - y) > 1) setTimeout(again, 60);
}
function mountView(r){
  if (r.name === 'recipe') { recipeTabsNow(); recipeFits(r); return; }
  if (r.name === 'discover') { if (discTab(r)) mountDiscoverTab(); else mountDiscover(r); return; }
  if (r.name === 'cook') { mountCook(r); return; }
  if (r.name === 'list') { mountList(r); return; }
  if (r.name === 'books' || r.name === 'od') { libMount(r); return; }
  if (r.name === 'cookmode') { cookWakeOn(); return; }
  if (r.name === 'cat') { loadFeed('k:' + r.key); return; }
  if (r.name === 'hol') { if (r.key !== '_all' && holById(r.key)) loadFeed(holKey(r)); return; }
  if (r.name !== 'search') return;
  const q = $('#q');
  q.value = S.q;
  q.addEventListener('input', () => { S.q = q.value; renderResults(); });
  q.addEventListener('keydown', e => { if (e.key === 'Enter') q.blur(); });
  renderResults();
  if (r.focus) { r.focus = false; setTimeout(() => q.focus(), 80); }
}
let rq = 0;
function refresh(){
  if (rq) return;
  rq = requestAnimationFrame(() => {
    rq = 0;
    const r = cur();
    if (r.name === 'search' && $('#results')) renderResults();
    else if (!(document.activeElement && ['myname', 'dq', 'dtq', 'pq', 'neverin', 'gq', 'hname', 'simq', 'cmnote', 'lq', 'odid'].indexOf(document.activeElement.id) >= 0)) {
      const y = window.scrollY; const sx = {}, sy = $('[data-sy]') ? $('[data-sy]').scrollTop : 0;
      $$('[data-sx]').forEach(el => { sx[el.dataset.sx] = el.scrollLeft; });
      $('#view').innerHTML = (V[r.name] || V.home)(r);
      mountView(r);
      $$('[data-sx]').forEach(el => { if (sx[el.dataset.sx]) el.scrollLeft = sx[el.dataset.sx]; });
      if (sy && $('[data-sy]')) $('[data-sy]').scrollTop = sy;
      window.scrollTo(0, y);
      if (r.name === 'recipe' && $('.dbody')) { if (RPL.cols != null && RPL.cols !== $('.dbody').dataset.cols) recipePlaceBack(); else recipePlace(); }
    }
    updateNav();
    if (sheetRefresh) sheetRefresh();
  });
}
// 3.0: five places at the bottom of a phone (Home, Recipes, Discover, List, Cook); Add, the Inbox and Me are in the bar on
// top. Tablets (720 px and wider; 768 before 3.1) have a side rail: the logo and Add, the same five, then the Inbox, Timers and Me.
function navHTML(){
  const tab = (id, ic, name, more) => '<button class="tab" data-tab="' + id + '">' + icon(ic) + '<span>' + name + '</span>' + (more || '') + '</button>';
  return '<span class="rail-only rail-logo" aria-hidden="true">' + LOGO + '</span>'
    + '<button class="addbtn rail-only" data-act="add" aria-label="Save a recipe">' + icon('plus') + '</button>'
    + tab('home', 'home', 'Home') + tab('yums', 'chef', 'Yums') + tab('discover', 'compass', 'Discover') + tab('list', 'listck', 'List', '<b class="tbadge" id="lbadge" hidden></b>') + tab('cook', 'pot', 'Cook')
    + '<span class="rail-only rail-gap" aria-hidden="true"></span>'
    + '<button class="tab rail-only" data-tab="inbox">' + icon('inbox') + '<span>Inbox</span><b class="tbadge" id="ibadge" hidden></b></button>'
    + '<button class="tab rail-only rail-tm" data-act="timers">' + icon('timer') + '<span>Timers</span></button>'
    + '<button class="tab rail-only" data-tab="me">' + icon('user') + '<span>Me</span></button>';
}
function updateNav(){
  const n = cur().name; const active = n === 'col' || n === 'cat' || n === 'hol' || n === 'books' || n === 'od' || n === 'read' ? 'yums' : n;
  $$('.tab').forEach(b => { const on = b.dataset.tab === active; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  const lb = $('#lbadge'); if (lb) { const n = groceryList().filter(x => !x.done).length; lb.hidden = !n; lb.textContent = n > 99 ? '99+' : n; }
  // the Inbox's count: in the bar on top (phones, rootHead) and on the rail's Inbox (tablets)
  const ni = typeof inboxCount === 'function' ? inboxCount() : 0;
  ['#hbadge', '#ibadge'].forEach(s => { const b = $(s); if (b) { b.hidden = !ni; b.textContent = ni > 99 ? '99+' : ni; b.setAttribute('aria-label', ni + ' in the Inbox'); } });
}

/* ---------- search rendering ---------- */
function quickChipsHTML(){
  const n = activeCount();
  const q = [['kind','video','Videos'],['kind','web','Websites'],['time','30','Under 30 min'],['status','try','Want to try'],['status','made','Made it'],['status','fav','Favorites']];
  return '<button class="chip' + (n ? ' on' : '') + '" data-act="filters">' + icon('sliders') + 'Filters' + (n ? ' · ' + n : '') + '</button>'
    + (S.cuisine ? '<button class="chip on" data-f="cuisine:' + esc(S.cuisine) + '" aria-label="Remove ' + esc(S.cuisine) + ' filter">' + esc(S.cuisine) + icon('x') + '</button>' : '')
    + q.map(x => '<button class="chip' + (fOn(x[0], x[1]) ? ' on' : '') + '" data-f="' + x[0] + ':' + x[1] + '">' + x[2] + '</button>').join('')
    + MEALS.map(m => '<button class="chip' + (fOn('meal', m) ? ' on' : '') + '" data-f="meal:' + m + '">' + m + '</button>').join('');
}
function renderResults(){
  const box = $('#results'); if (!box) return;
  const res = sorted(filterList(), S.sort);
  $('#rescount').textContent = plural(res.length, 'Yum');
  const sm = $('#smine'); if (sm) sm.textContent = 'My Yums · ' + res.length;
  $('#sortlbl').textContent = SORTS[S.sort];
  const ch = $('#schips'); const sl = ch.scrollLeft; ch.innerHTML = quickChipsHTML(); ch.scrollLeft = sl;
  const findMore = (S.q.trim().length > 1 && canRead()) ? '<button class="addrow findmore" data-dfind="' + esc(S.q.trim()) + '">' + icon('globe') + 'Find new “' + esc(S.q.trim()) + '” recipes on Delish, Tasty, and more</button>' : '';
  box.innerHTML = res.length ? res.map(r => card(r)).join('') + findMore
    : '<div class="empty small" style="grid-column:1/-1"><h3>Nothing matches</h3><p>' + (list().length ? 'Try a different word or clear some filters.' : 'Save a recipe with the + button and it will show up here.') + '</p>'
      + ((activeCount() || S.q) ? '<button class="btn ghost" data-act="clearall">Clear search and filters</button>' : '') + '</div>' + findMore;
  const clr = $('[data-act="qclear"]'); if (clr) clr.hidden = !S.q;
}

/* ---------- sheets, dialogs, toast ---------- */
let sheetClose = null, sheetRefresh = null, sheetOn = false; // sheetOn: open, not on its way out
function openSheet(html, opts){
  opts = opts || {};
  const root = $('#sheet');
  if (sheetClose) { const f = sheetClose; sheetClose = null; f(); }
  root.innerHTML = '<div class="scrim" data-act="closesheet"></div><div class="sheet' + (opts.full ? ' full' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(opts.label || '') + '">' + html + '</div>';
  root.hidden = false;
  document.documentElement.classList.add('locked');
  requestAnimationFrame(() => requestAnimationFrame(() => { if (sheetOn) root.classList.add('open'); })); // closed again before it was drawn: it stays closed
  sheetClose = opts.onClose || null; sheetRefresh = opts.onRefresh || null; sheetOn = true; navSync();
}
function closeSheet(){
  const root = $('#sheet'); if (root.hidden) return;
  const f = sheetClose; sheetClose = null; sheetRefresh = null; sheetOn = false;
  if (f) f();
  root.classList.remove('open');
  document.documentElement.classList.remove('locked');
  setTimeout(() => { if (!root.classList.contains('open')) { root.hidden = true; root.innerHTML = ''; } }, 280);
  navSync();
}
const sheetHead = t => '<div class="grab" aria-hidden="true"></div><div class="sh-head"><h2>' + esc(t) + '</h2><button class="iconbtn" data-act="closesheet" aria-label="Close">' + icon('x') + '</button></div>';
const mi = (act, ic, label, id, cls) => '<button class="mi' + (cls ? ' ' + cls : '') + '" data-act="' + act + '"' + (id ? ' data-id="' + esc(id) + '"' : '') + '>' + icon(ic) + '<span>' + label + '</span></button>';
function menuSheet(items, label){ openSheet('<div class="grab" aria-hidden="true"></div><div class="menu">' + items.join('') + '</div><div class="sh-foot"><button class="btn ghost big" data-act="closesheet">Cancel</button></div>', {label:label}); }

let modalResolve = null, modalUp = null; // modalUp: from a view inside the question (Compare) back to the question
function closeModal(v){ const m = $('#modal'); m.hidden = true; m.innerHTML = ''; modalUp = null; if (modalResolve) { const r = modalResolve; modalResolve = null; r(v); } navSync(); }
function confirmBox(o){
  return new Promise(res => {
    if (modalResolve) closeModal(false);
    modalResolve = res;
    const m = $('#modal');
    m.innerHTML = '<div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t"><h3 id="dlg-t">' + esc(o.title) + '</h3><p>' + esc(o.msg) + '</p><div class="row2"><button class="btn ghost" id="dlg-no">' + esc(o.no || 'Cancel') + '</button><button class="btn ' + (o.danger === false ? 'primary' : 'danger') + '" id="dlg-yes">' + esc(o.ok || 'OK') + '</button></div></div>';
    m.hidden = false;
    $('#dlg-no').onclick = () => closeModal(false);
    $('#dlg-yes').onclick = () => closeModal(true);
    m.onclick = ev => { if (ev.target === m) closeModal(false); };
    $(o.no ? '#dlg-no' : '#dlg-yes').focus(); navSync();
  });
}
let toastT = 0;
function hideToast(){ $('#toast').classList.remove('show'); }
function toast(msg, action){
  const t = $('#toast');
  t.innerHTML = '<span>' + esc(msg) + '</span>' + (action ? '<button id="toast-act">' + esc(action.label) + '</button>' : '');
  if (action) $('#toast-act').onclick = () => { action.fn(); hideToast(); };
  t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(hideToast, action ? 5000 : 2600);
}

/* ---------- recipe actions ---------- */
function toggleFav(id){ const r = Store.recipes.get(id); if (!r) return; const nf = !r.fav; putRecipe(Object.assign({}, r, {fav:nf})); toast(nf ? 'Added to Favorites' : 'Removed from Favorites'); }
function rate(id, n){ const r = Store.recipes.get(id); if (!r) return; putRecipe(Object.assign({}, r, {rating:(r.rating === n ? 0 : n)})); }
async function markMade(id){
  const r = Store.recipes.get(id); if (!r) return;
  // each "Made it" is one completion with its own id (saved here before anything is sent), so a retry, a reload or the
  // other device can't count it twice; a second tap within 2 minutes asks first
  const m = YSync.madeOf(r), last = YSync.lastMadeId(r);
  if (last && m.ev[last] && m.ev[last].dev === SY.dev && Date.now() - tms(m.ev[last].at) < 120e3) {
    const ok = await confirmBox({title:'Count it again?', msg:'You marked this as made a moment ago. Count another time?', ok:'Count it again', danger:false});
    if (!ok) return;
  }
  const eid = 'm' + uid();
  const n = putRecipe(YSync.madeAdd(r, eid, SY.dev || 'here')).madeCount;
  toast(n === 1 ? 'Nice. Marked as made.' : 'Made it ' + n + ' times', {label:'Undo', fn:() => { const x = Store.recipes.get(id); if (x) putRecipe(YSync.madeUndo(x, eid)); }});
}
async function copyText(txt){
  try { await navigator.clipboard.writeText(txt); toast('Link copied'); }
  catch (e) {
    const ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e2) {}
    ta.remove(); toast(ok ? 'Link copied' : txt);
  }
}
function openMore(id){
  const r = Store.recipes.get(id); if (!r) return;
  menuSheet([mi('print', 'print', 'Print this recipe', id), mi('holtags', 'cal', 'Holidays<small class="msub">' + esc(holMenuSub(r)) + '</small>', id), mi('edit', 'edit', 'Edit recipe', id), (r.url && canRead()) ? mi('getdetails', 'download', 'Fill in missing details from the link', id) : '', mi('addto', 'folder', 'Add to a collection', id), r.url ? mi('copylink', 'copy', 'Copy link', id) : '', mi('delete', 'trash', 'Delete recipe', id, 'danger')], 'Recipe options');
}

/* ---------- print one recipe (Batch 2; the page itself is lib/print.js, copied in as YPrint) ---------- */
// The choices are kept on this device only (localStorage), so printing never touches sync.
const PRINT_KEY = 'yyt-print-v1';
let PRINT = null; // {id, p} while the Print sheet is open
function printPrefs(){
  let p = {}; try { p = JSON.parse(localStorage.getItem(PRINT_KEY) || '{}') || {}; } catch (e) {}
  const us = /^(en-(US|CA|PH)|es-(US|MX)|fr-CA)$/i.test(navigator.language || 'en-US');
  return {paper: p.paper === 'a4' || p.paper === 'letter' ? p.paper : (us ? 'letter' : 'a4'), size: ['auto', 'standard', 'compact', 'large'].indexOf(p.size) >= 0 ? p.size : 'auto',
    photo: p.photo !== false, boxes: p.boxes !== false, notes: p.notes !== false, nutrition: p.nutrition === true};
}
function savePrintPrefs(p){ try { localStorage.setItem(PRINT_KEY, JSON.stringify(p)); } catch (e) {} }
const printHasPhoto = r => !!(r.photoKey || r.photoId || r.photoData || (r.photoUrl && !/i\.ytimg\.com/.test(r.photoUrl)));
const hasNutrition = r => Array.isArray(r.nutrition) && r.nutrition.some(x => x && x.label && x.value);
const PRINT_SIZES = [['auto', 'Automatic'], ['standard', 'Standard'], ['compact', 'Compact'], ['large', 'Large print']];
function printSheetHTML(r, p){
  const chip = (act, k, on, label) => '<button class="chip' + (on ? ' on' : '') + '" data-act="' + act + '" data-k="' + k + '" aria-pressed="' + on + '">' + (on ? icon('check') : '') + label + '</button>';
  const sizeHint = {auto:'Automatic uses Compact when that saves a page, else Standard.', standard:'Standard: easy to read, the recipe\'s photo small.', compact:'Compact: smaller type and margins, so long recipes take fewer pages.', large:'Large print: big type and step numbers, easy to read at arm\'s length. It takes more pages.'}[p.size];
  const serv = r.servings ? 'It prints the amounts for ' + esc(String(r.servings)) + ', as the recipe makes. Changing servings comes later.' : 'It prints the amounts as written.';
  return sheetHead('Print') + '<div class="sh-body">'
    + '<p class="gsub">Paper</p><div class="chips" style="padding-top:4px">' + chip('printpaper', 'letter', p.paper === 'letter', 'Letter') + chip('printpaper', 'a4', p.paper === 'a4', 'A4') + '</div>'
    + '<p class="gsub" style="margin-top:14px">Layout</p><div class="chips" style="flex-wrap:wrap;padding-top:4px" role="group" aria-label="Layout">'
    + PRINT_SIZES.map(z => chip('printsize', z[0], p.size === z[0], z[1])).join('') + '</div><p class="hint" id="printsizehint" style="margin-top:6px">' + sizeHint + '</p>'
    + '<p class="gsub" style="margin-top:14px">On the page</p><div class="chips" style="flex-wrap:wrap;padding-top:4px">'
    + (printHasPhoto(r) ? chip('printopt', 'photo', p.photo, 'Photo') : '') + chip('printopt', 'boxes', p.boxes, 'Boxes to check off') + (String(r.notes || '').trim() ? chip('printopt', 'notes', p.notes, 'My notes') : '')
    + (hasNutrition(r) ? chip('printopt', 'nutrition', p.nutrition, 'Nutrition') : '') + '</div>'
    + '<p class="hint" style="margin-top:14px">' + serv + ' Android\'s print screen opens next: pick a printer, or Save as PDF.</p></div>'
    + '<div class="sh-foot"><button class="btn primary" data-act="printgo" data-id="' + esc(r.id) + '">' + icon('print') + '<span>Print or save as PDF</span></button></div>';
}
function openPrint(id){
  const r = Store.recipes.get(id); if (!r) return;
  PRINT = {id: id, p: printPrefs()};
  openSheet(printSheetHTML(r, PRINT.p), {label: 'Print', onClose: () => { PRINT = null; }});
}
function printSet(k, v){
  if (!PRINT) return;
  PRINT.p[k] = v; savePrintPrefs(PRINT.p);
  const r = Store.recipes.get(PRINT.id), sh = $('#sheet .sheet'); if (r && sh) sh.innerHTML = printSheetHTML(r, PRINT.p);
}
async function printPhoto(r){
  if (r.photoKey) {
    const u = PHOTO_URLS.get(r.photoKey); if (u) return u;
    try { const b = await IDB.get('photos', r.photoKey); if (b) { const nu = URL.createObjectURL(b); PHOTO_URLS.set(r.photoKey, nu); return nu; } } catch (e) {}
  }
  return printHasPhoto(r) ? (photoSrc(r) || '') : '';
}
function printOpts(r, p){
  const KH = toolsFor(r), GE = gearFor(r), src = srcLabel(r);
  return {
    source: src.charAt(0) === '@' && r.platform !== 'none' ? src + ' on ' + plat(r).name : src,
    photoSize: p.photo ? 'small' : 'none', boxes: p.boxes, myNotes: p.notes, nutrition: !!p.nutrition && hasNutrition(r),
    temps: (KH.temps || []).map(t => { const i = t.indexOf(': '); return i > 0 ? {name: t.slice(0, i), temp: t.slice(i + 2)} : null; }).filter(Boolean),
    gear: GE.map(g => g && g.name).filter(Boolean), printedAt: new Date(),
    // Batch 3: what the recipe page shows (servings and units) is what prints
    scale: scaleOf(r.id), servings: baseServings(r) ? +(baseServings(r) * scaleOf(r.id)).toFixed(2) : 0,
    units: !!unitsSys(), amount: (x, f) => plainLine(x, f, unitsSys()), stepText: x => stepParts(r, x).text
  };
}
// Automatic: lay the page out off screen at the paper's printable width, Standard first; when it runs past one page and
// Compact takes fewer pages, use Compact. (An estimate: page breaks that keep a step or a box whole can add a little,
// so 3% is allowed for that.) Large print is only used when picked. PRINT_LAST says what was used (for the tests).
let PRINT_LAST = null;
// the printable area in CSS px (96 a inch): the paper less lib/print.js's page margins (12/12/13 mm; compact 9/10/10 mm)
const PRINT_AREA = {letter:{standard:[725, 961], compact:[740, 984]}, a4:{standard:[703, 1028], compact:[718, 1051]}};
function printMeasure(r, o, paper, size){
  // laid out in this page (so the app's own styles count, as they do when printing), off screen, then taken out again
  const a = (PRINT_AREA[paper] || PRINT_AREA.letter)[size] || PRINT_AREA.letter.standard;
  const st = document.createElement('style'), w = document.createElement('div');
  st.textContent = YPrint.css({screen: true});
  w.setAttribute('aria-hidden', 'true');
  w.style.cssText = 'position:absolute;left:-10000px;top:0;width:' + a[0] + 'px;visibility:hidden;pointer-events:none';
  w.innerHTML = YPrint.markup(r, Object.assign({}, o, {size: size}));
  let h = 0;
  try { document.head.appendChild(st); document.body.appendChild(w); const el = w.querySelector('#yprint'); h = el ? el.getBoundingClientRect().height : 0; }
  catch (e) {}
  w.remove(); st.remove();
  return h * 1.03 / a[1];
}
function printAuto(r, o, paper){
  const std = printMeasure(r, o, paper, 'standard');
  if (!std || std <= 1) return 'standard';
  const cmp = printMeasure(r, o, paper, 'compact');
  return cmp && Math.ceil(cmp) < Math.ceil(std) ? 'compact' : 'standard';
}
// The printout is a hidden page at the end of <body> (lib/print.js's stylesheet shows it alone when printing). It's
// left in place after printing, since Android may still be reading it; the next print replaces it.
async function printGo(id){
  const r = Store.recipes.get(id); if (!r) return;
  if (!window.YPrint) { toast('Printing isn\'t ready yet. Close YumYum and open it again.'); return; }
  const p = (PRINT && PRINT.id === id && PRINT.p) || printPrefs(); savePrintPrefs(p);
  closeSheet();
  const o = printOpts(r, p); o.photo = p.photo ? await printPhoto(r) : '';
  const old = document.getElementById('yprint'); if (old) old.remove();
  o.size = p.size === 'auto' ? printAuto(r, o, p.paper) : p.size;
  PRINT_LAST = {id: id, size: o.size};
  let st = document.getElementById('yprint-css');
  if (!st) { st = document.createElement('style'); st.id = 'yprint-css'; document.head.appendChild(st); }
  st.textContent = YPrint.css({paper: p.paper, title: r.title, size: o.size});
  document.body.insertAdjacentHTML('beforeend', YPrint.markup(r, o));
  const img = document.querySelector('#yprint img');
  if (img && !img.complete) await new Promise(res => { img.onload = img.onerror = res; setTimeout(res, 3000); });
  setTimeout(() => { try { window.print(); } catch (e) { toast('This browser can\'t print from here.'); } }, 60);
}
async function deleteRecipe(id){
  closeSheet();
  const r = Store.recipes.get(id); if (!r) return;
  const ok = await confirmBox({title:'Delete this recipe?', msg:'“' + (r.title || 'Untitled') + '” will be removed from your Yums and all collections.', ok:'Delete'});
  if (!ok) return;
  const here = cur().name === 'recipe' && cur().id === id;
  delRecipe(id);
  if (here) back();
  toast('Recipe deleted');
}
function openAddTo(rid){
  const draw = () => {
    const r = Store.recipes.get(rid); const box = $('#addto-list');
    if (!r || !box) return;
    const cols = customCols();
    box.innerHTML = cols.length ? cols.map(c => {
      const on = (r.collections || []).indexOf(c.id) >= 0; const n = colItems(c.id).length;
      return '<button class="colpick' + (on ? ' on' : '') + '" data-tc="' + esc(c.id) + '" aria-pressed="' + on + '">' + mosaic(sorted(colItems(c.id), 'new'), 'mini') + '<span class="cp-name">' + esc(c.name) + '<small>' + plural(n, 'Yum') + '</small></span><span class="cp-check">' + icon('check') + '</span></button>';
    }).join('') : '<p class="hint" style="margin-bottom:12px">No collections yet. Make your first one below.</p>';
  };
  openSheet(sheetHead('Collections') + '<div class="sh-body"><div id="addto-list" class="colpicks"></div><form class="ncform" id="ncform"><input class="inp" id="ncname" maxlength="60" placeholder="New collection name" aria-label="New collection name" autocomplete="off"><button class="btn primary" type="submit">Create</button></form></div><div class="sh-foot"><button class="btn ghost big" data-act="closesheet">Done</button></div>', {label:'Collections', onRefresh:draw});
  addToRid = rid; draw();
  $('#ncform').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('#ncname').value.trim(); if (!name) { $('#ncname').focus(); return; }
    const c = newCol(name); const r = Store.recipes.get(rid);
    if (r && (r.collections || []).indexOf(c.id) < 0) putRecipe(Object.assign({}, r, {collections:(r.collections || []).concat(c.id)}));
    $('#ncname').value = ''; toast('Added to ' + c.name);
  });
}
let addToRid = null;
function toggleRecipeCol(rid, cid){
  const r = Store.recipes.get(rid); if (!r) return;
  const has = (r.collections || []).indexOf(cid) >= 0;
  putRecipe(Object.assign({}, r, {collections: has ? r.collections.filter(x => x !== cid) : (r.collections || []).concat(cid)}));
  const c = Store.cols.get(cid); toast((has ? 'Removed from ' : 'Added to ') + (c ? c.name : 'collection'));
}

/* ---------- collection actions ---------- */
function nameSheet(title, value, btn, onSave){
  openSheet(sheetHead(title) + '<form class="sh-body" id="nameform"><div class="field"><label class="lbl" for="nameinp">Name</label><input class="inp" id="nameinp" maxlength="60" placeholder="e.g. Crockpot, Holidays, Kid approved" autocomplete="off"></div><button class="btn primary big wide" type="submit">' + esc(btn) + '</button></form>', {label:title});
  $('#nameinp').value = value || '';
  setTimeout(() => { const i = $('#nameinp'); if (i) i.focus(); }, 300);
  $('#nameform').addEventListener('submit', e => { e.preventDefault(); const v = $('#nameinp').value.trim(); if (!v) { $('#nameinp').focus(); return; } onSave(v); });
}
function openNewCol(){ nameSheet('New collection', '', 'Create collection', v => { const c = newCol(v); closeSheet(); go({name:'col', id:c.id}); toast('Collection created'); }); }
function openColMore(id){ menuSheet([mi('renamecol', 'edit', 'Rename collection', id), mi('deletecol', 'trash', 'Delete collection', id, 'danger')], 'Collection options'); }
function openRename(id){ const c = Store.cols.get(id); if (!c) return; nameSheet('Rename collection', c.name, 'Save', v => { putCol(Object.assign({}, c, {name:v.slice(0, 60)})); closeSheet(); toast('Renamed'); }); }
async function deleteCol(id){
  closeSheet();
  const c = Store.cols.get(id); if (!c) return;
  const ok = await confirmBox({title:'Delete “' + c.name + '”?', msg:'What\'s in it stays in your Yums.', ok:'Delete'});
  if (!ok) return;
  delCol(id);
  if (cur().name === 'col' && cur().id === id) back();
  toast('Collection deleted');
}

/* ---------- search sheets ---------- */
function openFilters(){
  openSheet(sheetHead('Filters') + '<div class="sh-body" id="fbody"></div><div class="sh-foot"><button class="btn ghost big" data-act="clearfilters">Clear all</button><button class="btn primary big" data-act="closesheet" id="fshow"></button></div>', {label:'Filters', onRefresh:drawFilters});
  drawFilters();
}
function drawFilters(){
  const b = $('#fbody'); if (!b) return;
  const g = (title, key, opts) => '<div class="fgroup"><h3>' + title + '</h3><div class="wrapchips">' + opts.map(o => '<button class="chip' + (fOn(key, o[0]) ? ' on' : '') + '" data-ff="' + key + ':' + o[0] + '">' + o[1] + '</button>').join('') + '</div></div>';
  b.innerHTML = g('Type', 'kind', [['video','Videos'],['web','Websites']])
    + g('Source', 'plat', [['tiktok','TikTok'],['instagram','Instagram'],['youtube','YouTube'],['facebook','Facebook'],['pinterest','Pinterest'],['web','Websites'],['none','My own']])
    + g('Meal', 'meal', MEALS.map(m => [m, m]))
    + g('Cuisine', 'cuisine', CUISINE_TILES.map(t => [t[0], t[0]]))
    + g('Total time', 'time', [['15','15 min or less'],['30','30 min or less'],['60','1 hr or less']])
    + g('Status', 'status', [['try','Want to try'],['made','Made it'],['fav','Favorites']])
    + g('Sort by', 'sort', Object.keys(SORTS).map(k => [k, SORTS[k]]));
  $('#fshow').textContent = 'Show ' + plural(filterList().length, 'Yum');
}
function openSort(){ menuSheet(Object.keys(SORTS).map(k => '<button class="mi' + (S.sort === k ? ' on' : '') + '" data-sort="' + k + '">' + icon('check', S.sort === k ? '' : 'hideic') + '<span>' + SORTS[k] + '</span></button>'), 'Sort'); }

/* ---------- photos ---------- */
function loadImg(src){ return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
async function compress(file, max, q){
  const u = URL.createObjectURL(file);
  try {
    const img = await loadImg(u);
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * s)), h = Math.max(1, Math.round(img.naturalHeight * s));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h);
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', q));
    if (!b) throw new Error('encode');
    return b;
  } finally { URL.revokeObjectURL(u); }
}
const blobToDataURL = b => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(b); });
function dataURLToBlob(d){ const m = String(d).match(/^data:([^;,]+)(;base64)?,(.*)$/); if (!m) return null; const bin = m[2] ? atob(m[3]) : decodeURIComponent(m[3]); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], {type:m[1]}); }

