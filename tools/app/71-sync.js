/* ---------- cloud backup and sync (0.5b): the same code on the phone and the tablet keeps them the same ----------
   latest.json in Dave's private Vercel Blob store (api/backup.js) is the shared copy. Each round: pull it (a 304 when
   nothing changed), merge it three ways with this device's copy and the last copy the cloud confirmed (lib/sync.js,
   copied in above as YSync), send the result only over the copy it pulled (if=<etag>), and count the round as done only
   when the server confirms the save, or the cloud already matched, with every photo confirmed by its SHA-256.
   - Every save carries a write id (wid), the one it replaced (prev) and the last 8 (chain). A confirmed write missing
     from a later copy was lost: this device's changes count as not sent and are merged again from the copy before.
   - A copy written by the old app (2.6) puts this device on hold: it takes the cloud's changes and sends nothing until
     Dave taps "All my devices are updated" (the server then refuses 2.6 for this code: "needs to update").
   - Conflicting text waits in the recipe (_y.alt) for Dave; small values keep the newer one and the activity log says
     so. Deletes arriving in bulk are held. A device-only recipe that was in the cloud before is asked about.
   - Local state: IndexedDB meta 'syncState' (clock, ids, reviews, held, photos, log), 'syncBase' and 'syncPrev'
     (confirmed cloud copies), 'syncSent' (a save whose answer may be lost). 2.6's yyt-sync-v1 keeps getting its
     delete markers, setting times and etag, so a rollback to 2.6 carries on from here.
   - In a preview (window.YYT_PREVIEW) every request goes to a pretend cloud kept in this browser (FAKE below). */
const APP_VER = '3.0.0.10', PV_CODE = 'YUM-PREV-IEWP-RETE-ND00';
const CLOUD_LS = PREVIEW ? 'yyt-cloud-preview' : 'yyt-cloud-v1', REV_LS = PREVIEW ? 'yyt-rev-preview' : 'yyt-rev';
const CLOUD = Object.assign({on:false, key:'', last:'', lastDay:'', lastRev:-1, lastCount:0, err:'', sent:{}}, readLS(CLOUD_LS) || {});
if (PREVIEW) CLOUD.key = CLOUD.on ? PV_CODE : ''; // a preview never holds a real code
let CLOUD_BUSY = false, cloudTimer = 0, CLOUD_PENDING = '', SY_AGAIN = false;
const saveCloud = () => writeLS(CLOUD_LS, CLOUD);
const CLOUD_SENT_ADD = ref => { CLOUD.sent[ref] = 1; };
const localRev = () => +(readLS(REV_LS) || 0);
const SYNC_LS = PREVIEW ? 'yyt-sync-preview' : 'yyt-sync-v1';
const SYNC_MINOR = new Set(['taste', 'listView', 'nameSkip']);
const SYNC_SKIP = new Set(['kroger', 'stores', 'mydeals']);
const SYNC_SOON = 15e3, SYNC_GAP = 30e3, SYNC_POLL = 3 * 60e3, SYNC_LAZY = 30 * 60e3, SYNC_KEEP = 2 * 365 * 864e5;
// 2.6's state: read for the upgrade (etag, last pull), and kept up to date for a rollback (delete markers, setting times)
const SYNC = Object.assign({etag:'', sig:'', gone:{}, keyT:{}, miss:{}, pendMajor:false, pendMinorAt:0, lastPull:0, lastPush:0}, readLS(SYNC_LS) || {});
let SYNC_APPLY = false;
const tms = YSync.tms;
function saveSync(){
  const cut = Date.now() - SYNC_KEEP;
  Object.keys(SYNC.gone).forEach(k => { if (!(tms(SYNC.gone[k]) > cut)) { delete SYNC.gone[k]; delete SY.gonev[k]; } });
  Object.keys(SYNC.miss).forEach(k => { if (!(SYNC.miss[k] > Date.now() - 864e5)) delete SYNC.miss[k]; });
  writeLS(SYNC_LS, {etag:SYNC.etag, sig:'', gone:SYNC.gone, keyT:SYNC.keyT, miss:SYNC.miss, pendMajor:SYNC.pendMajor, pendMinorAt:SYNC.pendMinorAt, lastPull:SYNC.lastPull, lastPush:SYNC.lastPush});
}
// 0.5b's own state (IndexedDB meta 'syncState'; the confirmed cloud copies in 'syncBase' and 'syncPrev')
const SY = {ready:false, dev:'', hlc:{dev:'', w:0, c:0, off:0}, base:null, prev:null, lastWid:'', sentWid:'', known:[], knownBy:{}, held:{}, keep:{}, rv:{}, log:[], photos:{},
  gonev:{}, keyH:{}, hold:false, migrated:false, okAt:'', okRev:-1, err:'', fails:0, nextAt:0, neverSynced:true, allowShrink:[], downMiss:{}};
const SY_SAVE = ['oldServer', 'dev', 'hlc', 'lastWid', 'sentWid', 'known', 'knownBy', 'held', 'keep', 'rv', 'log', 'photos', 'gonev', 'keyH', 'hold', 'migrated', 'okAt', 'okRev', 'err', 'fails', 'nextAt', 'neverSynced', 'allowShrink', 'downMiss'];
let syT = 0;
function saveSY(now){
  clearTimeout(syT);
  const f = () => { if (!IDB.db || !SY.ready || !onPhone()) return; const st = {}; SY_SAVE.forEach(k => { st[k] = SY[k]; }); IDB.put('meta', clone(st), 'syncState').catch(() => {}); };
  if (now) f(); else syT = setTimeout(f, 300);
}
function saveBase(){ if (!IDB.db || !onPhone()) return Promise.resolve(); return Promise.all([IDB.put('meta', SY.base || null, 'syncBase'), IDB.put('meta', SY.prev || null, 'syncPrev')]).catch(() => {}); }
async function syncLoad(){
  try {
    const got = await Promise.all([IDB.get('meta', 'syncState'), IDB.get('meta', 'syncBase'), IDB.get('meta', 'syncPrev')]);
    if (got[0] && typeof got[0] === 'object') SY_SAVE.forEach(k => { if (got[0][k] !== undefined) SY[k] = got[0][k]; });
    SY.base = got[1] || null; SY.prev = got[2] || null;
  } catch (e) {}
  if (!SY.dev) SY.dev = readLS('yyt-dev') || ('d' + Math.random().toString(36).slice(2, 10));
  writeLS('yyt-dev', SY.dev);
  SY.hlc = Object.assign({w:0, c:0, off:0}, SY.hlc || {}, {dev:SY.dev});
  if (SY.neverSynced && (SYNC.etag || SYNC.lastPull)) SY.neverSynced = false; // this device synced with 2.6 before
  SY.ready = true;
}
function syncLog(t){ SY.log = (SY.log || []).concat([{at:Date.now(), t:String(t).slice(0, 300)}]).slice(-200); saveSY(); }
function syncResetFor(){
  // a different code: nothing from the old one counts for the new one (this device's own recipes stay)
  Object.assign(SY, {base:null, prev:null, lastWid:'', sentWid:'', known:[], knownBy:{}, held:{}, keep:{}, rv:{}, photos:{}, hold:false, migrated:false, okAt:'', okRev:-1, err:'', fails:0, nextAt:0, neverSynced:true, allowShrink:[], downMiss:{}});
  SYNC.etag = ''; CLOUD.sent = {}; saveCloud(); saveSync(); saveSY(true); saveBase();
  if (IDB.db) IDB.del('meta', 'syncSent').catch(() => {});
}

