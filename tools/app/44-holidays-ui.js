/* ---------- holidays & seasons (v2.6): the calendar and food words are in lib/holidays.js ---------- */
const holKey = r => 'h:' + r.key + (r.course ? ':' + r.course : '');
const fmtMD = d => d.toLocaleDateString('en-US', {month:'short', day:'numeric'});
// "Thursday, Nov 26", "Dec 24–25", "Dec 4–11"
function holDateText(n){
  if (+n.start === +n.end) return n.start.toLocaleDateString('en-US', {weekday:'long', month:'short', day:'numeric'});
  return fmtMD(n.start) + '–' + (n.start.getMonth() === n.end.getMonth() ? n.end.getDate() : fmtMD(n.end));
}
const seasonStart = (h, now) => { const t = new Date(now.getFullYear(), now.getMonth(), now.getDate()); let d = new Date(t.getFullYear(), h.start[0], h.start[1]); if (d < t) d = new Date(t.getFullYear() + 1, h.start[0], h.start[1]); return d; };
// what a tile or row says under the name
function holSub(h, now){
  if (h.start) { const se = holSeason(now); return se.season.id === h.id ? 'Now through ' + fmtMD(se.until) : 'Starts ' + fmtMD(seasonStart(h, now)); }
  const n = holNext(h, now); return n ? holWhen(n, now) : 'No date yet';
}
const holCount = (h, all) => all.filter(r => holMatch(r, h)).length;
// next to a full date: "Today", "Tomorrow", "In 5 days" (not the weekday again)
const holSoon = (n, now) => n.days <= 1 ? holWhen(n, now) : 'In ' + n.days + ' days';
function holTile(h, sub, count){
  return '<button class="cuis hol" data-holgo="' + h.id + '" aria-label="' + esc(h.name + ', ' + sub) + '"><span class="hol-bg" style="--a:' + h.a + ';--b:' + h.b + '"></span>'
    + '<span class="hol-emo" aria-hidden="true">' + h.emoji + '</span>' + (count ? '<span class="hol-n">' + count + ' saved</span>' : '')
    + '<span class="cuis-shade"></span><span class="cuis-t"><b>' + esc(h.name) + '</b><small>' + esc(sub) + '</small></span></button>';
}
// Home: holidays in the next 45 days, then the season, then All holidays
function holHomeSec(all){
  const now = new Date(), se = holSeason(now);
  const tiles = holUpcoming(now).map(x => holTile(x.h, holWhen(x.n, now), holCount(x.h, all)))
    .concat(holTile(se.season, 'Now through ' + fmtMD(se.until), holCount(se.season, all)))
    .concat('<button class="cuis hol" data-holgo="_all" aria-label="All holidays"><span class="hol-bg" style="--a:#9575B8;--b:#3E2A5B"></span><span class="hol-emo" aria-hidden="true">📅</span><span class="cuis-shade"></span><span class="cuis-t"><b>All holidays</b><small>Plan ahead</small></span></button>');
  return sec('Holidays &amp; seasons', '<div class="row scroll-x" data-sx="hol">' + tiles.join('') + '</div>');
}
function holRowsHTML(hs, now, all){
  return '<div class="holrows">' + hs.map(h => '<button class="holrow" data-holgo="' + h.id + '"><span class="he" style="--a:' + h.a + ';--b:' + h.b + '" aria-hidden="true">' + h.emoji + '</span>'
    + '<span class="ht"><b>' + esc(h.name) + '</b><small>' + esc(h.start ? holSub(h, now) : (() => { const n = holNext(h, now); return n ? holDateText(n) : 'No date yet'; })()) + (holCount(h, all) ? ' · ' + plural(holCount(h, all), 'recipe') + ' saved' : '') + '</small></span>'
    + (h.start ? '' : (() => { const n = holNext(h, now); return n ? '<span class="hw">' + esc(holSoon(n, now)) + '</span>' : ''; })()) + icon('back', 'flip') + '</button>').join('') + '</div>';
}
// every holiday, soonest first, then the seasons
function holAllHTML(){
  const now = new Date(), all = list();
  const hs = HOLIDAYS.map(h => ({h:h, n:holNext(h, now)})).sort((a, b) => (a.n ? +a.n.start : 9e15) - (b.n ? +b.n.start : 9e15)).map(x => x.h);
  return backBar('<div class="ph-t"><h1 class="title sm">Holidays &amp; seasons</h1><p class="ph-sub">Ideas for every one, and your recipes for it</p></div>') + '<div class="wrap">'
    + '<section class="sec"><div class="sec-h"><h2>Holidays</h2></div>' + holRowsHTML(hs, now, all) + '</section>'
    + '<section class="sec"><div class="sec-h"><h2>Seasons</h2></div>' + holRowsHTML(HOL_SEASONS, now, all) + '</section></div>';
}
V.hol = (rt) => {
  if (rt.key === '_all') return holAllHTML();
  const h = holById(rt.key); if (!h) return missingHTML('That holiday wasn\'t found.');
  const now = new Date(), all = list(), n = h.start ? null : holNext(h, now);
  const sub = h.start ? holSub(h, now) : n ? holDateText(n) + ' · ' + holSoon(n, now) : 'No date for this one yet';
  const mine = sorted(all.filter(r => holMatch(r, h)), 'new'), ms = rt.mshown || 12, course = rt.course || '';
  let html = backBar('<div class="ph-t"><h1 class="title sm">' + h.emoji + ' ' + esc(h.name) + '</h1><p class="ph-sub">' + esc(sub) + '</p></div>') + '<div class="wrap">'
    + '<section class="sec"><div class="sec-h"><h2>Your ' + esc(h.name) + ' recipes</h2>' + (mine.length ? '<span class="muted">' + mine.length + '</span>' : '') + '</div>'
    + (mine.length ? '<div class="grid">' + mine.slice(0, ms).map(r => card(r)).join('') + '</div>' + (mine.length > ms ? '<div class="morebar"><button class="btn ghost" data-act="holmore">Show more</button></div>' : '')
      : '<p class="dhint">Nothing saved for ' + esc(h.name) + ' yet. Tap ' + icon('heart') + ' on an idea below and it shows up here.</p>')
    + '</section>';
  if (canRead()) html += '<section class="sec"><div class="sec-h"><h2>Ideas for ' + esc(h.name) + '</h2></div>'
    + (h.courses.length > 1 ? '<div class="chips scroll-x" data-sx="holc">' + [['', 'All']].concat(h.courses.map(c => [c[0], c[1]])).map(c => '<button class="chip' + (c[0] === course ? ' on' : '') + '" data-holc="' + c[0] + '">' + esc(c[1]) + '</button>').join('') + '</div>' : '')
    + '<div id="holfeed">' + holFeedHTML(rt) + '</div></section>';
  const next = holUpcoming(now, 120).map(x => x.h).filter(x => x.id !== h.id).slice(0, 3);
  html += '<section class="sec"><div class="sec-h"><h2>Coming up</h2><button class="link" data-holgo="_all">All holidays</button></div>' + holRowsHTML(next.length ? next : HOL_SEASONS.filter(x => x.id !== h.id).slice(0, 2), now, all) + '</section>';
  return html + '</div>';
};
function holFeedHTML(rt){
  const key = holKey(rt), f = DISC.feeds[key] || {}, items = feedItems(key), shown = rt.shown || 12;
  if (f.loading && !items.length) return '<div class="grid">' + skelCards(4) + '</div>';
  if (f.error && !items.length) return '<div class="empty small"><h3>Couldn\'t load ideas</h3><p>' + esc(f.error) + '</p><button class="btn ghost" data-act="holretry">Try again</button></div>';
  if (!items.length) return f.loading || !f.items ? '<div class="grid">' + skelCards(4) + '</div>' : '<p class="dhint">Nothing found right now. Check back in a bit.</p>';
  return '<div class="grid">' + items.slice(0, shown).map(it => dcard(it)).join('') + '</div>'
    + (items.length > shown ? '<div class="morebar"><button class="btn ghost" data-act="dmore">Show more</button></div>' : '') + edamamNote(items.slice(0, shown));
}
// Edamam's free plan asks for "Powered by Edamam" with the results it finds (api/discover.js)
const edamamNote = items => items.some(it => it.by === 'edamam') ? '<p class="ednote">Some ideas found with <a href="https://developer.edamam.com" target="_blank" rel="noopener noreferrer">Powered by Edamam</a></p>' : '';


