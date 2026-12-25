/* ---------- views ---------- */
const V = {};
V.home = () => {
  const all = sorted(list(), 'new');
  const head = '<header class="topbar"><div class="wrap brandbar">' + LOGO + '<span class="wordmark"><span class="y">Yum</span>Yum</span><button class="iconbtn tbtn" data-act="timers" aria-label="Timers">' + icon('timer') + '</button></div></header>';
  const greet = '<h1 class="greet">' + esc(greeting()) + '</h1>'
    + (!(Store.settings.name || '').trim() && !Store.settings.nameSkip ? '<div class="namecard"><b>Welcome to YumYum!</b><span>What should we call you?</span><form id="nameform" class="namerow" autocomplete="off"><input class="inp" id="hname" maxlength="40" placeholder="Your first name" autocomplete="given-name" aria-label="Your first name"><button type="submit" class="btn primary sm">Save</button></form><button class="linkbtn sm" data-act="noname">Skip</button></div>' : '');
  if (!all.length) return head + '<div class="wrap">' + greet + kitchenCardHTML() + '<div class="empty">' + LOGO + '<h3>Your recipe box is empty</h3><p>Tap the + button to save a recipe from TikTok, Instagram, YouTube, Pinterest, or any website.</p><button class="btn primary" data-act="add">' + icon('plus') + 'Save your first recipe</button>' + (canRead() ? '<button class="btn ghost" data-go="discover">' + icon('globe') + 'Find new recipes</button>' : '') + '</div></div>';
  // Batch 2 (A+, signed off Dec 23, 2026): search, three quick actions, Just for you, Holidays & seasons, Recently saved,
  // Browse your Yums. The old rows (cuisine and category tiles, videos, quick fixes, want to try, cook it again) are in
  // Yums and in Browse your Yums' chips.
  const mine = all.filter(r => !r.sample), toBuy = groceryList().filter(x => !x.done).length;
  return head + '<div class="wrap">' + greet
    + continueCookHTML()
    + (installEvt ? '<div class="installcard"><div><b>Get the app</b><span>Home screen icon, plus save straight from TikTok\'s Share button.</span></div><button class="btn primary sm" data-act="install">Install</button></div>' : '')
    + '<div class="bigsearch"><button class="bs-main" data-go="search" data-focus="1">' + icon('search') + '<span>Search ' + plural(all.length, 'Yum') + (canRead() ? ' or find new ones' : '') + '</span></button>'
    + '<button class="bs-ing" data-go="cook">Ingredients</button></div>'
    + '<div class="qacts"><button class="qa qa-cook" data-go="cook">' + icon('pot') + '<b>What can I cook?</b></button>'
    + '<button class="qa qa-add" data-act="add">' + icon('plus') + '<b>Save a recipe</b></button>'
    + '<button class="qa qa-list" data-go="list">' + icon('cart') + '<b>Shopping list' + (toBuy ? ' · ' + toBuy : '') + '</b></button></div>'
    + homeForYouSec()
    + homeHolSec(mine)
    + sec('Recently saved', rowHTML(all.slice(0, 8), false, 'recent').replace('class="row scroll-x"', 'class="row scroll-x mini"'), {col:'_all'})
    + homeBrowseSec(all)
    + '</div>';
};
// Just for you on Home: the first lanes as chips, 4 ideas (8 on a tablet) from the one picked, Refresh and All
let HOME_LANE = 'picked';
function homeForYouSec(){
  if (!canRead()) return '';
  const f = DISC.feeds.foryou;
  if (!f || !f.loading) setTimeout(() => loadFeed('foryou'), 0);
  const items = feedItems('foryou');
  if (!items.length && f && f.error) return '';
  let chips = '', cards;
  if (items.length) {
    const L = YFor.buildLanes(items, forYouCtx()), lanes = L.lanes.filter(l => !l.lazy && l.items.length).slice(0, 4);
    const lane = lanes.find(l => l.key === HOME_LANE) || lanes[0];
    chips = '<div class="chips scroll-x fy-chips" data-sx="fyc">' + lanes.map(l => '<button class="chip' + (l === lane ? ' on' : '') + '" data-act="homelane" data-k="' + esc(l.key) + '" aria-pressed="' + (l === lane) + '">' + esc(l.label) + '</button>').join('') + '</div>';
    cards = '<div class="grid fyp">' + (lane ? lane.items.slice(0, 8).map(it => dcard(it)).join('') : '') + '</div>';
    // what Home shows (4 on a phone, 8 on a tablet): Refresh here moves these to the back
    DISC.shownBy.home = lane ? lane.items.slice(0, innerWidth < 720 ? 4 : 8).map(it => normUrl(it.url)) : [];
    return '<section class="sec"><div class="sec-h"><h2>Just for you</h2><span class="sec-acts"><button class="iconbtn sm" data-act="fyrefresh" data-s="home" aria-label="Refresh ideas">' + icon('swap') + '</button>'
      + '<button class="link" data-go="discover">All ' + L.distinct + '</button></span></div>' + chips + cards + edamamNote(lane ? lane.items.slice(0, 8) : []) + '</section>';
  }
  return '<section class="sec"><div class="sec-h"><h2>Just for you</h2></div><div class="grid fyp">' + skelCards(4) + '</div></section>';
}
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
// Browse your Yums: the biggest categories and cuisine, then the smart lists, then All categories
function homeBrowseSec(all){
  const mine = all.filter(r => !r.sample);
  if (!mine.length) return '';
  const cats = CATS.map(c => [c[0], c[1], colItems('cat:' + c[0]).length]).filter(c => c[2]).sort((a, b) => b[2] - a[2]).slice(0, 3);
  // the cuisine with the most recipes, named the way Yums names it (Mexican, Middle Eastern...)
  const topCu = CUISINE_TILES.map(t => t[0]).map(n => [n, mine.filter(r => inCuisine(r, n)).length]).sort((a, b) => b[1] - a[1])[0];
  const chips = cats.map(c => ['cat:' + c[0], c[1], c[2]])
    .concat(topCu && topCu[1] >= 2 ? [['cui:' + topCu[0], topCu[0], colItems('cui:' + topCu[0]).length]] : [])
    .concat([['_try', 'Want to try', colItems('_try').length], ['_made', 'Cook it again', colItems('_made').length], ['_quick', 'Under 30 min', colItems('_quick').length]])
    .filter(c => c[2]);
  return '<section class="sec"><div class="sec-h"><h2>Browse your Yums</h2></div><div class="wrapchips browse">'
    + chips.map(c => '<button class="chip" data-col="' + esc(c[0]) + '">' + esc(c[1]) + ' · ' + c[2] + '</button>').join('')
    + '<button class="chip" data-tab="yums">All categories</button></div></section>';
}
V.search = () => '<header class="topbar"><div class="wrap"><h1 class="title">Search</h1>'
  + '<div class="searchbox">' + icon('search') + '<input id="q" type="search" enterkeyhint="search" placeholder="Name, ingredient, tag, or @creator" autocomplete="off" aria-label="Search your recipes"><button class="clear" data-act="qclear" aria-label="Clear search" hidden>' + icon('x') + '</button></div>'
  + (canRead() ? '<div class="seg2" role="tablist" aria-label="Where to search"><button role="tab" aria-selected="true" class="on" id="smine">My Yums</button><button role="tab" aria-selected="false" data-act="snew">New ideas</button></div>' : '')
  + '<div class="chips scroll-x" id="schips"></div></div></header>'
  + '<div class="wrap"><div class="resbar"><span id="rescount"></span><button class="sortbtn" data-act="sort">' + icon('sort') + '<span id="sortlbl"></span></button></div><div class="grid" id="results"></div></div>';