/* ---------- stamping changes made on this device ---------- */
function syncStampRec(prev, next){
  if (SYNC_APPLY || !SY.ready || !next || next.sample) return next;
  const out = YSync.stampEdit(prev, next, SY.hlc); saveSY(); return out;
}
// a delete made here: when (gone, for keeping markers) and which version of the recipe was deleted (gonev), so an edit
// made anywhere after that version is never lost to the delete, whatever the clocks say
function syncGone(k, rec){
  if (SYNC_APPLY) return;
  SYNC.gone[k] = Date.now(); if (SY.ready) SY.gonev[k] = rec ? YSync.goneVersion(rec) : YSync.hlcNow(SY.hlc);
  const id = k.slice(2);
  if (k.indexOf('r:') === 0) { SY.known = (SY.known || []).filter(x => x !== id); delete SY.held[id]; delete SY.keep[id]; Object.keys(SY.rv).forEach(x => { if (SY.rv[x].id === id) delete SY.rv[x]; }); if (SY.rv.mass) { SY.rv.mass.ids = SY.rv.mass.ids.filter(x => x !== id); if (!SY.rv.mass.ids.length) delete SY.rv.mass; } }
  saveSync(); saveSY();
}
// a grocery or kitchen list changed here: stamp the items that are new or changed, and remember the ones taken off
function syncStampItems(oldArr, newArr, pre){
  if (!Array.isArray(newArr)) return newArr;
  const t = Date.now(), om = new Map((oldArr || []).filter(x => x && x.id).map(x => [String(x.id), x])), keep = new Set();
  const plain = x => JSON.stringify(Object.assign({}, x, {u:0}));
  const out = newArr.map(x => {
    if (!x || !x.id) return x;
    const id = String(x.id), o = om.get(id); keep.add(id);
    if (o && plain(o) === plain(x)) return x.u === o.u ? x : Object.assign({}, x, {u:o.u || 0});
    return Object.assign({}, x, {u:t});
  });
  om.forEach((o, id) => { if (!keep.has(id)) SYNC.gone[pre + id] = t; });
  return out;
}
function syncStampSettings(s){
  if (SYNC_APPLY || !s) return s;
  const t = Date.now(); s = Object.assign({}, s);
  Object.keys(s).forEach(k => { if (!SYNC_SKIP.has(k)) { SYNC.keyT[k] = t; if (SY.ready) SY.keyH[k] = YSync.hlcNow(SY.hlc); } });
  if (s.grocery) s.grocery = syncStampItems(Store.settings.grocery, s.grocery, 'g:');
  if (s.pantry && Array.isArray(s.pantry.items)) s.pantry = Object.assign({}, s.pantry, {items:syncStampItems((Store.settings.pantry || {}).items, s.pantry.items, 'p:')});
  saveSync(); saveSY();
  return s;
}
function cloudChanged(minor){
  if (SYNC_APPLY) return; // the cloud's own changes being put in place here aren't new changes
  // small things (taste learning, list view) ride along with the next real change, or go on their own after 30 minutes
  if (minor) { if (CLOUD.on && !SYNC.pendMinorAt) { SYNC.pendMinorAt = Date.now(); saveSync(); } return; }
  writeLS(REV_LS, localRev() + 1);
  if (!CLOUD.on) return;
  SYNC.pendMajor = true; saveSync();
  syncSoon(SYNC_SOON);
}
function syncSoon(ms){ clearTimeout(cloudTimer); cloudTimer = setTimeout(() => syncRun(false), Math.max(500, ms)); }

