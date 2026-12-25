/* ---------- swaps and cookware tips on the recipe page (data and rules in lib/kitchen.js) ---------- */
// for each ingredient line: {sw, now} where now = you're missing it and have what a swap uses
function ingSwaps(ing){
  const P = hasKitchen() ? myPantry() : null; let extra = false;
  return (ing || []).map(l => {
    if (isHead(l)) { extra = EXTRA_HEAD.test(l); return null; }
    const sw = swapFor(l); if (!sw) return null;
    let now = false;
    if (P) {
      const r = readIngredient(l, extra);
      const missing = !r.optional && r.ids.length && !(r.alt ? r.ids.some(id => pantryHas(P, id)) : r.ids.every(id => pantryHas(P, id)));
      now = !!(missing && sw.o.some(o => swapHave(o, P)));
    }
    return {sw:sw, now:now};
  });
}
function swapNowHTML(SW){
  const now = SW.map((x, i) => x && x.now ? i : -1).filter(i => i >= 0).slice(0, 4);
  if (!now.length) return '';
  const P = myPantry();
  return '<div class="swapnow"><span>' + icon('swap') + 'Swaps you can make with what you have:</span><div class="wrapchips">'
    + now.map(i => { const o = SW[i].sw.o.find(x => swapHave(x, P)); return '<button class="chip sm" data-swap="' + i + '">No ' + esc(lc(SW[i].sw.name)) + '? ' + esc(o.t) + '</button>'; }).join('') + '</div></div>';
}
function openSwap(i){
  const r = Store.recipes.get(cur().id); if (!r) return;
  const line = (r.ingredients || [])[i]; const sw = line && swapFor(line); if (!sw) return;
  const P = hasKitchen() ? myPantry() : null;
  const opts = sw.o.map(o => { const have = swapHave(o, P); return '<div class="swopt' + (have ? ' have' : '') + '"><div class="swt"><b>' + esc(o.t) + '</b>' + (have ? '<span class="swhave">' + icon('check') + 'You have this</span>' : '') + '</div><p>' + esc(o.d) + '</p></div>'; }).join('');
  const ext = sw.o.some(o => o.src === 'ext');
  openSheet(sheetHead('Swap for ' + lc(sw.name)) + '<div class="sh-body"><p class="dhint">The recipe calls for <b>' + esc(line) + '</b></p>' + opts
    + '<p class="hint swnote">' + (ext ? 'Amounts come from university extension swap charts. ' : '') + 'A swap can change the taste or texture a little.</p></div>'
    + '<div class="sh-foot"><button class="btn ghost" data-act="closesheet">Close</button><button class="btn primary" data-act="swapnote" data-id="' + esc(r.id) + '" data-i="' + i + '">' + icon('edit') + 'Add to notes</button></div>', {label:'Swap for ' + lc(sw.name)});
}
function saveSwapNote(id, i){
  const r = Store.recipes.get(id); if (!r) return;
  const line = (r.ingredients || [])[i]; const sw = line && swapFor(line); if (!sw) return;
  const P = hasKitchen() ? myPantry() : null;
  const o = sw.o.find(x => swapHave(x, P)) || sw.o[0];
  const note = 'Swap for ' + lc(sw.name) + ': ' + o.t + '. ' + o.d;
  if ((r.notes || '').indexOf(note) >= 0) { closeSheet(); toast('Already in your notes'); return; }
  putRecipe(Object.assign({}, r, {notes:((r.notes || '').trim() ? r.notes.trim() + '\n' : '') + note, updatedAt:now()}));
  closeSheet(); toast('Saved to My notes');
}
// "3 things for this recipe are on your list"
function onListHTML(r){
  const n = groceryList().filter(x => !x.done && (x.recipes || []).some(q => q.id === r.id || (q.title && q.title === r.title))).length;
  if (!n) return '';
  return '<p class="onlist">' + icon('cart') + '<span>' + plural(n, 'thing') + ' for this recipe ' + (n === 1 ? 'is' : 'are') + ' on your list. <button class="linkbtn sm" data-act="seelist" data-id="' + esc(r.id) + '">See ' + (n === 1 ? 'it' : 'them') + '</button></span></p>';
}
// "What you'll need": every pan, appliance and tool, each with the step it came from (or why it's a good guess)
// Batch 3: with My kitchen set, each item says whether you have it, or what to use instead (lib/kitchen.js TOOLS)
function gearOwnHTML(id){
  const own = gearOwned(id);
  if (own === true) return '<small class="gown ok">' + icon('check') + 'You have it</small>';
  if (own === false) { const t = TOOLS.find(x => x.id === id); return '<small class="gown no">' + (t && t.alt ? esc(t.alt) : 'Not in My kitchen') + '</small>'; }
  return '';
}
function gearListHTML(G, checked){
  return '<p class="gsub">What you\'ll need</p><ul class="ing gear">' + G.map(g => '<li><label><input type="checkbox" data-chk="g:' + esc(g.id) + '"' + (checked['g:' + g.id] ? ' checked' : '') + '><span>' + esc(g.name)
    + '<small class="gwhy' + (g.kind === 'likely' || g.kind === 'suggested' ? ' guess' : '') + '">' + esc(g.why) + '</small>' + gearOwnHTML(g.id) + '</span></label></li>').join('') + '</ul>'
    + '<p class="hint gnote">Tap to check off what you\'ve got out.</p>';
}
function cookwareHTML(K, G, checked){
  G = G || []; checked = checked || {};
  if (!G.length && !K.tools.length && !K.extra.length && !K.temps.length) return '';
  return '<div class="block" id="sec-equip"><h2>Cookware &amp; tips</h2>'
    + (G.length ? gearListHTML(G, checked) : K.extra.length ? '<div class="wrapchips eqx">' + K.extra.map(x => '<span class="tool">' + esc(x) + '</span>').join('') + '</div>' : '')
    + K.tools.map(t => '<div class="tcard"><div class="tc-h">' + icon('pot') + '<b>' + esc(t.name) + '</b></div><p>' + esc(t.tip) + '</p>' + (t.alt ? '<p class="tc-alt">' + esc(t.alt) + '</p>' : '') + '</div>').join('')
    + (K.temps.length ? '<div class="tcard temp"><div class="tc-h">' + icon('therm') + '<b>Is it done? Check with a meat thermometer</b></div><ul>' + K.temps.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul><p class="tc-alt">Safe temperatures from the USDA. Check the thickest part.</p></div>' : '')
    + '</div>';
}

