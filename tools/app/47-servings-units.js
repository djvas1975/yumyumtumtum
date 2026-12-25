/* ---------- servings and units on the recipe page (Batch 3, B3.2): only what you see changes, never the saved recipe ---------- */
// Servings: ½×, 1×, 1½×, 2× chips, and a stepper for any whole number when the recipe says how many it serves. The
// choice stays while the recipe (or its cooking session) is open and goes back to the recipe's own afterwards: a saved
// scale would sync and surprise the other device. Units (As written / US / Metric) is one setting, `settings.units`,
// synced as one value (newer wins). Amounts come from lib/qty.js and lib/convert.js (copied in as YQty and YConv); a
// line they can't read is shown exactly as written and marked. B3_ACTS holds Batch 3's tap handlers (added to A in
// the events part).
const SCALE = {}; // recipe id -> factor (1 = as written)
const B3_ACTS = {};
const SV_CHIPS = [[0.5, '½×'], [1, '1×'], [1.5, '1½×'], [2, '2×']];
function unitsSys(){ const u = Store.settings && Store.settings.units; return u === 'us' || u === 'metric' ? u : ''; }
function baseServings(r){ const m = String((r && r.servings) || '').match(/\d+(?:\.\d+)?/); const n = m ? +m[0] : 0; return n > 0 && n <= 200 ? n : 0; }
function scaleOf(id){ const f = SCALE[id]; return f > 0 ? f : 1; }
function hasKitchenScale(){ const g = Store.settings && Store.settings.gear; return Array.isArray(g) && g.indexOf('scale') >= 0; }
const FUZZY_OK = /\b(?:to taste|as needed|as desired|if desired|for garnish|optional)\b/i;
// one ingredient line as shown: {text, orig (the recipe's words when changed), mark ('as written' | ''), why (2.9.3: 'tiny',
// too small to show at this size; 'multi', more than one amount in the line)}
function viewLine(x, f, sys){
  if (isHead(x) || (f === 1 && !sys)) return {text: x, orig: '', mark: ''};
  let r = null;
  try { r = YConv.line(x, {system: sys, f: f, scale: hasKitchenScale()}); } catch (e) { r = null; }
  if (!r) return {text: x, orig: '', mark: f !== 1 ? 'as written' : ''};
  const mark = !r.ok ? 'as written' : (f !== 1 && r.kind === 'fuzzy' && !FUZZY_OK.test(x)) ? 'as written' : '';
  return {text: r.text, orig: r.text !== x ? x : '', mark: mark, why: mark ? r.why || '' : ''};
}
// why a line is kept as written, in words (2.9.3)
function keptWhy(v, f){
  if (v.why === 'tiny') return ' Too small to measure at this size. Use a tiny pinch, less than this';
  if (v.why === 'multi') return f !== 1 ? ' It has more than one amount, so it isn\'t changed. Use ' + (f === 0.5 ? '½' : f === 1.5 ? '1½' : svFmt(f)) + '× each' : ' It has more than one amount, so its units aren\'t changed';
  return f !== 1 ? ' YumYum can\'t tell how much, so it isn\'t changed' : '';
}
// a step as shown (corrective patch, Dec 24, 2026): amounts of the recipe's own ingredients follow the servings and
// units chosen (YConv.step); an amount YumYum can't tie to an ingredient stays as written and is marked; temperatures
// change with Units. Recipe page, cooking mode and print all use it, so they agree.
const STEP_ING = new Map(); // recipe id -> {sig, set}: its ingredient names, as whole phrases
function stepIng(r){
  const sig = JSON.stringify(r.ingredients || []), hit = STEP_ING.get(r.id);
  if (hit && hit.sig === sig) return hit.set;
  let set; try { set = YConv.ingNames(r.ingredients || []); } catch (e) { set = new Set(); } // whole ingredient names (2.9.2)
  STEP_ING.set(r.id, {sig: sig, set: set}); return set;
}
function stepParts(r, x, f, sys){
  if (f == null) f = scaleOf(r.id); if (sys == null) sys = unitsSys();
  if (isHead(x)) return {parts: [{t: x, k: 'p'}], text: x, plain: x, marks: 0};
  try { return YConv.step(x, stepIng(r), {f: f, system: sys, scale: hasKitchenScale()}); } catch (e) { return {parts: [{t: x, k: 'p'}], text: x, plain: x, marks: 0}; }
}
function viewStep(x, sys, r, f){ if (r) return stepParts(r, x, f, sys).plain; if (!sys || isHead(x)) return x; try { return YConv.temps(x, sys).text; } catch (e) { return x; } }
// a step's text as HTML: changed amounts lightly marked (the recipe's own words on a long press / hover), unsure ones
// left as written with an "as written" tag
function stepHTML(r, x, f, sys){
  const sp = stepParts(r, x, f, sys);
  return sp.parts.map(p => p.k === 's' ? '<span class="qsc" title="Recipe says: ' + esc(p.o || '') + '">' + esc(p.t) + '</span>'
    : p.k === 'a' ? '<span class="qasis">' + esc(p.t) + '</span><span class="aswr qtag">as written</span>' : esc(p.t)).join('');
}
function stepMarks(r){ const f = scaleOf(r.id), sys = unitsSys(); if (f === 1 && !sys) return 0; return (r.steps || []).reduce((n, x) => n + (isHead(x) ? 0 : stepParts(r, x, f, sys).marks), 0); }
// the lines to hand on (grocery list, cooking mode): scaled amounts in the recipe's own units
function scaledLines(r, f){ const ing = r.ingredients || []; if (!(f > 0) || f === 1) return ing.slice(); return ing.map(x => viewLine(x, f, '').text); }
function svFmt(n){ return (Math.round(n * 100) / 100).toString(); }
function svHTML(r){
  const f = scaleOf(r.id), sys = unitsSys(), base = baseServings(r);
  const shown = base ? base * f : 0;
  const whole = base && Math.abs(shown - Math.round(shown)) < 0.01;
  const line = base ? (f === 1 ? 'Makes ' + plural(base, 'serving') : 'Recipe makes ' + svFmt(base) + ' · showing ' + svFmt(shown)) : (f === 1 ? 'As written' : 'Showing ' + svFmt(f) + '× the recipe');
  let h = '<div class="svcard"><div class="svrow"><div class="svt"><span class="lbl2">Servings</span><b>' + esc(line) + '</b></div>';
  if (base) h += '<button class="iconbtn" data-act="svstep" data-svd="-1" aria-label="Fewer servings"' + (whole && Math.round(shown) <= 1 ? ' disabled' : '') + '>' + icon('minus') + '</button>'
    + '<b class="svn" aria-live="polite">' + esc(svFmt(shown)) + '</b>'
    + '<button class="iconbtn" data-act="svstep" data-svd="1" aria-label="More servings"' + (shown >= 99 ? ' disabled' : '') + '>' + icon('plus') + '</button>';
  h += '</div><div class="svchips">' + SV_CHIPS.map(c => '<button class="chip' + (Math.abs(f - c[0]) < 0.001 ? ' on' : '') + '" data-act="svset" data-sv="' + c[0] + '" aria-pressed="' + (Math.abs(f - c[0]) < 0.001) + '">' + c[1] + '</button>').join('') + '</div>'
    + '<span class="lbl2 svl">Units</span><div class="seg2" role="radiogroup" aria-label="Units">'
    + [['', 'As written'], ['us', 'US'], ['metric', 'Metric']].map(u => '<button role="radio" aria-checked="' + (sys === u[0]) + '"' + (sys === u[0] ? ' class="on"' : '') + ' data-act="svunits" data-units="' + (u[0] || 'asis') + '">' + u[1] + '</button>').join('') + '</div>';
  if (f !== 1) h += '<p class="svnote">' + icon('alert') + '<span>Cook times, pan sizes and pressure-cooker times don\'t scale. Check your pan, or the maker\'s manual for fill limits.</span></p>';
  else if (sys) h += '<p class="svnote soft">' + icon('alert') + '<span>Changed with standard kitchen measures. Cans, packages and pan sizes stay as written, and temperatures keep the recipe\'s own in brackets.</span></p>';
  return h + '</div>';
}
// the ingredient list's rows, as shown
function ingRowsHTML(r, checked, SW){
  const f = scaleOf(r.id), sys = unitsSys();
  return (r.ingredients || []).map((x, i) => {
    if (isHead(x)) return '<li class="ihead">' + esc(x.slice(3)) + '</li>';
    const v = viewLine(x, f, sys);
    const sub = v.mark ? '<small class="orig"><span class="aswr">As written</span>' + esc(keptWhy(v, f)) + '</small>' : v.orig ? '<small class="orig">Original: ' + esc(v.orig) + '</small>' : '';
    return '<li><label><input type="checkbox" data-chk="' + i + '"' + (checked[i] ? ' checked' : '') + '><span>' + esc(v.text) + sub + '</span></label>'
      + (SW[i] ? '<button class="swapbtn' + (SW[i].now ? ' now' : '') + '" data-swap="' + i + '" aria-label="Swaps for ' + esc(SW[i].sw.name) + '">' + icon('swap') + 'Swap</button>' : '') + '</li>';
  }).join('');
}
function svRedraw(){ const y = window.scrollY; refresh(); window.scrollTo(0, y); }
function svStep(id, d){
  const r = Store.recipes.get(id); if (!r) return;
  const base = baseServings(r); if (!base) return;
  const shown = base * scaleOf(id);
  let n = d > 0 ? Math.floor(shown + 0.001) + 1 : Math.ceil(shown - 0.001) - 1;
  n = Math.max(1, Math.min(99, n));
  SCALE[id] = n / base; if (Math.abs(SCALE[id] - 1) < 0.001) delete SCALE[id];
  svRedraw();
}
Object.assign(B3_ACTS, {
  svstep: t => svStep(cur().id, +t.dataset.svd),
  svset: t => { const id = cur().id, f = +t.dataset.sv; if (f === 1) delete SCALE[id]; else SCALE[id] = f; svRedraw(); },
  svorig: () => { delete SCALE[cur().id]; svRedraw(); },
  svunits: t => { const u = t.dataset.units === 'us' || t.dataset.units === 'metric' ? t.dataset.units : 'asis'; if ((Store.settings.units || 'asis') === u) return; const y = window.scrollY; putSettings({units: u}); window.scrollTo(0, y); }
});
// a recipe that's no longer open (on the screen stack, or as its cooking session) goes back to its own servings
function svPrune(){
  Object.keys(SCALE).forEach(id => { if (!stack.some(x => (x.name === 'recipe' || x.name === 'cookmode') && x.id === id) && !(typeof COOKING !== 'undefined' && COOKING && COOKING.id === id)) delete SCALE[id]; });
}