/* ---------- boxes for the merge ---------- */
const cleanRef = r => String(r || '').replace(/[^\w-]/g, '');
function syncLocalBox(){
  return {recipes:list().filter(r => !r.sample), collections:Array.from(Store.cols.values()).filter(c => !c.sample), settings:Store.settings,
    gone:Object.assign({}, SYNC.gone), gonev:Object.assign({}, SY.gonev), keyT:Object.assign({}, SYNC.keyT), keyH:Object.assign({}, SY.keyH)};
}
function syncRemoteBox(o){
  const s = (o && o.sync) || {};
  return {recipes:(o && o.recipes) || [], collections:(o && o.collections) || [], settings:(o && o.settings) || {}, gone:s.gone || {}, gonev:s.gonev || {}, keyT:s.keyT || {}, keyH:s.keyH || {}};
}
function syncBaseBox(b){
  if (!b || !b.o) return null;
  const rec = {}, cols = {};
  (b.o.recipes || []).forEach(r => { if (r && r.id != null) rec[String(r.id)] = r; });
  (b.o.collections || []).forEach(c => { if (c && c.id != null) cols[String(c.id)] = c; });
  return {recipes:rec, cols:cols, settings:b.o.settings || {}, keyH:(b.o.sync || {}).keyH || {}};
}
const cloudIds = o => ((o && o.recipes) || []).filter(r => r && r.id != null && !r.sample).map(r => String(r.id));
function syncOut(r){ const o = Object.assign({}, r); delete o.photoId; if (o.photoKey) { o.photoRef = o.photoKey; delete o.photoKey; delete o.photoData; } return o; }
function syncPayload(m){
  const settings = Object.assign({}, m.settings); SYNC_SKIP.forEach(k => { delete settings[k]; });
  return {app:'yumyumtumtum', version:2, syncv:YSync.SYNCV, exportedAt:now(), by:{dev:SY.dev, ver:APP_VER}, settings:settings,
    collections:m.collections.filter(c => !c.sample), recipes:m.send.map(syncOut),
    sync:{gone:Object.assign({}, m.gone), gonev:Object.assign({}, m.gonev), keyT:Object.assign({}, m.keyT), keyH:Object.assign({}, m.keyH)}};
}
const hasPhotoKey = async k => { try { const b = await IDB.get('photos', k); return !!(b && b.size); } catch (e) { return false; } };
// put the merged box in place on this device (nothing here counts as a new change)
async function syncApplyBox(m){
  SYNC_APPLY = true; let n = 0;
  try {
    const keep = new Map(m.recipes.map(r => [String(r.id), r]));
    for (const L of list()) {
      if (L.sample || keep.has(String(L.id))) continue;
      Store.recipes.delete(L.id); persist('recipes', L.id, null); if (L.photoKey) maybeDeletePhotoKey(L.photoKey, L.id); n++;
    }
    for (const [id, R0] of keep) {
      const L = Store.recipes.get(id); if (L && L.sample) continue;
      const r = Object.assign({}, R0); delete r.photoId;
      if (r.photoRef && !r.photoKey) { // a photo already on this phone is used from here; any other comes down after (syncPhotosDown)
        const ref = cleanRef(r.photoRef);
        if ((L && L.photoKey === ref) || await hasPhotoKey(ref)) { r.photoKey = ref; delete r.photoRef; } else r.photoRef = ref;
      }
      if (L && JSON.stringify(YSync.canon(L)) === JSON.stringify(YSync.canon(r))) continue;
      Store.recipes.set(id, r); persist('recipes', id, r); n++;
      if (L && L.photoKey && L.photoKey !== r.photoKey) maybeDeletePhotoKey(L.photoKey, id);
    }
    const ck = new Map(m.collections.map(c => [String(c.id), c]));
    for (const L of Array.from(Store.cols.values())) { if (!L.sample && !ck.has(String(L.id))) { Store.cols.delete(L.id); persist('collections', L.id, null); n++; } }
    for (const [id, C] of ck) { const L = Store.cols.get(id); if (L && (L.sample || JSON.stringify(YSync.canon(L)) === JSON.stringify(YSync.canon(C)))) continue; Store.cols.set(id, Object.assign({}, C)); persist('collections', id, C); n++; }
    const next = Object.assign({}, m.settings); SYNC_SKIP.forEach(k => { if (Store.settings[k] !== undefined) next[k] = Store.settings[k]; else delete next[k]; });
    if (JSON.stringify(YSync.canon(next)) !== JSON.stringify(YSync.canon(Store.settings))) { Store.settings = next; persist('meta', 'settings', next); n++; }
    SYNC.gone = Object.assign({}, m.gone); SY.gonev = Object.assign({}, m.gonev); SYNC.keyT = Object.assign({}, m.keyT); SY.keyH = Object.assign({}, m.keyH); SY.held = Object.assign({}, m.held);
  } finally { SYNC_APPLY = false; saveSync(); saveSY(); }
  if (n) { try { dupScan(); } catch (e) {} } // Batch 3: recipes from the other device that look like ones here
  if (n) refresh();
  return n;
}
// what the merge found that needs Dave, and what it did on its own (the activity log)
function syncNotes(m){
  const t = x => '“' + (x.title || 'a recipe') + '”', rv = SY.rv, seen = new Set();
  m.reviews.forEach(x => {
    if (x.kind === 'field') { if (x.field) syncLog('Edited on two devices: ' + t(x) + ' (' + fieldName(x.field) + '). The newer one is showing; the other waits in Review.'); return; }
    if (x.kind === 'mass') {
      const ids = (rv.mass ? rv.mass.ids : []).concat(x.ids).filter((v, i, a) => a.indexOf(v) === i);
      rv.mass = {kind:'mass', ids:ids, at:Date.now()}; syncLog(plural(x.ids.length, 'recipe') + ' were deleted on your other device at once. Nothing was deleted here yet: it waits in Review.'); return;
    }
    const k = x.kind + ':' + (x.where || '') + ':' + x.id; seen.add(k);
    if (!rv[k]) {
      rv[k] = {kind:x.kind, where:x.where || '', id:x.id, title:x.title || '', at:Date.now()};
      syncLog(x.kind === 'only' ? t(x) + ' is only on this device, but it was in the cloud before. It waits in Review.' : x.where === 'there' ? t(x) + ' was deleted on your other device, but it has changes from this device. It waits in Review.' : t(x) + ' was deleted here but changed on your other device later. It\'s back, and waits in Review.');
    }
  });
  // "only here" and "deleted there" come back on every merge while they wait; ones the merge no longer finds were settled
  Object.keys(rv).forEach(k => { const x = rv[k]; if ((x.kind === 'only' || (x.kind === 'del' && x.where === 'there')) && !seen.has(k)) delete rv[k]; });
  Object.keys(rv).forEach(k => { const x = rv[k]; if (x.id && !Store.recipes.get(x.id)) delete rv[k]; });
  if (rv.mass) { rv.mass.ids = rv.mass.ids.filter(id => SY.held[id] && Store.recipes.get(id)); if (!rv.mass.ids.length) delete rv.mass; }
  m.logs.forEach(x => {
    if (x.setting && /^b[kpm]:/.test(x.setting)) syncLog('A book was changed on two devices. Kept the newer one.');
    else if (x.setting) syncLog('Setting “' + x.setting + '” was changed on two devices. Kept the newer one.');
    else if (x.col) syncLog('A collection was renamed on two devices. Kept “' + x.kept + '”.');
    else if (x.field) syncLog('Edited on two devices: ' + t(x) + ' (' + fieldName(x.field) + '). Kept ' + JSON.stringify(x.kept === undefined ? '' : x.kept).slice(0, 60) + ' over ' + JSON.stringify(x.other === undefined ? '' : x.other).slice(0, 60) + '.');
  });
  if (m.deleted.length) syncLog(plural(m.deleted.length, 'recipe') + ' deleted on your other device ' + (m.deleted.length === 1 ? 'was' : 'were') + ' removed here.');
  saveSY();
}
const FIELD_NAMES = {title:'name', ingredients:'ingredients', steps:'directions', notes:'notes', srcNotes:'tips', description:'description', servings:'servings', time:'total time', totalTime:'total time', prepTime:'prep time', cookTime:'cook time', url:'link', source:'source', equipment:'cookware', yieldText:'makes', madeCount:'times made', rating:'rating', fav:'favorite'};
const fieldName = f => FIELD_NAMES[f] || f;

