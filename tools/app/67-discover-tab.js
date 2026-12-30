/* ---------- Discover tab (3.0): real recipes from the approved sites, each with its page's own rating ---------- */
// Nothing here is made up. A recipe shows only when its own page publishes 4.5 of 5 or better from 50 or more ratings, read
// in the last 30 days, on an approved site (lib/quality.js, checked by the finder and again here). There's a goal of 30 to
// 60, but the bar is never lowered to reach it: fewer show instead. What's searched for comes from the taste profile (what's
// saved, cooked, rated, opened and skipped), then, if that found too few, from the dishes cooked most.
const DT = {src:'all', stars:4.5, count:50, shown:24};
const DT_GOAL = 30, DT_MAX = 60;
// the sites a person's own recipes came from, and the ones YouTube creators they saved link to for the written recipe
let DTS = {at:0, n:-1};
function savedSites(){
  if (Date.now() - DTS.at < 3000 && DTS.n === Store.recipes.size) return DTS;
  const mine = new Map(), yt = new Set(), skip = /(?:^|\.)(?:tiktok|instagram|facebook|fb|youtube|youtu|pinterest|pin|google|twitter|reddit)\.[a-z.]+$/;
  list().forEach(r => { if (r.sample) return; [r.url, r.recipeUrl].forEach((u, i) => { const h = u ? YQual.hostOf(u) : ''; if (!h || skip.test(h)) return; mine.set(h, (mine.get(h) || 0) + 1); if (i && r.platform === 'youtube') yt.add(h); }); });
  const hosts = Array.from(mine.keys()).sort((a, b) => mine.get(b) - mine.get(a));
  DTS = {at:Date.now(), n:Store.recipes.size, hosts:hosts, set:mine, yt:yt, ask:hosts.filter(h => YQual.SITES.indexOf(h) < 0).slice(0, 6), ok:YQual.ACTIVE.concat(hosts.filter(h => YQual.SITES.indexOf(h) < 0).slice(0, 6))};
  return DTS;
}
const siteHas = (set, h) => set.has(h);
const hiddenSites = () => { const l = Store.settings.dsites; return Array.isArray(l) ? l : []; };
// a second round of searches, only when the first found too few: the dishes cooked and rated most, then plain meals
function moreQueries(P){
  const had = new Set(forYouQueries(P).queries), short = t => String(t || '').toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/\b(?:the|a|an|best|easy|my|mom'?s|grandma'?s|homemade|perfect|recipe|quick|simple|authentic|ever|style)\b/g, ' ').replace(/[^a-z0-9ñáéíóú ]+/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 3).join(' ');
  const own = list().filter(r => !r.sample && ((r.madeCount || 0) > 0 || (r.rating || 0) >= 4 || r.fav)).sort((a, b) => (b.madeCount || 0) * 2 + (b.rating || 0) - (a.madeCount || 0) * 2 - (a.rating || 0)).map(r => short(r.title));
  return own.slice(0, 4).concat(['chicken dinner', 'soup', 'cookies', 'beef', 'pasta', 'chocolate cake']).filter((q, i, a) => q.length > 2 && a.indexOf(q) === i && !had.has(q) && !neverHit(q)).slice(0, 6);
}
function dtPool(){
  const seen = new Set(), out = [];
  feedItems('foryou').concat(feedItems('more')).forEach(it => { const k = YQual.canon(it.url); if (seen.has(k)) return; seen.add(k); if (YQual.check(it, {approved:savedSites().ok, stars:DT.stars, count:DT.count}).ok) out.push(it); });
  return out.sort((a, b) => (DISC.views.get(normUrl(a.url)) || 0) - (DISC.views.get(normUrl(b.url)) || 0)).slice(0, DT_MAX * 2);
}
function dtBySource(l){
  const s = savedSites(); if (DT.src === 'all') return l;
  return l.filter(it => { const h = YQual.hostOf(it.url); return DT.src === 'mine' ? siteHas(s.set, h) : DT.src === 'youtube' ? siteHas(s.yt, h) : YQual.ACTIVE.indexOf(h) >= 0; });
}
const dtItems = () => { const F = YFor.filterIdeas(dtBySource(dtPool()), DISC.fsel, fyCtx()); return {items:F.items.slice(0, DT_MAX), active:F.active}; };
const dtOn = () => { const r = cur(); return r.name === 'discover' && discTab(r); };
function dtMeta(it){ const m = it.totalTime || 0; return m ? '<span class="dtc-m">' + icon('clock') + esc(fmtTime(m)) + '</span>' : ''; }
function dtCard(it){
  const r = it.rating, sid = savedIdFor(it), h = YQual.hostOf(it.url), yt = siteHas(savedSites().yt, h);
  return '<article class="dtc" data-id="' + esc(it.id) + '"><button class="dtc-go" data-dopen="' + esc(it.id) + '" aria-label="' + esc(it.title + ', ' + starsOf(it) + ' stars from ' + r.count + ' ratings, ' + (it.sourceName || h)) + '"><span class="dtc-pic">' + artHTML(ART._) + (it.image ? '<img data-dimg src="' + esc(it.image) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">' : '') + '</span>'
    + '<span class="dtc-t"><b>' + esc(it.title) + '</b><span class="dtc-r">' + icon('star') + '<i>' + starsOf(it) + '</i> · ' + r.count.toLocaleString('en-US') + ' ratings</span>'
    + '<span class="dtc-s">' + esc(it.sourceName || h) + ' · checked ' + esc(fmtDate(r.at)) + '</span>' + (yt ? '<span class="dtc-v">' + icon('play') + 'A creator you save from</span>' : '') + dtMeta(it) + (it.why ? '<em>' + esc(it.why) + '</em>' : '') + '</span></button>'
    + '<button class="dtc-save" data-dsave="' + esc(it.id) + '" aria-label="' + (sid ? 'Saved. Open ' : 'Save ') + esc(it.title) + '"' + (sid ? ' aria-pressed="true"' : '') + '>' + icon(sid ? 'check' : 'bookmark') + '</button>'
    + (sid ? '' : '<button class="dtc-no" data-dnope="' + esc(it.id) + '" aria-label="Not for me: ' + esc(it.title) + '">' + icon('x') + '</button>') + '</article>';
}
function dtLoad(force){
  if (!canRead()) return;
  loadFeed('foryou', force); const f = DISC.feeds.foryou || {};
  if (!f.loading && f.items && dtPool().length < DT_GOAL) loadFeed('more', force);
}
function dtListHTML(){
  const f = DISC.feeds.foryou || {}, m = DISC.feeds.more || {}, busy = !!(f.loading || m.loading), D = dtItems(), pool = D.items, show = pool.slice(0, DT.shown), n = D.active;
  setTimeout(() => { if (dtOn() && !(DISC.feeds.foryou || {}).loading) dtLoad(); }, 0);
  let h = '<section class="sec"><div class="sec-h dth"><div><h2>Recommended for you</h2><p class="ph-sub">' + (pool.length ? plural(pool.length, 'recipe') + (n ? ' match' + (pool.length === 1 ? 'es' : '') : '') : busy ? 'Reading each recipe\'s own page for its rating' : 'Rated by the people who cooked them') + '</p></div>'
    + '<button class="btn ghost sm" data-act="dtrefresh"' + (busy ? ' disabled' : '') + '>' + icon('swap') + 'Refresh</button></div>';
  if (n) h += '<div class="chips scroll-x fy-on" data-sx="fyon">' + YFor.FGROUPS.map(x => (DISC.fsel[x[0]] || []).map(v => '<button class="chip on" data-act="fyfx" data-g="' + x[0] + '" data-v="' + esc(v) + '" aria-label="Remove ' + esc(fyLabel(x[0], v)) + '">' + esc(fyLabel(x[0], v)) + icon('x') + '</button>').join('')).join('') + '<button class="chip" data-act="fyfclear">Clear all</button></div>';
  if (f.stale && !f.loading) h += '<p class="readst">Saved from ' + esc(fmtAgo(f.t)) + '. ' + (navigator.onLine === false ? 'You\'re offline.' : '') + '</p>';
  if (busy) h += '<p class="readst" role="status"><span class="spin sm"></span>' + (show.length ? 'Finding more…' : 'Finding recipes. This can take half a minute…') + '</p>';
  if (show.length) h += '<div class="dtl">' + show.map(dtCard).join('') + '</div>' + (pool.length > show.length ? '<div class="morebar"><button class="btn ghost" data-act="dtmore">Show more</button></div>' : '');
  else if (busy) h += '<div class="dtl">' + Array.from({length:4}, () => '<div class="dtc skel" aria-hidden="true"><div class="dtc-go"><span class="dtc-pic"></span><span class="dtc-t"><span class="sk-line"></span><span class="sk-line short"></span></span></div></div>').join('') + '</div>';
  else if (f.error && !(f.items || []).length) h += '<div class="empty small"><h3>Couldn\'t load recipes</h3><p>' + esc(f.error) + '</p><button class="btn ghost" data-act="dtretry">Try again</button></div>';
  else if (DT.src === 'youtube' && !savedSites().yt.size) h += '<div class="empty small"><h3>No creator websites yet</h3><p>When you save a YouTube cooking video that links to the creator\'s own written recipe, YumYum looks for more on their website. Only written recipes with ratings show, never a video by itself.</p></div>';
  else if (DT.src === 'mine' && !savedSites().hosts.length) h += '<div class="empty small"><h3>No sites of yours yet</h3><p>Save a recipe from a website and its other well-rated recipes can show up here.</p></div>';
  else h += '<div class="empty small"><h3>Nothing meets the bar right now</h3><p>YumYum only shows recipes with ' + DT.stars + ' stars or more from ' + DT.count + ' or more ratings on their own page, and it won\'t lower that to fill the list. Try fewer filters or a search.</p><button class="btn ghost" data-act="dtclear">Clear filters</button></div>';
  DISC.shownBy.dt = show.map(it => normUrl(it.url));
  return h + '</section>';
}
function discoverTabHTML(){
  const n = Object.keys(DISC.fsel).reduce((a, k) => a + DISC.fsel[k].length, 0), src = [['all', 'All sources'], ['mine', 'My sources'], ['trusted', 'Trusted sites'], ['youtube', 'YouTube creators']];
  let h = rootHead('Discover', 'Well-rated recipes, matched to your cookbook') + '<div class="wrap">';
  if (!canRead()) return h + '<div class="empty small"><h3>Open the app on your phone</h3><p>Discover looks for recipes online. It works in the YumYum app on your home screen.</p></div></div>';
  h += '<div class="bigsearch dtsearch">' + icon('search') + '<input id="dtq" type="search" enterkeyhint="search" maxlength="80" placeholder="Search recipes online" autocomplete="off" aria-label="Search recipes online"><button class="bs-ing dtf' + (n ? ' on' : '') + '" data-act="fyfilter" aria-label="Filters' + (n ? ', ' + n + ' on' : '') + '">' + icon('sliders') + (n || '') + '</button></div>'
    + '<div class="chips scroll-x hf" data-sx="dts">' + src.map(s => '<button class="chip' + (DT.src === s[0] ? ' on' : '') + '" data-act="dtsrc" data-k="' + s[0] + '" aria-pressed="' + (DT.src === s[0]) + '">' + s[1] + '</button>').join('') + '</div>'
    + '<button class="chip dtq" data-act="dtquality">' + icon('sliders') + DT.stars + '+ stars · ' + DT.count + '+ ratings' + icon('back', 'down') + '</button><div id="dtlist">' + dtListHTML() + '</div>'
    + '<section class="sec"><div class="sec-h"><h2>Browse by cuisine</h2></div><div class="chips dtcu">' + CUISINE_TILES.map(t => '<button class="chip" data-act="dtcui" data-k="' + esc(t[0]) + '">' + esc(t[0]) + '</button>').join('') + '</div></section>';
  return h + '<button class="uwopen dtold" data-act="dtold">' + icon('layers') + '<span><b>Browse in lanes</b><small>Quick, new to you, sides, for your equipment, in season</small></span>' + icon('back', 'flip') + '</button></div>';
}
const DISC_OLD_VIEW = V.discover;
const discTab = rt => !!rt.tab && !rt.key;
V.discover = rt => discTab(rt) ? discoverTabHTML() : DISC_OLD_VIEW(rt);
function mountDiscoverTab(){
  const q = $('#dtq'); if (!q) return;
  q.addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.preventDefault(); const v = q.value.trim(); q.blur(); if (v) go({name:'discover', key:'q:' + v}); });
  dtLoad();
}
function dtRedraw(){ const e = $('#dtlist'); if (e && dtOn()) e.innerHTML = dtListHTML(); }
function dtQualityHTML(){
  const row = (g, label, vals, suf) => '<p class="gsub">' + label + '</p><div class="wrapchips dtg">' + vals.map(v => '<button class="chip' + (DT[g] === v ? ' on' : '') + '" data-act="dtmin" data-g="' + g + '" data-v="' + v + '" aria-pressed="' + (DT[g] === v) + '">' + v + suf + '</button>').join('') + '</div>', hid = hiddenSites();
  return sheetHead('Quality') + '<div class="sh-body"><p class="dhint">4.5 stars and 50 ratings is the lowest YumYum goes. Recipes with no rating, or no rating count, never show.</p>' + row('stars', 'Stars', [4.5, 4.7, 4.9], '+') + row('count', 'Number of ratings', [50, 100, 500], '+')
    + (hid.length ? '<p class="gsub">Sites you\'ve hidden</p><div class="wrapchips dtg">' + hid.map(h => '<button class="chip" data-act="dtunhide" data-k="' + esc(h) + '" aria-label="Show ' + esc(h) + ' again">' + esc(h) + icon('x') + '</button>').join('') + '</div>' : '')
    + '</div><div class="sh-foot"><button class="btn primary wide" data-act="closesheet">Show ' + plural(dtItems().items.length, 'recipe') + '</button></div>';
}
function dtSheet(){ const b = $('#sheet .sheet'); if (b && !$('#sheet').hidden) b.innerHTML = dtQualityHTML(); refresh(); }
Object.assign(B3_ACTS, {
  dtsrc: t => { DT.src = t.dataset.k; DT.shown = 24; refresh(); },
  dtquality: () => openSheet(dtQualityHTML(), {label:'Quality'}),
  dtmin: t => { DT[t.dataset.g] = +t.dataset.v; dtSheet(); },
  dtclear: () => { DISC.fsel = {}; DT.src = 'all'; DT.stars = 4.5; DT.count = 50; refresh(); },
  dtmore: () => { DT.shown += 24; dtRedraw(); }, dtretry: () => { dtLoad(true); dtRedraw(); },
  // what's showing goes to the back; new searches only when the list is over 3 hours old
  dtrefresh: () => { (DISC.shownBy.dt || []).forEach(k => DISC.views.set(k, (DISC.views.get(k) || 0) + 1)); DT.shown = 24; const old = Date.now() - ((DISC.feeds.foryou || {}).t || 0) > 3 * 3600e3; if (old) dtLoad(true); dtRedraw(); window.scrollTo(0, 0); toast(old ? 'Looking for new recipes.' : 'New picks first. The ones you just saw go to the back.'); },
  dtblock: t => { const it = DISC.byId.get(t.dataset.id), h = it && YQual.hostOf(it.url); if (!h) return; const was = hiddenSites(); putSettings({dsites:was.concat(h).slice(-60)}); closeSheet(); refresh(); toast('Hid ' + h + '.', {label:'Undo', fn:() => { putSettings({dsites:was}); refresh(); }}); },
  dtunhide: t => { putSettings({dsites:hiddenSites().filter(x => x !== t.dataset.k)}); dtSheet(); },
  dtcui: t => go({name:'discover', key:'c:' + t.dataset.k}),
  dtold: () => go({name:'discover', key:'foryou'})
});
