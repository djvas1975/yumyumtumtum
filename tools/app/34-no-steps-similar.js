/* ---------- recipes with no written steps: what they said (TikTok) and steps from a similar recipe ---------- */
const SIM = { busy: new Set(), err: new Map(), idx: new Map(), tried: new Set() };
function simFoods(r){ const s = new Set(); (r.ingredients || []).forEach(l => { if (!isHead(l)) foodsIn(l).forEach(id => s.add(id)); }); return Array.from(s).slice(0, 30); }
// the closest recipes on the recipe sites, saved with the recipe so it opens instantly (and offline) next time
async function findSimilar(id, q){
  const r = Store.recipes.get(id);
  if (!r || SIM.busy.has(id) || !canRead()) return;
  const dish = String(q || r.title || '').trim(); if (!dish) return;
  SIM.busy.add(id); SIM.err.delete(id); SIM.tried.add(id); refresh();
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 40000);
  try {
    const skip = [r.url, r.recipeUrl].filter(Boolean).join('|');
    const res = await fetch(READER + '/api/similar?q=' + encodeURIComponent(dish) + '&ing=' + encodeURIComponent(simFoods(r).join(',')) + (skip ? '&skip=' + encodeURIComponent(skip) : '') + '&v=' + READER_V, {signal:ctrl.signal});
    const j = await res.json();
    if (!j.ok) throw new Error(j.error || "Couldn't look for a similar recipe.");
    const r2 = Store.recipes.get(id); if (!r2) return;
    const items = (j.items || []).slice(0, 3);
    SIM.idx.set(id, 0);
    putRecipe(Object.assign({}, r2, {similar:{q:dish, at:now(), items:items}}));
    if (q) toast(items.length ? 'Found ' + items.length + (items.length === 1 ? ' close match' : ' close matches') : 'No close match for that either');
  } catch (e) {
    SIM.err.set(id, e && e.name === 'AbortError' ? 'The recipe sites took too long to answer.' : e instanceof TypeError ? "Couldn't reach the recipe sites. Check your connection." : (e.message || "Couldn't look right now."));
  } finally { clearTimeout(t); SIM.busy.delete(id); refresh(); }
}
function useSimilar(id){
  const r = Store.recipes.get(id); if (!r || !r.similar) return;
  const it = r.similar.items[Math.min(SIM.idx.get(id) || 0, r.similar.items.length - 1)]; if (!it) return;
  const u = {steps:(it.steps || []).slice(0, 150), stepsFrom:{title:it.title, url:it.url, sourceName:it.sourceName || hostOf(it.url)}};
  if (!countItems(r.ingredients) && countItems(it.ingredients)) { u.ingredients = it.ingredients.slice(0, 200); u.stepsFrom.ing = true; }
  if (!(r.equipment || []).length && (it.equipment || []).length) { u.equipment = it.equipment.slice(0, 40); u.stepsFrom.eq = true; }
  putRecipe(Object.assign({}, r, u));
  toast('Added ' + plural(countItems(u.steps), 'step') + (u.stepsFrom.ing ? ' and the ingredients' : '') + ' from ' + u.stepsFrom.sourceName);
}
function unSimilar(id){
  const r = Store.recipes.get(id); if (!r || !r.stepsFrom) return;
  const f = r.stepsFrom, u = Object.assign({}, r, {steps:[]});
  if (f.ing) u.ingredients = [];
  if (f.eq) u.equipment = [];
  delete u.stepsFrom;
  putRecipe(u);
  toast('Took out the steps from ' + (f.sourceName || 'the other recipe'));
}
// older TikToks saved before the reader listened: get what's said now
async function listenVideo(id){
  const r = Store.recipes.get(id);
  if (!r || !r.url || READING.has(id)) return;
  if (!canRead()) { toast('Open YumYum from your home screen to do this.'); return; }
  READING.add(id); refresh();
  try {
    await enrichRecipe(id, await readLink(r.url));
    const r2 = Store.recipes.get(id);
    toast(r2 && r2.speech ? 'Got what they said in the video' : 'TikTok doesn\'t have captions of what\'s said in this video.');
  } catch (e) { toast(e.message || "Couldn't reach TikTok."); }
  finally { READING.delete(id); refresh(); }
}
function noStepsHTML(r, nIng){
  const mine = r.platform === 'web' || r.platform === 'none' || r.platform === 'pinterest';
  const what = r.aiFill && r.aiFill.src === 'image' && r.platform === 'none' ? 'The screenshot didn\'t have the steps written out.' : mine ? 'This recipe doesn\'t have the steps written out.' : 'This ' + (isVideo(r) ? 'video' : 'post') + '\'s caption doesn\'t have the steps.';
  return '<div class="block" id="sec-steps"><h2>Directions</h2><p class="nsl">' + what + (canRead() ? ' Here\'s what the app found:' : '') + '</p>'
    + (r.platform === 'tiktok' ? saidCardHTML(r) : '') + simCardHTML(r, nIng)
    + '<button class="addrow nsadd" data-act="edit" data-id="' + esc(r.id) + '">' + icon('plus') + 'Or add the directions yourself</button></div>';
}
function saidCardHTML(r){
  const reading = READING.has(r.id);
  let h = '<div class="fcard"><div class="opt-h"><b>What they said in the video</b><span class="obadge">Free</span></div>';
  if (r.speech) {
    const heard = gearHeard(r.speech);
    h += '<p class="caption said">' + esc(r.speech) + '</p>'
      + (heard.length ? '<p class="opt-l">Cookware heard</p><div class="wrapchips">' + heard.map(x => '<span class="tool">' + esc(x) + '</span>').join('') + '</div>' : '')
      + '<p class="opt-n">TikTok\'s own captions of what\'s said. These are their exact words, not neat numbered steps.</p>';
  } else if (r.speechChecked) {
    h += '<p class="opt-n">TikTok doesn\'t have captions of what\'s said in this one. Some videos only have music.</p>';
  } else if (canRead()) {
    h += '<p class="opt-d">Gets TikTok\'s captions of what\'s said in the video and picks out the cookware they mention.</p><div class="opt-b"><button class="btn primary sm" data-act="listen" data-id="' + esc(r.id) + '"' + (reading ? ' disabled' : '') + '>' + (reading ? '<span class="spin sm"></span>Listening' : 'Listen to the video') + '</button></div>';
  } else h += '<p class="opt-n">Open YumYum from your home screen to get this.</p>';
  return h + '</div>';
}
function simCardHTML(r, nIng){
  const id = r.id, s = r.similar, err = SIM.err.get(id);
  const form = '<form class="simform" id="simform" autocomplete="off"><input class="inp" id="simq" maxlength="80" placeholder="Type the dish name" aria-label="Type the dish to look for"><button type="submit" class="btn ghost sm">Search</button></form>';
  let h = '<div class="fcard"><div class="opt-h"><b>Steps from a similar recipe</b><span class="obadge">Free</span></div>';
  if (SIM.busy.has(id)) h += '<p class="readst"><span class="spin sm"></span>Looking on the recipe sites…</p>';
  else if (!canRead()) h += '<p class="opt-n">Open YumYum from your home screen to look for one.</p>';
  else if (err) h += '<p class="opt-n">' + esc(err) + '</p><div class="opt-b"><button class="btn ghost sm" data-act="simretry" data-id="' + esc(id) + '">Try again</button></div>';
  else if (s && s.items && s.items.length) {
    const i = Math.min(SIM.idx.get(id) || 0, s.items.length - 1), it = s.items[i];
    const ns = countItems(it.steps);
    const gear = gearFor({steps:it.steps, equipment:it.equipment}).filter(g => g.kind === 'step' || g.kind === 'list').map(g => /^Oven, heated/.test(g.name) ? 'Oven' : g.name);
    const mine = simFoods(r), theirs = new Set();
    (it.ingredients || []).forEach(l => foodsIn(l).forEach(x => theirs.add(x)));
    const shared = mine.filter(x => theirs.has(x)).length;
    h += '<div class="simrow">' + (it.image ? '<img class="simimg" src="' + esc(READER + '/api/image?url=' + encodeURIComponent(it.image)) + '" alt="" loading="lazy">' : '')
      + '<div class="simt"><b>' + esc(it.title) + '</b><span>' + esc([it.sourceName || hostOf(it.url), plural(ns, 'step'), it.totalTime ? timeShort(it.totalTime) : ''].filter(Boolean).join(' · ')) + '</span></div></div>'
      + (gear.length ? '<p class="opt-d"><b>Cookware:</b> ' + esc(gear.slice(0, 6).join(', ')) + '</p>' : '')
      + (mine.length >= 3 ? '<p class="opt-d">Uses ' + shared + ' of the ' + mine.length + ' foods in ' + (isVideo(r) ? 'the video' : 'yours') + '.</p>' : '')
      + '<details class="simsteps"><summary>See the ' + plural(ns, 'step') + '</summary><ol>' + (it.steps || []).filter(x => !isHead(x)).map(x => '<li>' + esc(x) + '</li>').join('') + '</ol></details>'
      + '<div class="opt-b"><button class="btn primary sm" data-act="usesimilar" data-id="' + esc(id) + '">' + (nIng ? 'Use these steps' : 'Use this recipe') + '</button>'
      + '<a class="btn ghost sm" href="' + esc(it.url) + '" target="_blank" rel="noopener noreferrer">Open it</a>'
      + (s.items.length > 1 ? '<button class="btn ghost sm" data-act="simnext" data-id="' + esc(id) + '">Another (' + (i + 1) + ' of ' + s.items.length + ')</button>' : '') + '</div>'
      + '<p class="opt-n">A close match, not ' + (isVideo(r) ? 'this creator\'s' : 'the original\'s') + ' exact way.' + (nIng ? '' : ' Using it adds its ingredients too.') + '</p>'
      + '<p class="opt-l">Not the right dish?</p>' + form;
  } else if (s) h += '<p class="opt-n">No close match on the recipe sites for “' + esc(s.q) + '”. Try the dish another way:</p>' + form;
  else h += '<p class="opt-d">Looks on the recipe sites for the same dish and shows its steps and cookware.</p><div class="opt-b"><button class="btn primary sm" data-act="simretry" data-id="' + esc(id) + '">Look for one</button></div>';
  return h + '</div>';
}

