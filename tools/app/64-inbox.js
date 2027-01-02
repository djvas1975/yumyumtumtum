/* ---------- recipe inbox (Batch 3, B3.4): every share lands here first ---------- */
// Decision 1 (Dec 24, 2026): Share > YumYum (a link, a screenshot or a video) adds an Inbox item at once, even offline,
// with "Added to your Inbox · Open now" (Open now goes straight to Save a recipe, as before). Reading carries on in the
// background while the app is open: links with the recipe reader (never Gemini), screenshots and videos with Gemini
// (Decision 5), one at a time, a few seconds apart; a busy answer waits and tries up to 3 times. Each item says where it
// stands: Reading, Ready (one tap saves it), Needs a look (says what's missing), Link only (read when online), Couldn't
// read. Edit opens the usual form; Skip keeps it 30 days. Nothing is saved twice. The Inbox stays on the phone that got
// the share: the list is IndexedDB meta 'inbox', the shared files stay in the share-in cache (not cleared by updates)
// as inbox-<id>-<n> until the item is saved, deleted or its 30 skipped days are up. Nothing here syncs or uses Blob.
// Corrective patch (Dec 24, 2026, after ChatGPT's QA): no limit on how many items; nothing that hasn't been saved,
// deleted or skipped for 30 days is ever removed by itself. A share's files are copied into the item's own keys and each
// copy read back before the shared originals are deleted, and the list is written with strict durability and read back
// first; a save writes the recipe the same way before the item and its files go. Each step leaves a mark on the item
// (importing / saving / deleting), so a restart in the middle finishes or undoes it (inboxRecover) instead of losing it.
// A shared screenshot or video that an unsaved form is waiting for (the screenshot rescue) still goes into that form.
let INBOX = [];
let IB_BUSY = false, IB_T = 0, IB_READY = false;
const IB_SKIP_DAYS = 30, IB_GAP = 4000, IB_RETRY = [20e3, 40e3, 60e3];
// ---- Gemini first-use choice (corrective patch, Dec 24, 2026): shared screenshots and videos go to Gemini by themselves
// only after Dave says so on this phone. Unanswered or "Ask me each time": they wait in the Inbox as 'ask' with Read with
// Gemini. localStorage yyt-gemini-v1 = 'auto' | 'ask' (this device only; not synced). Links never use Gemini.
const GEM_KEY = 'yyt-gemini-v1';
function gemChoice(){ try { const v = localStorage.getItem(GEM_KEY); return v === 'auto' || v === 'ask' ? v : ''; } catch (e) { return ''; } }
const gemAuto = () => gemChoice() === 'auto';
const GEM_WHY = 'YumYum sends the screenshot or video to Google’s Gemini (free tier) to write out the recipe. Google may use what’s sent on the free tier to improve its products. Links never go to Gemini.';
// an Inbox screenshot or video that may be read now: automatic reading is on, or you tapped Read with Gemini for it
const ibMayRead = x => x.kind === 'link' || gemAuto() || !!x.go;
const ibStartState = x => x.kind === 'link' || gemAuto() || x.go ? 'wait' : 'ask';
function gemSetQuiet(v){
  try { localStorage.setItem(GEM_KEY, v === 'auto' ? 'auto' : 'ask'); } catch (e) {}
  let ch = false;
  INBOX.forEach(x => {
    if (v === 'auto' && x.state === 'ask') { x.state = 'wait'; ch = true; }
    // off: a screenshot or video waiting to be read, or waiting to try again, is paused (2.9.2: scheduled retries used to
    // go on). One being read right now finishes that one call; if it fails it waits too (inboxRead). A Read with Gemini
    // or Try again tapped earlier is cleared as well: off means nothing goes to Gemini until Dave taps again.
    if (v !== 'auto' && x.kind !== 'link' && x.state === 'wait') { Object.assign(x, {state: 'ask', go: false, tries: 0, nextAt: 0, msg: x.tries ? 'Paused: automatic reading is off. Tap Read with Gemini to try again.' : ''}); ch = true; }
    if (v !== 'auto' && x.kind !== 'link' && x.state === 'reading') { x.go = false; ch = true; }
  });
  if (ch) inboxPersist();
}
function gemSet(v){
  gemSetQuiet(v);
  refresh();
  if (v === 'auto') { toast('Shared screenshots and videos are read by Gemini by themselves now. You can turn it off in Me.'); inboxPump(); }
  else toast('They wait in your Inbox until you tap Read with Gemini. You can change it in Me.');
}
function inboxGem(id){ const x = ibById(id); if (!x) return; ibSet(x, {state: 'wait', go: true, tries: 0, nextAt: 0, msg: ''}); inboxPump(); }
// the one-time question, shown above the Inbox while it hasn't been answered and something is waiting for it
function gemAskHTML(){
  if (gemChoice() || !INBOX.some(x => !x.skipped && x.state === 'ask')) return '';
  return '<div class="gemask"><b>Read shared screenshots and videos with Gemini?</b><p>' + esc(GEM_WHY) + '</p>'
    + '<div class="opt-b"><button class="btn sm primary" data-act="gemset" data-v="auto">Yes, read them for me</button><button class="btn sm ghost" data-act="gemset" data-v="ask">Ask me each time</button></div></div>';
}
function geminiPanel(){
  return '<section class="panel gempanel"><h2>Gemini and your shares</h2><p>' + esc(GEM_WHY) + '</p>'
    + '<label class="gemsw"><input type="checkbox" data-gemauto' + (gemAuto() ? ' checked' : '') + '><span>Read shared screenshots and videos automatically</span></label>'
    + '<p class="hint">' + (gemAuto() ? 'On: they’re read in your Inbox as soon as they come in.' : 'Off: they wait in your Inbox (or the form) until you tap Read with Gemini.') + ' This phone only. Fill in from a screenshot or a video in Save a recipe reads only what you pick there.</p>' + gemStockHTML() + '</section>';
}

