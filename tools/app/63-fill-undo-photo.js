/* v2.4.1 screenshot fill-in: Undo. A snapshot of the boxes before the fill; Undo puts it back. */
const FSNAP = ['#f-title', '#f-ing', '#f-steps', '#f-srcnotes', '#f-equip', '#f-time', '#f-serv', '#f-cuisine'];
const fNothingToReplace = () => !!($('#f-ing') && !$('#f-ing').value.trim() && !$('#f-steps').value.trim());
function fSnap(){
  const o = {v:{}, meal:Array.from(F.meal), titleAuto:F.titleAuto, fromShare:F.fromShare, ai:F.ai || null,
    photo:{photoKey:F.photoKey || null, photoId:F.photoId || null, photoData:F.photoData || null, photoUrl:F.photoUrl || null, preview:F.preview || null}};
  FSNAP.forEach(s => { const el = $(s); o.v[s] = el ? el.value : ''; });
  return o;
}
async function vfUndo(){
  const d = F && F.filled; if (!d || !d.undo) return;
  const nowV = fSnap().v;
  const changed = d.after && FSNAP.some(s => nowV[s] !== d.after.v[s]);
  if (changed && !(await confirmBox({title:'Undo the fill-in?', msg:'This also takes out the changes you made after it.', ok:'Undo', danger:false}))) return;
  if (!F || F.filled !== d) return;
  const u = d.undo;
  FSNAP.forEach(s => { const el = $(s); if (el) el.value = u.v[s]; });
  F.meal = new Set(u.meal); F.titleAuto = u.titleAuto; F.fromShare = u.fromShare; F.ai = u.ai;
  // the dish photo the fill cropped from the screenshot goes too (it's deleted on Save or close, like any unused photo)
  if (d.photo && u.photo && (F.photoKey || null) === d.photo.photoKey && (F.photoId || null) === d.photo.photoId) Object.assign(F, u.photo);
  F.filled = null;
  renderFMeals(); renderPrev(); renderVF(); renderDet();
  toast('Put back what was there before.');
}
// the card left in the form after a screenshot fill-in: what came in, what to check, Undo
function filledHTML(d){
  const r = d.res, ni = countItems(r.ingredients), ns = countItems(r.steps), many = d.n > 1;
  const facts = [ni ? plural(ni, 'ingredient') : '', ns ? plural(ns, 'step') : '', r.notes.length ? plural(r.notes.length, 'tip') : '', r.totalTime ? r.totalTime + ' min' : '', r.servings ? 'serves ' + r.servings : ''].filter(Boolean);
  return '<div class="vfcard ok" id="f-filled"><div class="vf-h">' + icon('check') + '<b>Filled in from your ' + (many ? 'screenshots' : 'screenshot') + '</b></div>'
    + '<p class="vf-fine">' + esc(facts.join(' · ')) + (r.language ? ' · Translated from ' + esc(r.language) + ', amounts and units kept as written' : '') + '</p>'
    + (r.guesses.length ? '<p class="vf-guess"><b>Check:</b> ' + esc(r.guesses.slice(0, 3).join('; ')) + '</p>' : '')
    + (d.photo ? '<p class="vf-fine">' + icon('image') + ' Added a photo of the dish from your screenshot.</p>'
      : d.photoWait || formHasPhoto() ? ''
      : '<div class="vf-row"><span class="vf-fine">No photo of the dish in this screenshot. Pause the video on the food, take another screenshot, and add it here.</span><button type="button" class="btn ghost sm" data-act="vf-photoshot">' + icon('image') + 'Add a photo</button></div>')
    + (r.creator ? '<p class="vf-fine">Posted by ' + esc(r.creator) + (PLAT[r.app] ? ' on ' + esc(PLAT[r.app].name) : '') + '.</p>' : '')
    + clipLineHTML()
    + '<div class="vf-row"><span class="vf-fine">Read by Gemini. Look it over, then tap ' + (F && F.id ? 'Save changes' : 'Yum it') + '.</span><button type="button" class="btn ghost sm" data-act="vf-undo">Undo</button></div></div>';
}
// v2.5: the post link someone copied (Instagram: Share, then Copy link) comes along with the screenshot
function clipLineHTML(){
  if (!F) return '';
  const u = (($('#f-url') || {}).value || '').trim();
  if (F.clip && u && normUrl(u) === normUrl(F.clip)) return '<div class="vf-row"><span class="vf-fine">' + icon('link') + ' Added the link you copied, so the post opens from the recipe.</span><button type="button" class="linkbtn sm" data-act="clip-remove">Remove</button></div>';
  if (u) return '';
  return (F.clipAsk ? '<div class="vf-row"><span class="vf-fine">Copied the post’s link in Instagram (Share, then Copy link)?</span><button type="button" class="btn ghost sm" data-act="clip-add">' + icon('link') + 'Add the link</button></div>' : '')
    + '<p class="vf-fine">Tip: in Instagram, tap Share, then Copy link before you share the screenshot, and YumYum adds the link by itself. You can also paste it in the Link box now or later with Edit.</p>';
}
const CLIP_USED = 'yyt-clip-used', CLIP_APPS = ['instagram', 'tiktok', 'facebook', 'youtube', 'pinterest'];
async function clipState(){
  if (!navigator.clipboard || !navigator.clipboard.readText) return 'none';
  try { return (await navigator.permissions.query({name:'clipboard-read'})).state; } catch (e) { return 'prompt'; }
}
// a social post link in what was copied, unless it's already saved with a recipe or was used before
async function clipLink(){
  let txt = '';
  try { txt = await navigator.clipboard.readText(); } catch (e) { return {err:true}; }
  const m = String(txt || '').match(/https?:\/\/[^\s]+/i); if (!m) return {none:true};
  const d = detect(m[0]);
  if (!d || CLIP_APPS.indexOf(d.platform) < 0 || (d.platform === 'instagram' && !/instagram\.com\/(reels?|p|tv)\//i.test(d.url))) return {none:true};
  let used = ''; try { used = localStorage.getItem(CLIP_USED) || ''; } catch (e) {}
  if (used === normUrl(d.url) || list().some(x => x.url && normUrl(x.url) === normUrl(d.url))) return {old:true};
  return {url:d.url};
}
// auto: only when Chrome already allows reading what's copied (no prompt without a tap); else the card offers a button
async function clipTry(auto){
  const f = F; if (!f || !canRead()) return;
  if ((($('#f-url') || {}).value || '').trim()) return;
  if (auto) {
    const st = await clipState();
    if (F !== f) return;
    if (st !== 'granted') { f.clipAsk = st === 'prompt'; renderVF(); return; }
  }
  const c = await clipLink();
  if (F !== f) return;
  f.clipAsk = false;
  if (c.url && !(($('#f-url') || {}).value || '').trim()) { $('#f-url').value = c.url; f.clip = c.url; onUrlInput(); if (!auto) toast('Added the link you copied.'); }
  else if (!auto) toast(c.err ? "YumYum couldn't see what you copied. Paste the link in the Link box." : c.old ? 'That link is already saved with a recipe.' : "There's no Instagram, TikTok or other post link in what you copied.");
  renderVF();
}
// v2.5: the dish, cut out of the screenshot where Gemini says the food is (box in 0-1000 of that picture)
async function cropDish(piece, box){
  try {
    const bin = atob(piece.data), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const im = await openPic(new Blob([u8], {type:piece.type || 'image/jpeg'}));
    if (!im) return null;
    const w = im.width || im.naturalWidth, h = im.height || im.naturalHeight;
    let y0 = box[0] / 1000 * h, x0 = box[1] / 1000 * w, y1 = box[2] / 1000 * h, x1 = box[3] / 1000 * w;
    const px = (x1 - x0) * 0.01, py = (y1 - y0) * 0.01;
    x0 = Math.max(0, x0 - px); y0 = Math.max(0, y0 - py); x1 = Math.min(w, x1 + px); y1 = Math.min(h, y1 + py);
    const cw = x1 - x0, ch = y1 - y0;
    if (cw < 240 || ch < 240 || cw / ch > 3 || ch / cw > 3) return null; // too small or a thin strip: not a photo
    const k = Math.min(1, 1400 / Math.max(cw, ch)), c = document.createElement('canvas');
    c.width = Math.round(cw * k); c.height = Math.round(ch * k);
    c.getContext('2d').drawImage(im, x0, y0, cw, ch, 0, 0, c.width, c.height);
    try { im.close && im.close(); } catch (e) {}
    const b = await canvasJpeg(c, 0.88);
    return b ? new File([b], 'from-the-screenshot.jpg', {type:'image/jpeg'}) : null;
  } catch (e) { return null; }
}
// the dish from a screenshot as the recipe's photo, only when the recipe has none yet; true when it was added
async function addDishPhoto(job, r){
  const piece = r && r.photo && job && job.sent && job.sent[r.photo.pic - 1];
  if (!piece || formHasPhoto()) return false;
  const f = job.f; if (F.book) { let x = null; try { x = await bookDish(job, r); } catch (e) {} if (F !== f || formHasPhoto()) return false; if (x && F.book.pics) { F.book.pics.list = [x]; try { x.u = URL.createObjectURL(await jpegOf(await bookOpen(F.book).crop(x.p, x.box, 360, x.d), 0.8)); await bookPicUse(0); } catch (e) {} if (F === f && F.photoKey) return true; if (F === f) { F.book.pics.list = []; bookPicsNow(); } } }
  const file = await cropDish(piece, r.photo.box);
  if (!file || F !== f || formHasPhoto()) return false;
  await handlePhoto(file);
  return !!(F === f && (F.photoKey || F.photoId || F.photoData));
}
// v2.5.1: a second screenshot just for the photo (the "Add a photo" button on the filled card, "Just add the photo",
// or a picture with food but no recipe while the form already has one). The recipe boxes aren't touched.
function dishPhotoDone(job, ok, quiet){
  if (!F || F !== job.f) return;
  if (F.vf === job) F.vf = null;
  if (ok && F.filled) F.filled.photo = {photoKey:F.photoKey || null, photoId:F.photoId || null};
  renderVF(); renderDet();
  if (ok) toast('Added a photo of the dish from your screenshot.');
  else if (!quiet) toast('Gemini didn’t see the dish in that picture. Pause the video on the food and try again, or tap Add photo to use any picture.');
}
function vfUse(auto){
  const j = F && F.vf; if (!j || !j.res) return;
  const pic = j.src === 'image', before = pic ? fSnap() : null;
  const r = j.res, t = $('#f-title');
  if (r.title && (!t.value.trim() || F.titleAuto || F.fromShare)) { t.value = r.title.slice(0, 140); F.titleAuto = false; F.fromShare = false; t.classList.remove('err'); }
  if (r.ingredients.length) $('#f-ing').value = r.ingredients.join('\n');
  if (r.steps.length) $('#f-steps').value = r.steps.join('\n');
  const fill = (sel, v) => { const el = $(sel); if (el && !el.value.trim() && v) el.value = v; };
  fill('#f-srcnotes', r.notes.join('\n')); fill('#f-equip', r.equipment.join('\n'));
  fill('#f-time', r.totalTime || ''); fill('#f-serv', r.servings || ''); fill('#f-cuisine', r.cuisine || '');
  if (!F.meal.size && r.meals.length) { r.meals.forEach(m => F.meal.add(m)); renderFMeals(); }
  if (j.frame && !formHasPhoto()) handlePhoto(new File([j.frame], 'from-the-video.jpg', {type:'image/jpeg'}));
  F.ai = {at:now(), src:j.src, ingredients:r.ingredients.slice(0, 200), steps:r.steps.slice(0, 150), guesses:r.guesses.slice(0, 10), lang:r.language || ''};
  if (pic && (r.creator || r.app)) F.ai.shot = {app:r.app || '', creator:r.creator || ''};
  F.vf = null;
  if (pic) {
    const d = F.filled = {res:r, auto:!!auto, n:j.images.length, undo:before, after:fSnap()};
    // the dish photo, when a screenshot shows the food and the recipe has no photo yet
    if (r.photo && !formHasPhoto()) {
      d.photoWait = true;
      addDishPhoto(j, r).catch(() => false).then(ok => {
        d.photoWait = false;
        if (ok && F && F.filled === d) d.photo = {photoKey:F.photoKey || null, photoId:F.photoId || null};
        if (F && F.filled === d) renderVF();
      });
    }
    renderVF(); renderPrev(); renderDet();
    toast(auto ? 'Filled in from your screenshot. Look it over, then save.' : 'Filled in. Look it over, then save.', {label:'Undo', fn:vfUndo});
    const c = $('#f-filled'); if (c) c.scrollIntoView({block:'start', behavior:'smooth'});
    return;
  }
  renderVF(); renderVFRow(); renderPrev();
  toast('Filled in. Check it over, then save.');
  const el = $('#f-ing'); if (el) el.scrollIntoView({block:'center', behavior:'smooth'});
}
// a video shared to YumYum from the gallery: the service worker kept it for the app (see tools/build.py)
async function vfShared(){
  let f = null;
  if (!PREVIEW) try { // a preview takes no shares (0.5a)
    const c = await caches.open('share-in'), key = new URL('./shared-video', location.href).href;
    const res = await c.match(key);
    if (res) {
      const b = await res.blob();
      f = new File([b], decodeURIComponent(res.headers.get('x-name') || 'video.mp4'), {type:b.type || res.headers.get('content-type') || 'video/mp4'});
      await c.delete(key);
    }
  } catch (e) { f = null; }
  if (!F) return;
  if (!f) { toast("Couldn't open the shared video. Tap Fill in from a video and pick it."); return; }
  if (gemAuto()) vfStart({file:f}); else vfAsk({file:f});
}

