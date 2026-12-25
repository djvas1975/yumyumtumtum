/* ---------- recipe inbox (Batch 3, B3.4): every share lands here first ---------- */
// Decision 1 (Dec 24, 2026): Share > YumYum (a link, a screenshot or a video) adds an Inbox item at once, even offline,
// with "Added to your Inbox · Open now" (Open now goes straight to Save a recipe, as before). Reading carries on in the
// background while the app is open: links with the recipe reader (never Gemini), screenshots and videos with Gemini
// (Decision 5), one at a time, a few seconds apart; a busy answer waits and tries up to 3 times. Each item says where it
// stands: Reading, Ready (one tap saves it), Needs a look (says what's missing), Link only (read when online), Couldn't
// read. Edit opens the usual form; Skip keeps it 30 days. Nothing is saved twice. The Inbox stays on the phone that got
// the share: the list is IndexedDB meta 'inbox', the shared files stay in the share-in cache (not cleared by updates)
// as inbox-<id>-<n> until the item is saved, deleted or its 30 skipped days are up. Nothing here syncs or uses Blob.
// A shared screenshot or video that an unsaved form is waiting for (the screenshot rescue) still goes into that form.
let INBOX = [];
let IB_BUSY = false, IB_T = 0, IB_READY = false;
const IB_SKIP_DAYS = 30, IB_MAX = 60, IB_GAP = 4000, IB_RETRY = [20e3, 40e3, 60e3];
const ibKey = (id, i) => new URL('./inbox-' + id + '-' + i, location.href).href;
const ibLive = () => INBOX.filter(x => !x.skipped);
function inboxCount(){ return ibLive().length; }
async function inboxLoad(){
  try { const a = IDB.db ? await IDB.get('meta', 'inbox') : null; INBOX = Array.isArray(a) ? a : []; } catch (e) { INBOX = []; }
  INBOX.forEach(x => { if (x.state === 'reading') x.state = 'wait'; }); // a read cut off by a restart starts again
  IB_READY = true;
  await inboxTidy();
}
function inboxPersist(){ try { if (IDB.db) IDB.put('meta', clone(INBOX), 'inbox').catch(() => {}); } catch (e) {} updateNav(); }
async function ibDropFiles(x){
  try { const c = await caches.open('share-in'); for (let i = 0; i < (x.n || 0); i++) await c.delete(ibKey(x.id, i)); } catch (e) {}
}
async function inboxTidy(){
  const cut = Date.now() - IB_SKIP_DAYS * 864e5, old = INBOX.filter(x => x.skipped && x.skipped < cut);
  if (!old.length) return;
  INBOX = INBOX.filter(x => old.indexOf(x) < 0);
  for (const x of old) { await ibDropFiles(x); if (x.photoKey) maybeDeletePhotoKey(x.photoKey, ''); }
  inboxPersist();
}
async function inboxFiles(x){
  const out = [];
  try {
    const c = await caches.open('share-in');
    for (let i = 0; i < (x.n || 0); i++) {
      const res = await c.match(ibKey(x.id, i)); if (!res) continue;
      const b = await res.blob();
      out.push(new File([b], decodeURIComponent(res.headers.get('x-name') || (x.kind === 'video' ? 'video.mp4' : 'picture.jpg')), {type: b.type || res.headers.get('content-type') || (x.kind === 'video' ? 'video/mp4' : 'image/jpeg')}));
    }
  } catch (e) {}
  return out;
}
// the link in a share, if any (the same way the form finds it)
function shareLink(pre){ const m = [pre.url, pre.text, pre.title].filter(Boolean).join(' ').match(/https?:\/\/[^\s]+/i); return m ? m[0] : ''; }
function shareTitle(pre, link){
  const tidy = s => String(s || '').replace(link || '\u0000', ' ').replace(/https?:\/\/[^\s]+/gi, ' ').replace(/#[\p{L}\p{N}_]+/gu, ' ').replace(/\s+/g, ' ').replace(/^[\s\-|:·•]+|[\s\-|:·•]+$/g, '').trim();
  const t = tidy(pre.title).length > 3 ? tidy(pre.title) : tidy(pre.text);
  return t.length > 3 ? t.slice(0, 120) : '';
}
// an unsaved form that's waiting for this share (the screenshot rescue): the share goes into it, as before
function draftJoins(pre){
  let d = null; try { d = draftLoad(); } catch (e) { d = null; } if (!d) return false;
  const r = d.id ? Store.recipes.get(d.id) : null; if (d.id && !r) return false;
  const link = shareLink(pre);
  if (link && !(pre.image || pre.video)) return normUrl(link) === normUrl(d.v['#f-url'] || '');
  if (pre.image || pre.video) {
    const waiting = !!((d.igAt || (d.v['#f-url'] || '').trim()) && !(d.v['#f-ing'] || '').trim() && !(d.v['#f-steps'] || '').trim());
    return waiting && (!link || normUrl(link) === normUrl(d.v['#f-url'] || ''));
  }
  return false;
}
// Share > YumYum: a link, pictures or a video become an Inbox item; anything else (plain text) opens the form as before
async function inboxAddShare(pre){
  const link = shareLink(pre);
  if (!link && !pre.image && !pre.video) return false;
  const x = {id: 'ib' + uid(), at: Date.now(), kind: pre.video ? 'video' : pre.image ? 'image' : 'link', url: link ? (detect(link) || {}).url || link : '', title: shareTitle(pre, link), text: String(pre.text || '').slice(0, 2000), n: 0, state: 'wait', msg: '', tries: 0};
  if (x.kind !== 'link') {
    try {
      const c = await caches.open('share-in');
      const keys = pre.video ? ['./shared-video'] : Array.from({length: pre.image}, (_, i) => './shared-image-' + i);
      for (const k of keys) { const kk = new URL(k, location.href).href, res = await c.match(kk); if (!res) continue; await c.put(ibKey(x.id, x.n), res); x.n++; await c.delete(kk); }
    } catch (e) {}
    if (!x.n) { toast(pre.video ? "Couldn't open the shared video. Tap + and Fill in from a video." : "Couldn't open the shared picture. Tap + and Fill in from a screenshot."); return true; }
  }
  // the same link already waiting: keep one
  const same = x.kind === 'link' && INBOX.find(y => y.kind === 'link' && !y.skipped && normUrl(y.url) === normUrl(x.url));
  if (same) { toast('That link is already in your Inbox', {label: 'Open now', fn: () => inboxOpen(same.id)}); go({name: 'yums'}); return true; }
  INBOX.unshift(x);
  if (INBOX.length > IB_MAX) { const gone = INBOX.splice(IB_MAX); gone.forEach(g => { ibDropFiles(g); if (g.photoKey) maybeDeletePhotoKey(g.photoKey, ''); }); }
  inboxPersist();
  go({name: 'yums'});
  toast('Added to your Inbox', {label: 'Open now', fn: () => inboxOpen(x.id)});
  inboxPump();
  return true;
}
const ibById = id => INBOX.find(x => x.id === id);
function ibSet(x, o){ Object.assign(x, o); inboxPersist(); if (['yums', 'inbox'].indexOf(cur().name) >= 0) refresh(); }
// what's missing, for Needs a look
function ibNeeds(ing, steps){ const a = countItems(ing), b = countItems(steps); return !a && !b ? 'No recipe found' : !b ? 'No steps written' : !a ? 'No ingredients listed' : ''; }
const IB_RETRYABLE = /busy|free limit|slow right now|try again in a (minute|few minutes)|didn.t answer/i;
async function inboxRead(x){
  ibSet(x, {state: 'reading', msg: '', nextAt: 0});
  try {
    if (x.kind === 'link') {
      const j = await readLink(x.url);
      const miss = ibNeeds(j.ingredients, j.steps);
      x.j = j; dupInboxMark(x);
      ibSet(x, {j: j, state: miss ? 'needs' : 'ready', msg: miss ? (miss === 'No steps written' ? 'No steps written. After saving, YumYum looks for steps from a similar recipe.' : miss + ' on that page.') : '', title: x.title && !looksGenericTitle(x) ? x.title : (j.title || x.title)});
      return;
    }
    const files = await inboxFiles(x);
    if (!files.length) { ibSet(x, {state: 'failed', msg: 'The shared ' + (x.kind === 'video' ? 'video' : 'picture') + ' is gone. Share it again.'}); return; }
    const res = x.kind === 'video' ? await ibVideo(files[0], x) : await ibPictures(files, x);
    if (!res || !res.isRecipe) { ibSet(x, {state: 'failed', msg: x.kind === 'video' ? 'Gemini didn’t find a recipe in that video.' : 'Gemini didn’t find a recipe in that screenshot. Tap “more” on the caption first, then screenshot it again.'}); return; }
    const miss = ibNeeds(res.ingredients, res.steps);
    x.res = res; dupInboxMark(x);
    ibSet(x, {res: res, title: res.title || x.title, state: miss ? 'needs' : 'ready', msg: miss === 'No steps written' ? 'No steps written. After saving, YumYum looks for steps from a similar recipe.' : miss});
  } catch (e) {
    const m = (e && e.message) || 'Something went wrong.';
    if (x.kind !== 'link' && IB_RETRYABLE.test(m)) {
      const k = (x.tries || 0) + 1;
      if (k <= IB_RETRY.length) { ibSet(x, {state: 'wait', tries: k, nextAt: Date.now() + IB_RETRY[k - 1], msg: 'Gemini is busy. Trying again in a moment.'}); return; }
      ibSet(x, {state: 'busy', tries: k, msg: 'Gemini is busy. Tap Try again.'}); return;
    }
    ibSet(x, {state: 'failed', msg: e instanceof TypeError ? "Couldn't reach " + (x.kind === 'link' ? 'the recipe reader' : 'Gemini') + '. Check your connection.' : m, hint: (e && e.hint) || ''});
  }
}
function looksGenericTitle(x){ return !x.title || (x.url && looksGeneric({title: x.title, url: x.url})); }
async function ibSavePhoto(file){
  if (!file || !onPhone()) return null;
  try { const blob = await compress(file, 1400, 0.82), key = 'p-' + uid(); await IDB.put('photos', blob, key); PHOTO_URLS.set(key, URL.createObjectURL(blob)); return key; } catch (e) { return null; }
}
async function ibPictures(files, x){
  const pics = await prepPics(files.slice(0, 4));
  const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), 175e3);
  let j; try { j = await vPost('image', {images: pics, title: '', caption: ''}, ctrl.signal); } catch (e) { if (e && e.name === 'AbortError') throw new Error('Gemini is slow right now. Try again in a few minutes.'); throw e; } finally { clearTimeout(t); }
  const res = j.recipe;
  if (res && res.isRecipe && res.photo && pics[res.photo.pic - 1] && !x.photoKey) { const f = await cropDish(pics[res.photo.pic - 1], res.photo.box); const k = await ibSavePhoto(f); if (k) x.photoKey = k; }
  return res;
}
function ibSend(url, file){
  return new Promise((resolve, reject) => {
    const r = new XMLHttpRequest(); r.open('POST', url);
    r.setRequestHeader('X-Goog-Upload-Command', 'upload, finalize'); r.setRequestHeader('X-Goog-Upload-Offset', '0');
    r.onload = () => { let j = null; try { j = JSON.parse(r.responseText); } catch (e) { j = null; } const f = j && (j.file || j); if (r.status >= 200 && r.status < 300 && f && /^files\//.test(f.name || '')) resolve(f); else reject(new Error('The video didn’t finish sending. Try again in a minute.')); };
    r.onerror = () => reject(new TypeError('network')); r.send(file);
  });
}
async function ibVideo(file, x){
  const meta = await videoMeta(file, !x.photoKey);
  if (meta.frame && !x.photoKey) { const k = await ibSavePhoto(new File([meta.frame], 'from-the-video.jpg', {type: 'image/jpeg'})); if (k) x.photoKey = k; }
  const s = await vPost('start', {size: file.size, type: file.type || 'video/mp4'});
  const f = await ibSend(s.up, file);
  let st = f.state || 'PROCESSING'; const t0 = Date.now();
  try {
    while (st !== 'ACTIVE') {
      if (st === 'FAILED') throw new Error('Gemini couldn’t open that video. Try a different file.');
      if (Date.now() - t0 > 180e3) throw new Error('Gemini is slow right now. Try again in a few minutes.');
      await sleep(2500); st = (await vPost('state', {name: f.name})).state;
    }
    const j = await vPost('make', {dur: Math.round(meta.dur || 0), title: '', caption: '', name: f.name});
    return j.recipe;
  } catch (e) { vPost('drop', {name: f.name}).catch(() => {}); throw e; }
}
// one item at a time while the app is open; links first in the order shared, Gemini reads a few seconds apart
async function inboxPump(){
  if (IB_BUSY || !IB_READY) return;
  IB_BUSY = true;
  try {
    for (;;) {
      if (!canRead() || navigator.onLine === false) break;
      const t = Date.now();
      const next = INBOX.slice().reverse().find(x => !x.skipped && x.state === 'wait' && (!x.nextAt || x.nextAt <= t) && !(F && F.inboxId === x.id)); // not one open in the form
      if (!next) break;
      await inboxRead(next);
      if (next.kind !== 'link') await sleep(IB_GAP);
    }
  } finally { IB_BUSY = false; }
  clearTimeout(IB_T);
  const later = INBOX.filter(x => !x.skipped && x.state === 'wait' && x.nextAt > Date.now()).map(x => x.nextAt);
  if (later.length) IB_T = setTimeout(inboxPump, Math.max(500, Math.min.apply(null, later) - Date.now() + 50));
}
window.addEventListener('online', () => { refresh(); inboxPump(); });
window.addEventListener('offline', () => refresh());
// remove an item (saved, or deleted): its files go, and its photo unless a recipe uses it
async function inboxDone(id, keepPhoto){
  const x = ibById(id); if (!x) return;
  INBOX = INBOX.filter(y => y !== x); inboxPersist();
  await ibDropFiles(x);
  if (x.photoKey && !keepPhoto) maybeDeletePhotoKey(x.photoKey, '');
  if (['yums', 'inbox'].indexOf(cur().name) >= 0) refresh();
}
// one tap: the item as a recipe, the way Discover saves one (reader answer) or the form saves a Gemini fill-in
async function inboxSave(id, force){
  const x = ibById(id); if (!x || x.saving) return;
  if (typeof dupBeforeSave === 'function' && !force) { const stop = await dupBeforeSave(x); if (stop) return; }
  x.saving = true;
  const d = x.url ? detect(x.url) : null;
  const r0 = {id: uid(), title: '', url: d ? d.url : '', platform: d ? d.platform : 'none', source: d ? d.source : '', meal: [], time: 0, servings: 0, cuisine: '', tags: [], collections: [],
    ingredients: [], steps: [], srcNotes: [], equipment: [], notes: '', photoId: null, photoKey: null, photoData: null, photoUrl: null,
    rating: 0, fav: false, madeCount: 0, createdAt: now(), sample: false, found: 'inbox'};
  let r = r0, img = '';
  if (x.j) { r = Object.assign(r0, importFields(r0, x.j)); img = x.j.image || ''; }
  else if (x.res) {
    const s = x.res;
    Object.assign(r, {title: (s.title || '').slice(0, 140), ingredients: (s.ingredients || []).slice(0, 200), steps: (s.steps || []).slice(0, 150), srcNotes: (s.notes || []).slice(0, 60), equipment: (s.equipment || []).slice(0, 40),
      time: +s.totalTime || 0, servings: +s.servings || 0, cuisine: (s.cuisine || '').slice(0, 40), meal: (s.meals || []).slice(0, 6),
      aiFill: Object.assign({at: now(), src: x.kind === 'video' ? 'file' : 'image', guesses: (s.guesses || []).slice(0, 10)}, s.language ? {lang: s.language} : {})});
    if (x.kind === 'image' && (s.creator || s.app)) { r.shot = {app: s.app || '', creator: s.creator || ''}; if (s.creator && (r.platform === 'none' || (PLAT[r.platform] && PLAT[r.platform].video) || r.platform === 'pinterest')) r.source = s.creator; }
    if (x.photoKey) r.photoKey = x.photoKey;
  }
  if (!r.title) r.title = (x.title || (d ? (d.title || (d.platform === 'web' ? d.host : PLAT[d.platform].name + ' recipe')) : 'Untitled')).slice(0, 140);
  if (x.state === 'failed' && x.hint === 'record' && d && d.platform === 'instagram') r.igLocked = true;
  if (x.dupAns && x.dupOther) r = dupMark(r, x.dupAns, x.dupOther);
  try { dupSeen(r.id); } catch (e) {}
  putRecipe(r);
  await inboxDone(id, !!x.photoKey);
  toast('Saved to your Yums', {label: 'Open', fn: () => go({name: 'recipe', id: r.id})});
  if (img) {
    let ph = null; try { ph = await savePhotoFromUrl(img); } catch (e) {}
    const c0 = Store.recipes.get(r.id);
    if (c0 && !hasOwnPhoto(c0)) putRecipe(Object.assign({}, c0, ph || {photoUrl: img})); else if (ph && ph.photoKey) delPhotoKey(ph.photoKey);
  }
}
// Open now and Edit: the usual Save a recipe form, as the share would have opened it, with what was read already in it
async function inboxOpen(id){
  const x = ibById(id); if (!x) return;
  const pre = {title: x.title, text: x.url ? '' : x.text, url: x.url};
  openEditor(null, x.url || x.title ? pre : null);
  if (!F) return;
  F.inboxId = x.id;
  if (x.kind === 'link') return; // the form reads the link itself, as it always has
  const files = await inboxFiles(x);
  if (!F || F.inboxId !== x.id) return;
  if (!files.length) { toast('The shared ' + (x.kind === 'video' ? 'video' : 'picture') + ' is gone. Share it again.'); return; }
  if (x.res && x.res.isRecipe) {
    if (x.photoKey) { F.photoKey = x.photoKey; F.preview = PHOTO_URLS.get(x.photoKey) || null; if (!F.preview && IDB.db) IDB.get('photos', x.photoKey).then(b => { if (b && F && F.photoKey === x.photoKey) { const u = URL.createObjectURL(b); PHOTO_URLS.set(x.photoKey, u); F.preview = u; renderPrev(); } }); }
    F.vf = x.kind === 'video' ? {f: F, src: 'file', file: files[0], res: x.res, stage: 'done'} : {f: F, src: 'image', images: files, res: x.res, stage: 'done', sent: null};
    vfUse(x.kind !== 'video');
    return;
  }
  if (x.kind === 'video') vfStart({file: files[0]}); else vfStart({images: files});
}
// called by the form when it saves a recipe that came from the Inbox
function inboxSavedFromForm(id, rid){ const x = ibById(id); if (!x) return; const used = !!(x.photoKey && list().some(r => r.photoKey === x.photoKey)); inboxDone(id, used); }
function inboxSkip(id){
  const x = ibById(id); if (!x) return;
  ibSet(x, {skipped: Date.now()});
  toast('Skipped. It stays 30 days in Skipped.', {label: 'Undo', fn: () => { const y = ibById(id); if (y) ibSet(y, {skipped: 0}); }});
}
function inboxRetry(id){ const x = ibById(id); if (!x) return; ibSet(x, {state: 'wait', tries: 0, nextAt: 0, msg: ''}); inboxPump(); }
// what each item shows
function ibTag(x){
  const off = !canRead() || navigator.onLine === false;
  const T = (t, cls, ic) => '<span class="ibtag ' + cls + '">' + (ic ? icon(ic) : '') + esc(t) + '</span>';
  if (x.state === 'reading') return T(x.kind === 'link' ? 'Reading…' : 'Reading with Gemini…', 'blue', 'bolt');
  if (x.state === 'ready') return x.dup && Store.recipes.get(x.dup) ? T('Looks like one you have', 'chili', 'compare') : T('Ready', 'ok', 'check');
  if (x.state === 'needs') return T('Needs a look', 'warn', 'alert');
  if (x.state === 'busy') return T('Gemini is busy', 'warn', 'alert');
  if (x.state === 'failed') return T("Couldn't read", 'grey');
  if (x.state === 'wait' && x.tries) return T('Waiting for Gemini', 'blue', 'clock');
  if (x.state === 'wait' && off) return x.kind === 'link' ? T('Link only', 'grey', 'link') : T('Waiting to read', 'grey', 'clock');
  return T('Waiting to read', 'blue', 'clock');
}
function ibSub(x){
  const d = x.url ? detect(x.url) : null, s = x.res, j = x.j;
  const src = d ? (d.platform === 'web' ? (j && j.siteName) || d.host : PLAT[d.platform].name + (s && s.creator ? ' · ' + s.creator : '')) : x.kind === 'video' ? 'Video from your gallery' : 'Screenshot' + (s && s.creator ? ' · ' + s.creator : '') + (s && s.app && PLAT[s.app] ? ' on ' + PLAT[s.app].name : '');
  const ing = countItems((j || s || {}).ingredients), st = countItems((j || s || {}).steps);
  const counts = (x.state === 'ready' || x.state === 'needs') && (ing || st) ? [ing ? plural(ing, 'ingredient') : '', st ? plural(st, 'step') : ''].filter(Boolean).join(', ') : '';
  return [src, counts].filter(Boolean).join(' · ');
}
function ibPic(x){
  const p = {title: x.title, meal: (x.res && x.res.meals) || (x.j && x.j.meals) || [], photoKey: x.photoKey || null, photoUrl: x.j && x.j.image ? READER + '/api/image?url=' + encodeURIComponent(x.j.image) : null, platform: 'none'};
  if (!p.photoKey && !p.photoUrl) return '<span class="ibpic none" aria-hidden="true">' + icon(x.kind === 'link' ? 'link' : x.kind === 'video' ? 'play' : 'image') + '</span>';
  return media(p, 'ibpic');
}
function ibActs(x){
  const B = (act, label, cls, ic) => '<button class="btn sm ' + cls + '" data-act="' + act + '" data-ib="' + esc(x.id) + '">' + (ic ? icon(ic) : '') + label + '</button>';
  if (x.skipped) return B('ibback', 'Put back', 'ghost') + B('ibdel', 'Delete', 'soft');
  if (x.state === 'reading' || (x.state === 'wait' && !(x.kind === 'link' && (!canRead() || navigator.onLine === false)))) return B('ibopen', 'Open now', 'soft') + B('ibskip', 'Skip', 'soft');
  if (x.state === 'ready' && x.dup && Store.recipes.get(x.dup)) return B('ibcompare', 'Compare', 'primary grow') + B('ibsave1', 'Keep both', 'ghost') + B('ibskip', 'Skip', 'soft');
  if (x.state === 'ready') return B('ibsave', 'Save', 'primary grow') + B('ibopen', 'Edit', 'ghost') + B('ibskip', 'Skip', 'soft');
  if (x.state === 'needs') return B('ibopen', 'Edit', 'primary grow') + B('ibsave', 'Save anyway', 'ghost') + B('ibskip', 'Skip', 'soft');
  if (x.state === 'busy') return B('ibretry', 'Try again', 'primary grow') + B('ibopen', 'Edit', 'ghost') + B('ibskip', 'Skip', 'soft');
  if (x.state === 'failed') return (x.kind === 'link' ? B('ibshot', 'Screenshot', 'ghost grow', 'image') + B('ibpaste', 'Paste', 'ghost', 'copy') : B('ibretry', 'Try again', 'ghost grow')) + B('ibskip', 'Skip', 'soft');
  return B('ibsave', 'Save link', 'primary grow') + B('ibopen', 'Edit', 'ghost') + B('ibskip', 'Skip', 'soft'); // link only
}
function ibItemHTML(x){
  const t = x.title || (x.url ? hostOf(x.url) : x.kind === 'video' ? 'Video from your gallery' : 'Screenshot');
  const msg = x.state === 'wait' && x.kind === 'link' && (!canRead() || navigator.onLine === false) ? 'Saved the link. YumYum reads it when you\'re online.' : x.state === 'wait' && !x.tries && x.kind !== 'link' && (!canRead() || navigator.onLine === false) ? 'Gemini reads it when you\'re online.' : x.msg;
  return '<article class="ibitem" data-ibid="' + esc(x.id) + '"><div class="ibrow">' + ibPic(x) + '<div class="ibt">' + ibTag(x) + '<b>' + esc(t) + '</b><small>' + esc(ibSub(x)) + '</small></div></div>'
    + (msg ? '<p class="ibmsg">' + esc(msg) + '</p>' : '') + (x.state === 'reading' ? '<div class="ibbar"><span></span></div>' : '')
    + '<div class="ibacts">' + ibActs(x) + '</div></article>';
}
// a preview has no manifest, so Android can't share to it: this card stands in for Share > YumYum there (previews only)
function pvInboxHTML(){
  if (!PREVIEW) return '';
  return '<div class="pvib"><b>Preview: try the Inbox</b><p class="hint">Sharing to YumYum is off in a preview. Paste a link, or pick a screenshot or a video, and it goes in the Inbox the way a share would.</p>'
    + '<div class="pvib-row"><input id="pvib-url" type="url" inputmode="url" placeholder="Paste a recipe link" aria-label="Recipe link"><button class="btn sm primary" data-act="pvibadd">Add</button></div>'
    + '<div class="pvib-row"><button class="btn sm ghost" data-act="pvibpick" data-k="image">' + icon('image') + 'Screenshot</button><button class="btn sm ghost" data-act="pvibpick" data-k="video">' + icon('play') + 'Video</button></div>'
    + '<input type="file" id="pvib-image" accept="image/*" multiple hidden data-pvib="image"><input type="file" id="pvib-video" accept="video/*" hidden data-pvib="video"></div>';
}
async function pvInboxFiles(input){
  const files = Array.from(input.files || []).slice(0, input.dataset.pvib === 'video' ? 1 : 4); input.value = '';
  if (!PREVIEW || !files.length) return;
  try {
    const c = await caches.open('share-in');
    for (let i = 0; i < files.length; i++) await c.put(new URL(input.dataset.pvib === 'video' ? './shared-video' : './shared-image-' + i, location.href).href, new Response(files[i], {headers: {'content-type': files[i].type || 'application/octet-stream'}}));
  } catch (e) { toast("Couldn't keep that file here"); return; }
  await inboxAddShare(input.dataset.pvib === 'video' ? {video: 1} : {image: files.length});
}
function inboxSecHTML(){
  const live = ibLive(); if (!live.length) return PREVIEW ? '<section class="sec ibsec"><div class="sec-h"><h2>' + icon('inbox') + 'Inbox</h2></div>' + pvInboxHTML() + '</section>' : '';
  return '<section class="sec ibsec"><div class="sec-h"><h2>' + icon('inbox') + 'Inbox <span class="ibn">' + live.length + '</span></h2></div>'
    + '<p class="ibhint">Things you shared. Nothing is saved until you say.</p>' + pvInboxHTML()
    + live.slice(0, 3).map(ibItemHTML).join('') + (live.length > 3 ? '<button class="btn ghost wide" data-go="inbox">See all ' + live.length + '</button>' : '') + '</section>';
}
V.inbox = rt => {
  const live = ibLive(), sk = INBOX.filter(x => x.skipped);
  return backBar('<div class="ph-t"><h1 class="title sm">Inbox</h1><p class="ph-sub">' + (live.length ? plural(live.length, 'thing') + ' you shared' : 'Nothing waiting') + '</p></div>')
    + '<div class="wrap"><p class="ibhint">Nothing is saved until you say. Skipped things stay 30 days. The Inbox stays on this phone; recipes you save sync as usual.</p>'
    + (live.length ? live.map(ibItemHTML).join('') : '<div class="empty small"><h3>All caught up</h3><p>Share a recipe to YumYum from TikTok, Instagram, YouTube, a website or a screenshot, and it waits here.</p></div>')
    + (sk.length ? '<details class="ibskipped"' + (rt.sk ? ' open' : '') + '><summary>Skipped · ' + sk.length + '</summary>' + sk.map(ibItemHTML).join('') + '</details>' : '')
    + '</div>';
};
Object.assign(B3_ACTS, {
  ibsave: t => inboxSave(t.dataset.ib),
  ibsave1: t => { const x = ibById(t.dataset.ib); if (x && x.dup) { x.dupAns = 'both'; x.dupOther = x.dup; } inboxSave(t.dataset.ib, true); },
  ibopen: t => inboxOpen(t.dataset.ib),
  ibskip: t => inboxSkip(t.dataset.ib),
  ibretry: t => inboxRetry(t.dataset.ib),
  ibback: t => { const x = ibById(t.dataset.ib); if (x) ibSet(x, {skipped: 0}); },
  ibdel: async t => { const ok = await confirmBox({title: 'Delete this from the Inbox?', msg: 'The shared link or file goes. Nothing in your Yums changes.', ok: 'Delete'}); if (ok) inboxDone(t.dataset.ib); },
  ibshot: async t => { await inboxOpen(t.dataset.ib); const f = $('#f-ifile'); if (f) f.click(); },
  pvibadd: async () => { const u = $('#pvib-url'), v = u ? u.value.trim() : ''; if (!PREVIEW) return; if (!/^https?:\/\//i.test(v)) { toast('Paste a link that starts with https://'); return; } await inboxAddShare({text: v}); },
  pvibpick: t => { if (!PREVIEW) return; const f = $('#pvib-' + t.dataset.k); if (f) f.click(); },
  ibpaste: async t => { await inboxOpen(t.dataset.ib); const bx = $('#f-pastebox'); if (bx) bx.hidden = false; setTimeout(() => { const p = $('#f-paste'); if (p) { p.scrollIntoView({block: 'center'}); p.focus(); } }, 380); }
});
