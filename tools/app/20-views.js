/* ---------- views ---------- */
const V = {};
// 3.0: the bar on top of the five main screens (Home, Recipes, Discover, List, Cook): Add, the Inbox, and Me. Tablets have
// these in the side rail, so there it's only the title.
function rootHead(title, sub, extra){
  const n = typeof inboxCount === 'function' ? inboxCount() : 0;
  return '<header class="topbar rootbar"><div class="wrap brandbar">' + LOGO + '<span class="wordmark">YumYum</span><span class="sp"></span>'
    + '<button class="hbtn add" data-act="add" aria-label="Save a recipe">' + icon('plus') + '</button>'
    + '<button class="hbtn" data-go="inbox" aria-label="Inbox' + (n ? ', ' + n + ' waiting' : '') + '">' + icon('inbox') + '<b class="tbadge" id="hbadge"' + (n ? '' : ' hidden') + '>' + (n > 99 ? '99+' : n) + '</b></button>'
    + '<button class="hbtn" data-go="me" aria-label="Me and settings">' + icon('user') + '</button></div></header>'
    + '<div class="wrap roothead"><div><h1 class="title">' + esc(title) + '</h1>' + (sub ? '<p class="ph-sub">' + esc(sub) + '</p>' : '') + '</div>' + (extra || '') + '</div>';
}
// Home (3.0) is the cookbook only: search, quick filters, collections, recently saved. Ideas are on Discover; Holidays &
// seasons, categories and cuisines are on Recipes.
let HOME_F = '_all';
const HOME_FS = [['_all', 'All', 'Recently saved'], ['_fav', 'Favorites', 'Favorites'], ['_try', 'Want to try', 'Want to try'], ['_quick', 'Quick meals', '30 minutes or less']];
function homeCard(r){
  return '<article class="card hc" data-open="' + esc(r.id) + '" tabindex="0" role="link" aria-label="' + esc(r.title || 'Untitled') + '">' + media(r)
    + '<button class="heart' + (r.fav ? ' on' : '') + '" data-fav="' + esc(r.id) + '" aria-pressed="' + (!!r.fav) + '" aria-label="' + (r.fav ? 'Remove from Favorites' : 'Add to Favorites') + '">' + icon(r.fav ? 'heartf' : 'heart') + '</button>'
    + '<div class="card-body"><h3>' + esc(r.title || 'Untitled') + '</h3><p class="meta">' + (r.time ? icon('clock') + esc(fmtTime(r.time)) : esc(srcLabel(r))) + '</p></div></article>';
}
// your own collections first, then your biggest cuisines and categories, each with a photo from it
function homeCollections(all){
  const mine = all.filter(r => !r.sample), out = customCols().map(c => ({id:c.id, name:c.name, items:colItems(c.id)})).filter(x => x.items.length);
  const auto = CUISINE_TILES.map(t => ({id:'cui:' + t[0], name:t[0], items:mine.filter(r => inCuisine(r, t[0]))}))
    .concat(CATS.map(c => ({id:'cat:' + c[0], name:c[1], items:mine.filter(r => catsOf(r).indexOf(c[0]) >= 0)}))).filter(x => x.items.length > 1).sort((a, b) => b.items.length - a.items.length);
  auto.forEach(x => { if (out.length < 8 && !out.some(y => y.name.toLowerCase() === x.name.toLowerCase())) out.push(x); });
  if (!out.length) return '';
  return '<section class="sec"><div class="sec-h"><h2>Collections</h2><button class="link" data-tab="yums">See all</button></div><div class="row scroll-x hcols" data-sx="hcols">'
    + out.slice(0, 8).map(x => { const s = sorted(x.items, 'new'), pic = s.find(r => photoSrc(r)); return '<button class="cuis" data-col="' + esc(x.id) + '" aria-label="' + esc(x.name) + ', ' + plural(x.items.length, 'Yum') + '">' + artHTML(artFor(s[0])) + (pic ? imgHTML(pic) : '') + '<span class="cuis-shade"></span><span class="cuis-t"><b>' + esc(x.name) + '</b></span></button>'; }).join('') + '</div></section>';
}
V.home = () => {
  const all = sorted(list(), 'new');
  const head = rootHead('Your Yums');
  const name = !(Store.settings.name || '').trim() && !Store.settings.nameSkip ? '<div class="namecard"><b>Welcome to YumYum!</b><span>What should we call you?</span><form id="nameform" class="namerow" autocomplete="off"><input class="inp" id="hname" maxlength="40" placeholder="Your first name" autocomplete="given-name" aria-label="Your first name"><button type="submit" class="btn primary sm">Save</button></form><button class="linkbtn sm" data-act="noname">Skip</button></div>' : '';
  if (!all.length) return head + '<div class="wrap">' + name + '<div class="empty">' + LOGO + '<h3>No Yums yet</h3><p>Tap the + button to save a recipe from TikTok, Instagram, YouTube, Pinterest, or any website.</p><button class="btn primary" data-act="add">' + icon('plus') + 'Save your first recipe</button>' + (canRead() ? '<button class="btn ghost" data-tab="discover">' + icon('compass') + 'Find new recipes</button>' : '') + '</div></div>';
  const f = HOME_FS.find(x => x[0] === HOME_F) || HOME_FS[0], items = f[0] === '_all' ? all : sorted(colItems(f[0]), 'new');
  return head + '<div class="wrap">' + name + continueCookHTML()
    + (installEvt ? '<div class="installcard"><div><b>Get the app</b><span>Home screen icon, plus save straight from TikTok\'s Share button.</span></div><button class="btn primary sm" data-act="install">Install</button></div>' : '')
    + '<div class="bigsearch"><button class="bs-main" data-go="search" data-focus="1">' + icon('search') + '<span>Search your Yums</span></button><button class="bs-ing" data-go="cook">' + icon('pot') + 'Ingredients</button></div>'
    + '<div class="chips scroll-x hf" data-sx="hf">' + HOME_FS.map(x => '<button class="chip' + (x === f ? ' on' : '') + '" data-act="homef" data-k="' + x[0] + '" aria-pressed="' + (x === f) + '">' + x[1] + '</button>').join('') + '</div>'
    + (f[0] === '_all' ? homeCollections(all) + homeBooks() : '')
    + '<section class="sec"><div class="sec-h"><h2>' + f[2] + '</h2>' + (items.length ? '<button class="link" data-col="' + f[0] + '">See all' + (items.length > 8 ? ' ' + items.length : '') + '</button>' : '') + '</div>'
    + (items.length ? '<div class="grid hgrid2">' + items.slice(0, 8).map(homeCard).join('') + '</div>' : '<div class="empty small"><h3>Nothing here yet</h3><p>' + (f[0] === '_fav' ? 'Tap the heart on a Yum to keep it here.' : f[0] === '_quick' ? 'Yums that take 30 minutes or less show up here.' : 'Yums you haven\'t made yet show up here.') + '</p></div>')
    + '</section></div>';
};
function themePanel(){
  let t = 'dark'; try { t = localStorage.getItem('yyt-theme') || 'dark'; } catch (e) {}
  return '<section class="panel"><h2>Appearance</h2><div class="seg2" role="radiogroup" aria-label="Appearance">' + [['dark', 'Dark'], ['light', 'Light'], ['auto', 'Match phone']].map(x => '<button role="radio" aria-checked="' + (t === x[0]) + '"' + (t === x[0] ? ' class="on"' : '') + ' data-act="theme" data-k="' + x[0] + '">' + x[1] + '</button>').join('') + '</div></section>';
}
function setTheme(t){
  try { localStorage.setItem('yyt-theme', t); } catch (e) {}
  if (t === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', t);
  themeBar(); refresh();
}
function themeBar(){ const m = $('meta[name="theme-color"]'); if (m) m.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(); }
// one card for holidays (the next one and its countdown), one for the season; each opens its tab of Holidays & seasons
function homeHolSec(all){
  const now = new Date(), next = HOLIDAYS.map(h => ({h:h, n:holNext(h, now)})).filter(x => x.n).sort((a, b) => a.n.start - b.n.start)[0], se = holSeason(now);
  let hl = 'Every holiday, by month';
  if (next) {
    const h = next.h, n = next.n, c = holCount(h, all), multi = +n.start !== +n.end;
    hl = (n.days === 0 ? (holDay(now) > holDay(n.start) ? h.name + ' is going on now' : h.name + ' is today') : n.days === 1 ? h.name + (multi ? ' starts' : ' is') + ' tomorrow' : h.name + ' in ' + n.days + ' days')
      + holAsk(h, n) + (c ? ' · ' + c + ' saved' : '');
  }
  const sc = holCount(se.season, all);
  return '<section class="sec"><div class="sec-h"><h2>Holidays &amp; seasons</h2></div><div class="hscards">'
    + '<button class="hsc hsc-hol" data-act="holhub" data-ht="holidays">' + icon('tree') + '<b>Holidays</b><span>' + esc(hl) + '</span></button>'
    + '<button class="hsc hsc-sea" data-act="holhub" data-ht="seasons">' + icon('snow') + '<b>Seasonal</b><span>' + esc(se.season.name + ' · through ' + fmtMD(se.until) + (sc ? ' · ' + sc + ' saved' : '')) + '</span></button></div></section>';
}
V.search = () => '<header class="topbar"><div class="wrap"><div class="pagehead"><button class="iconbtn" data-act="back" aria-label="Back">' + icon('back') + '</button><h1 class="title sm">Search</h1></div>'
  + '<div class="searchbox">' + icon('search') + '<input id="q" type="search" enterkeyhint="search" placeholder="Name, ingredient, tag, or @creator" autocomplete="off" aria-label="Search your Yums"><button class="clear" data-act="qclear" aria-label="Clear search" hidden>' + icon('x') + '</button></div>'
  + (canRead() ? '<div class="seg2" role="tablist" aria-label="Where to search"><button role="tab" aria-selected="true" class="on" id="smine">My Yums</button><button role="tab" aria-selected="false" data-act="snew">New ideas</button></div>' : '')
  + '<div class="chips scroll-x" id="schips"></div></div></header>'
  + '<div class="wrap"><div class="resbar"><span id="rescount"></span><button class="sortbtn" data-act="sort">' + icon('sort') + '<span id="sortlbl"></span></button></div><div class="rowgrid" id="results"></div></div>';
V.yums = () => {
  const all = list();
  const smart = Object.keys(SMART).map(id => { const s = SMART[id]; const n = colItems(id).length; return '<button class="chip smart" data-col="' + id + '" aria-label="' + s.name + ', ' + plural(n, 'Yum') + '">' + icon(s.ic) + s.name + ' <span class="cn">' + n + '</span></button>'; }).join(''), recent = sorted(all, 'new').slice(0, 6);
  const cols = customCols();
  const made = all.filter(r => r.madeCount > 0).length;
  return rootHead('Yums', plural(all.length, 'Yum') + (made ? ' · ' + made + ' made' : ''))
    + '<div class="wrap">' + bookSeg('yums') + inboxSecHTML() + dupPairsHTML()
    + (all.length ? '<button class="searchpill" data-go="search" data-focus="1">' + icon('search') + '<span>Search your ' + plural(all.length, 'Yum') + '</span></button>' : '')
    + '<div class="chips scroll-x smartrow" data-sx="smart">' + smart + '</div>'
    + (recent.length ? '<section class="sec ylist"><div class="sec-h"><h2>Newest</h2><button class="link" data-col="_all">See all ' + all.length + '</button></div><div class="rowgrid">' + recent.map(r => card(r)).join('') + '</div></section>' : '')
    + '<section class="sec"><div class="sec-h"><h2>Categories</h2></div>' + yumsCatsHTML(all) + '</section>'
    + yumsCuisinesHTML(all)
    + homeHolSec(all.filter(r => !r.sample))
    + '<section class="sec"><div class="sec-h"><h2>My collections</h2><span class="muted">' + cols.length + '</span></div><div class="colgrid">' + cols.map(colTile).join('') + newColTile() + '</div></section></div>';
};
// your saved recipes by kind of dish; the ones with recipes first
function yumsCatsHTML(all){
  const tiles = CATS.map(c => ({c:c, items:all.filter(r => catsOf(r).indexOf(c[0]) >= 0)}));
  const none = all.filter(r => !catsOf(r).length);
  const tile = x => { const pic = sorted(x.items, 'new').find(r => photoSrc(r));
    return '<button class="cuis' + (x.items.length ? '' : ' none') + '" data-col="cat:' + x.c[0] + '" aria-label="' + esc(x.c[1]) + ', ' + plural(x.items.length, 'Yum') + '">'
      + artHTML({a:x.c[3], b:x.c[4], g:x.c[2]}) + (pic ? imgHTML(pic) : '')
      + '<span class="cuis-shade"></span><span class="cuis-t"><b>' + esc(x.c[1]) + '</b><small>' + (x.items.length ? plural(x.items.length, 'Yum') : 'Nothing yet') + '</small></span></button>'; };
  return '<div class="catgrid">' + tiles.filter(x => x.items.length).concat(tiles.filter(x => !x.items.length)).map(tile).join('') + '</div>'
    + (none.length ? '<button class="addrow sortrow" data-col="cat:_none">' + icon('sliders') + '<span><b>' + plural(none.length, 'Yum') + ' not sorted yet</b><small>Pick a category for them so they show up above</small></span></button>' : '');
}
// cuisines you have recipes for
function yumsCuisinesHTML(all){
  const names = CUISINE_TILES.map(t => t[0]);
  all.forEach(r => { const c = (r.cuisine || '').trim(); if (c && !names.some(n => inCuisine(r, n)) && names.indexOf(c) < 0) names.push(c); });
  const got = names.map(n => ({n:n, k:all.filter(r => inCuisine(r, n)).length})).filter(x => x.k).sort((a, b) => b.k - a.k);
  if (!got.length) return '';
  return '<section class="sec"><div class="sec-h"><h2>Cuisines</h2></div><div class="wrapchips">'
    + got.map(x => '<button class="chip" data-col="cui:' + esc(x.n) + '">' + esc(x.n) + ' <span class="cn">' + x.k + '</span></button>').join('') + '</div></section>';
}
const COL_SORTS = [['new', 'Newest'], ['az', 'A to Z'], ['rating', 'Top rated'], ['made', 'Most made'], ['quick', 'Quickest']];
V.col = (rt) => {
  const info = colInfo(rt.id);
  if (!info) return missingHTML('That collection was deleted.');
  const all = colItems(rt.id); const sort = rt.sort || 'new';
  const items = sorted(all, sort);
  const inner = '<div class="ph-t"><h1 class="title sm">' + esc(info.name) + '</h1><p class="ph-sub">' + plural(items.length, 'Yum') + '</p></div>'
    + (info.auto ? '' : '<button class="iconbtn" data-act="colmore" data-id="' + esc(rt.id) + '" aria-label="Collection options">' + icon('more') + '</button>');
  let top = '';
  if (items.length > 1) top += '<div class="chips scroll-x" data-sx="csort">' + COL_SORTS.map(x => '<button class="chip' + (sort === x[0] ? ' on' : '') + '" data-csort="' + x[0] + '" aria-pressed="' + (sort === x[0]) + '">' + x[1] + '</button>').join('') + '</div>';
  if (rt.id === 'cat:_none') top += '<p class="dhint">These didn\'t fit a category on their own. Open one and tap <b>Category</b> to pick where it goes.</p>';
  if (info.key) top += '<button class="kitcard" data-catgo="' + info.key + '"><span class="kc-ic">' + icon('globe') + '</span><span class="kc-t"><b>Find new ' + esc(info.name.toLowerCase()) + '</b><small>Ideas from the recipe sites, and what you can make with your kitchen</small></span>' + icon('back', 'flip') + '</button>';
  const empty = '<div class="empty small"><h3>Nothing here yet</h3><p>' + (info.kind === 'cat' ? 'Save a recipe like this and it shows up here on its own. You can also pick the category on any Yum.' : info.auto ? 'Yums will show up here as you save and cook them.' : 'Open any Yum and tap Collections to add it here.') + '</p></div>';
  return backBar(inner) + '<div class="wrap">' + top + (items.length ? '<div class="grid" style="padding-top:12px">' + items.map(r => card(r)).join('') + '</div>' : empty) + '</div>';
};
const CHECKS = {};
function stat(v, l){ return '<div class="stat"><b>' + esc(v) + '</b><span>' + l + '</span></div>'; }
V.recipe = (rt) => {
  const r = Store.recipes.get(rt.id);
  if (!r) return missingHTML("This recipe isn't here anymore.");
  const p = (r.platform === 'none' && r.shot && PLAT[r.shot.app]) ? PLAT[r.shot.app] : plat(r); const src = srcLabel(r);
  const ing = r.ingredients || [], steps = r.steps || [], tips = r.srcNotes || [], nut = r.nutrition || [], tags = r.tags || [];
  const nIng = countItems(ing), nSteps = countItems(steps);
  const cols = (r.collections || []).map(id => Store.cols.get(id)).filter(Boolean);
  const checked = CHECKS[r.id] || {};
  const stars = [1, 2, 3, 4, 5].map(n => '<button class="star' + ((r.rating || 0) >= n ? ' on' : '') + '" data-rate="' + n + '" aria-label="Rate ' + n + ' out of 5">' + icon('star') + '</button>').join('');
  const cta = ctaParts(r);
  const site = r.siteName || (r.platform === 'web' ? hostOf(r.url) : '');
  const byline = [r.author ? 'By ' + r.author.replace(/^by\s+/i, '') : '', r.platform === 'web' && site && site !== src ? site : ''].filter(Boolean).join(' · ');
  const reading = READING.has(r.id);
  const wantsMore = !!r.url && r.platform !== 'none' && !r.sample && !r.igLocked && canRead() && !r.importedAt && (!nIng || !nSteps || !hasOwnPhoto(r));
  const times = [r.prepTime ? 'Prep ' + fmtTime(r.prepTime) : '', r.cookTime ? 'Cook ' + fmtTime(r.cookTime) : '', yieldSays(r.yieldText)].filter(Boolean).join(' · ');
  const orig = origLink(r);
  // 3.0: a bar with back, video, timers, favorite and more; a compact photo; name, time, servings and source; then the
  // tabs. Ingredients, Directions and Cookware stay on one page (the tabs jump and follow along), so nothing is hidden.
  // 3.1: with room for it (roomCols), ingredients stay on the left and the rest is on the right behind three tabs: 'up'
  // (photo and name across the top) or 'side' (photo and name over the ingredients). The parts and their order are the same.
  const two = nIng ? roomCols(r.id) : '';
  let h = '<header class="topbar rbar' + (two ? ' r2bar' : '') + '"><div class="wrap brandbar"><button class="hbtn" data-act="back" aria-label="Back">' + icon('back') + '</button><span class="sp"></span>'
    + (r.igLocked && r.platform === 'instagram' ? '<a class="hbtn circ" href="' + esc(igAppUrl(r.url)) + '"' + igTarget() + ' aria-label="Watch it in Instagram">' + icon('play') + '</a>'
      : vidOf(r) ? '<button class="hbtn circ' + (VP && VP.id === r.id ? ' on' : '') + '" data-act="vplay" data-id="' + esc(r.id) + '" aria-pressed="' + !!(VP && VP.id === r.id) + '" aria-label="' + (VP && VP.id === r.id ? 'Close the video' : 'Play the video') + '">' + icon('play') + '</button>' : '')
    + '<button class="hbtn circ" data-act="timers" aria-label="Timers">' + icon('timer') + '</button>'
    + '<button class="hbtn circ' + (r.fav ? ' on' : '') + '" data-fav="' + esc(r.id) + '" aria-pressed="' + (!!r.fav) + '" aria-label="' + (r.fav ? 'Remove from Favorites' : 'Add to Favorites') + '">' + icon(r.fav ? 'heartf' : 'heart') + '</button>'
    + '<button class="hbtn circ" data-act="more" data-id="' + esc(r.id) + '" aria-label="More options">' + icon('more') + '</button></div></header>';
  const head = '<div class="rhead"><div class="hero">' + media(r, 'hero-media') + '</div><div class="rh-t">'
    + '<h1 class="dtitle">' + esc(r.title || 'Untitled') + '</h1>'
    + '<div class="rinfo"><p class="rmeta">' + [r.time ? icon('clock') + esc(fmtTime(r.time)) : '', r.servings ? icon('user') + esc(/^\d+$/.test(String(r.servings)) ? plural(+r.servings, 'serving') : r.servings) : ''].filter(Boolean).map(x => '<span>' + x + '</span>').join('') + '</p>'
    + '<div class="eyebrow"><span class="pchip">' + icon(p.ic) + esc(p.name) + '</span>' + (src && src !== p.name ? '<span class="src">' + esc(src) + '</span>' : '') + (byline ? '<span class="src">' + esc(byline) + '</span>' : '')
    + (orig || r.notes ? '<div class="rlinks">' + (orig ? '<a class="rlink" href="' + esc(orig.href) + '"' + orig.attrs + '>' + esc(orig.a + ' ' + orig.b) + icon('ext') + '</a>' : '') + (orig && orig.noLink ? '<button class="rlink" data-act="edit" data-id="' + esc(r.id) + '" aria-label="Add the post’s link">' + icon('link') + 'Add its link</button>' : '') + (r.notes ? '<button class="rlink" data-jump="sec-notes">' + icon('edit') + 'My notes</button>' : '') + '</div>' : '') + '</div></div>'
    + (times ? '<p class="subtimes">' + esc(times) + '</p>' : '')
    + bookLineHTML(r) + '</div></div>';
  // what has to be seen first: above both columns, or under the name
  let top = (r.sample ? '<p class="exnote">This is an example so you can see how things work. Its link opens a search page. You can remove all the examples in Me.</p>' : '')
    + recipeReviewHTML(r);
  if (wantsMore) {
    const vid = isVideo(r);
    top += '<div class="getcard"><div><b>' + (vid ? 'Get the recipe from the video' : 'Get the full recipe') + '</b><span>'
      + (vid ? 'Pulls in the cover photo and the whole caption, including any recipe written in it or linked from it.' : 'Pulls in the photo, ingredients, directions, and notes from ' + esc(site || 'the site') + '.')
      + '</span></div><button class="btn primary sm" data-act="getdetails" data-id="' + esc(r.id) + '"' + (reading ? ' disabled' : '') + '>' + (reading ? '<span class="spin sm"></span>Reading' : 'Get it') + '</button></div>';
    if (CP_FAIL.has(r.id) && !reading) top += copyCardHTML('recipe', r.id);
  }
  if (top) top = '<div class="rtop">' + top + '</div>';
  h += '<div class="wrap dbody' + (two ? ' r2 r2' + two : '') + '" data-cols="' + two + '">' + (two === 'side' ? top : '') + '<div class="rside"' + (two === 'side' ? ' data-sy="rl"' : '') + '>' + head + (two === 'side' ? '' : top);
  const KH = toolsFor(r), GE = gearFor(r);
  h += '<!--rtabs-->';
  // ingredients
  const SW = nIng ? ingSwaps(ing) : [];
  if (nIng) h += '<div class="block" id="sec-ing"' + (two === 'up' ? ' data-sy="rl"' : '') + '><h2>Ingredients <span class="muted">' + nIng + '</span></h2>' + svHTML(r) + aiNoteHTML(r) + (hasKitchen() ? khaveRow(r, kitchenMatch(r), SW) : '') + '<ul class="ing">'
    + ingRowsHTML(r, checked, SW) + '</ul>'
    + onListHTML(r)
    + (r.captionCut ? cutNote(r) : '') + '</div>';
  else if (!wantsMore) h += '<div class="block" id="sec-ing"><h2>Ingredients</h2><button class="addrow" data-act="edit" data-id="' + esc(r.id) + '">' + icon('plus') + 'Add the ingredients, or paste the recipe text</button></div>';
  h += '</div><div class="rmain"><!--rseg-->';
  const pane = (two && rt.rp) || 'steps', paneTag = k => '<div class="rpane" data-pane="' + k + '"' + (two ? ' role="tabpanel" aria-labelledby="rp-' + k + '"' + (k === pane ? '' : ' hidden') : '') + '>';
  h += paneTag('steps');
  // directions
  if (nSteps) {
    let n = 0;
    const sf = r.stepsFrom;
    h += '<div class="block" id="sec-steps"><h2>Directions <span class="muted">' + nSteps + ' steps</span></h2>'
      + (!nIng ? aiNoteHTML(r) : '')
      + (sf ? '<div class="fromnote"><span>These steps are from a similar recipe, <a href="' + esc(sf.url) + '" target="_blank" rel="noopener noreferrer">' + esc(sf.title) + '</a>' + (sf.sourceName ? ' on ' + esc(sf.sourceName) : '') + ', not ' + (isVideo(r) ? 'this video' : 'the original') + '.</span><button class="linkbtn sm" data-act="unsimilar" data-id="' + esc(r.id) + '">Take them out</button></div>' : '')
      + stepTipsHTML(r, -1, 'page')
      + '<ol class="steps">'
      + steps.map((x, i) => { if (isHead(x)) return '<li class="shead">' + esc(x.slice(3)) + '</li>'; const k = ++n;
        const tt = stepTimes(x).map(o => '<button class="tchip" data-tstart="' + o.ms + '" data-tname="Step ' + k + '" data-tsub="' + esc(r.title || '') + '" data-trid="' + esc(r.id) + '" aria-label="Start a ' + esc(o.label) + ' timer">' + icon('timer') + esc(o.label) + '</button>').join('');
        return '<li class="step' + (checked['s' + i] ? ' done' : '') + '" data-step="' + i + '"><span class="num">' + k + '</span><div class="stxt"><p>' + stepHTML(r, x) + '</p>' + (tt ? '<div class="tchips">' + tt + '</div>' : '') + stepTipsHTML(r, i, 'page') + '</div></li>'; }).join('')
      + '</ol>' + (stepMarks(r) ? '<p class="hint qnote"><span class="aswr">as written</span><span>YumYum can\'t tell what these amounts in the steps are for, so they aren\'t changed. Check them against the ingredients.</span></p>' : '') + '<p class="hint" style="margin-top:8px">Tap a step to check it off' + (steps.some(x => !isHead(x) && stepTimes(x).length) ? ', or tap a time to start a timer.' : '.') + '</p>'
      + '<button class="btn ghost printrow" data-act="print" data-id="' + esc(r.id) + '">' + icon('print') + '<span>Print recipe</span></button></div>';
  } else {
    if (r.caption && !nIng) h += '<div class="block"' + (wantsMore ? ' id="sec-steps"' : '') + '><h2>From the ' + (isVideo(r) ? 'video' : 'post') + '\'s caption</h2><p class="caption">' + esc(r.caption) + '</p>' + (r.captionCut ? cutNote(r) : '') + '</div>';
    if (!wantsMore) {
      h += noStepsHTML(r, nIng);
      // look for a similar recipe on its own the first time (once per visit if it fails)
      if ((r.url || (r.aiFill && r.aiFill.src === 'image')) && !r.sample && !r.similar && canRead() && !SIM.busy.has(r.id) && !SIM.tried.has(r.id)) setTimeout(() => findSimilar(r.id), 0);
    }
  }
  // website recipes saved before the reader looked for videos in the article: check once, quietly
  if (!wantsMore && !reading && needsVideoCheck(r)) setTimeout(() => videoCheck(r.id), 0);
  if (r.book && noPhoto(r) && !picTried()[r.id]) setTimeout(() => bookPicLate(r.id), 1500);
  if (r.caption && (nIng || nSteps)) h += '<details class="block capbox"><summary>Full caption<span class="more">Show</span><span class="less">Hide</span></summary><p class="caption">' + esc(r.caption) + '</p></details>';
  if (r.speech && nSteps) h += '<details class="block capbox"><summary>What they said in the video<span class="more">Show</span><span class="less">Hide</span></summary><p class="caption">' + esc(r.speech) + '</p></details>';
  if (r.recipeUrl && r.platform !== 'web') h += '<div class="block"><a class="addrow" href="' + esc(r.recipeUrl.replace(/#.*$/, '') + (r.anchor ? '#' + encodeURIComponent(r.anchor) : '')) + '" target="_blank" rel="noopener noreferrer">' + icon('ext') + 'Full recipe on ' + esc(hostOf(r.recipeUrl)) + '</a></div>';
  h += '</div>' + paneTag('equip');
  const at2 = h.length;
  h += cookwareHTML(KH, GE, checked);
  if (tips.length) h += '<div class="block" id="sec-tips"><h2>Notes, tips &amp; substitutions</h2><ul class="tips">' + tips.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>';
  if (nut.length) h += '<div class="block" id="sec-nut"><h2>Nutrition</h2><div class="nut">' + nut.map(x => '<div><b>' + esc(x.value) + '</b><span>' + esc(x.label) + '</span></div>').join('') + '</div><p class="hint nutnote">Per serving, as listed by the recipe.</p></div>';
  const hasEquip = h.length > at2;
  h += '</div>' + paneTag('notes');
  h += r.notes
    ? '<div class="block" id="sec-notes"><h2>My notes</h2><p class="notes">' + esc(r.notes) + '</p></div>'
    : '<div class="block"><h2>My notes</h2><button class="addrow" data-act="edit" data-id="' + esc(r.id) + '">' + icon('edit') + 'Add a note: swaps, tweaks, who liked it</button></div>';
  h += '<div class="block" id="sec-about"><h2>About this recipe</h2>' + (r.description ? '<p class="desc" data-act="desc">' + esc(r.description) + '</p>' : '')
    + '<div class="rate"><span class="lbl2">Your rating</span><div class="stars">' + stars + '</div></div>'
    + '<div class="duo"><button class="btn made" data-act="made">' + icon('pot') + (r.madeCount ? 'Made it again · ' + r.madeCount : 'I made this') + '</button><button class="btn ghost" data-act="addto" data-id="' + esc(r.id) + '">' + icon('folder') + 'Collections</button></div>' + catLineHTML(r) + '</div>';
  if (cols.length) h += '<div class="block"><h2>In collections</h2><div class="wrapchips">' + cols.map(c => '<button class="chip" data-col="' + esc(c.id) + '">' + icon('folder') + esc(c.name) + '</button>').join('') + '</div></div>';
  if (tags.length) h += '<div class="block"><h2>Tags</h2><div class="wrapchips">' + tags.map(t => '<button class="chip" data-tagq="' + esc(t) + '">#' + esc(t) + '</button>').join('') + '</div></div>';
  h += '<p class="saved">Saved ' + fmtDate(r.createdAt) + (r.lastMade ? ' · Last made ' + fmtDate(r.lastMade) : '') + (r.cuisine ? ' · ' + esc(r.cuisine) : '') + (site && r.platform === 'web' ? ' · Recipe from ' + esc(site) : '') + '</p></div></div></div>';
  // the tabs, for the parts this recipe has
  const tabs = [['sec-ing', 'Ingredients'], ['sec-steps', 'Directions'], ['sec-equip', 'Cookware']].filter(x => h.indexOf('id="' + x[0] + '"') >= 0);
  h = h.replace('<!--rtabs-->', () => !two && tabs.length > 1 ? '<nav class="rtabs" aria-label="Parts of the recipe">' + tabs.map((x, i) => '<button class="chip' + (i ? '' : ' on') + '" data-jump="' + x[0] + '">' + x[1] + '</button>').join('') + '</nav>' : '');
  const segs = [['steps', 'Directions'], hasEquip ? ['equip', 'Cookware &amp; tips'] : null, ['notes', 'Notes']].filter(Boolean);
  h = h.replace('<!--rseg-->', () => two ? '<div class="rsegw"><div class="seg2 rseg" role="tablist" aria-label="Parts of the recipe">' + segs.map(x => '<button role="tab" id="rp-' + x[0] + '" aria-selected="' + (x[0] === pane) + '"' + (x[0] === pane ? ' class="on"' : '') + ' data-act="rpane" data-k="' + x[0] + '">' + x[1] + (x[0] === 'notes' && r.notes ? '<i class="rdot" aria-hidden="true"></i><span class="vh">, you have notes</span>' : '') + '</button>').join('') + '</div></div>' : '');
  // always in reach: Add to list, and Start cooking (or the original, when there are no steps to cook from)
  const main = nSteps ? '<button class="btn primary startcook" data-act="cookstart" data-id="' + esc(r.id) + '">' + icon('pot') + (cookState() && cookState().id === r.id ? 'Continue cooking' : 'Start cooking') + '</button>'
    : orig ? '<a class="btn primary" href="' + esc(orig.href) + '"' + orig.attrs + '><span class="cta-t"><small>' + esc(orig.a) + '</small><b>' + esc(orig.b) + '</b></span>' + icon('ext') + '</a>'
    : '<button class="btn primary" data-act="edit" data-id="' + esc(r.id) + '">' + icon('edit') + 'Add the directions</button>';
  return h + '<div class="cta-bar"><div class="cta-in">' + (nIng ? '<button class="btn ghost tolist" data-act="tolist" data-id="' + esc(r.id) + '">' + icon('listck') + 'Add to list</button>' : '') + main + '</div></div>';
};
// where the recipe came from: {href, attrs, a, b} ("Watch on" "TikTok"), or null for your own recipe
function origLink(r){
  const blank = ' target="_blank" rel="noopener noreferrer"', cta = ctaParts(r);
  if (r.url && r.platform === 'instagram') return {href:igAppUrl(jumpUrl(r)), attrs:igTarget(), a:cta[0], b:cta[1]};
  if (r.url) return {href:jumpUrl(r), attrs:blank, a:cta[0], b:cta[1]};
  const home = r.shot && r.shot.creator && profileUrl(r.shot);
  return home ? {href:r.shot.app === 'instagram' ? igAppUrl(home) : home, attrs:r.shot.app === 'instagram' ? igTarget() : blank, a:'See ' + r.shot.creator + ' on', b:PLAT[r.shot.app].name, noLink:true} : null;
}
// the tab for the part you're reading is lit
function recipeTabsNow(){
  const b = $$('.rtabs [data-jump]'); if (!b.length) return;
  const y = ($('.rtabs').getBoundingClientRect().bottom || 0) + 40; let on = b[0];
  b.forEach(x => { const el = document.getElementById(x.dataset.jump); if (el && el.getBoundingClientRect().top <= y) on = x; });
  if (innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2 && window.scrollY > 0 && document.getElementById(b[b.length - 1].dataset.jump).getBoundingClientRect().top < innerHeight) on = b[b.length - 1];
  b.forEach(x => { x.classList.toggle('on', x === on); if (x === on) x.setAttribute('aria-current', 'true'); else x.removeAttribute('aria-current'); });
}
window.addEventListener('scroll', e => { if (cur().name !== 'recipe') return; if (e.target === document) recipeTabsNow(); else if (!(e.target.matches && e.target.matches('[data-sy]'))) return; recipePlace(); }, {passive:true, capture:true}); // the page, or the ingredients beside the directions
// two columns: show one of the parts on the right, from its start
function recipePane(k, keep){
  const d = $('.dbody.r2'); if (!d || !$('[data-pane="' + k + '"]', d)) return false;
  cur().rp = k;
  $$('.rpane', d).forEach(x => { x.hidden = x.dataset.pane !== k; });
  $$('.rseg [role="tab"]', d).forEach(x => { const on = x.dataset.k === k; x.classList.toggle('on', on); x.setAttribute('aria-selected', on); });
  if (!keep) { const m = $('.rmain', d).getBoundingClientRect().top, t = barBottom(); if (m < t) window.scrollTo(0, window.scrollY + m - t - 8); }
  recipePlace(true); return true;
}
const barBottom = () => { const b = $('.rbar'); return b ? b.getBoundingClientRect().bottom : 0; };
const placeTop = () => { const t = $('.rtabs,.rsegw') || $('.rbar'); return t ? (parseFloat(getComputedStyle(t).top) || 0) + t.offsetHeight + 4 : 0; }; // under the bar and the tabs once they're at the top: from their styles, because they let go while a sheet or the timers are open
// Where you are on a recipe, so turning the tablet keeps it. In two columns the directions and the ingredients scroll by
// themselves, so each has a place of its own (dir, ing); in one column there's one (one), and those two are kept for turning
// back. A place is what's at the top, never how far it's scrolled: the layouts aren't the same length. It's read again only when
// something has moved, so a place that one layout can't reach (the end of the list) is still right after turning back.
let RPL = {}, RHOLD = false; // the places, and hands off while the screen is turning
const RTOP = {top:true}, ingRows = () => $$('#sec-ing .ing li');
function placeAt(els, y){
  const el = els.find(e => { const b = e.getBoundingClientRect(); return b.height && b.bottom > y + 1; }) || els.filter(e => e.offsetHeight).pop(); if (!el) return null;
  const b = el.getBoundingClientRect(), d = y - b.top; // above the edge: a share of it, as rows change height; below it: pixels
  return {li:ingRows().indexOf(el), css:el.id ? '#' + el.id : '.step[data-step="' + el.dataset.step + '"]', up:d > 0 ? d / b.height : 0, off:d < 0 ? -d : 0};
}
const placeEl = a => a.li >= 0 ? ingRows()[a.li] : $(a.css), placeBy = (a, el, y) => { const b = el.getBoundingClientRect(); return b.top - y + a.up * b.height - a.off; }; // how far to scroll
const placeBegun = a => !!a && !a.top && !(a.off && (a.li === 0 || a.css === '.step[data-step="0"]')); // past its start
function placeKept(d){ const L = $('[data-sy]', d); Object.assign(RPL, {cols:d.dataset.cols, wy:window.scrollY, wh:document.documentElement.scrollHeight, ly:L ? L.scrollTop : 0, lh:L ? L.scrollHeight : 0}); }
function recipePlace(tab){
  if (RHOLD) return; const d = $('.dbody'); if (!d) return;
  const L = $('[data-sy]', d), fresh = RPL.cols !== d.dataset.cols, moved = (a, b) => a == null || Math.abs(a - b) > 1;
  const w = fresh || tab || moved(RPL.wy, window.scrollY) || RPL.wh !== document.documentElement.scrollHeight, top = window.scrollY < 24;
  if (L) {
    if (w) RPL.dir = top ? RTOP : placeAt($$('.rmain .step,.rmain .block[id]:not(#sec-steps)', d), placeTop()) || RPL.dir;
    if (fresh || moved(RPL.ly, L.scrollTop) || RPL.lh !== L.scrollHeight) RPL.ing = L.scrollTop < 24 ? RTOP : placeAt(ingRows(), L.getBoundingClientRect().top) || RPL.ing;
  } else if (w) { RPL.one = top ? RTOP : placeAt($$('#sec-ing .ing li,.step,.block[id]:not(#sec-ing):not(#sec-steps)', d), placeTop()) || RPL.one; RPL.auto = false; }
  placeKept(d);
}
function recipePlaceBack(){
  const d = $('.dbody'); if (!d) return; const L = $('[data-sy]', d), o = RPL.one, hold = RHOLD; RHOLD = true;
  const win = a => { const el = !a.top && placeEl(a); if (!el) { if (a.top) window.scrollTo(0, 0); return; } const pn = el.closest('.rpane'); if (pn && pn.hidden) recipePane(pn.dataset.pane, true); window.scrollBy(0, placeBy(a, el, placeTop())); };
  if (L) {
    if (o && !RPL.auto) { if (o.top) RPL.dir = RPL.ing = RTOP; else if (o.li >= 0) RPL.ing = o; else RPL.dir = o; } // moved while it was one column
    RPL.one = null; win(RPL.dir || RTOP);
    const a = RPL.ing || RTOP, el = !a.top && placeEl(a); if (a.top) L.scrollTop = 0; else if (el) L.scrollTop += placeBy(a, el, L.getBoundingClientRect().top);
  } else {
    if (!o) { RPL.one = [RPL.dir, RPL.ing].find(placeBegun) || RTOP; RPL.auto = true; } // the directions if they were scrolled, else the ingredients
    win(RPL.one);
  }
  RHOLD = hold; placeKept(d);
}
const ME_PARTS = [['look', 'Appearance'], ['sync', 'Your data'], ['cook', 'Your cooking'], ['app', 'Sharing']];
V.me = () => {
  const all = list();
  const vids = all.filter(isVideo).length;
  const cooked = all.reduce((s, r) => s + (r.madeCount || 0), 0);
  const hasEx = all.some(r => r.sample) || Array.from(Store.cols.values()).some(c => c.sample);
  const nm = Store.settings.name || '';
  const canBackup = !!Store.downloads || window.top === window;
  const mode = Store.mode === 'cloud'
    ? ['Your Yums are synced', 'Your Yums and photos are stored with this app in your claude.ai account, so they show up on your phone and your computer.']
    : Store.mode === 'local'
      ? (onPhone() ? ['Saved on this phone', 'Your Yums and photos are stored right on this phone and work without internet. ' + (CLOUD.on ? 'Sync & backup keeps a copy in your private storage too, and the same Yums on your other devices.' : 'Turn on Sync & backup (or download a backup now and then) so nothing gets lost if the phone does.')] : ['Saved on this device only', 'Your Yums live in this browser. Download a backup now and then so nothing gets lost.'])
      : ['Connecting', 'Loading your Yums.'];
  const mini = (n, l) => '<div><b>' + n + '</b><span>' + l + '</span></div>';
  return backBar('<div class="ph-t"><h1 class="title sm">Me</h1><p class="ph-sub">Settings, sync and backup</p></div>') + '<div class="wrap">'
    + '<div class="profile"><div class="avatar" aria-hidden="true">' + esc((nm.trim().charAt(0) || 'Y').toUpperCase()) + '</div><div class="field"><label class="lbl" for="myname">Your name</label><input class="inp" id="myname" maxlength="40" value="' + esc(nm) + '" autocomplete="given-name"></div></div>'
    + '<div class="statrow">' + mini(all.length, 'Yums') + mini(Store.cols.size, 'Collections') + mini(vids, 'Videos') + mini(cooked, 'Times cooked') + '</div>'
    + (installEvt ? '<section class="panel"><h2>Put it on your home screen</h2><p>Installs YumYum as an app with its own icon. It also shows up when you tap Share in TikTok, Instagram, YouTube, or Chrome.</p><div class="acts"><button class="btn primary" data-act="install">' + icon('download') + 'Install app</button></div></section>' : '')
    + '<nav class="mejump scroll-x" aria-label="Parts of this page">' + ME_PARTS.map(x => '<button class="chip" data-act="mejump" data-k="' + x[0] + '">' + x[1] + '</button>').join('') + '</nav>'
    + '<h2 class="megroup" id="me-look">Appearance</h2>' + themePanel()
    + '<h2 class="megroup" id="me-sync">Your data</h2>' + cloudPanel()
    + '<section class="panel"><h2>Backup file</h2><p>One file with every Yum, collection, and photo. Keep a copy somewhere safe, like Google Drive or iCloud.</p><div class="acts">'
    + (canBackup ? '<button class="btn primary" data-act="export">' + icon('download') + 'Download backup</button>' : '')
    + '<label class="btn ghost" for="restore">' + icon('upload') + 'Restore a backup</label><input type="file" id="restore" class="vh" accept=".json,application/json"></div>'
    + (canBackup ? '' : '<p class="hint">Downloading a backup is not available in this view yet.</p>') + '</section>'
    + '<h2 class="megroup" id="me-cook">Your cooking</h2>' + kitchenPanel() + tastePanel()
    + '<h2 class="megroup" id="me-app">Sharing</h2>' + geminiPanel() + sharePanel()
    + (hasEx ? '<section class="panel"><h2>Examples</h2><p>The recipes marked Example are here so you can see how things work. Remove them when you\'re ready to start fresh. Your own Yums stay put.</p><div class="acts"><button class="btn ghost" data-act="rmexamples">' + icon('trash') + 'Remove examples</button></div></section>' : '')
    + '<section class="panel"><h2>' + mode[0] + '</h2><p>' + mode[1] + '</p></section>'
    + '<p class="ver">YumYum · version ' + APP_VER + (PREVIEW ? ' (preview)' : '') + '</p></div>';
};
function missingHTML(msg){ return backBar('') + '<div class="wrap"><div class="empty"><h3>' + esc(msg) + '</h3><button class="btn primary" data-tab="home">Go to Home</button></div></div>'; }

/* ---------- room on the screen (3.1): one or two columns on a recipe, and the keyboard ---------- */
// Two columns go by the room that's left, not by the device: 640 px wide after the side menu, and 500 px tall. Smaller than
// that, or larger text that doesn't fit, is one column. Since 3.1 Android's keyboard makes the page shorter instead of
// covering it (interactive-widget in tools/build.py), so the height used here is the one from before the keyboard opened.
const RAIL_AT = 720; // the side menu, as in 01-styles.css
const ROOM = {w:0, h:0, kb:false, t:0};
const NOFIT = new Map(); // recipe id -> the widths its two columns didn't fit in
function typingNow(){ const e = document.activeElement; return !!e && (e.tagName === 'TEXTAREA' || e.isContentEditable || (e.tagName === 'INPUT' && !/^(?:button|checkbox|radio|range|submit|reset|file|color|image)$/.test(e.type))); }
function roomNow(){
  const w = window.innerWidth, h = window.innerHeight, ty = typingNow();
  if (w !== ROOM.w) { ROOM.h = ty && ROOM.kb ? Math.max(h, ROOM.w) : h; ROOM.w = w; } // turned with the keyboard open: the old width is about the new height
  else if (!ty || h > ROOM.h) ROOM.h = h;
  ROOM.kb = ty && h < ROOM.h - 120;
  document.documentElement.classList.toggle('kb', ROOM.kb);
}
function roomCols(id){
  if (!ROOM.w) roomNow();
  const w = ROOM.w - (ROOM.w >= RAIL_AT ? 88 : 0);
  if (w < 640 || ROOM.h < 500 || (NOFIT.get(id) || []).indexOf(ROOM.w) >= 0) return '';
  return ROOM.w > ROOM.h ? 'side' : 'up';
}
function roomSettled(){
  const turned = RHOLD; RHOLD = false; roomNow();
  const d = cur().name === 'recipe' && $('.dbody'); if (!d) return;
  const r = Store.recipes.get(cur().id), want = r && countItems(r.ingredients || []) ? roomCols(r.id) : '';
  if (d.dataset.cols === want) { if (turned) recipePlaceBack(); return; }
  RHOLD = true; refresh(); requestAnimationFrame(() => { RHOLD = false; }); // refresh puts both places back when the columns have changed
}
// the box being typed in stays in view: not under the bar at the bottom (Yum it, or Done after cooking), and all of it when it fits
function boxInView(){
  const e = document.activeElement; if (!ROOM.kb || !typingNow()) return;
  const r = e.getBoundingClientRect(), bar = e.closest('.sheet') ? $('.sh-foot', e.closest('.sheet')) : $('.cm-foot'), low = bar && bar.offsetHeight ? bar.getBoundingClientRect().top : window.innerHeight, room = low - 70;
  if (r.bottom < 90 || r.top > low - 40 || (r.bottom > low && r.height < room)) e.scrollIntoView({block:r.height > room ? 'start' : 'center'});
}
roomNow();
window.addEventListener('resize', () => {
  const w0 = ROOM.w; roomNow();
  if (ROOM.w === w0 && ROOM.kb) { setTimeout(boxInView, 60); return; }
  if (ROOM.w !== w0) RHOLD = cur().name === 'recipe'; clearTimeout(ROOM.t); ROOM.t = setTimeout(roomSettled, 140); });
document.addEventListener('focusout', () => setTimeout(() => { if (ROOM.kb && !typingNow()) { ROOM.kb = false; document.documentElement.classList.remove('kb'); } }, 400));
// after a recipe is drawn: if the columns are too narrow for the words, it goes back to one column for this width
function recipeFits(r){
  const d = $('.dbody.r2'); if (!d) return;
  const over = $$('#sec-ing,.rside,.rmain', d).some(e => e.clientWidth && e.scrollWidth > e.clientWidth + 1) || d.scrollWidth > d.clientWidth + 1;
  if (over) { NOFIT.set(r.id, (NOFIT.get(r.id) || []).concat(ROOM.w)); refresh(); }
}

