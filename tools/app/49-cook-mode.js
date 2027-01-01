/* ---------- cooking mode (Batch 3, B3.6): Before you start, one step at a time, then Finished ---------- */
// Start cooking on the recipe page opens it full screen. Before you start is the prep list (lib/cookmode.js), only what
// the recipe says, at the servings and units chosen on the recipe page; its ticks stay on this device (yyt-prep-v1).
// Then one step at a time in large text, with the ingredients that step uses, time chips for the timers, Read aloud (the
// phone's own voice; no voice commands), Show all ingredients, Back and Next (or swipe). The screen stays on (Wake Lock)
// while it's open, and says so plainly when the phone won't. The session (recipe, step, servings, start time) is kept in
// yyt-cook-v1, so switching apps or a reload comes back to the same step, and Home shows Continue cooking. Finished:
// Made it (the usual made log, counted once), a rating and a note for next time (added to My notes).
let COOKING; // {id, step: 'prep' | step number (0-based, of the real steps) | 'done', f, at, made}
const COOK_KEY = 'yyt-cook-v1', PREP_KEY = 'yyt-prep-v1', COOK_HOURS = 12;
let CM_WAKE = null, CM_WAKE_STATE = '', CM_SAY = false;
function cookState(){
  if (COOKING === undefined) {
    COOKING = null;
    try { const c = JSON.parse(localStorage.getItem(COOK_KEY) || 'null'); if (c && c.id && Date.now() - (+c.at || 0) < COOK_HOURS * 3600e3) COOKING = c; } catch (e) {}
  }
  if (COOKING && Store.recipes.size && !Store.recipes.get(COOKING.id)) { COOKING = null; cookSave(); }
  return COOKING;
}
function cookSave(){ try { if (COOKING) localStorage.setItem(COOK_KEY, JSON.stringify(COOKING)); else localStorage.removeItem(COOK_KEY); } catch (e) {} }
function prepTicks(id){ try { return (JSON.parse(localStorage.getItem(PREP_KEY) || '{}') || {})[id] || {}; } catch (e) { return {}; } }
function prepTick(id, key, on){
  try { const all = JSON.parse(localStorage.getItem(PREP_KEY) || '{}') || {}; const t = all[id] = all[id] || {}; if (on) t[key] = 1; else delete t[key]; all[id].at = Date.now();
    Object.keys(all).forEach(k => { if (all[k].at && Date.now() - all[k].at > 30 * 864e5) delete all[k]; }); localStorage.setItem(PREP_KEY, JSON.stringify(all)); } catch (e) {}
}
// the recipe as cooking mode shows it: amounts at the chosen servings and units, step temperatures in the chosen system
function cookView(r){
  const f = scaleOf(r.id), sys = unitsSys();
  return Object.assign({}, r, {ingredients: (r.ingredients || []).map(x => viewLine(x, f, sys).text), steps: (r.steps || []).map(x => viewStep(x, sys, r, f))});
}
function realSteps(r){ const out = []; (r.steps || []).forEach((x, i) => { if (!isHead(x)) out.push(i); }); return out; }
function cookPrep(r){ try { return YCook.prepList(cookView(r)); } catch (e) { return []; } }
function cookUses(r){ try { return YCook.stepUses(cookView(r)); } catch (e) { return []; } }
function cookServ(r){ const base = baseServings(r), f = scaleOf(r.id); return base ? svFmt(base * f) + ' servings' : f !== 1 ? svFmt(f) + '× the recipe' : ''; }
function cookSub(r){ const s = unitsSys(); return [r.title || 'Untitled', cookServ(r), s === 'us' ? 'US' : s === 'metric' ? 'Metric' : s === 'weight' ? 'Weight' : ''].filter(Boolean).join(' · '); }
function cookStart(id){
  const r = Store.recipes.get(id); if (!r) return;
  const c = cookState();
  if (!(c && c.id === id && c.step !== 'done')) {
    COOKING = Object.assign({id: id, step: cookPrep(r).length ? 'prep' : 0, f: scaleOf(id), at: Date.now()}, c && c.id === id && c.note ? {note: c.note} : {});
    cookSave();
  }
  go({name: 'cookmode', id: id});
}
function cookResume(){
  const c = cookState(); if (!c) return;
  if (c.f && c.f !== 1) SCALE[c.id] = c.f;
  go({name: 'cookmode', id: c.id});
}
function cookSet(step){
  const c = cookState(); if (!c) return;
  c.step = step; c.f = scaleOf(c.id); cookSave(); sayStop();
  refresh(); window.scrollTo(0, 0);
}
function cookNext(){
  const c = cookState(), r = c && Store.recipes.get(c.id); if (!r) return;
  const n = realSteps(r).length;
  if (c.step === 'prep') cookSet(0);
  else if (typeof c.step === 'number' && c.step + 1 < n) cookSet(c.step + 1);
  else cookSet('done');
}
function cookPrev(){
  const c = cookState(), r = c && Store.recipes.get(c.id); if (!r) return;
  if (c.step === 'done') cookSet(Math.max(0, realSteps(r).length - 1));
  else if (typeof c.step === 'number' && c.step > 0) cookSet(c.step - 1);
  else if (c.step === 0 && cookPrep(r).length) cookSet('prep');
}
function cookEnd(){ COOKING = null; cookSave(); sayStop(); }
// leave keeps the session (Home shows Continue cooking); the recipe page under it is where Back goes
function cookLeave(){
  sayStop();
  const c = cookState(), prev = stack[stack.length - 2];
  if (prev && prev.name === 'recipe' && c && prev.id === c.id) back();
  else if (c) goInstead({name: 'recipe', id: c.id});
  else back();
}
// the phone's Back on the Finished page: a note that's typed but not saved yet is there when cooking is opened again
function noteKeep(){ const c = COOKING, t = $('#cmnote'); if (c && t && c.step === 'done') { c.note = t.value.slice(0, 600); cookSave(); } }
async function cookDone(){
  const c = cookState(), r = c && Store.recipes.get(c.id);
  const ta = $('#cmnote'), note = ta ? ta.value.trim().slice(0, 600) : '';
  if (r && note) {
    const d = new Date(), day = d.toLocaleDateString('en-US', {month: 'short', day: 'numeric'});
    putRecipe(Object.assign({}, r, {notes: ((r.notes || '').trim() ? r.notes.trim() + '\n\n' : '') + day + ': ' + note}));
  }
  const id = c && c.id;
  cookEnd();
  if (note) toast('Note added to My notes');
  const prev = stack[stack.length - 2];
  if (prev && prev.name === 'recipe' && prev.id === id) back(); else if (id) goInstead({name: 'recipe', id: id}); else back();
}
// read aloud: the phone's own voice (free, on the device, works offline when the phone has the voice)
const CAN_SAY = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance === 'function';
function sayText(){
  const c = cookState(), r = c && Store.recipes.get(c.id); if (!r) return '';
  if (c.step === 'prep') return 'Before you start. ' + cookPrep(r).map(x => x.text).join('. ') + '.';
  if (typeof c.step === 'number') { const v = cookView(r), i = realSteps(r)[c.step]; return 'Step ' + (c.step + 1) + '. ' + (v.steps[i] || ''); }
  return '';
}
function sayStop(){ CM_SAY = false; try { if (CAN_SAY) speechSynthesis.cancel(); } catch (e) {} const b = $('[data-act="cooksay"]'); if (b) { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); } }
function sayToggle(){
  if (!CAN_SAY) return;
  if (CM_SAY) { sayStop(); return; }
  const t = sayText(); if (!t) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t); u.lang = 'en-US'; u.rate = 0.95;
    u.onend = u.onerror = () => { CM_SAY = false; const b = $('[data-act="cooksay"]'); if (b) { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); } };
    CM_SAY = true; speechSynthesis.speak(u);
    const b = $('[data-act="cooksay"]'); if (b) { b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); }
  } catch (e) { CM_SAY = false; toast('This phone can\'t read it aloud here.'); }
}
// screen on while cooking mode is open
async function cookWakeOn(){
  if (cur().name !== 'cookmode' || document.hidden) return;
  if (CM_WAKE) return;
  try {
    if (!('wakeLock' in navigator)) throw new Error('no');
    CM_WAKE = await navigator.wakeLock.request('screen');
    CM_WAKE_STATE = 'on';
    CM_WAKE.addEventListener('release', () => { CM_WAKE = null; });
  } catch (e) { CM_WAKE = null; CM_WAKE_STATE = 'no'; }
  cookWakeNote();
}
function cookWakeOff(){ try { if (CM_WAKE) CM_WAKE.release(); } catch (e) {} CM_WAKE = null; }
function cookWakeNote(){
  const el = $('#cmwake'); if (!el) return;
  el.innerHTML = CM_WAKE_STATE === 'no' ? icon('alert') + 'This phone won\'t keep the screen on here. Tap it now and then.' : icon('sun') + 'Screen stays on while you cook';
  el.classList.toggle('no', CM_WAKE_STATE === 'no');
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && cur().name === 'cookmode') cookWakeOn(); });
function cookRoute(r){ if (r.name === 'cookmode') cookWakeOn(); else { cookWakeOff(); sayStop(); } }
function cmTop(r, label){
  const c = cookState(), n = realSteps(r).length;
  const dots = typeof c.step === 'number' ? '<div class="cm-dots" aria-hidden="true">' + realSteps(r).map((x, k) => '<span' + (k <= c.step ? ' class="on"' : '') + '></span>').join('') + '</div>' : '';
  return '<header class="cm-top"><button class="iconbtn" data-act="cookleave" aria-label="Leave cooking mode">' + icon('x') + '</button>'
    + '<div class="cm-prog"><small>' + esc(cookSub(r)) + '</small><b>' + esc(label) + '</b>' + dots + '</div>'
    + (CAN_SAY && c.step !== 'done' ? '<button class="iconbtn' + (CM_SAY ? ' on' : '') + '" data-act="cooksay" aria-pressed="' + CM_SAY + '" aria-label="Read ' + (c.step === 'prep' ? 'the prep list' : 'this step') + ' aloud">' + icon('speaker') + '</button>' : '<span class="cm-sp"></span>')
    + '</header>' + (c.step !== 'done' ? '<p class="cm-wake' + (CM_WAKE_STATE === 'no' ? ' no' : '') + '" id="cmwake">' + (CM_WAKE_STATE === 'no' ? icon('alert') + 'This phone won\'t keep the screen on here. Tap it now and then.' : icon('sun') + 'Screen stays on while you cook') + '</p>' : '');
}
function cmIngRows(r, idx, cls){
  const v = cookView(r), checked = CHECKS[r.id] || {};
  return idx.filter(i => v.ingredients[i] != null && !isHead(v.ingredients[i])).map(i => '<li' + (cls && cls(i) ? ' class="' + cls(i) + '"' : '') + '><label><input type="checkbox" data-chk="' + i + '"' + (checked[i] ? ' checked' : '') + '><span>' + esc(v.ingredients[i]) + cookSubline(r, i) + '</span></label></li>').join('');
}
// Weight mode in cooking mode: the recipe's own amount, or why there's no weight
function cookSubline(r, i){ if (unitsSys() !== 'weight') return ''; const f = scaleOf(r.id), n = weightNote(viewLine(r.ingredients[i], f, 'weight'), f); return n ? '<small class="orig">' + esc(n) + '</small>' : ''; }
// Batch 3, B3.7 fills these in (only checked cards ship)
function cookTipsHTML(r, stepIdx){ return typeof stepTipsHTML === 'function' ? stepTipsHTML(r, stepIdx, 'cook') : ''; }
function cookPrepTip(item){ return typeof prepTipHTML === 'function' ? prepTipHTML(item) : ''; }
V.cookmode = rt => {
  const c = cookState(), r = Store.recipes.get(rt.id);
  if (!r) return missingHTML('This recipe isn\'t here anymore.');
  if (!c || c.id !== r.id) { COOKING = {id: r.id, step: cookPrep(r).length ? 'prep' : 0, f: scaleOf(r.id), at: Date.now()}; cookSave(); return V.cookmode(rt); }
  const steps = realSteps(r), v = cookView(r);
  if (!steps.length && c.step !== 'done' && c.step !== 'prep') c.step = 'done';
  if (c.step === 'prep') {
    const items = cookPrep(r), t = prepTicks(r.id), done = items.filter(x => t[x.id]).length;
    if (!items.length) { c.step = steps.length ? 0 : 'done'; cookSave(); return V.cookmode(rt); }
    return cmTop(r, 'Before you start') + '<div class="cm-body cm-prepbody"><p class="dhint">Only what the recipe asks for' + (cookServ(r) ? ', at ' + esc(cookServ(r)) : '') + '. Tick things off as you go.</p><ul class="ing cm-prep">'
      + items.map(x => '<li><label><input type="checkbox" data-prep="' + esc(x.id) + '"' + (t[x.id] ? ' checked' : '') + '><span>' + esc(x.text) + '<small class="orig">' + esc(x.optional ? 'Optional · ' + (x.from === 'step' ? 'from step ' + (steps.indexOf(x.step) + 1) : 'for serving') : x.from === 'step' ? 'From step ' + (steps.indexOf(x.step) + 1) : 'From the ingredients') + '</small>' + cookPrepTip(x) + '</span></label></li>').join('')
      + '</ul><p class="hint" id="cmprepn">' + done + ' of ' + items.length + ' done · ticks stay if you leave</p></div>'
      + '<div class="cm-foot"><button class="btn ghost" data-act="cooknext">Skip to steps</button><button class="btn primary" data-act="cooknext">' + (steps.length ? 'Start step 1' : 'Done') + icon('next') + '</button></div>';
  }
  if (c.step === 'done') {
    const n = (r.madeCount || 0);
    const stars = [1, 2, 3, 4, 5].map(k => '<button class="star' + ((r.rating || 0) >= k ? ' on' : '') + '" data-rate="' + k + '" aria-label="Rate ' + k + ' out of 5">' + icon('star') + '</button>').join('');
    return cmTop(r, 'Finished') + '<div class="cm-body cm-fin">' + (hasOwnPhoto(r) ? media(r, 'cm-pic') : '') + '<h1 class="dtitle">Nice cooking!</h1><p class="cm-finsub">' + esc([r.title, cookServ(r)].filter(Boolean).join(' · ')) + '</p>'
      + (c.made ? '<p class="cm-made">' + icon('check') + 'Marked as made · ' + plural(n, 'time') + '</p>' : '<button class="btn made wide" data-act="cookmade">' + icon('check') + 'Made it' + (n ? ' · that\'ll be ' + (n + 1) + ' times' : '') + '</button>')
      + '<p class="lbl2 cm-l">How was it?</p><div class="stars cm-stars">' + stars + '</div>'
      + '<label class="lbl2 cm-l" for="cmnote">A note for next time</label><textarea id="cmnote" class="inp cm-note" rows="3" maxlength="600" placeholder="Swaps, tweaks, who liked it">' + esc((cookState() || {}).note || '') + '</textarea></div>'
      + '<div class="cm-foot"><button class="btn ghost" data-act="cookprev">' + icon('back') + 'Back</button><button class="btn primary" data-act="cookdone">Done</button></div>';
  }
  const k = Math.max(0, Math.min(steps.length - 1, c.step)), i = steps[k];
  if (k !== c.step) { c.step = k; cookSave(); }
  let head = ''; for (let j = i - 1; j >= 0; j--) { if (isHead(r.steps[j])) { head = r.steps[j].slice(3); break; } } // the section this step is in
  const uses = cookUses(r)[i] || [];
  const tt = stepTimes(r.steps[i]).map(o => '<button class="tchip" data-tstart="' + o.ms + '" data-tname="Step ' + (k + 1) + '" data-tsub="' + esc(r.title || '') + '" data-trid="' + esc(r.id) + '" aria-label="Start a ' + esc(o.label) + ' timer">' + icon('timer') + esc(o.label) + '</button>').join('');
  const all = (r.ingredients || []).map((x, j) => j);
  const allHTML = '<aside class="cm-all"><p class="lbl2">Ingredients' + (uses.length ? ' · the bold ones are for this step' : '') + '</p><ul class="ing">' + cmIngRows(r, all, j => uses.indexOf(j) >= 0 ? 'use' : '') + '</ul></aside>';
  return cmTop(r, 'Step ' + (k + 1) + ' of ' + steps.length)
    + '<div class="cm-body cm-step">' + allHTML + '<div class="cm-main">' + (head ? '<p class="cm-head">' + esc(head) + '</p>' : '')
    + '<p class="cm-text">' + stepHTML(r, r.steps[i]) + '</p>' + (tt ? '<div class="tchips cm-t">' + tt + '</div>' : '')
    + (uses.length ? '<div class="cm-uses"><p class="lbl2">For this step' + (cookServ(r) ? ' · ' + esc(cookServ(r)) : '') + '</p><ul class="ing">' + cmIngRows(r, uses) + '</ul></div>' : '')
    + '<div class="cm-more">' + cookTipsHTML(r, i) + '<button class="linkbtn cm-allbtn" data-act="cookall">Show all ingredients</button></div></div></div>'
    + '<div class="cm-foot"><button class="btn ghost" data-act="cookprev"' + (k === 0 && !cookPrep(r).length ? ' disabled' : '') + '>' + icon('back') + 'Back</button><button class="btn primary" data-act="cooknext">' + (k + 1 < steps.length ? 'Next step' : 'Finish') + icon('next') + '</button></div>';
};
function cookAllSheet(){
  const c = cookState(), r = c && Store.recipes.get(c.id); if (!r) return;
  const v = cookView(r), checked = CHECKS[r.id] || {};
  const rows = v.ingredients.map((x, i) => isHead(x) ? '<li class="ihead">' + esc(x.slice(3)) + '</li>' : '<li><label><input type="checkbox" data-chk="' + i + '"' + (checked[i] ? ' checked' : '') + '><span>' + esc(x) + cookSubline(r, i) + '</span></label></li>').join('');
  openSheet(sheetHead('All ingredients' + (cookServ(r) ? ' · ' + cookServ(r) : '')) + '<div class="sh-body"><ul class="ing">' + rows + '</ul></div><div class="sh-foot"><button class="btn primary wide" data-act="closesheet">Back to the step</button></div>', {full: true, label: 'All ingredients'});
}
// swipe left for the next step, right for the one before (a mostly sideways swipe of 60 px or more on the step)
let CM_X = null, CM_Y = 0;
document.addEventListener('touchstart', e => { CM_X = null; if (cur().name !== 'cookmode' || e.touches.length !== 1 || !(e.target.closest && e.target.closest('.cm-body')) || e.target.closest('.tchips, button, input, textarea, label')) return; CM_X = e.touches[0].clientX; CM_Y = e.touches[0].clientY; }, {passive: true});
document.addEventListener('touchend', e => {
  if (CM_X == null || cur().name !== 'cookmode') return; const t = e.changedTouches[0], dx = t.clientX - CM_X, dy = t.clientY - CM_Y; CM_X = null;
  if (Math.abs(dx) >= 60 && Math.abs(dy) < 45) { if (dx < 0) cookNext(); else cookPrev(); }
}, {passive: true});
function prepChanged(t){
  const c = cookState(); if (!c) return;
  prepTick(c.id, t.dataset.prep, t.checked);
  const r = Store.recipes.get(c.id), items = r ? cookPrep(r) : [], tk = prepTicks(c.id), el = $('#cmprepn');
  if (el) el.textContent = items.filter(x => tk[x.id]).length + ' of ' + items.length + ' done · ticks stay if you leave';
}
function continueCookHTML(){
  const c = cookState(), r = c && Store.recipes.get(c.id); if (!r) return '';
  const n = realSteps(r).length;
  const where = c.step === 'prep' ? 'Before you start' : c.step === 'done' ? 'Finished' : 'Step ' + (c.step + 1) + ' of ' + n;
  return '<div class="cookon"><button class="cookon-go" data-act="cookresume">' + icon('pot') + '<span><b>Continue cooking</b><small>' + esc((r.title || 'Untitled') + ' · ' + where) + '</small></span>' + icon('next') + '</button>'
    + '<button class="iconbtn" data-act="cookend" aria-label="Stop cooking ' + esc(r.title || '') + '">' + icon('x') + '</button></div>';
}
Object.assign(B3_ACTS, {
  cookstart: t => cookStart(t.dataset.id || cur().id),
  cookresume: () => cookResume(),
  cookend: () => { cookEnd(); refresh(); },
  cooknext: () => cookNext(),
  cookprev: () => cookPrev(),
  cookleave: () => cookLeave(),
  cooksay: () => sayToggle(),
  cookall: () => cookAllSheet(),
  cookmade: async () => { const c = cookState(); if (!c) return; const before = (Store.recipes.get(c.id) || {}).madeCount || 0; await markMade(c.id); const r = Store.recipes.get(c.id); if (r && (r.madeCount || 0) > before) { c.made = true; cookSave(); refresh(); } },
  cookdone: () => cookDone()
});