/* ---------- a recipe's holidays, chosen by hand (Batch 2) ---------- */
// Each tap is saved right away (r.hols = added, r.holsOff = taken off though its name matches), so closing the sheet
// any way keeps what was chosen. Both lists sync item by item (lib/sync.js SETS). Seasons aren't listed: they're matched
// loosely by words and only shown as a season.
let HS = null; // {id, order} while the Holidays sheet is open
const holOn = r => HOLIDAYS.filter(h => holMatch(r, h));
function holMenuSub(r){
  const on = holOn(r).map(h => h.name);
  return on.length ? on.slice(0, 3).join(', ') + (on.length > 3 ? ' +' + (on.length - 3) + ' more' : '') : 'None yet · add some';
}
function openHolSheet(id){
  const r = Store.recipes.get(id); if (!r) return;
  const now = new Date(), when = h => { const n = holNext(h, now); return n ? +n.start : 9e15; };
  // the ones it's on first, then the rest soonest first; the order stays put while the sheet is open
  HS = {id: id, order: HOLIDAYS.slice().sort((a, b) => (holMatch(r, b) - holMatch(r, a)) || (when(a) - when(b))).map(h => h.id)};
  openSheet(holSheetHTML(), {label: 'Holidays'});
}
function holSheetHTML(){
  const r = Store.recipes.get(HS.id) || {};
  const rows = HS.order.map(k => HOLIDAYS.find(h => h.id === k)).filter(Boolean).map(h => {
    const why = holWhy(r, h), on = holMatch(r, h);
    const sub = why === 'added' ? 'You added it' : why === 'auto' ? 'Its name or tags say so' : why === 'off' ? 'Taken off · tap to put it back' : '';
    return '<button class="htg' + (on ? ' on' : '') + (why === 'off' ? ' off' : '') + '" role="checkbox" aria-checked="' + on + '" data-act="holpick" data-hol="' + h.id + '">'
      + '<span class="hbx" aria-hidden="true"></span><span class="he" style="--a:' + h.a + ';--b:' + h.b + '" aria-hidden="true">' + h.emoji + '</span>'
      + '<span class="ht"><b>' + esc(h.name) + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span></button>';
  }).join('');
  const mine = (r.hols && r.hols.length) || (r.holsOff && r.holsOff.length);
  return sheetHead('Which holidays is it for?') + '<div class="sh-body"><p class="dhint">YumYum matches some by the name. Add or take off any. <b>' + esc(r.title || 'This recipe')
    + '</b> shows on those holidays\' pages, on all your devices.</p><div class="htgs">' + rows + '</div></div>'
    + '<div class="sh-foot">' + (mine ? '<button class="linkbtn sm" data-act="holauto">Let YumYum pick again</button>' : '<span></span>')
    + '<button class="btn primary" data-act="closesheet">Done</button></div>';
}
function holSave(change){
  const r = HS && Store.recipes.get(HS.id); if (!r) return;
  const next = Object.assign({}, r, change);
  ['hols', 'holsOff'].forEach(k => { if (!next[k] || !next[k].length) delete next[k]; });
  putRecipe(next);
  const b = $('#sheet .sheet'); if (b) { const y = (b.querySelector('.sh-body') || {}).scrollTop || 0; b.innerHTML = holSheetHTML(); const sb = b.querySelector('.sh-body'); if (sb) sb.scrollTop = y; }
}
function holPick(k){
  const r = HS && Store.recipes.get(HS.id), h = HOLIDAYS.find(x => x.id === k); if (!r || !h) return;
  // a holiday taken off though its name matches goes back to matching; anything else flips
  if (holWhy(r, h) === 'off') holSave({holsOff: (r.holsOff || []).filter(x => x !== k)});
  else holSave(holSet(r, h, !holMatch(r, h)));
}
function holAutoAgain(){ holSave({hols: undefined, holsOff: undefined}); toast('YumYum picks its holidays by the name again'); }