const ibKey = (id, i) => new URL('./inbox-' + id + '-' + i, location.href).href;
const ibLive = () => INBOX.filter(x => !x.skipped);
function inboxCount(){ return ibLive().length; }
// incoming: this opening carries a new shared file, so the share slots belong to it (not to an earlier import)
async function inboxLoad(incoming){
  try { const a = IDB.db ? await IDB.get('meta', 'inbox') : null; INBOX = Array.isArray(a) ? a : []; } catch (e) { INBOX = []; }
  INBOX.forEach(x => { if (x.state === 'reading') x.state = 'wait'; if (x.state === 'wait' && !ibMayRead(x)) Object.assign(x, {state: 'ask', tries: 0, nextAt: 0}); }); // a read cut off by a restart starts again, if it's still allowed
  IB_READY = true;
  try { await inboxRecover(!!incoming); } catch (e) {}
  await inboxTidy();
}
function inboxPersist(){ try { if (IDB.db) IDB.put('meta', clone(INBOX), 'inbox').catch(() => {}); } catch (e) {} updateNav(); }
// the list written with strict durability and read back: true only when what's stored is what was meant
async function inboxPersistNow(){
  updateNav();
  if (!IDB.db) return false;
  const want = clone(INBOX);
  try {
    await IDB.putStrict('meta', want, 'inbox');
    const back = await IDB.get('meta', 'inbox');
    return Array.isArray(back) && back.length === want.length && back.every((y, i) => y.id === want[i].id && y.state === want[i].state && (y.n || 0) === (want[i].n || 0) && (y.saving || '') === (want[i].saving || '') && !!y.deleting === !!want[i].deleting);
  } catch (e) { return false; }
}
async function ibDropFiles(x){
  try { const c = await caches.open('share-in'); const k = Math.max(x.n || 0, (x.slots || []).length); for (let i = 0; i < k; i++) await c.delete(ibKey(x.id, i)); } catch (e) {}
}
// a recipe written with strict durability and read back
async function ibRecipeStored(rid){
  const r = Store.recipes.get(rid); if (!r) return false;
  if (!IDB.db || Store.local !== 'idb') return true; // recipes kept the older way here (no IndexedDB): nothing to read back
  try { await IDB.putStrict('recipes', clone(r)); const back = await IDB.get('recipes', rid); return !!back && back.id === rid; } catch (e) { return false; }
}
// a shared file copied into the item's own key and read back: the same size, or it doesn't count
async function ibCopyFile(c, from, to){
  const res = await c.match(from); if (!res) return false;
  const blob = await res.blob();
  const h = {'content-type': res.headers.get('content-type') || blob.type || 'application/octet-stream'};
  const nm = res.headers.get('x-name'); if (nm) h['x-name'] = nm;
  await c.put(to, new Response(blob, {headers: h}));
  const back = await c.match(to); if (!back) return false;
  return blob.size > 0 && (await back.blob()).size === blob.size;
}
const slotUrl = k => new URL(k, location.href).href;
// copy each of the item's share slots that isn't copied yet into its own keys; how many are safely there
async function ibImport(x, slotsOk){
  const c = await caches.open('share-in');
  let n = 0;
  for (let i = 0; i < (x.slots || []).length; i++) {
    const to = ibKey(x.id, i), have = await c.match(to);
    if (have && (await have.blob()).size > 0) { n++; continue; }
    if (!slotsOk) break;
    let ok = false; try { ok = await ibCopyFile(c, slotUrl(x.slots[i]), to); } catch (e) { ok = false; }
    if (!ok) break;
    n++;
  }
  return n;
}
async function ibDropSlots(x){ try { const c = await caches.open('share-in'); for (const k of (x.slots || [])) await c.delete(slotUrl(k)); } catch (e) {} }
// after a restart: finish or undo whatever an item was in the middle of; nothing unsaved is dropped
async function inboxRecover(incoming){
  let changed = false;
  for (const x of INBOX.slice()) {
    if (x.deleting) { await ibDropFiles(x); INBOX = INBOX.filter(y => y !== x); changed = true; continue; } // you deleted or saved it; only the clean-up was cut off
    if (x.saving === true) { delete x.saving; changed = true; } // an older version's mark: nothing was half done
    if (typeof x.saving === 'string') {
      if (Store.recipes.get(x.saving)) { await ibDropFiles(x); INBOX = INBOX.filter(y => y !== x); changed = true; continue; } // saved; the clean-up was cut off
      delete x.saving; changed = true; // the recipe never got written: the item stays as it was
    }
    if (x.state === 'importing') {
      const n = await ibImport(x, !incoming);
      if (n && n === (x.slots || []).length) { x.n = n; x.state = ibStartState(x); if (await inboxPersistNow()) { await ibDropSlots(x); delete x.slots; } }
      else { x.n = n; x.state = 'failed'; x.msg = n ? 'YumYum closed while keeping this share, and part of it is gone. Share it again if something is missing.' : 'YumYum closed while keeping this share, and the file is gone. Please share it again.'; }
      changed = true;
    }
  }
  if (changed) await inboxPersistNow();
}
async function inboxTidy(){
  // only items you skipped, after their 30 days (Skip says so); nothing you haven't decided on goes by itself
  const cut = Date.now() - IB_SKIP_DAYS * 864e5, old = INBOX.filter(x => x.skipped && x.skipped < cut && x.state !== 'importing');
  for (const x of old) await inboxRemove(x.id, false);
}
// take an item off for good: mark it, drop its files, then take it off the list (each step durable)
async function inboxRemove(id, keepPhoto){
  const x = ibById(id); if (!x) return false;
  x.deleting = true; await inboxPersistNow();
  await ibDropFiles(x);
  if (x.photoKey && !keepPhoto) maybeDeletePhotoKey(x.photoKey, '');
  INBOX = INBOX.filter(y => y !== x);
  await inboxPersistNow();
  return true;
}
// ask Chrome to keep this app's storage when space runs low (installed apps usually get it without a prompt); at most daily
async function ibAskPersist(){
  try {
    if (!navigator.storage || !navigator.storage.persist) return;
    if (await navigator.storage.persisted()) return;
    const t = +localStorage.getItem('yyt-persist-ask') || 0; if (Date.now() - t < 864e5) return;
    localStorage.setItem('yyt-persist-ask', String(Date.now()));
    await navigator.storage.persist();
  } catch (e) {}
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
  // the same link already waiting: keep one
  const same = x.kind === 'link' && INBOX.find(y => y.kind === 'link' && !y.skipped && normUrl(y.url) === normUrl(x.url));
  if (same) { toast('That link is already in your Inbox', {label: 'Open now', fn: () => inboxOpen(same.id)}); go({name: 'yums'}); return true; }
  if (x.kind !== 'link') { x.state = 'importing'; x.slots = pre.video ? ['./shared-video'] : Array.from({length: Math.max(1, Math.min(4, +pre.image || 1))}, (_, i) => './shared-image-' + i); }
  INBOX.unshift(x);
  // 1. the item is on the phone before anything else (a restart from here on finishes it or says what happened)
  if (!(await inboxPersistNow())) { INBOX = INBOX.filter(y => y !== x); inboxPersist(); toast("Couldn't keep that in your Inbox (the phone may be low on space), so it opened in Save a recipe."); return false; } // Save a recipe opens instead
  if (x.kind !== 'link') {
    // 2. each shared file copied and read back; 3. the item says so on the phone; 4. only then the shared originals go
    let n = 0; try { n = await ibImport(x, true); } catch (e) { n = 0; }
    if (!n || n < x.slots.length) {
      await ibDropFiles(x); INBOX = INBOX.filter(y => y !== x); await inboxPersistNow();
      toast("Couldn't keep that in your Inbox (the phone may be low on space), so it opened in Save a recipe.");
      return false;
    }
    x.n = n; x.state = ibStartState(x);
    if (await inboxPersistNow()) { await ibDropSlots(x); delete x.slots; inboxPersist(); }
  }
  ibAskPersist();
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
      if (!ibMayRead(x)) { ibSet(x, {state: 'ask', tries: 0, nextAt: 0, msg: 'Gemini was busy, and automatic reading is off. Tap Read with Gemini to try again.'}); return; }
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
      const next = INBOX.slice().reverse().find(x => !x.skipped && x.state === 'wait' && ibMayRead(x) && (!x.nextAt || x.nextAt <= t) && !(F && F.inboxId === x.id)); // not one open in the form
      if (!next) break;
      await inboxRead(next);
      if (next.kind !== 'link') await sleep(IB_GAP);
    }
  } finally { IB_BUSY = false; }
  clearTimeout(IB_T);
  const later = INBOX.filter(x => !x.skipped && x.state === 'wait' && ibMayRead(x) && x.nextAt > Date.now()).map(x => x.nextAt);
  if (later.length) IB_T = setTimeout(inboxPump, Math.max(500, Math.min.apply(null, later) - Date.now() + 50));
}
window.addEventListener('online', () => { refresh(); inboxPump(); });
window.addEventListener('offline', () => refresh());
// remove an item (saved, or deleted): its files go, and its photo unless a recipe uses it
async function inboxDone(id, keepPhoto){
  const x = ibById(id); if (!x) return;
  await inboxRemove(id, keepPhoto);
  if (['yums', 'inbox'].indexOf(cur().name) >= 0) refresh();
}
// one tap: the item as a recipe, the way Discover saves one (reader answer) or the form saves a Gemini fill-in
async function inboxSave(id, force){
  const x = ibById(id); if (!x || x.saving || IB_SAVING.has(id)) return;
  if (typeof dupBeforeSave === 'function' && !force) { const stop = await dupBeforeSave(x); if (stop) return; }
  IB_SAVING.add(id);
  try { await inboxSaveNow(x, id); } finally { IB_SAVING.delete(id); }
}
const IB_SAVING = new Set();
async function inboxSaveNow(x, id){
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
  // 1. the item says which recipe it's becoming (durable); 2. the recipe is written and read back; 3. only then the item
  // and its files go. A restart in between finishes the clean-up or keeps the item (inboxRecover).
  x.saving = r.id;
  if (!(await inboxPersistNow())) { delete x.saving; toast("Couldn't save it on this phone right now. It's still in your Inbox."); return; }
  try { dupSeen(r.id); } catch (e) {}
  putRecipe(r);
  if (!(await ibRecipeStored(r.id))) { delete x.saving; await inboxPersistNow(); refresh(); toast("Couldn't confirm it's saved on this phone, so it's still in your Inbox too."); return; }
  await inboxDone(id, !!x.photoKey);
  toast('Saved to your Yums', {label: 'Open', fn: () => go({name: 'recipe', id: r.id})});
  if (img) {
    let ph = null; try { ph = await savePhotoFromUrl(img); } catch (e) {}
    const c0 = Store.recipes.get(r.id);
    if (photoOpen(c0)) putRecipe(Object.assign({}, c0, foundPhoto(ph) || {photoUrl: img})); else if (ph && ph.photoKey) delPhotoKey(ph.photoKey);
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
  const job = x.kind === 'video' ? {file: files[0]} : {images: files};
  if (ibMayRead(x)) vfStart(job); else vfAsk(job);
}
// called by the form when it saves a recipe that came from the Inbox
// the form saved it: the item goes only once the recipe is safely on the phone
async function inboxSavedFromForm(id, rid){
  const x = ibById(id); if (!x) return;
  x.saving = rid; await inboxPersistNow();
  if (!(await ibRecipeStored(rid))) { delete x.saving; await inboxPersistNow(); return; }
  const used = !!(x.photoKey && list().some(r => r.photoKey === x.photoKey));
  await inboxDone(id, used);
}
function inboxSkip(id){
  const x = ibById(id); if (!x) return;
  ibSet(x, {skipped: Date.now()});
  toast('Skipped. It stays 30 days in Skipped.', {label: 'Undo', fn: () => { const y = ibById(id); if (y) ibSet(y, {skipped: 0}); }});
}
// Try again: for a screenshot or video it's Dave's OK for this one item only (x.go), whatever the automatic setting (2.9.2)
function inboxRetry(id){ const x = ibById(id); if (!x) return; ibSet(x, Object.assign({state: 'wait', tries: 0, nextAt: 0, msg: ''}, x.kind !== 'link' ? {go: true} : {})); inboxPump(); }
// what each item shows
function ibTag(x){
  const off = !canRead() || navigator.onLine === false;
  const T = (t, cls, ic) => '<span class="ibtag ' + cls + '">' + (ic ? icon(ic) : '') + esc(t) + '</span>';
  if (x.state === 'reading') return T(x.kind === 'link' ? 'Reading…' : 'Reading with Gemini…', 'blue', 'bolt');
  if (x.state === 'ready') return x.dup && Store.recipes.get(x.dup) ? T('Looks like one you have', 'chili', 'compare') : T('Ready', 'ok', 'check');
  if (x.state === 'needs') return T('Needs a look', 'warn', 'alert');
  if (x.state === 'busy') return T('Gemini is busy', 'warn', 'alert');
  if (x.state === 'failed') return T("Couldn't read", 'grey');
  if (x.state === 'ask' || (x.state === 'wait' && !ibMayRead(x))) return T('Not read yet', 'grey', 'image');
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
  if (x.state === 'wait' && !ibMayRead(x)) return B('ibgem', 'Read with Gemini', 'primary grow', 'bolt') + B('ibopen', 'Edit', 'ghost') + B('ibskip', 'Skip', 'soft');
  if (x.state === 'reading' || (x.state === 'wait' && !(x.kind === 'link' && (!canRead() || navigator.onLine === false)))) return B('ibopen', 'Open now', 'soft') + B('ibskip', 'Skip', 'soft');
  if (x.state === 'ready' && x.dup && Store.recipes.get(x.dup)) return B('ibcompare', 'Compare', 'primary grow') + B('ibsave1', 'Keep both', 'ghost') + B('ibskip', 'Skip', 'soft');
  if (x.state === 'ready') return B('ibsave', 'Save', 'primary grow') + B('ibopen', 'Edit', 'ghost') + B('ibskip', 'Skip', 'soft');
  if (x.state === 'needs') return B('ibopen', 'Edit', 'primary grow') + B('ibsave', 'Save anyway', 'ghost') + B('ibskip', 'Skip', 'soft');
  if (x.state === 'busy') return B('ibretry', 'Try again', 'primary grow') + B('ibopen', 'Edit', 'ghost') + B('ibskip', 'Skip', 'soft');
  if (x.state === 'ask') return B('ibgem', 'Read with Gemini', 'primary grow', 'bolt') + B('ibopen', 'Edit', 'ghost') + B('ibskip', 'Skip', 'soft');
  if (x.state === 'failed') return (x.kind === 'link' ? B('ibshot', 'Screenshot', 'ghost grow', 'image') + B('ibpaste', 'Paste', 'ghost', 'copy') : x.n ? B('ibretry', 'Try again', 'ghost grow') : B('ibdel', 'Delete', 'ghost grow')) + B('ibskip', 'Skip', 'soft');
  return B('ibsave', 'Save link', 'primary grow') + B('ibopen', 'Edit', 'ghost') + B('ibskip', 'Skip', 'soft'); // link only
}
function ibItemHTML(x){
  const t = x.title || (x.url ? hostOf(x.url) : x.kind === 'video' ? 'Video from your gallery' : 'Screenshot');
  const msg = x.state === 'wait' && x.kind === 'link' && (!canRead() || navigator.onLine === false) ? 'Saved the link. YumYum reads it when you\'re online.' : x.state === 'wait' && !x.tries && x.kind !== 'link' && (!canRead() || navigator.onLine === false) ? 'Gemini reads it when you\'re online.' : x.msg;
  return '<article class="ibitem" data-ibid="' + esc(x.id) + '"><div class="ibrow">' + ibPic(x) + '<div class="ibt">' + ibTag(x) + '<b>' + esc(t) + '</b><small>' + esc(ibSub(x)) + '</small></div></div>'
    + (x.state === 'ask' && !msg ? '<p class="ibmsg">Tap Read with Gemini to fill it in from the ' + (x.kind === 'video' ? 'video' : 'screenshot') + ', or Edit to do it yourself.</p>' : msg ? '<p class="ibmsg">' + esc(msg) + '</p>' : '') + (x.state === 'reading' ? '<div class="ibbar"><span></span></div>' : '')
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
    + '<p class="ibhint">Things you shared. Nothing is saved until you say.</p>' + pvInboxHTML() + gemAskHTML()
    + live.slice(0, 3).map(ibItemHTML).join('') + (live.length > 3 ? '<button class="btn ghost wide" data-go="inbox">See all ' + live.length + '</button>' : '') + '</section>';
}
V.inbox = rt => {
  const live = ibLive(), sk = INBOX.filter(x => x.skipped);
  return backBar('<div class="ph-t"><h1 class="title sm">Inbox</h1><p class="ph-sub">' + (live.length ? plural(live.length, 'thing') + ' you shared' : 'Nothing waiting') + '</p></div>')
    + '<div class="wrap ibwrap">' + gemAskHTML()
    + (live.length ? live.map(ibItemHTML).join('') : '<div class="empty small"><span class="eart">' + icon('inbox') + '</span><h3>All caught up</h3><p>Things you share to YumYum wait here until you save them.</p></div><ol class="ibhow"><li><b>Find a recipe</b> in TikTok, Instagram, YouTube or a website, or take a screenshot.</li><li><b>Tap Share</b>, then YumYum.</li><li><b>Check it here</b> and save it, or skip it.</li></ol>')
    + (sk.length ? '<details class="ibskipped"' + (rt.sk ? ' open' : '') + '><summary>Skipped · ' + sk.length + '</summary>' + sk.map(ibItemHTML).join('') + '</details>' : '')
    + '<p class="ibgemline">' + (gemAuto() ? 'Gemini reads shared screenshots and videos by itself.' : 'Shared screenshots and videos wait for your tap before Gemini reads them.') + ' <button class="linkbtn sm" data-go="me">Change in Me</button></p>'
    + '<p class="ibhint">Nothing is saved until you say. Skipped things stay 30 days. The Inbox stays on this phone; recipes you save sync as usual.</p></div>';
};
Object.assign(B3_ACTS, {
  'f-pasteway': () => { const b = $('#f-pastebox'); if (!b) return; b.hidden = false; const p = $('#f-paste'); p.scrollIntoView({block:'center'}); p.focus({preventScroll:true}); },
  'f-frombook': () => { closeSheet(); go({name:'books', tab:true}); toast('Open a book, go to the recipe, then tap Convert to YumYum recipe.'); },
  mejump: t => { const e = $('#me-' + t.dataset.k); if (e) { e.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block:'start'}); } },
  ibsave: t => inboxSave(t.dataset.ib),
  ibsave1: t => { const x = ibById(t.dataset.ib); if (x && x.dup) { x.dupAns = 'both'; x.dupOther = x.dup; } inboxSave(t.dataset.ib, true); },
  ibopen: t => inboxOpen(t.dataset.ib),
  ibskip: t => inboxSkip(t.dataset.ib),
  ibretry: t => inboxRetry(t.dataset.ib),
  ibgem: t => inboxGem(t.dataset.ib),
  gemset: t => gemSet(t.dataset.v),
  ibback: t => { const x = ibById(t.dataset.ib); if (x) ibSet(x, {skipped: 0}); },
  ibdel: async t => { const ok = await confirmBox({title: 'Delete this from the Inbox?', msg: 'The shared link or file goes. Nothing in your Yums changes.', ok: 'Delete'}); if (ok) inboxDone(t.dataset.ib); },
  ibshot: async t => { await inboxOpen(t.dataset.ib); const f = $('#f-ifile'); if (f) f.click(); },
  pvibadd: async () => { const u = $('#pvib-url'), v = u ? u.value.trim() : ''; if (!PREVIEW) return; if (!/^https?:\/\//i.test(v)) { toast('Paste a link that starts with https://'); return; } await inboxAddShare({text: v}); },
  pvibpick: t => { if (!PREVIEW) return; const f = $('#pvib-' + t.dataset.k); if (f) f.click(); },
  ibpaste: async t => { await inboxOpen(t.dataset.ib); const bx = $('#f-pastebox'); if (bx) bx.hidden = false; setTimeout(() => { const p = $('#f-paste'); if (p) { p.scrollIntoView({block: 'center'}); p.focus(); } }, 380); }
});