/* ---------- photos: each one counts only when the cloud has the same bytes (SHA-256) ---------- */
async function sha256Hex(b){
  if (!(window.crypto && crypto.subtle)) throw new Error('This browser can\'t check photos.');
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()));
  return Array.from(d, x => x.toString(16).padStart(2, '0')).join('');
}
const photoState = k => (SY.photos[k] && SY.photos[k].s) || '';
async function syncPhotoRename(k, b){
  // a different picture is already saved under this name in the cloud: this one gets a new name and goes up by itself
  const nk = 'p-' + uid();
  await IDB.put('photos', b, nk);
  list().filter(r => r.photoKey === k && !r.sample).forEach(r => putRecipe(Object.assign({}, r, {photoKey:nk})));
  SY.photos[k] = {s:'c', h:(SY.photos[k] || {}).h || ''}; // the cloud's picture under that name belongs to someone else's recipe
  syncLog('Two different photos had the same name. This one was renamed and is being sent again.');
  return nk;
}
async function syncPhotoUp(k){
  let b = null; try { b = await IDB.get('photos', k); } catch (e) {}
  if (!b || !b.size) return true; // nothing on this phone to send
  const ps = SY.photos[k] || {}, h = ps.h || await sha256Hex(b);
  SY.photos[k] = {s:'p', h:h, at:Date.now()};
  if (CLOUD.sent[k] && !ps.chk && !SY.oldServer) {
    // sent by the old app, never checked: does the cloud have this exact picture?
    let c = null; try { c = await cloudJSON('op=photocheck&id=' + encodeURIComponent(k)); } catch (e) { if (!e.missing) throw e; }
    SY.photos[k].chk = 1;
    if (c && c.hash === h) { SY.photos[k] = {s:'c', h:h}; return true; }
    if (c && c.hash) { const nk = await syncPhotoRename(k, b); return syncPhotoUp(nk); }
  }
  let a;
  try { a = await cloudJSON('op=photo&id=' + encodeURIComponent(k), {method:'POST', body:b, headers:{'content-type':'application/octet-stream', 'x-photo-type':b.type || 'image/jpeg'}}); }
  catch (e) { if (e.photoMismatch) { const nk = await syncPhotoRename(k, b); return syncPhotoUp(nk); } throw e; }
  if (a && a.hash === h) { SY.photos[k] = {s:'c', h:h}; CLOUD.sent[k] = 1; saveCloud(); return true; }
  if (a && a.ok && a.hash === undefined) { SY.photos[k] = {s:'c', h:h, uv:1}; CLOUD.sent[k] = 1; saveCloud(); return true; } // an older server: sent, not checked
  syncLog('A photo didn\'t arrive in one piece. It\'ll be sent again.');
  return false;
}
function syncPhotoFailed(k, why){ const p = SY.photos[k] || {}; SY.photos[k] = Object.assign({}, p, {s:'p', err:String(why).slice(0, 120), tries:(p.tries || 0) + 1, at:Date.now()}); }
async function syncPhotosUp(recs){
  const keys = Array.from(new Set(recs.filter(r => r.photoKey).map(r => r.photoKey)));
  let failed = 0, first = '', left = 0, netFails = 0;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (photoState(k) === 'c' && !(SY.photos[k].uv && !SY.oldServer)) continue;
    if (SY.photos[k] && SY.photos[k].uv) { delete SY.photos[k].uv; SY.photos[k].s = 'p'; SY.photos[k].chk = 0; CLOUD.sent[k] = 1; } // check it now that the server can
    try { if (!await syncPhotoUp(k)) { failed++; syncPhotoFailed(k, 'It didn\'t arrive in one piece.'); first = first || 'It didn\'t arrive in one piece.'; } netFails = 0; }
    catch (e) {
      failed++; syncPhotoFailed(k, (e && e.message) || 'It didn\'t go through.'); first = first || (e && e.message) || 'It didn\'t go through.';
      netFails = e.network ? netFails + 1 : 0;
      // the server can't be reached (twice in a row): the other photos wait for the next try (no point asking 25 times)
      if (e.needsSetup || netFails >= 2 || navigator.onLine === false) { left = keys.slice(i + 1).filter(x => photoState(x) !== 'c').length; break; }
    }
  }
  if (failed) syncLog(plural(failed, 'photo') + ' couldn\'t be sent' + (left ? ' (' + left + ' more waiting)' : '') + ': ' + first);
  saveSY();
  return failed;
}
// photos the other device added: bring each one down once (one missing from the cloud is tried again in 10 minutes)
async function syncPhotosDown(manual){
  // a photo the cloud didn't have is looked for again after 10 minutes, or right away on Sync now
  const want = list().filter(r => r.photoRef && !r.photoKey && !r.sample && (manual || !(SY.downMiss[cleanRef(r.photoRef)] > Date.now() - 10 * 60e3))).slice(0, 25);
  for (const r0 of want) {
    const ref = cleanRef(r0.photoRef);
    let b = null;
    try { const res = await cloudFetch('op=photo&id=' + encodeURIComponent(ref)); if (res.ok) b = await res.blob(); } catch (e) { return; }
    if (!b || !b.size || !/^image\//.test(b.type || 'image/jpeg')) { SY.downMiss[ref] = Date.now(); saveSY(); syncLog('A photo from your other device isn\'t in the cloud yet. YumYum will look again.'); continue; }
    let h = ''; try { h = await sha256Hex(b); } catch (e) {}
    try { await IDB.put('photos', b, ref); } catch (e) { continue; }
    delete SY.downMiss[ref]; SY.photos[ref] = {s:'c', h:h}; CLOUD.sent[ref] = 1; saveCloud();
    const r = Store.recipes.get(r0.id); if (!r || r.photoRef !== r0.photoRef) continue;
    const u = Object.assign({}, r, {photoKey:ref}); delete u.photoRef;
    SYNC_APPLY = true; try { Store.recipes.set(u.id, u); persist('recipes', u.id, u); } finally { SYNC_APPLY = false; }
    refresh();
  }
  saveSY();
}

/* ---------- one sync run ---------- */
async function syncRun(how){
  const manual = how === true;
  if (!CLOUD.on || !CLOUD.key || !onPhone() || !SY.ready) return false;
  if (!PREVIEW && !canRead()) return false;
  if (CLOUD_BUSY) { SY_AGAIN = true; return false; }
  if (navigator.onLine === false) { redrawCloud(); return false; } // offline: changes wait here, and go out when it's back online
  if (!manual && SY.nextAt && Date.now() < SY.nextAt) { syncSoon(SY.nextAt - Date.now() + 200); return false; }
  CLOUD_BUSY = true; redrawCloud();
  let ok = false; SY_STEP = '';
  try { ok = await syncRounds(manual, how === 'bg'); }
  catch (e) { syncFail(e); ok = false; }
  finally { CLOUD_BUSY = false; saveSY(); saveCloud(); redrawCloud(); refreshRev(); if (SY_AGAIN) { SY_AGAIN = false; syncSoon(1500); } }
  return ok;
}
const cloudBackup = syncRun; // the old name, for the buttons
function refreshRev(){ const v = cur(); if (v && (v.name === "recipe" || v.name === "me")) refresh(); }
let SY_STEP = ''; // what the sync was doing, for Sync activity
function syncFail(e){
  SY.fails = (SY.fails || 0) + 1;
  const steps = [30e3, 120e3, 600e3, 1800e3];
  let wait = steps[Math.min(SY.fails - 1, steps.length - 1)] * (0.85 + Math.random() * 0.3);
  if (e && e.retryAfter) wait = Math.max(wait, e.retryAfter * 1000);
  SY.nextAt = Date.now() + wait;
  SY.err = e && e.needsSetup ? 'setup' : ((e && e.message) || 'The sync didn\'t go through.');
  CLOUD.err = SY.err;
  syncLog('Couldn\'t sync' + (SY_STEP ? ' (' + SY_STEP + ')' : '') + ': ' + (SY.err === 'setup' ? 'the storage isn\'t set up in Vercel yet' : SY.err));
  syncSoon(wait + 200);
}
async function syncRounds(manual, bg){
  const lp0 = SYNC.lastPull || 0; // the last pull before this run (the no-base rule needs it)
  let fresh = false, contended = false;
  for (let round = 0; round < 4; round++) {
    const rev0 = localRev();
    // 1. the cloud copy (after a conflict or an unclear answer: a full pull, never the one this device thinks it has)
    const have = !fresh && SY.base && SY.base.etag ? SY.base.etag : '';
    let j; SY_STEP = 'getting the cloud copy';
    try { j = await cloudJSON('op=pull&have=' + encodeURIComponent(have) + (SY.hold ? '&hold=1' : '')); }
    catch (e) { if (!e.empty) throw e; j = {ok:true, none:true}; } // a brand-new code: nothing in the cloud yet
    SYNC.lastPull = Date.now();
    let cloud = null, etag = '';
    if (j.none) cloud = null;
    else if (j.same && SY.base && SY.base.o) { cloud = SY.base.o; etag = SY.base.etag; }
    else if (j.backup) { cloud = j.backup; etag = j.etag || ''; }
    else { fresh = true; continue; }
    let base = syncBaseBox(SY.base), lost = false;
    // a save whose answer never came back: it counts only if the cloud has its write id
    if (SY.sentWid) {
      let s = null; try { s = await IDB.get('meta', 'syncSent'); } catch (e) {}
      if (cloud && YSync.hasWid(cloud, SY.sentWid) && s && s.wid === SY.sentWid) {
        syncConfirmed(s, {etag:cloud.wid === s.wid ? etag : '', at:j.at});
        base = syncBaseBox(SY.base); syncLog('A save whose answer got lost did reach the cloud. Counted once.');
      }
      SY.sentWid = ''; if (IDB.db) IDB.del('meta', 'syncSent').catch(() => {});
    }
    // recipes this device counted as "in the cloud" only because of its own saves: settled once the cloud has the recipe
    // or the save's write id (Batch 2 fix, T-W2)
    knownSettle(cloud);
    // a confirmed write that isn't in the cloud's history anymore was lost: merge again from the copy before it
    if (cloud && SY.lastWid && !YSync.hasWid(cloud, SY.lastWid)) {
      lost = true; base = SY.prev && SY.prev.wid && YSync.hasWid(cloud, SY.prev.wid) ? syncBaseBox(SY.prev) : null;
      syncLog('The cloud copy doesn\'t have this device\'s last save. Its changes are being sent again.');
      SY.lastWid = '';
      // a recipe that was only "in the cloud" through that lost save never really got there: it's new from this device
      // and goes up again, not into Review as "only on this device" (that was T-W2's false Synced)
      knownForget(cloud);
    } else if (!cloud && (SY.lastWid || SY.base)) {
      lost = true; base = null;
      syncLog('The cloud copy was missing. This device\'s recipes are being sent up again.');
      SY.lastWid = ''; SY.known = [];
    }
    // 2. written by the old app? then hold until every device is updated (or the person already moved)
    const legacy = !!cloud && cloud.syncv !== YSync.SYNCV;
    let hold = false;
    // a fresh copy says whether the person moved (an older server, e.g. after an API-only rollback, doesn't say: hold);
    // an unchanged one ('same') keeps what was decided when it came down
    if (legacy) hold = j.migrated === true || SY.migrated ? false : (j.backup || j.migrated === false || j.migrated === null) ? true : SY.hold;
    SY.oldServer = !j.at; // an older server (2.6) doesn't answer with its time, and can't check photos
    if (!legacy && cloud) SY.migrated = true;
    if (hold && !SY.hold) syncLog('This cloud copy was saved by an older YumYum. This device takes its changes but won\'t send any until all your devices are updated.');
    SY.hold = hold;
    // 3. merge three ways and put the result in place here
    (cloud ? cloud.recipes || [] : []).forEach(r => { if (r && r._y && r._y.v) YSync.hlcSeen(SY.hlc, r._y.v); });
    const localGone = Object.assign({}, SYNC.gone);
    const st = {known:SY.known, lastPull:lost && cloud ? 0 : lp0, neverSynced:SY.neverSynced || (lost && !cloud), held:SY.held, keep:SY.keep, pend:syncPend()};
    const m = YSync.mergeBox(base, syncLocalBox(), cloud ? syncRemoteBox(cloud) : syncRemoteBox(null), st, {hlc:SY.hlc});
    await syncApplyBox(m);
    syncNotes(m);
    SY.known = Array.from(new Set((SY.known || []).concat(cloudIds(cloud)))).filter(id => !m.deleted.includes(id));
    // the cloud's copy is now merged in here: it's the starting point for the next merge (changes made here and not
    // sent yet still differ from it, so they still count as this device's)
    if (cloud && (!SY.base || SY.base.etag !== etag || lost)) { SY.base = {etag:etag, wid:cloud.wid || '', at:j.at || '', o:cloud}; await saveBase(); }
    if (hold) {
      // take the cloud's changes, send nothing
      SY.err = ''; SY.fails = 0; SY.nextAt = 0; CLOUD.err = '';
      await syncPhotosDown(manual);
      return false;
    }
    // 4. photos first: a recipe goes up with its photo, and the photo counts only when the cloud has the same bytes
    SY_STEP = 'sending photos';
    const pfail = await syncPhotosUp(m.send);
    SY_STEP = 'sending your changes';
    const o = syncPayload(syncMergedAgain(m));
    // 5. nothing different from the cloud (or only small things that can wait): confirmed without a write
    const same = cloud && !legacy && !lost && YSync.boxSig(o) === YSync.boxSig(cloud);
    const lazyDue = SYNC.pendMinorAt && Date.now() - SYNC.pendMinorAt > (bg ? 15 * 60e3 : SYNC_LAZY);
    const minorWaits = !same && cloud && !legacy && !lost && !manual && !lazyDue && minorOnly(o, cloud);
    if (same || minorWaits) {
      SY.lastWid = cloud.wid || SY.lastWid; SY.neverSynced = false;
      syncDone(rev0, j.at, pfail, minorWaits);
      await syncPhotosDown(manual);
      return !pfail;
    }
    // at most one automatic send every 30 seconds (Vercel's free writes are counted)
    if (!manual && !bg && SYNC.lastPush && Date.now() - SYNC.lastPush < SYNC_GAP) { syncSoon(SYNC_GAP - (Date.now() - SYNC.lastPush) + 500); await syncPhotosDown(manual); return false; }
    // 6. never much smaller than the cloud's copy unless the missing ones were deleted here
    const sc = YSync.shrinkCheck(o.recipes.map(r => String(r.id)), cloudIds(cloud), localGone);
    if (sc.block && !sc.unexplained.every(id => (SY.allowShrink || []).includes(id))) {
      SY.rv.shrink = {kind:'shrink', ids:sc.unexplained, at:Date.now()};
      syncLog('Nothing was sent: ' + plural(sc.unexplained.length, 'recipe') + ' in the cloud would have been dropped. It waits in Review.');
      throw Object.assign(new Error('Nothing was sent. ' + plural(sc.unexplained.length, 'recipe') + ' would have been dropped from the cloud. See Review.'), {shrink:true});
    }
    delete SY.rv.shrink;
    // 7. send it over the copy it pulled
    const wid = 'w' + uid();
    o.wid = wid; o.prev = (cloud && cloud.wid) || ''; o.chain = YSync.nextChain(cloud && cloud.chain, wid);
    if (legacy) o.mig = {at:now(), by:{dev:SY.dev, ver:APP_VER}};
    const body = JSON.stringify(o);
    if (body.length > 3900000) throw new Error('Your recipes got too big to send in one piece. Tell Claude so it can be split up.');
    const day = localDay(), sent = {wid:wid, o:o, rev:rev0, day:day};
    SY.sentWid = wid; saveSY(true);
    try { await IDB.put('meta', sent, 'syncSent'); } catch (e) {}
    const t0 = Date.now();
    let a;
    try {
      a = await cloudJSON('op=save&if=' + encodeURIComponent(cloud ? etag : 'none') + '&day=' + day + (CLOUD.lastDay !== day ? '&daily=1' : ''), {method:'POST', body:body, headers:{'content-type':'application/json'}});
    } catch (e) {
      if (e.conflict) { syncLog('Your other device saved at the same moment. Getting its copy and trying again.'); fresh = true; contended = true; continue; }
      if (e.unknown || e.network) { fresh = true; if (round < 3) { await sleep(800); continue; } throw Object.assign(new Error('The cloud didn\'t confirm the save. Nothing is marked synced; it\'ll try again.'), {unknown:true}); }
      throw e;
    }
    syncConfirmed(sent, {etag:a.etag, at:a.at}, t0);
    SY.sentWid = ''; if (IDB.db) IDB.del('meta', 'syncSent').catch(() => {});
    // the first save of a code, or one right after a conflict: read it back once before saying Synced. (Vercel Blob's
    // conditional writes are atomic, so the other device's save at the same moment is refused and retried; this covers a
    // store that doesn't keep that promise: the lost save goes again now, not on the next sync. T-W2.) One extra read,
    // only in those two cases; if it can't be read, the save stands as confirmed.
    if ((!cloud || contended) && round < 3) {
      let v = null; try { v = await cloudJSON('op=pull&have=' + encodeURIComponent(a.etag || '')); } catch (e) {}
      if (v && v.backup && !YSync.hasWid(v.backup, wid)) { syncLog('Another device\'s save landed over this one. Sending again.'); fresh = true; contended = true; continue; }
    }
    syncDone(rev0, a.at, pfail);
    await syncPhotosDown(manual);
    return !pfail;
  }
  throw new Error('Your other device kept changing things at the same moment. It\'ll try again soon.');
}
// a photo renamed while sending: the merged box picks up the new name
function syncMergedAgain(m){
  const byId = new Map(list().map(r => [String(r.id), r]));
  return Object.assign({}, m, {send:m.send.map(r => byId.get(String(r.id)) || r), settings:Object.assign({}, m.settings)});
}
function syncConfirmed(s, ans, t0){
  SY.prev = SY.base; SY.base = {etag:ans.etag || '', wid:s.wid, at:ans.at || '', o:s.o}; saveBase();
  SY.lastWid = s.wid; SY.migrated = true; SY.neverSynced = false;
  const sentIds = cloudIds(s.o), before = new Set(SY.known || []);
  SY.knownBy = SY.knownBy || {};
  sentIds.forEach(id => { if (!before.has(id)) SY.knownBy[id] = s.wid; });
  SY.known = Array.from(new Set((SY.known || []).concat(sentIds)));
  sentIds.forEach(id => { delete SY.keep[id]; });
  SY.allowShrink = [];
  SYNC.etag = ans.etag || ''; SYNC.lastPush = Date.now(); saveSync();
  CLOUD.lastDay = s.day || CLOUD.lastDay;
  if (t0 && YSync.clockFix(SY.hlc, ans.at, t0, Date.now())) syncLog('This device\'s clock is off by ' + Math.round(Math.abs(SY.hlc.off) / 60e3) + ' minutes. Syncing uses the cloud\'s time instead.');
}
// SY.knownBy = {recipe id: write id of this device's save that first put it in SY.known}. Settled (dropped) when the cloud
// has the recipe or the save, or the recipe isn't here anymore. After a lost save, the recipes it brought in are forgotten.
function knownSettle(cloud){
  const by = SY.knownBy || (SY.knownBy = {}); if (!cloud) return;
  const ids = new Set(cloudIds(cloud)), here = new Set(list().map(r => String(r.id)));
  Object.keys(by).forEach(id => { if (ids.has(id) || YSync.hasWid(cloud, by[id]) || !here.has(id)) delete by[id]; });
}
function knownForget(cloud){
  const by = SY.knownBy || {}, ids = new Set(cloudIds(cloud));
  const drop = Object.keys(by).filter(id => !ids.has(id));
  if (drop.length) SY.known = (SY.known || []).filter(id => !drop.includes(String(id)));
  SY.knownBy = {};
}
// the box differs from the cloud's only in small settings (taste learning, list view)
function minorOnly(o, cloud){
  const x = Object.assign({}, o, {settings:Object.assign({}, o.settings)}), cs = cloud.settings || {};
  SYNC_MINOR.forEach(k => { if (cs[k] === undefined) delete x.settings[k]; else x.settings[k] = cs[k]; });
  return YSync.boxSig(x) === YSync.boxSig(cloud);
}
function syncDone(rev0, at, pfail, minorWaits){
  SY.okRev = rev0; SY.okAt = now(); SY.err = ''; SY.fails = 0; SY.nextAt = 0;
  if (pfail) { SY.nextAt = Date.now() + 60e3; syncSoon(61e3); }
  SYNC.pendMajor = false; if (!minorWaits) SYNC.pendMinorAt = 0; saveSync();
  Object.assign(CLOUD, {last:SY.okAt, lastRev:rev0, lastCount:list().filter(r => !r.sample).length, err:SY.err}); saveCloud();
  if (localRev() > rev0) syncSoon(SYNC_SOON); // changed while it was sending: those go next
  // photo states for photos no recipe uses anymore aren't needed
  const used = new Set(list().map(r => r.photoKey).filter(Boolean)); Object.keys(SY.photos).forEach(k => { if (!used.has(k)) delete SY.photos[k]; });
  const refs = new Set(list().map(r => r.photoRef && cleanRef(r.photoRef)).filter(Boolean)); Object.keys(SY.downMiss).forEach(k => { if (!refs.has(k)) delete SY.downMiss[k]; });
}

/* ---------- status (Me › Sync) ---------- */
function syncCounts(){
  const recs = list().filter(r => !r.sample);
  const b = syncBaseBox(SY.base);
  let changes = 0;
  if (b) {
    const ids = new Set();
    recs.forEach(r => { ids.add(String(r.id)); const x = b.recipes[String(r.id)]; if (SY.held[r.id] || SY.rv['only::' + r.id] || SY.rv['del:there:' + r.id]) return; if (!x || !YSync.sameRecord(syncOut(r), x)) changes++; });
    Object.keys(b.recipes).forEach(id => { if (!ids.has(id)) changes++; });
  } else if (localRev() > SY.okRev) changes = Math.max(1, localRev() - Math.max(0, SY.okRev));
  if (!changes && localRev() > SY.okRev) changes = 1;
  // photos here: confirmed (the cloud has the same bytes), sent but not checked (an older server), couldn't be sent
  // (an attempt failed; tried again), waiting to send; photos from the other device: coming down, or missing from the cloud
  const keys = Array.from(new Set(recs.map(r => r.photoKey).filter(Boolean)));
  const ps = k => SY.photos[k] || {};
  const photosOk = keys.filter(k => ps(k).s === 'c' && !ps(k).uv).length;
  const photosUnverified = keys.filter(k => ps(k).s === 'c' && ps(k).uv).length;
  const photosFailed = keys.filter(k => ps(k).s !== 'c' && ps(k).err).length;
  const photosWaiting = keys.length - photosOk - photosUnverified - photosFailed;
  const refs = Array.from(new Set(recs.filter(r => r.photoRef && !r.photoKey).map(r => cleanRef(r.photoRef))));
  const photosMissing = refs.filter(k => SY.downMiss[k]).length;
  const photosDown = refs.length - photosMissing;
  const fields = recs.reduce((n, r) => n + (r._y && r._y.alt ? Object.keys(r._y.alt).length : 0), 0);
  const review = fields + Object.keys(SY.rv).length;
  // recipes here that the cloud doesn't have until Dave answers in Review: only on this device, kept here over a delete
  // from the other device, or held from a big delete. While any wait, this device doesn't say Synced (T-W2).
  const here = new Set(recs.map(r => String(r.id)));
  const onlyHere = new Set(Object.keys(SY.rv).map(k => { const x = SY.rv[k] || {}; return (x.kind === 'only' || (x.kind === 'del' && x.where === 'there')) && x.id ? String(x.id) : ''; })
    .concat(Object.keys(SY.held || {}).map(String)).filter(id => id && here.has(id))).size;
  return {onlyHere:onlyHere, changes:changes, photosUp:photosWaiting + photosFailed, photosWaiting:photosWaiting, photosFailed:photosFailed, photosOk:photosOk, photosUnverified:photosUnverified, photosDown:photosDown, photosMissing:photosMissing, review:review, fields:fields};
}
function syncStatus(){
  if (!CLOUD.on) return {k:'off'};
  if (CLOUD_BUSY) return {k:'busy'};
  const c = syncCounts();
  if (SY.hold) return Object.assign({k:'hold'}, c);
  if (SY.err === 'setup') return Object.assign({k:'setup'}, c);
  if (SY.err && !/^Waiting to send/.test(SY.err)) return Object.assign({k:'fail'}, c);
  // Synced only when nothing waits: no changes, and every photo confirmed both ways (none waiting, failed, unchecked,
  // coming down or missing)
  if (c.changes || c.photosUp || c.photosUnverified || c.photosDown || c.photosMissing || !SY.okAt) return Object.assign({k:'pend'}, c);
  if (c.onlyHere) return Object.assign({k:'ask'}, c);
  return Object.assign({k:'ok'}, c);
}
const timeText = ms => new Date(ms).toLocaleTimeString('en-US', {hour:'numeric', minute:'2-digit'});
// recipes kept here over a delete from another device, still waiting for Dave's answer: every merge keeps them (v1.0)
function syncPend(){ const o = {}; Object.keys(SY.rv || {}).forEach(k => { const x = SY.rv[k]; if (x && x.kind === 'del' && x.where === 'there' && x.id) o[x.id] = 1; }); return o; }
// every "it worked" message after a sync reads the real status, never syncRun's yes/no: Synced only when nothing waits,
// photos included (v1.0). A sync already running is waited for first (up to 30 s).
async function syncSettled(){ for (let i = 0; i < 60 && CLOUD_BUSY; i++) await new Promise(r => setTimeout(r, 500)); return syncStatus(); }
function syncReport(s){
  s = s || syncStatus();
  if (s.k === 'ok') return 'Synced · ' + plural(CLOUD.lastCount, 'recipe') + (s.review ? ' · ' + s.review + ' to review' : '') + '.';
  if (s.k === 'hold') return 'Got the cloud\'s changes. Waiting for your other devices to update.';
  if (s.k === 'setup') return 'Waiting on the storage in Vercel.';
  if (s.k === 'fail') return 'Couldn\'t sync: ' + SY.err;
  if (s.k === 'busy') return 'Still syncing. Check Me › Sync & backup in a moment.';
  if (s.k === 'off') return 'Sync is off on this device.';
  if (s.k === 'ask') return 'Not synced yet: ' + plural(s.onlyHere, 'recipe') + (s.onlyHere === 1 ? ' is' : ' are') + ' only on this device until you answer in Review.';
  const w = [];
  if (s.changes) w.push(plural(s.changes, 'change') + ' waiting to send');
  if (s.photosWaiting) w.push(plural(s.photosWaiting, 'photo') + ' waiting to send');
  if (s.photosFailed) w.push(plural(s.photosFailed, 'photo') + ' that couldn\'t be sent yet');
  if (s.photosUnverified) w.push(plural(s.photosUnverified, 'photo') + ' sent, not checked yet');
  if (s.photosDown) w.push(plural(s.photosDown, 'photo') + ' still coming down');
  if (s.photosMissing) w.push(plural(s.photosMissing, 'photo') + ' not in the cloud yet');
  return 'Not synced yet: ' + (w.length ? w.join(', ') + '.' : 'it\'ll try again soon.') + (s.review ? ' ' + s.review + ' to review.' : '');
}

/* ---------- old devices: "All my devices are updated" ---------- */
async function syncMigrate(){
  const ok = await confirmBox({title:'Are all your devices updated?', msg:'Every phone or tablet that uses this code should show this same screen, or "Synced". A device still on the old YumYum will be asked to update before it can sync again, and its unsent changes stay on it until then. Only use YumYum on this device? Go ahead.', ok:'Yes, all updated', danger:false});
  if (!ok) return;
  try {
    await cloudJSON('op=migrate&dev=' + encodeURIComponent(SY.dev) + '&ver=' + encodeURIComponent(APP_VER), {method:'POST', body:'{}', headers:{'content-type':'application/json'}});
    SY.migrated = true; SY.hold = false; saveSY(true); syncLog('All devices updated. From now on an older YumYum is asked to update before it syncs.');
    redrawCloud();
    await syncRun(true);
    const st = await syncSettled();
    toast('Moved to the new sync. ' + syncReport(st));
  } catch (e) { toast(e.message || 'That didn\'t go through. Try again in a moment.'); }
}

/* ---------- answers to review items ---------- */
async function rvAnswer(kind, id, yes){
  const r = id ? Store.recipes.get(id) : null;
  if (kind === 'only' || kind === 'delthere') {
    if (yes) { SY.keep[id] = 1; delete SY.held[id]; delete SY.rv['only::' + id]; delete SY.rv['del:there:' + id]; if (r) syncKept(r); syncLog('Kept “' + (r ? r.title : 'a recipe') + '”. It\'s going back to the cloud.'); }
    else if (r) { delete SY.rv['only::' + id]; delete SY.rv['del:there:' + id]; delRecipe(id); syncLog('Deleted “' + r.title + '” here too.'); }
  } else if (kind === 'delhere') {
    delete SY.rv['del:here:' + id];
    if (!yes && r) { delRecipe(id); syncLog('Deleted “' + r.title + '” again.'); } else if (r) syncLog('Kept “' + r.title + '” with the other device\'s changes.');
  } else if (kind === 'mass') {
    const ids = SY.rv.mass ? SY.rv.mass.ids.slice() : [];
    delete SY.rv.mass;
    if (yes) { ids.forEach(x => { delete SY.held[x]; if (Store.recipes.get(x)) delRecipe(x); }); syncLog('Deleted ' + plural(ids.length, 'recipe') + ' here too.'); }
    else { ids.forEach(x => { delete SY.held[x]; SY.keep[x] = 1; const rr = Store.recipes.get(x); if (rr) syncKept(rr); }); syncLog('Kept ' + plural(ids.length, 'recipe') + '. They\'re going back to the cloud.'); }
  } else if (kind === 'shrink') {
    const ids = SY.rv.shrink ? SY.rv.shrink.ids.slice() : [];
    if (yes) {
      const ok = await confirmBox({title:'Remove them from the cloud?', msg:plural(ids.length, 'recipe') + ' in the cloud aren\'t on this device. Sending anyway removes them from the cloud and your other devices.', ok:'Send anyway'});
      if (!ok) return;
      SY.allowShrink = ids; delete SY.rv.shrink; syncLog('Sending without ' + plural(ids.length, 'recipe') + ', as asked.');
    } else {
      const from = (SY.base && SY.base.o && SY.base.o.recipes) || [];
      SYNC_APPLY = true;
      try { from.filter(x => ids.includes(String(x.id))).forEach(x => { const y = Object.assign({}, x); if (y.photoRef) y.photoRef = cleanRef(y.photoRef); Store.recipes.set(String(y.id), y); persist('recipes', y.id, y); delete SYNC.gone['r:' + y.id]; delete SY.gonev['r:' + y.id]; }); }
      finally { SYNC_APPLY = false; }
      delete SY.rv.shrink; saveSync(); syncLog('Put ' + plural(ids.length, 'recipe') + ' back from the cloud copy.'); refresh();
    }
  }
  saveSY(true); closeSheet(); redrawCloud(); refresh();
  syncSoon(800);
}
// kept on purpose over a delete: the other device brings it back without asking again
function syncKept(r){ const y = Object.assign({}, r._y || {}, {kept:YSync.hlcNow(SY.hlc)}); SYNC_APPLY = true; try { const u = Object.assign({}, r, {_y:y}); Store.recipes.set(u.id, u); persist('recipes', u.id, u); } finally { SYNC_APPLY = false; } }
// a field kept in review: keep what's showing, or use the other version
function rvField(id, f, useOther){
  const r = Store.recipes.get(id); if (!r || !r._y || !r._y.alt || !r._y.alt[f]) return;
  let next;
  if (f === 'madeCount') {
    next = YSync.dismissAlt(r, f, SY.hlc, false);
    if (useOther) next = madeSetTotal(next, +r._y.alt[f].v || 0);
  } else next = YSync.dismissAlt(r, f, SY.hlc, useOther);
  putRecipe(next);
  syncLog((useOther ? 'Used the other ' : 'Kept the ') + fieldName(f) + ' for “' + r.title + '”.');
  const left = next._y && next._y.alt ? Object.keys(next._y.alt).length : 0;
  if (left) openFieldReview(id); else { closeSheet(); toast('Done. Nothing left to review on this recipe.'); }
}
function madeSetTotal(r, n){
  const m = YSync.madeOf(r); delete m.legacy; delete m.low;
  let d = YSync.madeTotal(m) - n;
  while (d > 0 && m.base > 0) { m.base--; d--; }
  Object.keys(m.ev).filter(x => !m.gone[x]).sort((a, b) => tms(m.ev[b].at) - tms(m.ev[a].at)).forEach(x => { if (d > 0) { m.gone[x] = now(); d--; } });
  return Object.assign({}, r, {madeCount:YSync.madeTotal(m), _y:Object.assign({}, r._y, {made:m})});
}
const rvVal = (f, v) => {
  if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return '<i>(empty)</i>';
  if (Array.isArray(v)) { const s = v.map(x => typeof x === 'string' ? x : JSON.stringify(x)); return esc(s.slice(0, 8).join('\n')) + (s.length > 8 ? '\n… ' + (s.length - 8) + ' more' : ''); }
  if (f === 'time' || f === 'totalTime' || f === 'prepTime' || f === 'cookTime') return esc(fmtTime(v) || String(v));
  const s = typeof v === 'string' ? v : JSON.stringify(v); return esc(s.length > 500 ? s.slice(0, 500) + '…' : s);
};
function openFieldReview(id){
  const r = Store.recipes.get(id); if (!r || !r._y || !r._y.alt) { closeSheet(); return; }
  const fs = Object.keys(r._y.alt);
  const body = fs.map(f => {
    const a = r._y.alt[f], src = a.from === 'backup' ? 'From your backup file' : 'From your other device (or an earlier edit)';
    const shown = f === 'madeCount' ? r.madeCount || 0 : r[f];
    return '<div class="rvf"><h3>' + esc(fieldName(f).replace(/^./, c => c.toUpperCase())) + (a.n > 1 ? ' <span class="muted">· changed on two devices ' + a.n + ' times</span>' : '') + '</h3>'
      + '<p class="rvlbl">Showing now</p><pre class="rvval">' + rvVal(f, shown) + '</pre>'
      + '<p class="rvlbl">' + src + '</p><pre class="rvval alt">' + rvVal(f, a.v) + '</pre>'
      + '<div class="acts"><button class="btn primary" data-act="rvkeep" data-id="' + esc(id) + '" data-fld="' + esc(f) + '">Keep what\'s showing</button><button class="btn ghost" data-act="rvother" data-id="' + esc(id) + '" data-fld="' + esc(f) + '">Use the other one</button></div></div>';
  }).join('');
  openSheet(sheetHead('Edited on two devices') + '<div class="sh-body"><p class="dhint">“' + esc(r.title) + '” was changed in two places before they synced. Nothing was thrown away: pick which one to keep.</p>' + body + '</div>', {label:'Review changes'});
}
function rvItemsHTML(){
  const out = [], recs = list().filter(r => !r.sample && r._y && r._y.alt && Object.keys(r._y.alt).length);
  const row = (title, sub, btns) => '<div class="rvitem"><div><b>' + esc(title) + '</b><small>' + sub + '</small></div><div class="acts">' + btns + '</div></div>';
  const b = (act, label, kind, id, cls) => '<button class="btn ' + (cls || 'ghost') + ' sm" data-act="' + act + '" data-kind="' + kind + '"' + (id ? ' data-id="' + esc(id) + '"' : '') + '>' + label + '</button>';
  recs.forEach(r => out.push(row(r.title || 'Untitled', 'Edited on two devices: ' + esc(Object.keys(r._y.alt).map(fieldName).join(', ')), '<button class="btn primary sm" data-act="rvopen" data-id="' + esc(r.id) + '">Review</button>')));
  Object.keys(SY.rv).forEach(k => {
    const x = SY.rv[k];
    if (x.kind === 'mass') out.push(row(plural(x.ids.length, 'recipe') + ' deleted on your other device', 'Deleted there all at once, so nothing was deleted here yet: ' + esc(x.ids.map(id => (Store.recipes.get(id) || {}).title).filter(Boolean).slice(0, 4).join(', ')) + (x.ids.length > 4 ? '…' : ''), b('rvno', 'Keep them', 'mass', '', 'primary') + b('rvyes', 'Delete here too', 'mass', '', 'ghost')));
    else if (x.kind === 'shrink') out.push(row('Not sent: ' + plural(x.ids.length, 'recipe') + ' would be dropped', 'They\'re in the cloud but not on this device, and weren\'t deleted here.', b('rvno', 'Put them back here', 'shrink', '', 'primary') + b('rvyes', 'Send anyway', 'shrink', '', 'ghost')));
    else if (x.kind === 'only') out.push(row(x.title, 'Only on this device, but it was in the cloud before (maybe deleted on another device).', b('rvyes', 'Keep it', 'only', x.id, 'primary') + b('rvno', 'Remove it', 'only', x.id, 'ghost')));
    else if (x.kind === 'del' && x.where === 'there') out.push(row(x.title, 'Deleted on your other device, but it has changes from this device that the other one didn\'t have.', b('rvyes', 'Keep it', 'delthere', x.id, 'primary') + b('rvno', 'Delete it here too', 'delthere', x.id, 'ghost')));
    else if (x.kind === 'del' && x.where === 'here') out.push(row(x.title, 'Deleted here, but changed on your other device after that. It\'s back for now.', b('rvyes', 'Keep it', 'delhere', x.id, 'primary') + b('rvno', 'Delete it again', 'delhere', x.id, 'ghost')));
  });
  return out.join('');
}
function openReview(){
  const h = rvItemsHTML();
  openSheet(sheetHead('To review') + '<div class="sh-body">' + (h || '<p class="dhint">Nothing to review. Everything synced on its own.</p>') + '</div>', {label:'To review'});
}
function rvRedraw(){ const s = $('#sheet .sheet'); if (s && s.querySelector('.rvitem, .rvf, .dhint')) { const h = rvItemsHTML(); if ($('#sheet .sh-head h2') && $('#sheet .sh-head h2').textContent === 'To review') s.innerHTML = sheetHead('To review') + '<div class="sh-body">' + (h || '<p class="dhint">Nothing to review. Everything synced on its own.</p>') + '</div>'; } }
// on a recipe page: anything about this recipe that waits for Dave
function recipeReviewHTML(r){
  if (!r || r.sample) return '';
  const alt = r._y && r._y.alt ? Object.keys(r._y.alt) : [];
  let h = '';
  if (alt.length) h += '<button class="revcard" data-act="rvopen" data-id="' + esc(r.id) + '">' + icon('swap') + '<span><b>Edited on two devices</b><small>' + esc(alt.map(fieldName).join(', ')) + ' · tap to review</small></span></button>';
  const x = SY.rv['del:there:' + r.id] || SY.rv['only::' + r.id] || SY.rv['del:here:' + r.id];
  if (x) h += '<div class="revcard warn"><span><b>' + (x.kind === 'only' ? 'Only on this device' : x.where === 'there' ? 'Deleted on your other device' : 'Deleted here, changed on your other device') + '</b><small>Open Me › Sync › Review to keep it or delete it.</small></span></div>';
  if (SY.held[r.id]) h += '<div class="revcard warn"><span><b>Deleted on your other device</b><small>Held here until you decide in Me › Sync › Review.</small></span></div>';
  return h;
}

