/* ---------- discover: free recipes from Delish, Tasty, and popular recipe blogs ---------- */
const DISC = {cache:new Map(), feeds:{}, byId:new Map(), read:new Map(), savedNow:new Map(), skip:new Set(), views:new Map(), shownBy:{}, uw:false, gen:0, fsel:{}, fshown:24};
const DISC_LS = 'yyt-discover-v1';
const discId = u => { let h = 0; for (let i = 0; i < u.length; i++) h = (h * 33 + u.charCodeAt(i)) | 0; return 'd' + (h >>> 0).toString(36); };
async function fetchDiscover(q, outer){
  const key = (q || '').toLowerCase();
  const c = DISC.cache.get(key);
  if (c && Date.now() - c.t < 3 * 3600e3) return c.items;
  const ctrl = new AbortController(); const tm = setTimeout(() => ctrl.abort(), 29000);
  if (outer) { if (outer.aborted) ctrl.abort(); else outer.addEventListener('abort', () => ctrl.abort()); }
  try {
    const res = await fetch(READER + '/api/discover?' + (q ? 'q=' + encodeURIComponent(q) + '&' : '') + 'n=12&rated=1' + (savedSites().ask.length ? '&mine=' + encodeURIComponent(savedSites().ask.join(',')) : '') + '&v=' + READER_V, {signal:ctrl.signal});
    const j = await res.json();
    if (!j.ok) throw new Error(j.error || "Couldn't load recipes.");
    const items = (j.items || []).filter(x => x && x.url && x.title).map(x => Object.assign({}, x, {q:q || ''}));
    DISC.cache.set(key, {t:Date.now(), items:items});
    return items;
  } catch (e) {
    if (e && e.name === 'AbortError') { if (outer && outer.aborted) throw Object.assign(new Error('Stopped'), {stopped:true}); throw new Error('The recipe sites took too long to answer.'); }
    if (e instanceof TypeError) throw new Error("Couldn't reach the recipe finder. Check your connection.");
    throw e;
  } finally { clearTimeout(tm); }
}
const CUISINE_Q = {'Asian':'asian', 'Middle Eastern':'middle eastern', 'BBQ':'bbq', 'American':'american comfort food'};
async function buildFeed(key){
  const P = tasteProfile();
  let queries, opts = {};
  if (key === 'foryou') { const f = forYouQueries(P); queries = YFor.plan({taste:f.queries.filter(x => x !== f.seasonal), seasonal:f.seasonal, protein:f.protein}); opts.seasonal = f.seasonal; opts.season = f.season; }
  else if (key === 'more') queries = moreQueries(P);
  else if (key === 'new') queries = [''];
  else if (key.indexOf('c:') === 0) { const c = key.slice(2); queries = [CUISINE_Q[c] || c.toLowerCase()]; }
  else if (key.indexOf('k:') === 0) { opts.cat = key.slice(2); queries = catFeedQueries(opts.cat, P); }
  else if (key.indexOf('h:') === 0) {
    const parts = key.split(':'), h = holById(parts[1]), c = h && h.courses.find(x => x[0] === parts[2]);
    if (!h) throw new Error('That holiday wasn\'t found.');
    queries = holQueries(h, parts[2] || ''); opts.hol = h.id; if (c && c[2]) opts.cat = c[2];
  }
  else { opts.q = key.slice(2); queries = [opts.q]; }
  // Just for You's searches stop when you leave Home and Discover (AC-1.9); they start again next time
  let outer = null;
  if (key === 'foryou') { if (DISC.fyCtrl) DISC.fyCtrl.abort(); DISC.fyCtrl = new AbortController(); outer = DISC.fyCtrl.signal; }
  const res = await Promise.allSettled(queries.map(q => fetchDiscover(q, outer)));
  if (outer && outer.aborted) throw Object.assign(new Error('Stopped'), {stopped:true});
  const ok = res.filter(r => r.status === 'fulfilled').map(r => r.value);
  if (!ok.length) throw res[0].reason;
  const failed = res.length - ok.length;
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
  out.failed = failed; // searches that didn't answer ("Some sites didn't answer")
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
  const gen = key === 'foryou' ? ++DISC.gen : 0;
  buildFeed(key).then(items => {
    if (key === 'foryou' && gen !== DISC.gen) return; // a newer refresh took over
    DISC.feeds[key] = {items:remember(items), t:Date.now(), sig:sig, loading:false, error:'', failed:items.failed || 0};
    if (key === 'foryou') writeLS(DISC_LS, {t:Date.now(), sig:sig, items:items.slice(0, 120)});
  }).catch(e => {
    if (e && e.stopped) { DISC.feeds[key] = Object.assign({}, DISC.feeds[key], {loading:false}); return; } // left the screen: no error, tries again next time
    DISC.feeds[key] = Object.assign({}, DISC.feeds[key], {loading:false, t:Date.now(), sig:sig, error:(e && e.message) || "Couldn't load recipes."});
  }).then(redrawDiscover);
}
// last "For you" list, so it shows instantly next time while a fresh one loads
function restoreFeed(){
  const s = readLS(DISC_LS);
  if (s && Array.isArray(s.items) && s.items.length) DISC.feeds.foryou = {items:remember(s.items), t:s.t || 0, sig:s.sig || '', stale:true, loading:false, error:''};
}
// 3.0: every idea from outside the cookbook goes through the same rule, wherever it shows (Discover, its search and tabs,
// Holidays, a category's new ideas, What can I cook): an approved site, and its own page's rating of 4.5+ from 50+
// ratings, read in the last 30 days (lib/quality.js). One without that never shows, however it got here (an old saved list too).
const meetsBar = it => { const h = hiddenSites(); return YQual.check(it, {approved:savedSites().ok, blocked:h}).ok; };
const starsOf = it => (Math.floor(YQual.stars(it.rating) * 10 + 1e-6) / 10).toFixed(1);
const rateLine = it => it.rating ? '<p class="meta rl">' + icon('star') + '<b>' + starsOf(it) + '</b> · ' + it.rating.count.toLocaleString('en-US') + ' ratings</p>' : '';
function feedItems(key){
  const f = DISC.feeds[key]; if (!f || !f.items) return [];
  const saved = new Set(list().map(r => r.url ? normUrl(r.url) : '').filter(Boolean));
  const hide = new Set(tasteStore().hide);
  return f.items.filter(it => { const k = normUrl(it.url); return !hide.has(k) && !DISC.skip.has(k) && (!saved.has(k) || DISC.savedNow.has(k)) && !neverHit(it.title) && meetsBar(it); });
}
function redrawDiscover(){
  const r = cur();
  if (r.name === 'cook') { redrawCook(); return; }
  if (r.name === 'cat') { const b = $('#catfeed'); if (b) b.innerHTML = catFeedHTML(r); return; }
  if (r.name === 'hol') { const b = $('#holfeed'); if (b) b.innerHTML = holFeedHTML(r); return; }
  if (r.name === 'discover' && $('#dtlist')) { dtRedraw(); return; }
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
    + '<div class="card-body"><h3>' + esc(it.title) + '</h3>' + rateLine(it) + '<p class="meta' + (it.why ? ' why' : '') + '">' + esc(it.why || it.sourceName || '') + '</p>'
    + (it.timeText ? '<p class="meta tm">' + esc(it.method ? it.method : it.timeText) + '</p>' : '') + '</div></article>';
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
    + '<div class="searchbox">' + icon('search') + '<input id="dq" type="search" enterkeyhint="search" placeholder="Search recipe sites" autocomplete="off" aria-label="Search recipe sites" value="' + esc(q) + '"></div>'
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
  if (key === 'foryou' && items.length) return h + forYouHTML(f, items) + alsoTryHTML(q);
  if (f.loading && !items.length) h += '<div class="grid">' + skelCards(6) + '</div>';
  else if (f.error && !items.length) h += '<div class="empty small"><h3>Couldn\'t load recipes</h3><p>' + esc(f.error) + '</p><button class="btn ghost" data-act="dretry">Try again</button></div>';
  else if (!items.length) h += '<div class="empty small"><h3>Nothing found</h3><p>' + 'YumYum only shows recipes whose own page has 4.5 stars or more from 50 or more ratings. ' + (q ? 'Try a shorter search, like one main ingredient or dish.' : 'New recipes often don\'t have that many yet.') + '</p></div>';
  else {
    h += (f.loading ? '<p class="readst"><span class="spin sm"></span>Finding more…</p>' : '')
      + '<div class="grid">' + items.slice(0, shown).map(it => dcard(it)).join('') + '</div>'
      + (items.length > shown ? '<div class="morebar"><button class="btn ghost" data-act="dmore">Show more</button></div>' : '')
      + edamamNote(items.slice(0, shown));
  }
  return h + alsoTryHTML(q);
}
function alsoTryHTML(q){
  return '<div class="dnote"><b>Also try</b><span>These sites don\'t let outside apps search them, but you can search there and tap Share, then YumYum, to save a recipe.</span><div class="morelinks">'
    + MORE_SITES.map(s => '<a class="chip" href="' + esc(q ? s[1](q) : s[2]) + '" target="_blank" rel="noopener noreferrer">' + esc(s[0]) + icon('ext') + '</a>').join('') + '</div></div>';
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
    + (it.rating ? '<p class="dtc-r big">' + icon('star') + '<i>' + starsOf(it) + '</i> · ' + it.rating.count.toLocaleString('en-US') + ' ratings</p><p class="hint">' + esc(site) + '\'s own rating: ' + esc(it.rating.value) + ' out of ' + esc(it.rating.best || 5) + ', read ' + esc(fmtDate(it.rating.at)) + '</p>' : '')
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
  if (!sid) body += '<div class="pv-fb"><button class="chip" data-act="dmorel" data-id="' + esc(it.id) + '">More like this</button><button class="chip" data-act="dlessl" data-id="' + esc(it.id) + '">Less like this</button><button class="chip" data-act="dskip" data-id="' + esc(it.id) + '">Skip for now</button><button class="chip" data-dnope="' + esc(it.id) + '">Not for me</button><button class="chip" data-act="dtblock" data-id="' + esc(it.id) + '">Hide this site</button></div>'
    + (it.timeText ? '<p class="hint">' + esc(it.timeText + (it.method ? ' · ' + it.method : '')) + '</p>' : '');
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
  // Batch 3: looks like one you have? ask first (Keep both / Add as a version is kept on the new one)
  const dd = typeof dupDiscover === 'function' ? await dupDiscover(it, st.j) : {go:true};
  if (!dd.go) return;
  const r0 = {id:uid(), title:it.title.slice(0, 140), url:d.url, platform:d.platform, source:d.source, meal:[], time:0, servings:0, cuisine:'', tags:[], collections:[],
    ingredients:[], steps:[], srcNotes:[], equipment:[], notes:'', photoId:null, photoKey:null, photoData:null, photoUrl:null,
    rating:0, fav:false, madeCount:0, createdAt:now(), sample:false, found:'discover'};
  if (!st.j && Array.isArray(it.ingredients) && it.ingredients.length) r0.ingredients = it.ingredients.slice(0, 200);
  if (it.hol) r0.hols = [it.hol];
  const r = st.j ? Object.assign(r0, importFields(r0, st.j)) : r0;
  if (!r.siteName) r.siteName = it.sourceName || '';
  if (dd.ans) Object.assign(r, dupMark(r, dd.ans, dd.other));
  try { dupSeen(r.id); } catch (e) {}
  DISC.savedNow.set(normUrl(it.url), r.id);
  putRecipe(r);
  learn(it, 0.5);
  toast('Saved to your Yums', {label:'Open', fn:() => { closeSheet(); go({name:'recipe', id:r.id}); }});
  const img = (st.j && st.j.image) || it.image;
  if (img) {
    let ph = null;
    try { ph = await savePhotoFromUrl(img); } catch (e) {}
    const cur0 = Store.recipes.get(r.id);
    if (photoOpen(cur0)) putRecipe(Object.assign({}, cur0, foundPhoto(ph) || {photoUrl:img}));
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


/* ---------- Just for You lanes (Batch 2; the rules are in lib/foryou.js, copied in as YFor) ---------- */
// Built from the For you searches already loaded (at most 6 a refresh, cached 3 hours, no polling). Refresh shuffles
// what's shown first from the same ideas (no new searches unless the cache is old); ideas shown last time go last.
function forYouCtx(){
  const P = tasteProfile(), mine = list().filter(r => !r.sample), fam = {};
  mine.forEach(r => { const k = YFor.family(r.title || ''); if (k) fam[k] = (fam[k] || 0) + 1; });
  const se = holSeason(new Date()).season;
  return {
    // Refresh: ideas shown fewer times come first (taste order otherwise), so each Refresh brings the next ones round
    rank: items => items.slice().sort((a, b) => (DISC.views.get(normUrl(a.url)) || 0) - (DISC.views.get(normUrl(b.url)) || 0)),
    url: normUrl, cuisineOf: it => guessCuisine({title:it.title}), catsOf: it => catsOf({title:it.title}),
    liked: {cuisines:new Set(topCuisines(P).map(k => k.slice(8))), families:new Set(Object.keys(fam).filter(k => fam[k] >= 2))},
    gear: gearLanes(mine.map(r => r.title || '')), // Batch 3: My kitchen decides once it's set
    season: {name:se.name.toLowerCase(), kw:se.kw}, holidayWords: new Set([].concat.apply([], HOLIDAYS.map(h => h.kw))),
    kitchen: hasKitchen()
  };
}
function forYouHTML(f, items){
  const F = YFor.filterIdeas(items, DISC.fsel, fyCtx());
  const L = F.active ? null : YFor.buildLanes(items, forYouCtx());
  const shownNow = [];
  let h = '<div class="fy-top"><p class="fy-count">' + (L ? plural(L.distinct, 'idea') + ' in ' + plural(L.lanes.filter(l => !l.lazy).length, 'lane') : plural(F.items.length, 'idea') + ' match') + '</p>'
    + '<button class="btn ghost sm' + (F.active ? ' on' : '') + '" data-act="fyfilter" aria-label="Filter ideas' + (F.active ? ', ' + F.active + ' on' : '') + '">' + icon('sliders') + 'Filter' + (F.active ? ' · ' + F.active : '') + '</button>'
    + '<button class="btn ghost sm" data-act="fyrefresh" data-s="discover">' + icon('swap') + 'Refresh</button></div>';
  if (f.stale && !f.loading) h += '<p class="readst">Saved from ' + esc(fmtAgo(f.t)) + '. ' + (navigator.onLine === false ? 'You\'re offline.' : '') + '</p>';
  if (f.loading) h += '<p class="readst"><span class="spin sm"></span>Finding more…</p>';
  if (f.failed) h += '<p class="readst">Some sites didn\'t answer. These are the ones that did.</p>';
  if (!L) {
    // filtered: one grid of the ideas that match, newest picks first in taste order
    h += '<div class="chips scroll-x fy-on" data-sx="fyon">' + YFor.FGROUPS.map(x => (DISC.fsel[x[0]] || []).map(v => '<button class="chip on" data-act="fyfx" data-g="' + x[0] + '" data-v="' + esc(v) + '" aria-label="Remove ' + esc(fyLabel(x[0], v)) + '">' + esc(fyLabel(x[0], v)) + icon('x') + '</button>').join('')).join('')
      + '<button class="chip" data-act="fyfclear">Clear all</button></div>';
    const show = F.items.slice(0, DISC.fshown);
    show.forEach(it => shownNow.push(normUrl(it.url)));
    h += show.length ? '<div class="grid">' + show.map(it => dcard(it)).join('') + '</div>' + (F.items.length > show.length ? '<button class="btn ghost big" data-act="fymore" style="margin-top:12px">Show ' + Math.min(24, F.items.length - show.length) + ' more</button>' : '')
      : '<div class="empty small"><h3>No ideas match all of these</h3><p>Take one off, or tap Refresh later for new ideas.</p></div>';
    DISC.shownBy.discover = shownNow;
    return h + edamamNote(items.slice(0, 60));
  }
  L.lanes.forEach(l => {
    if (l.lazy) { h += useWhatLaneHTML(); return; }
    l.items.forEach(it => shownNow.push(normUrl(it.url)));
    h += '<section class="sec lane"><div class="sec-h"><h2>' + esc(l.label) + ' <span class="muted">' + l.items.length + '</span></h2></div>' + (l.note ? '<p class="lnote">' + esc(l.note) + '</p>' : '')
      + '<div class="row scroll-x" data-sx="ln-' + esc(l.key) + '">' + l.items.map(it => dcard(it, true)).join('') + '</div></section>';
  });
  DISC.shownBy.discover = shownNow;
  return h + edamamNote(items.slice(0, 60));
}
// filters (Batch 2 corrective patch): what each idea's name or card says (lib/foryou.js filterIdeas). Kept while YumYum is
// open; not saved or synced.
function fyCtx(){
  const c = forYouCtx();
  c.mainOf = it => { const n = String(it.title || '').toLowerCase(); return TASTE_TERMS.filter(t => t[2] === 'p' && t[1].test(n)).map(t => t[0]); };
  return c;
}
const FY_MAIN = {beans:'Beans & lentils', eggs:'Eggs', steak:'Steak'};
function fyLabel(g, v){
  if (g === 'course') { const c = CATS.find(x => x[0] === v); return c ? c[1] : v; }
  if (g === 'time') return YFor.timeLabel(v);
  const w = g === 'method' ? YFor.methodLabel(v) : g === 'main' ? (FY_MAIN[v] || v) : v;
  return w.charAt(0).toUpperCase() + w.slice(1);
}
function fyFilterSheetHTML(){
  const sel = DISC.fsel, F = YFor.filterIdeas(dtOn() ? dtBySource(dtPool()) : feedItems('foryou'), sel, fyCtx());
  const groups = YFor.FGROUPS.map(x => {
    const g = x[0], on = sel[g] || [], c = F.counts[g];
    let vals = Array.from(new Set(Object.keys(c).concat(on)));
    vals = g === 'time' ? vals.sort() : vals.sort((a, b) => (c[b] || 0) - (c[a] || 0) || fyLabel(g, a).localeCompare(fyLabel(g, b)));
    const chips = vals.map(v => { const p = on.indexOf(v) >= 0; return '<button class="chip' + (p ? ' on' : '') + '" data-act="fyfpick" data-g="' + g + '" data-v="' + esc(v) + '" aria-pressed="' + p + '">' + (p ? icon('check') : '') + esc(fyLabel(g, v)) + ' <span class="fyn">' + (c[v] || 0) + '</span></button>'; }).join('');
    return '<p class="gsub" style="margin-top:14px">' + esc(x[1]) + '</p>' + (chips ? '<div class="chips" style="flex-wrap:wrap;padding-top:4px">' + chips + '</div>' : '<p class="hint">None of these ideas say.</p>');
  }).join('');
  return sheetHead('Filter ideas') + '<div class="sh-body"><p class="hint">Only what each idea\'s name or recipe card says. An idea that doesn\'t say isn\'t counted.</p>' + groups + '</div>'
    + '<div class="sh-foot"><button class="btn ghost" data-act="fyfclear"' + (F.active ? '' : ' disabled') + '>Clear</button><button class="btn primary" data-act="closesheet">Show ' + plural(F.items.length, 'idea') + '</button></div>';
}
function openFyFilter(){ openSheet(fyFilterSheetHTML(), {label:'Filter ideas'}); }
function fySet(g, v, on){
  const a = (DISC.fsel[g] || []).filter(x => x !== v); if (on) a.push(v);
  if (a.length) DISC.fsel[g] = a; else delete DISC.fsel[g];
  DISC.fshown = 24;
  const sh = $('#sheet .sheet'); if (sh && !$('#sheet').hidden && sh.querySelector('[data-act="fyfpick"]')) sh.innerHTML = fyFilterSheetHTML();
  if (dtOn()) refresh(); else redrawDiscover();
}
function fyClear(){ DISC.fsel = {}; DISC.fshown = 24; if (dtOn()) refresh(); const sh = $('#sheet .sheet'); if (sh && !$('#sheet').hidden && sh.querySelector('[data-act="fyfpick"]')) sh.innerHTML = fyFilterSheetHTML(); redrawDiscover(); }
const fmtAgo = t => { const m = Math.round((Date.now() - (t || 0)) / 60000); return m < 60 ? plural(Math.max(1, m), 'minute') + ' ago' : m < 1440 ? plural(Math.round(m / 60), 'hour') + ' ago' : new Date(t).toLocaleDateString('en-US', {month:'short', day:'numeric'}); };
// "Use what you have": nothing is searched until it's opened; then it's What can I cook's own search and 6-hour cache
function useWhatLaneHTML(){
  let b;
  if (!DISC.uw) b = '<button class="uwopen" data-act="uwopen">' + icon('pot') + '<span><b>See what you can make</b><small>From what\'s in your kitchen, using What can I cook</small></span>' + icon('back', 'flip') + '</button>';
  else if (COOK.loading && !COOK.items) b = '<div class="row scroll-x">' + skelCards(3) + '</div>';
  else if (COOK.error && !COOK.items) b = '<p class="readst bad">' + esc(COOK.error) + ' <button class="linkbtn sm" data-act="uwopen">Try again</button></p>';
  else { const m = webMatches('').slice(0, 8); b = m.length ? '<div class="row scroll-x" data-sx="ln-uw">' + m.map(kcardWeb).join('') + '</div>' : '<p class="dhint">Nothing yet that uses what you have. Add a few more foods in What can I cook.</p>'; }
  return '<section class="sec lane"><div class="sec-h"><h2>Use what you have</h2><button class="link" data-go="cook">Your kitchen</button></div>' + b + '</section>';
}
// Refresh on Home or Discover: what that screen shows now counts as seen once more, so the next ideas come up. No new
// searches unless the copy is over 3 hours old (then at most 6, as always).
function forYouRefresh(where){
  const shown = DISC.shownBy[where === 'home' ? 'home' : 'discover'] || [];
  shown.forEach(k => DISC.views.set(k, (DISC.views.get(k) || 0) + 1));
  const f = DISC.feeds.foryou || {};
  if (Date.now() - (f.t || 0) > 3 * 3600e3) loadFeed('foryou', true);
  redrawDiscover();
  if (where !== 'home') window.scrollTo(0, 0);
  toast(shown.length ? 'New picks. The ones you just saw go to the back.' : 'These are all the ideas for now.');
}
function moreLike(id, more){
  const it = DISC.byId.get(id); if (!it) return;
  learn(it, more ? 0.8 : -0.8);
  closeSheet(); redrawDiscover();
  toast(more ? 'You\'ll see more like that.' : 'You\'ll see less like that.', {label:'Undo', fn:() => { learn(it, more ? -0.8 : 0.8); redrawDiscover(); }});
}
function skipIdea(id){
  const it = DISC.byId.get(id); if (!it) return; const k = normUrl(it.url);
  DISC.skip.add(k); closeSheet(); redrawDiscover();
  toast('Skipped for now.', {label:'Undo', fn:() => { DISC.skip.delete(k); redrawDiscover(); }});
}
// leaving Home and Discover stops Just for You's searches that are still out
function stopForYou(r){ if (DISC.fyCtrl && (DISC.feeds.foryou || {}).loading && r.name !== 'home' && r.name !== 'discover') DISC.fyCtrl.abort(); }
