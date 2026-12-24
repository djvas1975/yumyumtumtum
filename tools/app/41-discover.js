/* ---------- discover: free recipes from Delish, Tasty, and popular recipe blogs ---------- */
const DISC = {cache:new Map(), feeds:{}, byId:new Map(), read:new Map(), savedNow:new Map()};
const DISC_LS = 'yyt-discover-v1';
const discId = u => { let h = 0; for (let i = 0; i < u.length; i++) h = (h * 33 + u.charCodeAt(i)) | 0; return 'd' + (h >>> 0).toString(36); };
async function fetchDiscover(q){
  const key = (q || '').toLowerCase();
  const c = DISC.cache.get(key);
  if (c && Date.now() - c.t < 3 * 3600e3) return c.items;
  const ctrl = new AbortController(); const tm = setTimeout(() => ctrl.abort(), 25000);
  try {
    const res = await fetch(READER + '/api/discover?' + (q ? 'q=' + encodeURIComponent(q) + '&' : '') + 'n=8&v=' + READER_V, {signal:ctrl.signal});
    const j = await res.json();
    if (!j.ok) throw new Error(j.error || "Couldn't load recipes.");
    const items = (j.items || []).filter(x => x && x.url && x.title).map(x => Object.assign({}, x, {q:q || ''}));
    DISC.cache.set(key, {t:Date.now(), items:items});
    return items;
  } catch (e) {
    if (e && e.name === 'AbortError') throw new Error('The recipe sites took too long to answer.');
    if (e instanceof TypeError) throw new Error("Couldn't reach the recipe finder. Check your connection.");
    throw e;
  } finally { clearTimeout(tm); }
}
const CUISINE_Q = {'Asian':'asian', 'Middle Eastern':'middle eastern', 'BBQ':'bbq', 'American':'american comfort food'};
async function buildFeed(key){
  const P = tasteProfile();
  let queries, opts = {};
  if (key === 'foryou') { const f = forYouQueries(P); queries = [''].concat(f.queries); opts.seasonal = f.seasonal; opts.season = f.season; }
  else if (key === 'new') queries = [''];
  else if (key.indexOf('c:') === 0) { const c = key.slice(2); queries = [CUISINE_Q[c] || c.toLowerCase()]; }
  else if (key.indexOf('k:') === 0) { opts.cat = key.slice(2); queries = catFeedQueries(opts.cat, P); }
  else if (key.indexOf('h:') === 0) {
    const parts = key.split(':'), h = holById(parts[1]), c = h && h.courses.find(x => x[0] === parts[2]);
    if (!h) throw new Error('That holiday wasn\'t found.');
    queries = holQueries(h, parts[2] || ''); opts.hol = h.id; if (c && c[2]) opts.cat = c[2];
  }
  else { opts.q = key.slice(2); queries = [opts.q]; }
  const res = await Promise.allSettled(queries.map(fetchDiscover));
  const ok = res.filter(r => r.status === 'fulfilled').map(r => r.value);
  if (!ok.length) throw res[0].reason;
  const byUrl = new Map();
  ok.forEach(l => l.forEach(it => {
    const k = normUrl(it.url); const x = byUrl.get(k);
    if (x) { if (it.q) x.hits++; if (!x.image && it.image) x.image = it.image; if (!x.q) x.q = it.q; }
    else byUrl.set(k, Object.assign({}, it, {hits:it.q ? 1 : 0}));
  }));
  const ranked = rankItems(Array.from(byUrl.values()), P, opts);
  // a category's ideas: drop the ones whose name says they're something else
  const out = opts.cat ? ranked.filter(it => { const c = catsOf({title:it.title}); return !c.length || c.indexOf(opts.cat) >= 0; }) : ranked;
  if (opts.hol) out.forEach(it => { it.hol = opts.hol; }); // saving one files it under that holiday
  return out;
}
function remember(items){ items.forEach(it => { it.id = it.id || discId(it.url); DISC.byId.set(it.id, it); }); return items; }
const tasteSig = () => forYouQueries(tasteProfile()).queries.join('|') + '|' + neverList().join(',');
function loadFeed(key, force){
  const f = DISC.feeds[key] || {};
  if (f.loading || !canRead()) return;
  const sig = key === 'foryou' ? tasteSig() : '';
  if (!force && f.items && !f.stale && f.sig === sig && Date.now() - (f.t || 0) < 6 * 3600e3) return;
  if (!force && f.error && f.sig === sig && Date.now() - (f.t || 0) < 60e3) return;
  DISC.feeds[key] = Object.assign({}, f, {loading:true, error:''});
  redrawDiscover();
  buildFeed(key).then(items => {
    DISC.feeds[key] = {items:remember(items), t:Date.now(), sig:sig, loading:false, error:''};
    if (key === 'foryou') writeLS(DISC_LS, {t:Date.now(), sig:sig, items:items.slice(0, 60)});
  }).catch(e => {
    DISC.feeds[key] = Object.assign({}, DISC.feeds[key], {loading:false, t:Date.now(), sig:sig, error:(e && e.message) || "Couldn't load recipes."});
  }).then(redrawDiscover);
}
// last "For you" list, so it shows instantly next time while a fresh one loads
function restoreFeed(){
  const s = readLS(DISC_LS);
  if (s && Array.isArray(s.items) && s.items.length) DISC.feeds.foryou = {items:remember(s.items), t:s.t || 0, sig:s.sig || '', stale:true, loading:false, error:''};
}
function feedItems(key){
  const f = DISC.feeds[key]; if (!f || !f.items) return [];
  const saved = new Set(list().map(r => r.url ? normUrl(r.url) : '').filter(Boolean));
  const hide = new Set(tasteStore().hide);
  return f.items.filter(it => { const k = normUrl(it.url); return !hide.has(k) && (!saved.has(k) || DISC.savedNow.has(k)) && !neverHit(it.title); });
}
function redrawDiscover(){
  const r = cur();
  if (r.name === 'cook') { redrawCook(); return; }
  if (r.name === 'cat') { const b = $('#catfeed'); if (b) b.innerHTML = catFeedHTML(r); return; }
  if (r.name === 'hol') { const b = $('#holfeed'); if (b) b.innerHTML = holFeedHTML(r); return; }
  if (r.name === 'discover' && $('#dfeed')) { $('#dfeed').innerHTML = discFeedHTML(r); return; }
  if (r.name === 'home') refresh();
}
const savedIdFor = it => { const k = normUrl(it.url); const r = list().find(x => x.url && normUrl(x.url) === k); return r ? r.id : ''; };
function dcard(it, inRow){
  const sid = savedIdFor(it);
  const img = it.image ? '<img data-dimg src="' + esc(it.image) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">' : '';
  return '<article class="card dcard" data-dopen="' + esc(it.id) + '" tabindex="0" role="link" aria-label="' + esc(it.title) + '">'
    + '<div class="media">' + artHTML(ART._) + img + '<span class="srcbadge">' + esc(it.sourceName || hostOf(it.url)) + '</span></div>'
    + '<button class="heart' + (sid ? ' on' : '') + '" data-dsave="' + esc(it.id) + '" aria-label="' + (sid ? 'Saved. Open it' : 'Save to your Yums') + '">' + icon(sid ? 'heartf' : 'heart') + '</button>'
    + (sid ? '' : '<button class="dnope" data-dnope="' + esc(it.id) + '" aria-label="Not for me">' + icon('x') + '</button>')
    + '<div class="card-body"><h3>' + esc(it.title) + '</h3><p class="meta' + (it.why ? ' why' : '') + '">' + esc(it.why || it.sourceName || '') + '</p></div></article>';
}
const skelCards = (n) => Array.from({length:n}, () => '<div class="card skel" aria-hidden="true"><div class="media"></div><div class="sk-line"></div><div class="sk-line short"></div></div>').join('');
function homeDiscoverSec(){
  if (!canRead()) return '';
  const f = DISC.feeds.foryou;
  if (!f || !f.loading) setTimeout(() => loadFeed('foryou'), 0);
  const items = feedItems('foryou').slice(0, 10);
  if (!items.length && f && f.error) return '';
  const body = '<div class="row scroll-x" data-sx="disc">' + (items.length ? items.map(it => dcard(it, true)).join('') : skelCards(3, true)) + '</div>' + edamamNote(items);
  return sec('Just for you', body, {go:'discover'});
}
const DISC_TABS = [['foryou', 'For you'], ['new', 'Newest']].concat(CUISINE_TILES.map(t => ['c:' + t[0], t[0]]));
const MORE_SITES = [['Food Network', q => 'https://www.foodnetwork.com/search/' + encodeURIComponent(q.replace(/\s+/g, '-')) + '-', 'https://www.foodnetwork.com/recipes'],
  ['Allrecipes', q => 'https://www.allrecipes.com/search?q=' + encodeURIComponent(q), 'https://www.allrecipes.com/'],
  ['Simply Recipes', q => 'https://www.simplyrecipes.com/search?q=' + encodeURIComponent(q), 'https://www.simplyrecipes.com/'],
  ['Serious Eats', q => 'https://www.seriouseats.com/search?q=' + encodeURIComponent(q), 'https://www.seriouseats.com/']];