V.yums = () => {
  const all = list();
  const smart = Object.keys(SMART).map(id => { const s = SMART[id]; return '<button class="smart" data-col="' + id + '"><span class="dot t-' + s.tone + '">' + icon(s.ic) + '</span><span class="sm-t"><b>' + s.name + '</b><span>' + plural(colItems(id).length, 'recipe') + '</span></span></button>'; }).join('');
  const cols = customCols();
  const made = all.filter(r => r.madeCount > 0).length;
  return '<header class="topbar"><div class="wrap headrow yhead"><div><h1 class="title">Your Yums</h1><p class="ph-sub">' + plural(all.length, 'recipe') + (made ? ' · ' + made + ' made' : '') + '</p></div><button class="btn ghost sm" data-act="newcol">' + icon('plus') + 'New</button></div></header>'
    + '<div class="wrap">' + inboxSecHTML() + dupPairsHTML()
    + (all.length ? '<button class="searchpill" data-go="search" data-focus="1">' + icon('search') + '<span>Search your ' + plural(all.length, 'recipe') + '</span></button>' : '')
    + '<div class="smartgrid">' + smart + '</div>'
    + '<section class="sec"><div class="sec-h"><h2>Categories</h2></div>' + yumsCatsHTML(all) + '</section>'
    + yumsCuisinesHTML(all)
    + '<section class="sec"><div class="sec-h"><h2>My collections</h2><span class="muted">' + cols.length + '</span></div><div class="colgrid">' + cols.map(colTile).join('') + newColTile() + '</div></section></div>';
};
// your saved recipes by kind of dish; the ones with recipes first
function yumsCatsHTML(all){
  const tiles = CATS.map(c => ({c:c, items:all.filter(r => catsOf(r).indexOf(c[0]) >= 0)}));
  const none = all.filter(r => !catsOf(r).length);
  const tile = x => { const pic = sorted(x.items, 'new').find(r => photoSrc(r));
    return '<button class="cuis' + (x.items.length ? '' : ' none') + '" data-col="cat:' + x.c[0] + '" aria-label="' + esc(x.c[1]) + ', ' + plural(x.items.length, 'recipe') + '">'
      + artHTML({a:x.c[3], b:x.c[4], g:x.c[2]}) + (pic ? imgHTML(pic) : '')
      + '<span class="cuis-shade"></span><span class="cuis-t"><b>' + esc(x.c[1]) + '</b><small>' + (x.items.length ? plural(x.items.length, 'recipe') : 'Nothing yet') + '</small></span></button>'; };
  return '<div class="catgrid">' + tiles.filter(x => x.items.length).concat(tiles.filter(x => !x.items.length)).map(tile).join('') + '</div>'
    + (none.length ? '<button class="addrow sortrow" data-col="cat:_none">' + icon('sliders') + '<span><b>' + plural(none.length, 'recipe') + ' not sorted yet</b><small>Pick a category for them so they show up above</small></span></button>' : '');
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
  const inner = '<div class="ph-t"><h1 class="title sm">' + esc(info.name) + '</h1><p class="ph-sub">' + plural(items.length, 'recipe') + '</p></div>'
    + (info.auto ? '' : '<button class="iconbtn" data-act="colmore" data-id="' + esc(rt.id) + '" aria-label="Collection options">' + icon('more') + '</button>');
  let top = '';
  if (items.length > 1) top += '<div class="chips scroll-x" data-sx="csort">' + COL_SORTS.map(x => '<button class="chip' + (sort === x[0] ? ' on' : '') + '" data-csort="' + x[0] + '" aria-pressed="' + (sort === x[0]) + '">' + x[1] + '</button>').join('') + '</div>';
  if (rt.id === 'cat:_none') top += '<p class="dhint">These didn\'t fit a category on their own. Open one and tap <b>Category</b> to pick where it goes.</p>';
  if (info.key) top += '<button class="kitcard" data-catgo="' + info.key + '"><span class="kc-ic">' + icon('globe') + '</span><span class="kc-t"><b>Find new ' + esc(info.name.toLowerCase()) + '</b><small>Ideas from the recipe sites, and what you can make with your kitchen</small></span>' + icon('back', 'flip') + '</button>';
  const empty = '<div class="empty small"><h3>Nothing here yet</h3><p>' + (info.kind === 'cat' ? 'Save a recipe like this and it shows up here on its own. You can also pick the category on any recipe.' : info.auto ? 'Recipes will show up here as you save and cook them.' : 'Open any recipe and tap Collections to add it here.') + '</p></div>';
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
  const times = [r.prepTime ? 'Prep ' + fmtTime(r.prepTime) : '', r.cookTime ? 'Cook ' + fmtTime(r.cookTime) : '', r.yieldText && !/^\d+$/.test(r.yieldText) ? 'Makes ' + r.yieldText.replace(/^(makes|yield[s]?:?)\s*/i, '') : ''].filter(Boolean).join(' · ');
  let h = '<div class="hero">' + media(r, 'hero-media')
    + '<div class="hero-bar"><button class="circ" data-act="back" aria-label="Back">' + icon('back') + '</button><span class="sp"></span>'
    + (r.igLocked && r.platform === 'instagram' ? '<a class="circ" href="' + esc(igAppUrl(r.url)) + '"' + igTarget() + ' aria-label="Watch it in Instagram">' + icon('play') + '</a>'
      : vidOf(r) ? '<button class="circ' + (VP && VP.id === r.id ? ' on' : '') + '" data-act="vplay" data-id="' + esc(r.id) + '" aria-pressed="' + !!(VP && VP.id === r.id) + '" aria-label="' + (VP && VP.id === r.id ? 'Close the video' : 'Play the video') + '">' + icon('play') + '</button>' : '')
    + '<button class="circ" data-act="timers" aria-label="Timers">' + icon('timer') + '</button>'
    + '<button class="circ' + (r.fav ? ' on' : '') + '" data-fav="' + esc(r.id) + '" aria-pressed="' + (!!r.fav) + '" aria-label="' + (r.fav ? 'Remove from Favorites' : 'Add to Favorites') + '">' + icon(r.fav ? 'heartf' : 'heart') + '</button>'
    + '<button class="circ" data-act="more" data-id="' + esc(r.id) + '" aria-label="More options">' + icon('more') + '</button></div></div>';
  h += '<div class="wrap dbody"><p class="eyebrow"><span class="pchip">' + icon(p.ic) + esc(p.name) + '</span>' + (src && src !== p.name ? '<span class="src">' + esc(src) + '</span>' : '') + '</p>'
    + '<h1 class="dtitle">' + esc(r.title || 'Untitled') + '</h1>'
    + (byline ? '<p class="byline">' + esc(byline) + '</p>' : '')
    + (r.description ? '<p class="desc" data-act="desc">' + esc(r.description) + '</p>' : '')
    + (r.sample ? '<p class="exnote">This is an example so you can see how things work. Its link opens a search page. You can remove all the examples from the Me tab.</p>' : '')
    + '<div class="stats">' + stat(timeShort(r.time), 'Total time') + stat(r.servings || '—', 'Servings') + stat(nIng || '—', 'Ingredients') + stat(r.madeCount || 0, 'Times made') + '</div>'
    + (times ? '<p class="subtimes">' + esc(times) + '</p>' : '')
    + (nSteps ? '<button class="btn primary wide startcook" data-act="cookstart" data-id="' + esc(r.id) + '">' + icon('pot') + (cookState() && cookState().id === r.id ? 'Continue cooking' : 'Start cooking') + '</button>' : '')
    + recipeReviewHTML(r);
  if (wantsMore) {
    const vid = isVideo(r);
    h += '<div class="getcard"><div><b>' + (vid ? 'Get the recipe from the video' : 'Get the full recipe') + '</b><span>'
      + (vid ? 'Pulls in the cover photo and the whole caption, including any recipe written in it or linked from it.' : 'Pulls in the photo, ingredients, directions, and notes from ' + esc(site || 'the site') + '.')
      + '</span></div><button class="btn primary sm" data-act="getdetails" data-id="' + esc(r.id) + '"' + (reading ? ' disabled' : '') + '>' + (reading ? '<span class="spin sm"></span>Reading' : 'Get it') + '</button></div>';
    if (CP_FAIL.has(r.id) && !reading) h += copyCardHTML('recipe', r.id);
  }
  h += '<div class="rate"><span class="lbl2">Your rating</span><div class="stars">' + stars + '</div></div>'
    + catLineHTML(r) + '<div class="duo"><button class="btn made" data-act="made">' + icon('pot') + (r.madeCount ? 'Made it again' : 'I made this') + '</button><button class="btn ghost" data-act="addto" data-id="' + esc(r.id) + '">' + icon('folder') + 'Collections</button></div>';
  const KH = toolsFor(r), GE = gearFor(r);
  const jumps = [['sec-ing', 'Ingredients', nIng], ['sec-steps', 'Directions', nSteps], ['sec-tips', 'Notes & tips', tips.length], ['sec-equip', 'Cookware', GE.length + KH.tools.length + KH.extra.length + KH.temps.length], ['sec-nut', 'Nutrition', nut.length]].filter(x => x[2]);
  if (jumps.length > 1) h += '<div class="jumps scroll-x">' + jumps.map(x => '<button class="chip" data-jump="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>';
  // ingredients
  const SW = nIng ? ingSwaps(ing) : [];
  if (nIng) h += '<div class="block" id="sec-ing"><h2>Ingredients <span class="muted">' + nIng + '</span>' + (scaleOf(r.id) !== 1 ? '<button class="linkbtn sm svorig" data-act="svorig">Show original</button>' : '') + '</h2>' + svHTML(r) + aiNoteHTML(r) + (hasKitchen() ? khaveHTML(kitchenMatch(r)) + swapNowHTML(SW) : '') + '<ul class="ing">'
    + ingRowsHTML(r, checked, SW) + '</ul>'
    + '<button class="btn ghost wide tolist" data-act="tolist" data-id="' + esc(r.id) + '">' + icon('cart') + 'Add to grocery list</button>'
    + onListHTML(r)
    + (r.captionCut ? cutNote(r) : '') + '</div>';
  else if (!wantsMore) h += '<div class="block" id="sec-ing"><h2>Ingredients</h2><button class="addrow" data-act="edit" data-id="' + esc(r.id) + '">' + icon('plus') + 'Add the ingredients, or paste the recipe text</button></div>';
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
  if (r.caption && (nIng || nSteps)) h += '<details class="block capbox"><summary>Full caption<span class="more">Show</span><span class="less">Hide</span></summary><p class="caption">' + esc(r.caption) + '</p></details>';
  if (r.speech && nSteps) h += '<details class="block capbox"><summary>What they said in the video<span class="more">Show</span><span class="less">Hide</span></summary><p class="caption">' + esc(r.speech) + '</p></details>';
  if (r.recipeUrl && r.platform !== 'web') h += '<div class="block"><a class="addrow" href="' + esc(r.recipeUrl.replace(/#.*$/, '') + (r.anchor ? '#' + encodeURIComponent(r.anchor) : '')) + '" target="_blank" rel="noopener noreferrer">' + icon('ext') + 'Full recipe on ' + esc(hostOf(r.recipeUrl)) + '</a></div>';
  if (tips.length) h += '<div class="block" id="sec-tips"><h2>Notes, tips &amp; substitutions</h2><ul class="tips">' + tips.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>';
  h += cookwareHTML(KH, GE, checked);
  if (nut.length) h += '<div class="block" id="sec-nut"><h2>Nutrition</h2><div class="nut">' + nut.map(x => '<div><b>' + esc(x.value) + '</b><span>' + esc(x.label) + '</span></div>').join('') + '</div><p class="hint nutnote">Per serving, as listed by the recipe.</p></div>';
  h += r.notes
    ? '<div class="block"><h2>My notes</h2><p class="notes">' + esc(r.notes) + '</p></div>'
    : '<div class="block"><h2>My notes</h2><button class="addrow" data-act="edit" data-id="' + esc(r.id) + '">' + icon('edit') + 'Add a note: swaps, tweaks, who liked it</button></div>';
  if (cols.length) h += '<div class="block"><h2>In collections</h2><div class="wrapchips">' + cols.map(c => '<button class="chip" data-col="' + esc(c.id) + '">' + icon('folder') + esc(c.name) + '</button>').join('') + '</div></div>';
  if (tags.length) h += '<div class="block"><h2>Tags</h2><div class="wrapchips">' + tags.map(t => '<button class="chip" data-tagq="' + esc(t) + '">#' + esc(t) + '</button>').join('') + '</div></div>';
  h += '<p class="saved">Saved ' + fmtDate(r.createdAt) + (r.lastMade ? ' · Last made ' + fmtDate(r.lastMade) : '') + (r.cuisine ? ' · ' + esc(r.cuisine) : '') + (site && r.platform === 'web' ? ' · Recipe from ' + esc(site) : '') + '</p></div>';
  const shotHome = !r.url && r.shot && r.shot.creator && profileUrl(r.shot);
  if (shotHome) h += '<div class="cta-bar"><div class="cta-in"><a class="btn primary" href="' + esc(r.shot.app === 'instagram' ? igAppUrl(shotHome) : shotHome) + '"' + (r.shot.app === 'instagram' ? igTarget() : ' target="_blank" rel="noopener noreferrer"') + '><span class="cta-t"><small>See ' + esc(r.shot.creator) + ' on</small><b>' + esc(PLAT[r.shot.app].name) + '</b></span>' + icon('ext') + '</a><button class="btn ghost sq" data-act="edit" data-id="' + esc(r.id) + '" aria-label="Add the post’s link">' + icon('link') + '</button></div></div>';
  if (r.url && r.platform === 'instagram') h += '<div class="cta-bar"><div class="cta-in"><a class="btn primary" href="' + esc(igAppUrl(jumpUrl(r))) + '"' + igTarget() + '><span class="cta-t"><small>' + esc(cta[0]) + '</small><b>' + esc(cta[1]) + '</b></span>' + icon('ext') + '</a><button class="btn ghost sq" data-act="copylink" data-id="' + esc(r.id) + '" aria-label="Copy link">' + icon('copy') + '</button></div></div>';
  else if (r.url) h += '<div class="cta-bar"><div class="cta-in"><a class="btn primary" href="' + esc(jumpUrl(r)) + '" target="_blank" rel="noopener noreferrer"><span class="cta-t"><small>' + esc(cta[0]) + '</small><b>' + esc(cta[1]) + '</b></span>' + icon('ext') + '</a><button class="btn ghost sq" data-act="copylink" data-id="' + esc(r.id) + '" aria-label="Copy link">' + icon('copy') + '</button></div></div>';
  return h;
};
V.me = () => {
  const all = list();
  const vids = all.filter(isVideo).length;
  const cooked = all.reduce((s, r) => s + (r.madeCount || 0), 0);
  const hasEx = all.some(r => r.sample) || Array.from(Store.cols.values()).some(c => c.sample);
  const nm = Store.settings.name || '';
  const canBackup = !!Store.downloads || window.top === window;
  const mode = Store.mode === 'cloud'
    ? ['Synced to your recipe box', 'Your recipes and photos are stored with this app in your claude.ai account, so they show up on your phone and your computer.']
    : Store.mode === 'local'
      ? (onPhone() ? ['Saved on this phone', 'Your recipes and photos are stored right on this phone and work without internet. ' + (CLOUD.on ? 'Sync & backup keeps a copy in your private storage too, and the same recipes on your other devices.' : 'Turn on Sync & backup (or download a backup now and then) so nothing gets lost if the phone does.')] : ['Saved on this device only', 'Recipes live in this browser. Download a backup now and then so nothing gets lost.'])
      : ['Connecting', 'Loading your recipe box.'];
  const mini = (n, l) => '<div><b>' + n + '</b><span>' + l + '</span></div>';
  return '<header class="topbar"><div class="wrap headrow"><h1 class="title">Me</h1></div></header><div class="wrap">'
    + '<div class="profile"><div class="avatar" aria-hidden="true">' + esc((nm.trim().charAt(0) || 'Y').toUpperCase()) + '</div><div class="field"><label class="lbl" for="myname">Your name</label><input class="inp" id="myname" maxlength="40" value="' + esc(nm) + '" autocomplete="given-name"></div></div>'
    + '<div class="statrow">' + mini(all.length, 'Recipes') + mini(Store.cols.size, 'Collections') + mini(vids, 'Videos') + mini(cooked, 'Times cooked') + '</div>'
    + (installEvt ? '<section class="panel"><h2>Put it on your home screen</h2><p>Installs YumYum as an app with its own icon. It also shows up when you tap Share in TikTok, Instagram, YouTube, or Chrome.</p><div class="acts"><button class="btn primary" data-act="install">' + icon('download') + 'Install app</button></div></section>' : '')
    + tastePanel()
    + kitchenPanel()
    + geminiPanel()
    + sharePanel()
    + cloudPanel()
    + '<section class="panel"><h2>Backup file</h2><p>One file with every recipe, collection, and photo. Keep a copy somewhere safe, like Google Drive or iCloud.</p><div class="acts">'
    + (canBackup ? '<button class="btn primary" data-act="export">' + icon('download') + 'Download backup</button>' : '')
    + '<label class="btn ghost" for="restore">' + icon('upload') + 'Restore a backup</label><input type="file" id="restore" class="vh" accept=".json,application/json"></div>'
    + (canBackup ? '' : '<p class="hint">Downloading a backup is not available in this view yet.</p>') + '</section>'
    + (hasEx ? '<section class="panel"><h2>Example recipes</h2><p>The recipes marked Example are here so you can see how things work. Remove them when you\'re ready to start fresh. Your own recipes stay put.</p><div class="acts"><button class="btn ghost" data-act="rmexamples">' + icon('trash') + 'Remove examples</button></div></section>' : '')
    + '<section class="panel"><h2>' + mode[0] + '</h2><p>' + mode[1] + '</p></section>'
    + '<p class="ver">YumYum · version ' + APP_VER + (PREVIEW ? ' (0.5b preview)' : '') + '</p></div>';
};
function missingHTML(msg){ return backBar('') + '<div class="wrap"><div class="empty"><h3>' + esc(msg) + '</h3><button class="btn primary" data-tab="home">Go to Home</button></div></div>'; }

