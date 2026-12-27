/* ---------- Discover tab (3.0 preview): the new screen, with made-up examples until real sources are approved ---------- */
// The rules for what may show are the real ones (lib/quality.js, copied in as YQual); the examples go through them, and the
// ones that fail stay hidden, as they will for real. Examples only ever show in a preview (PREVIEW). On the real app the
// tab says rated recipes aren't connected yet. Nothing here makes a request. The older Discover (ideas from the recipe
// sites) is one tap below and is what the search box uses; since preview 3 it goes through the same rule (meetsBar).
const DT = {src:'all', stars:4.5, count:50, f:{}, nope:new Set(), blocked:new Set()};
const DT_SITES = ['sample-kitchen.example', 'sample-creator.example', 'sample-family.example'];
function dtExamples(){
  const at = new Date(Date.now() - 864e5).toISOString();
  const x = (id, title, site, value, count, time, cuisine, method, main, why, more) => Object.assign({id:'ex-' + id, title:title, url:'https://' + site + '/' + id, rating:{value:value, best:5, count:count, at:at}, time:time, cuisine:cuisine, method:method, main:main, why:why}, more);
  const K = DT_SITES[0], C = DT_SITES[1], M = DT_SITES[2];
  return [
    x('chile-verde', 'Chile Verde', K, 4.8, 180, 90, 'Mexican', 'Stovetop', 'Pork', 'Similar to your carnitas'),
    x('barbacoa', 'Shredded Beef Barbacoa', C, 4.7, 256, 270, 'Mexican', 'Instant Pot', 'Beef', 'Matches your Instant Pot recipes', {video:true}),
    x('tinga', 'Chicken Tinga', K, 4.6, 112, 45, 'Mexican', 'Stovetop', 'Chicken', 'Similar to your carnitas'),
    x('tres-leches', 'Tres Leches Cake', M, 4.9, 640, 60, 'Mexican', 'Oven', 'Dessert', 'You save a lot of desserts', {mine:true}),
    x('garlic-noodles', '15-Minute Garlic Noodles', C, 4.6, 88, 15, 'Asian', 'Stovetop', 'Noodles', 'Quick, like your weeknight picks', {video:true}),
    x('short-ribs', 'Braised Short Ribs', M, 9.4, 73, 210, 'American', 'Oven', 'Beef', 'You cook beef often', {mine:true, rating:{value:9.4, best:10, count:73, at:at}}),
    // these must never show: too few ratings, no count, under 4.5, a site nobody approved, video only
    x('few', 'Hidden: 12 ratings', K, 5, 12, 30, 'Mexican', 'Oven', 'Pork', ''),
    x('nocount', 'Hidden: no count', K, 4.9, undefined, 30, 'Mexican', 'Oven', 'Pork', ''),
    x('low', 'Hidden: 4.4 stars', K, 4.4, 900, 30, 'Mexican', 'Oven', 'Pork', ''),
    x('unknown', 'Hidden: unknown site', 'not-reviewed.example', 4.9, 900, 30, 'Mexican', 'Oven', 'Pork', ''),
    x('video', 'Hidden: video only', C, 4.9, 900, 30, 'Mexican', 'Oven', 'Pork', '', {videoOnly:true})
  ];
}
const DT_GROUPS = [['cuisine', 'Cuisine'], ['method', 'Method'], ['main', 'Main ingredient'], ['time', 'Time']];
const dtTime = m => m <= 30 ? '30 min or less' : m <= 60 ? '1 hour or less' : 'Over 1 hour';
const dtVal = (it, g) => g === 'time' ? dtTime(it.time) : it[g];
function dtPicked(){ return DT_GROUPS.reduce((n, g) => n + (DT.f[g[0]] || []).length, 0); }
function dtPool(){
  if (!PREVIEW) return {items:[], hidden:{}};
  return YQual.select(dtExamples(), {approved:DT_SITES, blocked:DT.blocked, saved:list().map(r => r.url).filter(Boolean), stars:DT.stars, count:DT.count});
}
function dtItems(pool){
  return pool.items.filter(it => !DT.nope.has(it.id) && (DT.src === 'all' || (DT.src === 'mine' ? it.mine : DT.src === 'youtube' ? it.video : !it.mine && !it.video))
    && DT_GROUPS.every(g => { const on = DT.f[g[0]]; return !on || !on.length || on.indexOf(dtVal(it, g[0])) >= 0; }));
}
const dtStars = it => (Math.floor(it.stars * 10 + 1e-6) / 10).toFixed(1);
function dtCard(it){
  return '<article class="dtc"><button class="dtc-go" data-act="dtopen" data-id="' + esc(it.id) + '" aria-label="' + esc(it.title + ', ' + dtStars(it) + ' stars from ' + it.rating.count + ' ratings') + '"><span class="dtc-pic">' + artHTML(ART._) + '</span>'
    + '<span class="dtc-t"><b>' + esc(it.title) + '</b><span class="dtc-r">' + icon('star') + '<i>' + dtStars(it) + '</i> · ' + it.rating.count + ' ratings</span>'
    + '<span class="dtc-s">on ' + (it.video ? 'Sample creator website' : it.mine ? 'Sample site you save from' : 'Sample recipe site') + '</span>'
    + (it.video ? '<span class="dtc-v">' + icon('play') + 'Creator video</span>' : '')
    + '<span class="dtc-m">' + icon('clock') + esc(fmtTime(it.time)) + '</span><em>' + esc(it.why) + '</em></span></button>'
    + '<button class="dtc-save" data-act="dtsave" aria-label="Save ' + esc(it.title) + '">' + icon('bookmark') + '</button></article>';
}
function discoverTabHTML(){
  const pool = dtPool(), items = dtItems(pool), n = dtPicked();
  const src = [['all', 'All sources'], ['mine', 'My sources'], ['trusted', 'Trusted sites'], ['youtube', 'YouTube']];
  let h = rootHead('Discover', 'Recipes matched to your cookbook') + '<div class="wrap">'
    + '<div class="bigsearch dtsearch">' + icon('search') + '<input id="dtq" type="search" enterkeyhint="search" maxlength="80" placeholder="Search recipes online" autocomplete="off" aria-label="Search recipes online"><button class="bs-ing dtf' + (n ? ' on' : '') + '" data-act="dtfilter" aria-label="Filters' + (n ? ', ' + n + ' on' : '') + '">' + icon('sliders') + (n || '') + '</button></div>'
    + '<div class="chips scroll-x hf" data-sx="dts">' + src.map(s => '<button class="chip' + (DT.src === s[0] ? ' on' : '') + '" data-act="dtsrc" data-k="' + s[0] + '" aria-pressed="' + (DT.src === s[0]) + '">' + s[1] + '</button>').join('') + '</div>'
    + '<button class="chip dtq" data-act="dtquality">' + icon('sliders') + DT.stars + '+ stars · ' + DT.count + '+ ratings' + icon('back', 'down') + '</button>';
  if (!PREVIEW) h += '<div class="empty small"><h3>Rated recipes aren\'t connected yet</h3><p>This is where recipes with 4.5 stars or more, from 50 or more ratings, will show up.</p></div>';
  else {
    h += '<section class="sec"><div class="sec-h dth"><div><h2>Recommended for you</h2><p class="ph-sub">Example results. These recipes and ratings are made up.</p></div></div>';
    if (items.length) h += '<div class="dtl">' + items.map(dtCard).join('') + '</div>';
    else h += '<div class="empty small"><h3>Nothing meets the bar right now</h3><p>YumYum only shows recipes with ' + DT.stars + ' stars or more from ' + DT.count + ' or more ratings, and it won\'t lower that to fill the page. Try fewer filters or a search.</p><button class="btn ghost" data-act="dtclear">Clear filters</button></div>';
    h += '</section>';
  }
  return h + (canRead() ? '<button class="uwopen dtold" data-act="dtold">' + icon('globe') + '<span><b>Browse ideas from recipe sites</b><small>Real recipes with 4.5+ stars from 50+ ratings on their own page</small></span>' + icon('back', 'flip') + '</button>' : '') + '</div>';
}
const DISC_OLD_VIEW = V.discover;
const discTab = rt => !!rt.tab && !rt.key;
V.discover = rt => discTab(rt) ? discoverTabHTML() : DISC_OLD_VIEW(rt);
function mountDiscoverTab(){
  const q = $('#dtq'); if (!q) return;
  q.addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.preventDefault(); const v = q.value.trim(); q.blur(); if (v) go({name:'discover', key:'q:' + v}); });
}
function dtFilterHTML(){
  const all = dtPool().items;
  return sheetHead('Filters') + '<div class="sh-body">' + DT_GROUPS.map(g => {
    const on = DT.f[g[0]] || [], vals = Array.from(new Set(all.map(it => dtVal(it, g[0])).concat(on))).sort();
    return '<p class="gsub">' + g[1] + '</p><div class="wrapchips dtg">' + vals.map(v => '<button class="chip' + (on.indexOf(v) >= 0 ? ' on' : '') + '" data-act="dtpick" data-g="' + g[0] + '" data-v="' + esc(v) + '" aria-pressed="' + (on.indexOf(v) >= 0) + '">' + esc(v) + '</button>').join('') + '</div>';
  }).join('') + '</div><div class="sh-foot"><button class="btn ghost" data-act="dtclear">Clear</button><button class="btn primary" data-act="closesheet">Show ' + plural(dtItems(dtPool()).length, 'recipe') + '</button></div>';
}
function dtQualityHTML(){
  const row = (g, label, vals, suf) => '<p class="gsub">' + label + '</p><div class="wrapchips dtg">' + vals.map(v => '<button class="chip' + (DT[g] === v ? ' on' : '') + '" data-act="dtmin" data-g="' + g + '" data-v="' + v + '" aria-pressed="' + (DT[g] === v) + '">' + v + suf + '</button>').join('') + '</div>';
  return sheetHead('Quality') + '<div class="sh-body"><p class="dhint">4.5 stars and 50 ratings is the lowest YumYum goes. Recipes with no rating, or no rating count, never show.</p>' + row('stars', 'Stars', [4.5, 4.7, 4.9], '+') + row('count', 'Number of ratings', [50, 100, 500], '+') + '</div><div class="sh-foot"><button class="btn primary wide" data-act="closesheet">Show ' + plural(dtItems(dtPool()).length, 'recipe') + '</button></div>';
}
function dtRedraw(html){ const b = $('#sheet .sheet'); if (html && b) b.innerHTML = html(); refresh(); }
function dtOpen(id){
  const it = dtPool().items.find(x => x.id === id); if (!it) return;
  const r = it.rating;
  openSheet(sheetHead(it.title) + '<div class="sh-body"><p class="exnote">This is a made-up example, so there\'s nothing to open or save.</p><p class="dtc-r big">' + icon('star') + '<i>' + dtStars(it) + '</i> · ' + r.count + ' ratings</p>'
    + '<ul class="tiplist"><li>The site\'s own rating: ' + esc(r.value) + ' out of ' + esc(r.best) + ', checked ' + esc(fmtDate(r.at)) + '</li><li>From ' + esc(YQual.hostOf(it.url)) + (it.video ? ', the creator\'s own website, with their video' : '') + '</li><li>Why it\'s here: ' + esc(it.why) + '</li></ul></div>'
    + '<div class="sh-foot"><button class="btn ghost" data-act="dtnope" data-id="' + esc(id) + '">Not for me</button><button class="btn ghost" data-act="dtblock" data-id="' + esc(id) + '">Hide this site</button></div>', {label:it.title});
}
Object.assign(B3_ACTS, {
  dtsrc: t => { DT.src = t.dataset.k; refresh(); },
  dtfilter: () => openSheet(dtFilterHTML(), {label:'Filters'}),
  dtquality: () => openSheet(dtQualityHTML(), {label:'Quality'}),
  dtpick: t => { const g = t.dataset.g, v = t.dataset.v, a = DT.f[g] || []; DT.f[g] = a.indexOf(v) >= 0 ? a.filter(x => x !== v) : a.concat(v); dtRedraw(dtFilterHTML); },
  dtmin: t => { DT[t.dataset.g] = +t.dataset.v; dtRedraw(dtQualityHTML); },
  dtclear: () => { DT.f = {}; DT.src = 'all'; DT.stars = 4.5; DT.count = 50; dtRedraw($('#sheet').hidden ? null : dtFilterHTML); },
  dtopen: t => dtOpen(t.dataset.id),
  dtsave: () => toast('Just an example. Saving comes with real sources.'),
  dtnope: t => { const id = t.dataset.id; DT.nope.add(id); closeSheet(); refresh(); toast('You won\'t see that one.', {label:'Undo', fn:() => { DT.nope.delete(id); refresh(); }}); },
  dtblock: t => { const it = dtExamples().find(x => x.id === t.dataset.id), h = it && YQual.hostOf(it.url); if (!h) return; DT.blocked.add(h); closeSheet(); refresh(); toast('Hid that site.', {label:'Undo', fn:() => { DT.blocked.delete(h); refresh(); }}); },
  dtold: () => go({name:'discover', key:'foryou'})
});

