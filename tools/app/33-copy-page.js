/* ---------- copy it from the page: when a site won't let the reader in at all ---------- */
// Open the page, long-press, Select all, Copy, come back: a prompt with one button pastes it, and
// recipeFromPage() picks the recipe card out of the whole page.
let CP = null; // {kind:'form'|'recipe', id, url, at}
const CP_FAIL = new Set();
function copyCardHTML(kind, id){
  const a = ' data-k="' + kind + '" data-id="' + esc(id || '') + '"';
  return '<div class="cpcard"><b>Copy it from the page instead</b><span>The site won\'t let the recipe reader in, but you can copy the page and YumYum picks out the recipe.</span>'
    + '<ol class="cpsteps"><li>Tap <b>Open the page</b>.</li><li>Long-press any word, tap <b>Select all</b>, then <b>Copy</b>.</li><li>Come back. YumYum asks to paste it. Tap <b>Paste the recipe</b>.</li></ol>'
    + '<div class="opt-b"><button type="button" class="btn primary sm" data-act="cpopen"' + a + '>Open the page</button><button type="button" class="btn ghost sm" data-act="cppaste"' + a + '>Paste the recipe</button></div></div>';
}
function cpUrl(kind, id){
  if (kind === 'form') return F && F.det ? F.det.url : '';
  const r = Store.recipes.get(id); return r ? r.url : '';
}
function cpOpen(kind, id){
  const url = cpUrl(kind, id); if (!url) return;
  CP = {kind:kind, id:id, url:url, at:Date.now()};
  hideCpPrompt();
  window.open(url, '_blank', 'noopener');
}
// back from the page: one prompt, one button
function showCpPrompt(box){
  let el = document.getElementById('cpprompt');
  if (!el) { el = document.createElement('div'); el.id = 'cpprompt'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Paste the recipe'); document.body.appendChild(el); }
  el.innerHTML = box
    ? '<b>Long-press in the box and tap Paste</b><span>Your phone didn\'t let YumYum see what you copied, so paste it here.</span><textarea class="inp" id="cpbox" rows="4" placeholder="Paste here"></textarea><div class="opt-b"><button type="button" class="btn primary" data-act="cpuse">Use it</button><button type="button" class="btn ghost" data-act="cpclose">Not now</button></div>'
    : '<b>Got the recipe copied?</b><span>YumYum will pick out the ingredients, steps and cookware.</span><div class="opt-b"><button type="button" class="btn primary" data-act="cppaste">Paste the recipe</button><button type="button" class="btn ghost" data-act="cpclose">Not now</button></div>';
  el.hidden = false; navSync();
  if (box) setTimeout(() => { const b = document.getElementById('cpbox'); if (b) b.focus(); }, 60);
}
function hideCpPrompt(){ const el = document.getElementById('cpprompt'); if (el) el.hidden = true; navSync(); }
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && CP && Date.now() - CP.at < 20 * 60000 && !CP.asked) { CP.asked = true; setTimeout(() => showCpPrompt(false), 250); }
});
async function cpPaste(kind, id){
  if (kind) CP = Object.assign(CP || {}, {kind:kind, id:id, url:cpUrl(kind, id), at:(CP && CP.at) || Date.now()});
  if (!CP) return;
  let txt = '';
  try { if (navigator.clipboard && navigator.clipboard.readText) txt = await navigator.clipboard.readText(); } catch (e) { txt = ''; }
  if (!txt || txt.trim().length < 15) { showCpPrompt(true); return; }
  applyCopied(txt);
}
function applyCopied(txt){
  if (!CP) return;
  const p = recipeFromPage(txt);
  if (!p || (!countItems(p.ingredients) && !countItems(p.steps))) { toast("Couldn't find a recipe in what you copied. On the page, long-press, tap Select all, then Copy."); return; }
  const parts = [];
  if (countItems(p.ingredients)) parts.push(plural(countItems(p.ingredients), 'ingredient'));
  if (countItems(p.steps)) parts.push(plural(countItems(p.steps), 'step'));
  if ((p.equipment || []).length) parts.push('cookware');
  if (CP.kind === 'form') {
    if (!F) { CP = null; hideCpPrompt(); return; }
    const put = (sel, v, force) => { const el = $(sel); if (el && v && (force || !el.value.trim())) el.value = v; };
    put('#f-ing', p.ingredients.join('\n'), true); put('#f-steps', p.steps.join('\n'), true);
    put('#f-srcnotes', (p.notes || []).join('\n')); put('#f-equip', (p.equipment || []).join('\n'));
    put('#f-time', p.totalTime || ''); put('#f-serv', p.servings || '');
    F.readState = 'pasted'; F.pastedParts = parts; renderDet(); renderPrev();
  } else {
    const r = Store.recipes.get(CP.id);
    if (r) {
      const u = {importedAt:now()};
      if (!countItems(r.ingredients) && countItems(p.ingredients)) u.ingredients = p.ingredients.slice(0, 200);
      if (!countItems(r.steps) && countItems(p.steps)) u.steps = p.steps.slice(0, 150);
      if (!(r.srcNotes || []).length && (p.notes || []).length) u.srcNotes = p.notes.slice(0, 60);
      if (!(r.equipment || []).length && (p.equipment || []).length) u.equipment = p.equipment.slice(0, 40);
      if (!r.time && p.totalTime) u.time = p.totalTime;
      if (!r.servings && p.servings) u.servings = p.servings;
      CP_FAIL.delete(r.id);
      putRecipe(Object.assign({}, r, u));
    }
  }
  CP = null; hideCpPrompt();
  toast('Got ' + joinList(parts) + ' from the page');
}