V.discover = (rt) => {
  const key = rt.key || 'foryou';
  const q = key.indexOf('q:') === 0 ? key.slice(2) : '';
  const head = backBar('<div class="ph-t"><h1 class="title sm">Discover</h1><p class="ph-sub">Free recipes, picked for you</p></div>');
  if (!canRead()) return head + '<div class="wrap"><div class="empty"><h3>Open the app on your phone</h3><p>Discover finds new recipes from Delish, Tasty, and popular recipe blogs. It works in the YumYum app on your home screen.</p></div></div>';
  return head + '<div class="wrap">'
    + (q ? '<div class="seg2" role="tablist" aria-label="Where to search" style="margin:0 0 10px"><button role="tab" aria-selected="false" data-act="smine" data-q="' + esc(q) + '">My Yums</button><button role="tab" aria-selected="true" class="on">New ideas</button></div>' : '')
    + '<div class="searchbox">' + icon('search') + '<input id="dq" type="search" enterkeyhint="search" placeholder="Search Delish, Tasty, and 30 more" autocomplete="off" aria-label="Search recipe sites" value="' + esc(q) + '"></div>'
    + '<div class="chips scroll-x" data-sx="dtabs">' + (q ? '<button class="chip on" data-dk="foryou" aria-label="Clear search">' + esc(q) + icon('x') + '</button>' : '')
    + DISC_TABS.map(t => '<button class="chip' + (!q && key === t[0] ? ' on' : '') + '" data-dk="' + esc(t[0]) + '">' + esc(t[1]) + '</button>').join('') + '</div>'
    + '<div id="dfeed">' + discFeedHTML(rt) + '</div></div>';
};
function discFeedHTML(rt){
  const key = rt.key || 'foryou';
  const f = DISC.feeds[key] || {};
  const q = key.indexOf('q:') === 0 ? key.slice(2) : key.indexOf('c:') === 0 ? key.slice(2) : '';
  const items = feedItems(key);
  const shown = rt.shown || 24;
  let h = '';
  if (key === 'foryou') h += '<p class="dhint">' + (list().some(r => !r.sample) ? 'Picked from what you save, cook, and rate. Tap ' + icon('x') + ' on anything that\'s not your thing and it learns. Foods you never eat go in Me.' : 'Save a few recipes you like and these picks get more personal.') + '</p>';
  if (f.loading && !items.length) h += '<div class="grid">' + skelCards(6) + '</div>';
  else if (f.error && !items.length) h += '<div class="empty small"><h3>Couldn\'t load recipes</h3><p>' + esc(f.error) + '</p><button class="btn ghost" data-act="dretry">Try again</button></div>';
  else if (!items.length) h += '<div class="empty small"><h3>Nothing found</h3><p>' + (q ? 'Try a shorter search, like one main ingredient or dish.' : 'Check back in a bit.') + '</p></div>';
  else {
    h += (f.loading ? '<p class="readst"><span class="spin sm"></span>Finding more…</p>' : '')
      + '<div class="grid">' + items.slice(0, shown).map(it => dcard(it)).join('') + '</div>'
      + (items.length > shown ? '<div class="morebar"><button class="btn ghost" data-act="dmore">Show more</button></div>' : '')
      + edamamNote(items.slice(0, shown));
  }
  h += '<div class="dnote"><b>Also try</b><span>These sites don\'t let outside apps search them, but you can search there and tap Share, then YumYum, to save a recipe.</span><div class="morelinks">'
    + MORE_SITES.map(s => '<a class="chip" href="' + esc(q ? s[1](q) : s[2]) + '" target="_blank" rel="noopener noreferrer">' + esc(s[0]) + icon('ext') + '</a>').join('') + '</div></div>';
  return h;
}
function mountDiscover(r){
  const input = $('#dq'); if (!input) return;
  input.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const v = input.value.trim().slice(0, 80);
    r.key = v ? 'q:' + v : 'foryou'; r.shown = 24;
    input.blur();
    show(false);
  });
  input.addEventListener('search', () => { if (!input.value.trim() && (r.key || '').indexOf('q:') === 0) { r.key = 'foryou'; show(false); } });
  loadFeed(r.key || 'foryou');
}
// the preview: reads the whole recipe before you decide
function openDiscover(id){
  const it = DISC.byId.get(id); if (!it) return;
  learn(it, 0.25);
  const k = normUrl(it.url);
  const draw = () => {
    const box = $('#sheet .sheet'); if (!box) return;
    box.innerHTML = previewHTML(it);
  };
  openSheet(previewHTML(it), {full:true, label:it.title, onRefresh:draw});
  if (!DISC.read.has(k)) {
    DISC.read.set(k, {loading:true});
    readLink(it.url).then(j => { DISC.read.set(k, {j:j}); }).catch(e => { DISC.read.set(k, {error:e.message || "Couldn't read that page."}); }).then(() => { if (sheetRefresh) sheetRefresh(); });
  }
}
function previewHTML(it){
  const st = DISC.read.get(normUrl(it.url)) || {};
  const j = st.j;
  const sid = savedIdFor(it);
  const img = (j && j.image) || it.image;
  const site = it.sourceName || hostOf(it.url);
  let body = '<div class="pv-media">' + artHTML(ART._) + (img ? '<img data-dimg src="' + esc(img) + '" alt="" referrerpolicy="no-referrer">' : '') + '</div>'
    + '<p class="eyebrow" style="margin-top:14px"><span class="pchip">' + icon('globe') + esc(site) + '</span>' + (j && j.author ? '<span class="src">By ' + esc(j.author.replace(/^by\s+/i, '')) + '</span>' : '') + '</p>'
    + '<h3 class="pv-title">' + esc((j && j.title) || it.title) + '</h3>'
    + (it.why ? '<p class="pv-why">' + esc(it.whyLong || it.why) + '</p>' : '');
  if (st.loading) body += '<p class="readst"><span class="spin sm"></span>Reading the recipe from ' + esc(site) + '…</p>';
  else if (st.error) body += '<p class="readst bad">' + esc(st.error) + ' You can still save it, or open it on ' + esc(site) + '.</p>';
  if (j) {
    const ing = j.ingredients || [], steps = j.steps || [];
    const nI = countItems(ing), nS = countItems(steps);
    body += '<div class="stats" style="margin-top:14px">' + stat(timeShort(j.totalTime), 'Total time') + stat(j.servings || '—', 'Servings') + stat(nI || '—', 'Ingredients') + stat(nS || '—', 'Steps') + '</div>'
      + (j.description ? '<p class="desc" data-act="desc" style="margin-top:14px">' + esc(j.description) + '</p>' : '');
    const nv = neverHit(j.title || it.title, ing);
    if (nv) body += '<p class="khave warn">Heads up: this has ' + esc(nv) + ', which you don\'t eat.</p>';
    if (nI) body += '<div class="block"><h2>Ingredients</h2>' + (hasKitchen() ? khaveHTML(matchRecipe(ing, myPantry(), j.title || it.title)) : '') + '<button class="btn ghost sm tolist" data-act="tolistp" data-id="' + esc(it.id) + '">' + icon('cart') + 'Add to grocery list</button><ul class="pv-list">' + ing.map(x => isHead(x) ? '<li class="ihead">' + esc(x.slice(3)) + '</li>' : '<li>' + esc(x) + '</li>').join('') + '</ul></div>';
    if (nS) {
      const first = steps.filter(x => !isHead(x)).slice(0, 3);
      body += '<div class="block"><h2>Directions</h2><ol class="pv-list pv-steps">' + first.map(x => '<li>' + esc(x) + '</li>').join('') + '</ol>'
        + (nS > 3 ? '<p class="hint">Plus ' + plural(nS - 3, 'more step') + '. Save it to see them all.</p>' : '') + '</div>';
    }
    if (!nI && !nS) body += '<p class="readst">No recipe card on that page. Open it on ' + esc(site) + ' to read it.</p>';
  }
  if (!sid) body += '<button class="linkbtn sm pv-nope" data-dnope="' + esc(it.id) + '">Not for me</button>';
  return '<div class="grab" aria-hidden="true"></div><div class="sh-head"><h2>Recipe</h2><button class="iconbtn" data-act="closesheet" aria-label="Close">' + icon('x') + '</button></div>'
    + '<div class="sh-body">' + body + '</div>'
    + '<div class="sh-foot"><a class="btn ghost" href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer">' + icon('ext') + '<span>' + esc(site.length > 14 ? 'Open the site' : 'Open on ' + site) + '</span></a>'
    + (sid ? '<button class="btn primary" data-open="' + esc(sid) + '">' + icon('heartf') + 'Saved · Open</button>' : '<button class="btn primary" data-dsave="' + esc(it.id) + '">' + icon('heart') + 'Save to Yums</button>') + '</div>';
}
async function saveDiscovered(id){
  const it = DISC.byId.get(id); if (!it) return;
  const have = savedIdFor(it);
  if (have) { closeSheet(); go({name:'recipe', id:have}); return; }
  const d = detect(it.url); if (!d) return;
  const st = DISC.read.get(normUrl(it.url)) || {};
  const r0 = {id:uid(), title:it.title.slice(0, 140), url:d.url, platform:d.platform, source:d.source, meal:[], time:0, servings:0, cuisine:'', tags:[], collections:[],
    ingredients:[], steps:[], srcNotes:[], equipment:[], notes:'', photoId:null, photoKey:null, photoData:null, photoUrl:null,
    rating:0, fav:false, madeCount:0, createdAt:now(), sample:false, found:'discover'};
  if (!st.j && Array.isArray(it.ingredients) && it.ingredients.length) r0.ingredients = it.ingredients.slice(0, 200);
  if (it.hol) r0.hols = [it.hol];
  const r = st.j ? Object.assign(r0, importFields(r0, st.j)) : r0;
  if (!r.siteName) r.siteName = it.sourceName || '';
  DISC.savedNow.set(normUrl(it.url), r.id);
  putRecipe(r);
  learn(it, 0.5);
  toast('Saved to your Yums', {label:'Open', fn:() => { closeSheet(); go({name:'recipe', id:r.id}); }});
  const img = (st.j && st.j.image) || it.image;
  if (img) {
    let ph = null;
    try { ph = await savePhotoFromUrl(img); } catch (e) {}
    const cur0 = Store.recipes.get(r.id);
    if (cur0 && !hasOwnPhoto(cur0)) putRecipe(Object.assign({}, cur0, ph || {photoUrl:img}));
    else if (ph && ph.photoKey) delPhotoKey(ph.photoKey);
  }
  if (!st.j) { try { const j = await readLink(it.url); DISC.read.set(normUrl(it.url), {j:j}); await enrichRecipe(r.id, j); } catch (e) {} }
}
function hideDiscovered(id){
  const it = DISC.byId.get(id); if (!it) return;
  const T = tasteStore(); const k = normUrl(it.url);
  const hide = T.hide.filter(x => x !== k).concat([k]).slice(-500);
  putSettings({taste:Object.assign({}, T, {hide:hide})});
  learn(it, -0.6);
  closeSheet();
  redrawDiscover();
  toast("Got it. You'll see less like that.", {label:'Undo', fn:() => {
    const T2 = tasteStore();
    putSettings({taste:Object.assign({}, T2, {hide:T2.hide.filter(x => x !== k)})});
    learn(it, 0.6);
    redrawDiscover();
  }});
}
// "What it's learned you like" on the Me tab, with the foods you don't eat
function tastePanel(){
  const tc = tasteChips(); const nv = neverList(); const T = tasteStore();
  const quick = NEVER_QUICK.filter(q => !nv.some(n => n.toLowerCase() === q.toLowerCase()));
  return '<section class="panel" id="tastepanel"><h2>What it\'s learned you like</h2><p>' + (tc.length ? 'Suggestions in Just for you, Discover, and What can I cook lean toward these. It learns from what you save, cook, rate, open, and skip.' : 'Save, cook, and rate a few recipes and suggestions will start leaning toward what you like.') + '</p>'
    + (tc.length ? '<div class="taste">' + tc.map(t => '<span class="tool">' + esc(t) + '</span>').join('') + '</div>' : '')
    + '<h3 class="subh">Foods you don\'t eat</h3><p>Recipes with these never get suggested.</p>'
    + (nv.length ? '<div class="taste">' + nv.map(n => '<button class="chip on" data-nrm="' + esc(n) + '" aria-label="Take ' + esc(n) + ' off the list">' + esc(cap1(n)) + icon('x') + '</button>').join('') + '</div>' : '')
    + '<div class="searchbox addbox">' + icon('plus') + '<input id="neverin" type="text" enterkeyhint="done" autocomplete="off" maxlength="40" placeholder="Add a food, like mushrooms" aria-label="Add a food you don\'t eat"><button class="btn sm primary" data-act="nvadd">Add</button></div>'
    + (quick.length ? '<div class="wrapchips nquick">' + quick.map(q => '<button class="chip dashed" data-nv="' + esc(q) + '">' + icon('plus') + esc(q) + '</button>').join('') + '</div>' : '')
    + '<div class="acts" style="margin-top:16px">' + (canRead() ? '<button class="btn ghost" data-go="discover">' + icon('globe') + 'Open Discover</button>' : '') + (Object.keys(T.w).length || T.hide.length ? '<button class="btn plain" data-act="tastereset">Start over</button>' : '') + '</div></section>';
}
function tasteChips(){
  const P = tasteProfile();
  return Object.keys(P.w).filter(k => k.indexOf('site:') !== 0 && P.w[k] >= 1).sort((a, b) => P.w[b] - P.w[a]).slice(0, 10)
    .map(k => k.indexOf('cuisine:') === 0 ? cap1(k.slice(8)) : cap1(k));
}
async function resetTaste(){
  const ok = await confirmBox({title:'Start over?', msg:'Clears what it learned from your taps and skips. Picks will still follow the recipes you save, and your list of foods you don\'t eat stays.', ok:'Start over', danger:false});
  if (!ok) return;
  putSettings({taste:{w:{}, hide:[], never:neverList()}});
  DISC.feeds = {}; DISC.cache.clear();
  try { localStorage.removeItem(DISC_LS); } catch (e) {}
  toast('Suggestions will start fresh');
}

restoreFeed();

