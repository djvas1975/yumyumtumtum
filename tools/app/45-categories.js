/* ---------- recipe categories: Main dishes, Sides, Soups, Desserts, and so on ---------- */
const CAT_Q = {main:['easy dinner', 'dinner'], sides:['side dish', 'easy side dish'], apps:['appetizer', 'dip'], soups:['soup', 'stew'], salads:['salad'],
  breakfast:['breakfast', 'brunch'], desserts:['dessert', 'cookies'], baking:['cookies', 'muffins', 'cake'], bread:['bread', 'rolls', 'biscuits'], drinks:['drinks', 'smoothie', 'agua fresca'],
  marinades:['marinade', 'steak marinade', 'chicken marinade', 'carne asada marinade']};
// searches for a category's "New ideas", leaning toward what you like ("chicken soup")
function catFeedQueries(k, P){
  const top = kind => Object.keys(P.w).filter(t => TERM_KIND[t] === kind && P.w[t] >= 1 && !neverHit(t)).sort((a, b) => P.w[b] - P.w[a]);
  const q = (CAT_Q[k] || [k]).slice();
  const prot = top('p')[0], dish = top('d')[0];
  const word = {main:'dinner', soups:'soup', salads:'salad', apps:'appetizer', sides:'side dish', marinades:'marinade'}[k];
  if (prot && word) q.unshift(prot + ' ' + word);
  if (k === 'main' && dish) q.unshift(dish);
  return q.filter((x, i, a) => a.indexOf(x) === i).slice(0, 4);
}
function catRowHTML(all){
  return '<div class="row scroll-x" data-sx="cats">' + CATS.map(c => {
    const items = all.filter(r => catsOf(r).indexOf(c[0]) >= 0);
    const pic = items.find(r => photoSrc(r));
    return '<button class="cuis' + (items.length ? '' : ' none') + '" data-catgo="' + c[0] + '" aria-label="' + esc(c[1]) + ', ' + plural(items.length, 'recipe') + '">'
      + artHTML({a:c[3], b:c[4], g:c[2]}) + (pic ? imgHTML(pic) : '')
      + '<span class="cuis-shade"></span><span class="cuis-t"><b>' + esc(c[1]) + '</b><small>' + (items.length ? plural(items.length, 'recipe') : 'Find some') + '</small></span></button>';
  }).join('') + '</div>';
}
V.cat = (rt) => {
  const c = catBy(rt.key); if (!c) return missingHTML('That category wasn\'t found.');
  const low = c[1].toLowerCase();
  const mine = sorted(list().filter(r => catsOf(r).indexOf(c[0]) >= 0), 'new');
  const ms = rt.mshown || 12;
  let h = backBar('<div class="ph-t"><h1 class="title sm">' + esc(c[1]) + '</h1><p class="ph-sub">Your recipes and new ones picked for you</p></div>') + '<div class="wrap">'
    + '<button class="kitcard" data-cookcat="' + c[0] + '"><span class="kc-ic">' + icon('pot') + '</span><span class="kc-t"><b>What can I make?</b><small>' + esc(cap1(low)) + ' you can cook with what\'s in your kitchen</small></span>' + icon('back', 'flip') + '</button>'
    + '<section class="sec"><div class="sec-h"><h2>Your ' + esc(low) + '</h2>' + (mine.length ? '<span class="muted">' + mine.length + '</span>' : '') + '</div>'
    + (mine.length ? '<div class="grid">' + mine.slice(0, ms).map(r => card(r)).join('') + '</div>' + (mine.length > ms ? '<div class="morebar"><button class="btn ghost" data-act="catmore">Show more</button></div>' : '')
      : '<p class="dhint">None of your saved recipes are ' + esc(low) + ' yet. Save some from the ideas below.</p>')
    + '</section>';
  if (canRead()) h += '<section class="sec"><div class="sec-h"><h2>New ideas for you</h2></div><div id="catfeed">' + catFeedHTML(rt) + '</div></section>';
  return h + '</div>';
};
function catFeedHTML(rt){
  const key = 'k:' + rt.key; const f = DISC.feeds[key] || {}; const items = feedItems(key); const shown = rt.shown || 12;
  if (f.loading && !items.length) return '<div class="grid">' + skelCards(4) + '</div>';
  if (f.error && !items.length) return '<div class="empty small"><h3>Couldn\'t load recipes</h3><p>' + esc(f.error) + '</p><button class="btn ghost" data-act="catretry">Try again</button></div>';
  if (!items.length) return f.loading || !f.items ? '<div class="grid">' + skelCards(4) + '</div>' : '<p class="dhint">Nothing found right now. Check back in a bit.</p>';
  return '<p class="dhint">Picked from what you save, cook, and rate. Tap ' + icon('x') + ' on anything that\'s not your thing.</p><div class="grid">' + items.slice(0, shown).map(it => dcard(it)).join('') + '</div>'
    + (items.length > shown ? '<div class="morebar"><button class="btn ghost" data-act="dmore">Show more</button></div>' : '') + edamamNote(items.slice(0, shown));
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-pq],[data-prm],[data-pb],[data-psug],[data-nv],[data-nrm],[data-cc],[data-catgo],[data-holgo],[data-holc],[data-cookcat],[data-gtoggle],[data-grm],[data-tlrow]'); if (!t) return;
  const d = t.dataset;
  if (d.gtoggle) { toggleGrocery(d.gtoggle); return; }
  if (d.grm) { removeGrocery(d.grm); return; }
  if (d.tlrow != null) { tlToggle(+d.tlrow); return; }
  if (d.cc != null) { const r = cur(); if ((r.cat || '') === d.cc) return; r.cat = d.cc; r.shown = 12; r.wshown = 12; redrawCook(); clearTimeout(cookTimer); loadCook(false); return; }
  if (d.catgo) { go({name:'cat', key:d.catgo}); return; }
  if (d.holgo) { go({name:'hol', key:d.holgo}); return; }
  if (d.holc != null) { const r = cur(); if ((r.course || '') === d.holc) return; r.course = d.holc; r.shown = 12; refresh(); loadFeed(holKey(r)); return; }
  if (d.cookcat != null) { go({name:'cook', cat:d.cookcat}); return; }
  if (d.pq) togglePantry(d.pq);
  else if (d.prm) removePantry(d.prm);
  else if (d.pb) toggleBasic(d.pb);
  else if (d.psug) { addPantryId(d.psug); const i = $('#pq'); if (i) i.value = ''; drawSug(''); }
  else if (d.nv) addNever(d.nv);
  else if (d.nrm) removeNever(d.nrm);
});
// keep the keyboard up while adding foods
document.addEventListener('pointerdown', e => { if (e.target.closest('[data-psug],#pqform button') && document.activeElement && document.activeElement.id === 'pq') e.preventDefault(); });
document.addEventListener('toggle', e => { const t = e.target; if (t.id === 'kquick') cur().quickOpen = t.open; else if (t.id === 'kbasics') cur().basicsOpen = t.open; }, true);

