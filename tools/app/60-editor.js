/* ---------- add / edit ---------- */
let F = null;
const CUISINES = ['American','Asian','BBQ','Cajun','Caribbean','Chinese','Cuban','Filipino','French','German','Greek','Hawaiian','Indian','Italian','Japanese','Korean','Mediterranean','Mexican','Middle Eastern','Puerto Rican','Salvadoran','Southern','Spanish','Tex-Mex','Thai','Vietnamese'];
function openEditor(r, pre){
  // a form already open is closed first (its cleanup must run on it, not on the new one)
  if (F && sheetClose === editorCleanup) { sheetClose = null; editorCleanup(); }
  F = {id:r ? r.id : null, url:r ? (r.url || '') : '', det:(r && r.url) ? detect(r.url) : null, titleAuto:!r, fromShare:false,
    meal:new Set(r ? (r.meal || []) : []), tags:r ? (r.tags || []).slice() : [], cols:new Set(r ? (r.collections || []) : []),
    photoId:r ? r.photoId || null : null, photoKey:r ? r.photoKey || null : null, photoData:r ? r.photoData || null : null, photoUrl:r ? r.photoUrl || null : null,
    preview:null, uploaded:[], uploadedLocal:[], busy:false, saved:false, closed:false, showNew:false,
    imp:null, readState:'', readMsg:'', lastReadUrl:r ? (r.url || '') : '', photoFetching:false, savedId:null};
  if (!r && cur().name === 'col' && Store.cols.has(cur().id)) F.cols.add(cur().id);
  const title = r ? 'Edit recipe' : 'Save a recipe';
  openSheet(sheetHead(title)
    + '<form class="sh-body" id="edform" novalidate autocomplete="off">'
    + '<div class="field"><label class="lbl" for="f-url">Link</label><div class="inwrap">' + icon('link') + '<input class="inp withic" id="f-url" type="url" inputmode="url" placeholder="Paste a TikTok, YouTube, or website link"></div><div id="f-det"></div><div class="vfrow" id="f-vfrow"></div><input type="file" id="f-vfile" accept="video/*" class="vh"><input type="file" id="f-ifile" accept="image/*" multiple class="vh"><div id="f-vf"></div></div>'
    + '<h3 class="fgroup">The recipe</h3>'
    + '<div class="field"><label class="lbl" for="f-title">Recipe name</label><input class="inp" id="f-title" maxlength="140" placeholder="What is it?"></div>'
    + '<div class="field"><span class="lbl">Photo</span><div class="photo-pick"><div id="f-prev"></div><div class="pp-side"><label class="btn ghost sm" for="f-photo" id="f-photo-lbl">' + icon('image') + '<span>Add photo</span></label><input type="file" id="f-photo" accept="image/*" class="vh"><button type="button" class="btn plain sm" data-act="rmphoto" id="f-rm" hidden>Remove photo</button><p class="hint">A screenshot of the video works great.</p></div></div></div>'
    + '<div class="field"><div class="lblrow"><label class="lbl" for="f-ing">Ingredients <span class="opt">one per line</span></label><button type="button" class="linkbtn sm" data-act="f-pastetext">Paste recipe text</button></div>'
    + '<div class="pastebox" id="f-pastebox" hidden><textarea class="inp" id="f-paste" rows="6" placeholder="Paste the whole recipe here. Ingredients, steps, and notes get sorted into the right boxes."></textarea><button type="button" class="btn ghost" data-act="f-parsetext">Sort it into the recipe</button></div>'
    + '<textarea class="inp" id="f-ing" rows="5" placeholder="2 lb chicken thighs&#10;1 lemon&#10;4 garlic cloves"></textarea><p class="hint">Start a line with ## to make a heading, like ## For the sauce</p></div>'
    + '<div class="field"><label class="lbl" for="f-steps">Directions <span class="opt">one step per line</span></label><textarea class="inp" id="f-steps" rows="6" placeholder="Preheat the oven to 400°F.&#10;Season the chicken on both sides."></textarea></div>'
    + '<div class="field"><label class="lbl" for="f-srcnotes">Notes, tips &amp; substitutions <span class="opt">from the recipe</span></label><textarea class="inp" id="f-srcnotes" rows="3" placeholder="Swap Greek yogurt for sour cream"></textarea></div>'
    + '<div class="field"><label class="lbl" for="f-equip">Cookware <span class="opt">one per line</span></label><textarea class="inp" id="f-equip" rows="2" placeholder="Dutch oven&#10;Sheet pan"></textarea></div>'
    + '<h3 class="fgroup">Details</h3>'
    + '<div class="field"><span class="lbl">Meal</span><div class="wrapchips" id="f-meals"></div></div>'
    + '<div class="two"><div class="field"><label class="lbl" for="f-time">Total time (minutes)</label><input class="inp" id="f-time" type="number" inputmode="numeric" min="0" max="10000" placeholder="45"></div><div class="field"><label class="lbl" for="f-serv">Servings</label><input class="inp" id="f-serv" type="number" inputmode="numeric" min="0" max="500" placeholder="4"></div></div>'
    + '<div class="field"><label class="lbl" for="f-cuisine">Cuisine</label><input class="inp" id="f-cuisine" list="f-cuisines" maxlength="40" placeholder="Mexican, Italian, Southern…"><datalist id="f-cuisines">' + CUISINES.map(c => '<option value="' + c + '">').join('') + '</datalist></div>'
    + '<h3 class="fgroup">Keep it organized</h3>'
    + '<div class="field"><label class="lbl" for="f-tag">Tags</label><div class="tagbox"><span id="f-tags" class="tagsin"></span><input id="f-tag" class="taginput" maxlength="30" placeholder="Add a tag, press Enter" enterkeyhint="enter"></div></div>'
    + '<div class="field"><span class="lbl">Collections</span><div class="wrapchips" id="f-cols"></div><div class="ncrow" id="f-ncrow" hidden><input class="inp" id="f-newcol" maxlength="60" placeholder="New collection name" aria-label="New collection name"><button type="button" class="btn ghost" data-act="f-addcol">Add</button></div></div>'
    + '<div class="field"><label class="lbl" for="f-notes">My notes <span class="opt">optional</span></label><textarea class="inp" id="f-notes" rows="3" placeholder="Swaps, tweaks, who liked it"></textarea></div>'
    + '</form><div class="sh-foot"><button class="btn primary big" type="submit" form="edform">' + (r ? 'Save changes' : 'Yum it') + '</button></div>',
    {full:true, label:title, onClose:editorCleanup, onRefresh:renderFCols});
  $('#f-url').value = F.url;
  $('#f-title').value = r ? (r.title || '') : '';
  $('#f-time').value = r && r.time ? r.time : '';
  $('#f-serv').value = r && r.servings ? r.servings : '';
  $('#f-cuisine').value = r ? (r.cuisine || '') : '';
  $('#f-ing').value = r ? (r.ingredients || []).join('\n') : '';
  $('#f-steps').value = r ? (r.steps || []).join('\n') : '';
  $('#f-srcnotes').value = r ? (r.srcNotes || []).join('\n') : '';
  $('#f-equip').value = r ? (r.equipment || []).join('\n') : '';
  $('#f-notes').value = r ? (r.notes || '') : '';
  renderDet(); renderPrev(); renderFMeals(); renderTags(); renderFCols();
  $('#f-url').addEventListener('input', onUrlInput);
  $('#f-title').addEventListener('input', () => { F.titleAuto = !$('#f-title').value.trim(); F.fromShare = false; $('#f-title').classList.remove('err'); });
  $('#f-photo').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) handlePhoto(f); });
  $('#f-vfile').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; e.target.value = ''; if (f) vfStart({file:f}); });
  $('#f-ifile').addEventListener('change', e => { const fs = Array.from(e.target.files || []); e.target.value = ''; if (fs.length > 4) toast('Using the first 4 pictures.'); if (fs.length) vfStart({images:fs.slice(0, 4)}); });
  const tag = $('#f-tag');
  tag.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(); } else if (e.key === 'Backspace' && !tag.value && F.tags.length) { F.tags.pop(); renderTags(); } });
  tag.addEventListener('blur', addTag);
  $('#f-newcol').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); fAddCol(); } });
  $('#edform').addEventListener('submit', e => { e.preventDefault(); saveEditor(); });
  // sort right after a paste (a long-press Paste fires 'paste'; the keyboard's clipboard chip types it in all at once)
  const pb = $('#f-paste'); let pbLen = 0;
  const pbSort = () => setTimeout(() => { if (F && pb.isConnected && pb.value.trim()) fSortPasted(false); }, 60);
  pb.addEventListener('paste', pbSort);
  pb.addEventListener('input', e => { const n = pb.value.length; if (e.inputType === 'insertFromPaste' || (n - pbLen > 40 && /\n/.test(pb.value))) pbSort(); pbLen = n; });
  F.was = formSig(); // as it opened, so the phone's Back knows whether anything would be lost
  ['input', 'change', 'click'].forEach(k => $('#edform').addEventListener(k, e => { if (F && (k !== 'click' || e.target.closest('button'))) F.touch = true; })); // the person did something in it, not YumYum
  if (pre && (pre.title || pre.text || pre.url)) applyShare(pre);
  else if (!r && !(pre && (pre.video || pre.image || pre.resume))) setTimeout(() => { const u = $('#f-url'); if (u) u.focus(); }, 320);
  if (pre && pre.video) vfShared();
  else if (pre && pre.image) vfSharedPics(pre.image);
}
/* a link shared from another app (Android puts it in the text, sometimes the title) */
function applyShare(pre){
  const all = [pre.url, pre.text, pre.title].filter(Boolean).join(' ');
  const m = all.match(/https?:\/\/[^\s]+/i);
  if (!m) { if (all.trim() && !pre.video && !pre.image) { $('#f-title').value = all.trim().slice(0, 120); F.titleAuto = false; } return; }
  $('#f-url').value = m[0];
  onUrlInput();
  const tidy = s => String(s || '').replace(m[0], ' ').replace(/https?:\/\/[^\s]+/gi, ' ').replace(/#[\p{L}\p{N}_]+/gu, ' ').replace(/\s+/g, ' ').replace(/^[\s\-|:·•]+|[\s\-|:·•]+$/g, '').trim();
  const t = tidy(pre.title).length > 3 ? tidy(pre.title) : tidy(pre.text);
  if (t.length > 3) { $('#f-title').value = t.slice(0, 120); F.fromShare = true; }
  if (!$('#f-title').value.trim() && !pre.video && !pre.image) setTimeout(() => { const el = $('#f-title'); if (el) el.focus(); }, 320);
}
function onUrlInput(){
  const el = $('#f-url'); let v = el.value;
  const m = v.match(/https?:\/\/[^\s]+/i);
  if (m && v.trim() !== m[0]) {
    const rest = v.replace(m[0], ' ').replace(/#[\p{L}\p{N}_]+/gu, ' ').replace(/\s+/g, ' ').trim();
    el.value = m[0]; v = m[0];
    if (rest.length > 3 && F.titleAuto) { $('#f-title').value = rest.slice(0, 120); F.fromShare = true; }
  }
  F.url = v.trim(); F.det = F.url ? detect(F.url) : null;
  const d = F.det;
  if (F.titleAuto && !F.fromShare) $('#f-title').value = d ? (d.title || '') : '';
  if (F.photoUrl && /i\.ytimg\.com/.test(F.photoUrl) && !(d && d.ytId)) F.photoUrl = null;
  if (d && d.ytId && !F.photoId && !F.photoData) F.photoUrl = 'https://i.ytimg.com/vi/' + d.ytId + '/hqdefault.jpg';
  renderDet(); renderPrev();
  scheduleRead();
}
function scheduleRead(){
  if (!F) return;
  clearTimeout(F.readT);
  if (!canRead() || !F.det) return;
  const url = F.det.url;
  if (normUrl(url) === normUrl(F.lastReadUrl || '')) return;
  F.readT = setTimeout(() => startRead(url), 450);
}
async function startRead(url){
  const f = F; if (!f) return;
  f.lastReadUrl = url; f.readState = 'reading'; f.imp = null; renderDet();
  let j;
  try { j = await readLink(url); }
  catch (e) {
    if (F === f && normUrl(f.lastReadUrl) === normUrl(url)) { f.readState = 'failed'; f.readMsg = e.message; f.readCopy = !!e.canCopy; f.readHint = e.hint || ''; renderDet(); }
    return;
  }
  if (normUrl(f.lastReadUrl) !== normUrl(url)) return;
  if (f.closed) { if (f.saved && f.savedId) enrichRecipe(f.savedId, j); return; }
  f.imp = j; f.readState = 'done';
  fillFormFromImport(j);
  renderDet();
  if (j.image && !f.photoKey && !f.photoId && !f.photoData && !(f.photoUrl && !/i\.ytimg\.com/.test(f.photoUrl))) {
    f.photoFetching = true; renderPrev();
    let ph = null;
    try { ph = await savePhotoFromUrl(j.image); } catch (e) {}
    f.photoFetching = false;
    if (!ph) { if (F === f) renderPrev(); return; }
    if (!f.closed) {
      if (!f.photoKey && !f.photoId && !f.photoData) { Object.assign(f, ph); if (ph.photoKey) { f.uploadedLocal.push(ph.photoKey); f.preview = PHOTO_URLS.get(ph.photoKey); } renderPrev(); renderDet(); }
      else if (ph.photoKey) delPhotoKey(ph.photoKey);
    } else if (f.saved && f.savedId) {
      const r = Store.recipes.get(f.savedId);
      if (photoOpen(r)) putRecipe(Object.assign({}, r, foundPhoto(ph))); else if (ph.photoKey) delPhotoKey(ph.photoKey);
    } else if (ph.photoKey) delPhotoKey(ph.photoKey);
  }
}
function fillFormFromImport(j){
  const set = (sel, v) => { const el = $(sel); if (el && !el.value.trim() && v) el.value = v; };
  const t = $('#f-title');
  if (j.title && (F.titleAuto || (F.fromShare && j.kind === 'recipe') || !t.value.trim())) { t.value = j.title.slice(0, 140); F.titleAuto = false; F.fromShare = true; }
  set('#f-time', j.totalTime || ''); set('#f-serv', j.servings || ''); set('#f-cuisine', j.cuisine || '');
  set('#f-ing', (j.ingredients || []).join('\n')); set('#f-steps', (j.steps || []).join('\n'));
  set('#f-srcnotes', (j.notes || []).join('\n')); set('#f-equip', (j.equipment || []).join('\n'));
  if (!F.meal.size && (j.meals || []).length) { j.meals.forEach(m => F.meal.add(m)); renderFMeals(); renderPrev(); }
}
function renderDet(){
  renderVFRow();
  const box = $('#f-det'); if (!box || !F) return;
  const d = F.det;
  if (!F.url) { box.innerHTML = '<p class="hint">Works with TikTok, Instagram, YouTube, Facebook, Pinterest, and any recipe website. No link? Just fill in the name.</p>'; return; }
  if (!d) { box.innerHTML = '<p class="hint bad">That doesn\'t look like a link yet.</p>'; return; }
  const p = PLAT[d.platform];
  const extra = d.platform === 'web' ? d.host : (d.source && d.source !== p.name ? d.source : '');
  const dup = list().find(x => x.id !== F.id && x.url && normUrl(x.url) === normUrl(d.url));
  let st = '';
  if (F.readState === 'reading') st = '<p class="readst"><span class="spin sm"></span>Reading the recipe from ' + esc(extra || p.name) + '…</p>';
  else if (F.readState === 'done' && F.imp) {
    const parts = foundList({ingredients:F.imp.ingredients, steps:F.imp.steps, srcNotes:F.imp.notes, equipment:F.imp.equipment}, !!F.photoKey && F.uploadedLocal.indexOf(F.photoKey) >= 0);
    st = parts.length ? '<p class="readst ok">' + icon('check') + 'Got ' + esc(joinList(parts)) + (F.imp.via === 'archive' ? ' (from a saved copy of the page)' : F.imp.via === 'wordpress' ? ' (your phone read it from the site)' : '') + '</p>'
      : (F.imp.caption ? '<p class="readst">Got the caption, but no ingredient list in it. The full caption is saved with the recipe so you can read it. Saved the video? Use Fill in from a video.</p>' : '<p class="readst">No recipe card on that page. Add the details below, or use Paste recipe text.</p>');
  }
  if (F.readState === 'done' && F.imp && F.imp.captionCut) st += '<p class="readst">' + esc(p.name) + ' only shared the start of the caption, so some of the recipe may be missing.</p>';
  if (F.readState === 'failed') st = F.readCopy
    ? '<p class="readst bad">' + esc(F.readMsg) + ' <button type="button" class="linkbtn sm" data-act="f-reread">Try again</button></p>' + copyCardHTML('form', '')
    : F.readHint === 'record'
    // a post Instagram shows only to people signed in: the reel can still be screen-recorded and read by Gemini
    ? '<p class="readst bad">' + esc(F.readMsg) + '</p><p class="readst"><span>You can still get the recipe: on the reel, tap “more” on the caption, take a screenshot, then tap <b>Fill in from a screenshot</b> below (or Share the screenshot to YumYum). If the recipe is only said out loud, screen-record the reel and use <b>Fill in from a video</b>.</span></p>'
    : '<p class="readst bad">' + esc(F.readMsg) + ' You can still save it, or use Paste recipe text. <button type="button" class="linkbtn sm" data-act="f-reread">Try again</button></p>';
  if (F.readState === 'pasted') st = '<p class="readst ok">' + icon('check') + 'Got ' + esc(joinList(F.pastedParts || [])) + ' from what you copied</p>';
  // v2.4.1: an Instagram post YumYum can't read (sign-in only, or the recipe isn't in the caption) -> the screenshot way
  const igStuck = d.platform === 'instagram' && (F.readState === 'failed' || (F.readState === 'done' && F.imp && !countItems(F.imp.ingredients) && !countItems(F.imp.steps)));
  if (igStuck) st = (F.filled || F.ai) ? '<p class="readst ok">' + icon('check') + 'The link stays saved with the recipe, so you can open the reel later.</p>'
    : F.vf ? '' : igCardHTML(F.readState === 'failed' ? F.readMsg : 'YumYum got the caption, but the recipe isn’t in it. It may be in a comment.');
  box.innerHTML ='<p class="detect">' + icon(p.ic) + '<span>' + esc(p.name) + (extra ? ' · ' + esc(extra) : '') + '</span></p>' + st
    + (dup ? '<div class="warn">You already saved this one: <button type="button" class="linkbtn" data-open="' + esc(dup.id) + '">' + esc(dup.title) + '</button></div>' : '');
}
// opens the post in the Instagram app itself (signed in, so it can see the post); a Chrome tab would hit the same sign-in
// wall. Android: an intent link (developer.chrome.com/docs/android/intents) that falls back to the web page without the app.
function igAppUrl(url){
  if (!/Android/i.test(navigator.userAgent || '')) return url;
  return 'intent://' + url.replace(/^https?:\/\//i, '') + '#Intent;scheme=https;package=com.instagram.android;S.browser_fallback_url=' + encodeURIComponent(url) + ';end';
}
// on Android an intent link leaves YumYum for the Instagram app; anywhere else, a new tab
const igTarget = () => /Android/i.test(navigator.userAgent || '') ? '' : ' target="_blank" rel="noopener noreferrer"';
// v2.5: a creator's own page, for a screenshot recipe with no post link
function profileUrl(shot){
  const h = String(shot.creator || '').replace(/^@/, '');
  if (!/^[A-Za-z0-9._]{2,30}$/.test(h)) return '';
  return {instagram:'https://www.instagram.com/' + h + '/', tiktok:'https://www.tiktok.com/@' + h, facebook:'https://www.facebook.com/' + h,
    youtube:'https://www.youtube.com/@' + h, pinterest:'https://www.pinterest.com/' + h + '/'}[shot.app] || '';
}
function igCardHTML(why){
  const back = !!F.igBack, android = /Android/i.test(navigator.userAgent || '');
  return '<div class="cpcard igr" id="f-igr"><b>' + (back ? 'Got your screenshot?' : 'Can’t read this recipe?') + '</b>'
    + (why && !back ? '<span class="igr-why">' + esc(why) + '</span>' : '')
    + '<span>Open the post in Instagram, expand the recipe or comment, take a screenshot, and bring it back to YumYum.</span>'
    + '<div class="opt-b"><a class="btn ' + (back ? 'ghost' : 'primary') + ' sm" data-act="ig-open" href="' + esc(igAppUrl(F.det.url)) + '"' + (android ? '' : ' target="_blank" rel="noopener noreferrer"') + '>' + icon('ext') + '<span>Open in Instagram</span></a>'
    + '<button type="button" class="btn ' + (back ? 'primary' : 'ghost') + ' sm" data-act="vf-pickimg">' + icon('image') + '<span>Use my screenshot</span></button></div>'
    + '<span class="vf-fine">Recipe only said out loud? Screen-record the reel and use Fill in from a video.</span></div>';
}
const fSrc = () => F.preview ||(F.photoKey ? PHOTO_URLS.get(F.photoKey) : null) || (F.photoId ? '/_blob/' + F.photoId : null) || F.photoData || F.photoUrl;
function renderPrev(){
  const box = $('#f-prev'); if (!box || !F) return;
  const a = ART[Array.from(F.meal)[0]] || ART._; const src = fSrc();
  box.innerHTML = '<div class="media">' + artHTML(a) + (src ? '<img data-ph src="' + esc(src) + '" alt="">' : '') + ((F.busy || F.photoFetching) ? '<span class="spin" role="status" aria-label="Getting photo"></span>' : '') + '</div>';
  const has = !!(F.photoId || F.photoKey || F.photoData || (F.photoUrl && !/i\.ytimg\.com/.test(F.photoUrl)));
  $('#f-rm').hidden = !has;
  $('#f-photo-lbl span').textContent = has ? 'Change photo' : 'Add photo';
}
function renderFMeals(){ const b = $('#f-meals'); if (b) b.innerHTML = MEALS.map(m => '<button type="button" class="chip' + (F.meal.has(m) ? ' on' : '') + '" data-fm="' + m + '" aria-pressed="' + F.meal.has(m) + '">' + m + '</button>').join(''); }
function renderTags(){ const b = $('#f-tags'); if (b) b.innerHTML = F.tags.map((t, i) => '<button type="button" class="tagchip" data-rmtag="' + i + '" aria-label="Remove tag ' + esc(t) + '">#' + esc(t) + icon('x') + '</button>').join(''); }
function renderFCols(){
  const b = $('#f-cols'); if (!b || !F) return;
  b.innerHTML = customCols().map(c => '<button type="button" class="chip' + (F.cols.has(c.id) ? ' on' : '') + '" data-fc="' + esc(c.id) + '" aria-pressed="' + F.cols.has(c.id) + '">' + esc(c.name) + '</button>').join('')
    + '<button type="button" class="chip dashed" data-act="f-newcol">' + icon('plus') + 'New</button>';
  $('#f-ncrow').hidden = !F.showNew;
}
function addTag(){ const el = $('#f-tag'); if (!el || !F) return; const v = el.value.replace(/[#,]/g, '').trim().toLowerCase(); if (v && F.tags.indexOf(v) < 0 && F.tags.length < 20) { F.tags.push(v); renderTags(); } el.value = ''; }
function fAddCol(){ const el = $('#f-newcol'); const name = el.value.trim(); if (!name) { el.focus(); return; } const c = newCol(name); F.cols.add(c.id); el.value = ''; F.showNew = false; renderFCols(); }
async function handlePhoto(file, o){ // o.asis: already the right size and quality (a picture cut from a book)
  if (!/^image\//.test(file.type) && !/\.(jpe?g|png|gif|webp|heic|heif)$/i.test(file.name || '')) { toast("That file isn't a photo."); return; }
  const f = F; f.busy = true; renderPrev();
  try {
    if (Store.mode === 'cloud' && Store.assets) {
      const blob = await compress(file, 1400, 0.82);
      const up = await Store.assets.upload(blob, {type:'image/jpeg'});
      if (f.closed) { deleteAsset(up.id); return; }
      f.uploaded.push(up.id); f.photoId = up.id; f.preview = up.url; f.photoKey = null; f.photoData = null; f.photoUrl = null;
    } else if (onPhone()) {
      const blob = o && o.asis ? file : await compress(file, 1400, 0.82);
      const key = 'p-' + uid();
      await IDB.put('photos', blob, key);
      if (f.closed) { delPhotoKey(key); return; }
      const u = URL.createObjectURL(blob); PHOTO_URLS.set(key, u);
      f.uploadedLocal.push(key); f.photoKey = key; f.preview = u; f.photoId = null; f.photoData = null; f.photoUrl = null;
    } else {
      const blob = await compress(file, 720, 0.72);
      const d = await blobToDataURL(blob);
      if (f.closed) return;
      f.photoData = d; f.photoId = null; f.photoKey = null; f.preview = null; f.photoUrl = null;
    }
  } catch (e) {
    toast(e && e.code === 'too_large' ? 'That photo is too big. Try a smaller one.' : "Couldn't add that photo. Try a screenshot instead.");
  } finally {
    f.busy = false; if (F === f) renderPrev();
  }
}
// what's in the Paste recipe text box goes into the right boxes (also on its own right after a paste, and on Save, so
// pasted text is never thrown away). Text with no clear ingredients or steps goes in as it is.
function fSortPasted(quiet){
  const box = $('#f-paste'); if (!box) return false;
  const txt = box.value.trim();
  if (!txt) { if (!quiet) box.focus(); return false; }
  // a pasted list that starts right in with an ingredient has no name line: don't let the first ingredient become the name
  const first = stripDecor(txt.split('\n')[0] || '');
  const p = parseCaption(looksLikeIng(first) || header(first, false) ? 'Pasted recipe\n' + txt : txt);
  if (p.title === 'Pasted recipe') p.title = '';
  if (!p.ingredients.length && !p.steps.length) {
    const lines = txt.split('\n').map(x => x.trim()).filter(Boolean);
    const into = !$('#f-ing').value.trim() ? '#f-ing' : !$('#f-srcnotes').value.trim() ? '#f-srcnotes' : '#f-notes';
    $(into).value = ($(into).value.trim() ? $(into).value.trim() + '\n' : '') + lines.join('\n');
    $('#f-pastebox').hidden = true; box.value = '';
    if (!quiet) toast(into === '#f-ing' ? 'Put it in the Ingredients box. Check it over.' : 'Put it in the notes. Check it over.');
    return true;
  }
  if (p.ingredients.length) $('#f-ing').value = p.ingredients.join('\n');
  if (p.steps.length) $('#f-steps').value = p.steps.join('\n');
  if (p.notes.length && !$('#f-srcnotes').value.trim()) $('#f-srcnotes').value = p.notes.join('\n');
  if ((p.equipment || []).length && !$('#f-equip').value.trim()) $('#f-equip').value = p.equipment.join('\n');
  if (p.title && !$('#f-title').value.trim()) { $('#f-title').value = p.title; F.titleAuto = false; }
  $('#f-pastebox').hidden = true; box.value = '';
  if (!quiet) toast('Filled in ' + joinList([countItems(p.ingredients) ? plural(countItems(p.ingredients), 'ingredient') : '', countItems(p.steps) ? plural(countItems(p.steps), 'step') : ''].filter(Boolean)) + '. Check it over, then save.');
  return true;
}
function saveEditor(){
  if (!F) return;
  if (F.busy) { toast('One sec, the photo is still uploading.'); return; }
  fSortPasted(true); // pasted but not sorted yet: sort it now instead of losing it
  clearTimeout(F.readT);
  if (canRead() && F.det && F.readState !== 'reading' && normUrl(F.det.url) !== normUrl(F.lastReadUrl || '')) startRead(F.det.url);
  addTag();
  const d = F.det;
  if (F.url && !d) { toast('Fix the link, or clear it to save without one.'); $('#f-url').focus(); return; }
  let title = $('#f-title').value.trim();
  if (!title && d) title = d.title || (d.platform === 'web' ? d.host : PLAT[d.platform].name + ' recipe');
  if (!title) { $('#f-title').classList.add('err'); $('#f-title').focus(); toast('Give it a name or paste a link.'); return; }
  if (F.book && bookFormStop()) return; // 3.0: a book's open questions are answered before it's saved
  if (typeof dupFormCheck === 'function' && dupFormCheck()) return; // Batch 3: looks like one you have? ask first
  const base = F.id ? Store.recipes.get(F.id) : null;
  const num = (v, max) => { const n = Math.round(parseFloat(v)); return n > 0 ? Math.min(n, max) : 0; };
  const keepSource = base && base.url && d && normUrl(base.url) === normUrl(d.url) && base.source;
  const r = Object.assign({}, base || {}, {
    id: F.id || uid(),
    title: title.slice(0, 140),
    url: d ? d.url : '',
    platform: d ? d.platform : 'none',
    source: d ? (keepSource ? base.source : d.source) : '',
    meal: Array.from(F.meal),
    time: num($('#f-time').value, 10000),
    servings: num($('#f-serv').value, 500),
    cuisine: $('#f-cuisine').value.trim().slice(0, 40),
    tags: F.tags.slice(),
    collections: Array.from(F.cols).filter(id => Store.cols.has(id)),
    ingredients: $('#f-ing').value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 200),
    steps: $('#f-steps').value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 150),
    srcNotes: $('#f-srcnotes').value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 60),
    equipment: $('#f-equip').value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 40),
    notes: $('#f-notes').value.trim().slice(0, 4000),
    photoId: F.photoId || null, photoKey: F.photoKey || null, photoData: F.photoData || null, photoUrl: F.photoUrl || null,
    rating: base ? (base.rating || 0) : 0, fav: base ? !!base.fav : false, madeCount: base ? (base.madeCount || 0) : 0,
    createdAt: base ? base.createdAt : now(),
    sample: false
  });
  // 3.2: a photo taken off on purpose stays off (none is looked up for it); a new photo ends that
  if (hasOwnPhoto(r)) delete r.noPic; else if (F.noPic) r.noPic = true;
  if (r.picAuto && r.picAuto !== r.photoKey) delete r.picAuto;
  // details that came with the link (byline, nutrition, jump spot) stay with that link
  const sameLink = base && base.url && d && normUrl(base.url) === normUrl(d.url);
  if (!sameLink) ['description', 'author', 'siteName', 'anchor', 'caption', 'captionCut', 'recipeUrl', 'nutrition', 'prepTime', 'cookTime', 'yieldText', 'importedAt', 'impSig', 'speech', 'speechChecked', 'similar', 'video', 'mediaUrl', 'videoCk'].forEach(k => { delete r[k]; });
  // 3.0: a recipe made from a book keeps where it came from, and the times and yield the book gave
  if (F.book) { bookPicNote(F.book.ref); r.book = F.book.ref; ['prepTime', 'cookTime', 'yieldText'].forEach(k => { if (F.book[k]) r[k] = F.book[k]; }); if (!r.source) r.source = String(F.book.ref.t || '').slice(0, 80); }
  else if (r.book && base) { ['prepTime', 'cookTime', 'yieldText'].forEach(k => { if (base[k]) r[k] = base[k]; }); if (!d) r.source = base.source; }
  // steps from a similar recipe that were changed by hand are the person's own now
  if (base && base.stepsFrom && JSON.stringify(base.steps || []) !== JSON.stringify(r.steps)) delete r.stepsFrom;
  // Gemini wrote it from a video: the recipe page says so, until both the ingredients and the steps are changed by hand
  const same = (a, b) => JSON.stringify(a || []) === JSON.stringify(b || []);
  if (F.ai && (same(r.steps, F.ai.steps) || same(r.ingredients, F.ai.ingredients))) {
    r.aiFill = {at:F.ai.at, src:F.ai.src, guesses:F.ai.guesses}; if (F.ai.lang) r.aiFill.lang = F.ai.lang;
    // v2.5: who posted it and which app, read from the screenshot (shown like a linked recipe's source)
    if (F.ai.shot && (F.ai.shot.app || F.ai.shot.creator)) r.shot = F.ai.shot;
  }
  else if (r.aiFill && base && !same(base.steps, r.steps) && !same(base.ingredients, r.ingredients)) delete r.aiFill;
  if (r.shot && r.shot.creator && !(r.source && r.source.charAt(0) === '@') && (r.platform === 'none' || (PLAT[r.platform] && PLAT[r.platform].video) || r.platform === 'pinterest')) r.source = r.shot.creator;
  // v2.5: a reel only signed-in people can see: Play and View on Instagram open the Instagram app, and no "Get it" card
  if (d && d.platform === 'instagram' && F.readState === 'failed' && F.readHint === 'record' && normUrl(F.lastReadUrl || '') === normUrl(d.url)) r.igLocked = true;
  else if (!sameLink) delete r.igLocked;
  if (F.clip && d && normUrl(F.clip) === normUrl(d.url)) { try { localStorage.setItem(CLIP_USED, normUrl(d.url)); } catch (e) {} }
  if (F.imp && d && normUrl(F.lastReadUrl || '') === normUrl(d.url)) {
    const j = F.imp;
    ['description', 'author', 'siteName', 'anchor', 'caption', 'recipeUrl', 'yieldText'].forEach(k => { if (j[k] && !r[k]) r[k] = j[k]; });
    r.captionCut = !!j.captionCut;
    r.impSig = listSig(j.ingredients, j.steps);
    if ((j.nutrition || []).length && !(r.nutrition || []).length) r.nutrition = j.nutrition;
    if (j.prepTime && !r.prepTime) r.prepTime = j.prepTime;
    if (j.cookTime && !r.cookTime) r.cookTime = j.cookTime;
    if (j.speech && !r.speech) r.speech = String(j.speech).slice(0, 8000);
    else if (!j.speech && r.platform === 'tiktok') r.speechChecked = true;
    if (j.video && !r.video) r.video = j.video;
    if (r.platform === 'web' || r.platform === 'pinterest') r.videoCk = READER_V;
    if (j.finalUrl && r.platform !== 'web' && r.platform !== 'none' && j.finalUrl !== r.url && /^https:\/\//.test(j.finalUrl)) r.mediaUrl = j.finalUrl;
    r.importedAt = now();
  }
  if (F.dupAns && F.dupOther && !base) Object.assign(r, dupMark(r, F.dupAns, F.dupOther)); // Keep both / Add as a version
  if (!base) { try { dupSeen(r.id); } catch (e) {} }
  F.saved = true; F.savedId = r.id;
  F.uploaded.filter(id => id !== r.photoId).forEach(deleteAsset);
  F.uploadedLocal.filter(k => k !== r.photoKey).forEach(delPhotoKey);
  const oldPhoto = base && base.photoId, oldKey = base && base.photoKey;
  putRecipe(r);
  if (F.inboxId) { try { inboxSavedFromForm(F.inboxId, r.id); } catch (e) {} } // Batch 3: it came from the Inbox
  if (oldPhoto && oldPhoto !== r.photoId) maybeDeleteAsset(oldPhoto, r.id);
  if (oldKey && oldKey !== r.photoKey) maybeDeletePhotoKey(oldKey, r.id);
  closeSheet();
  if (!base) { go({name:'recipe', id:r.id}); toast('Saved to your Yums'); }
  else toast('Changes saved');
}
function editorCleanup(){ if (!F) return; vfCancel(); F.closed = true; if (F.book) picsDrop(F.book.pics); if (!F.saved) { F.uploaded.forEach(deleteAsset); F.uploadedLocal.forEach(delPhotoKey); } F = null; draftClear(); }

