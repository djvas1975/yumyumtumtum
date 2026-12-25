/* ---------- the pretend cloud (previews only) ----------
   The same answers as api/backup.js with sv=3, kept in this preview's own IndexedDB (meta 'fakeCloud' and
   'fakePhoto:<id>'). It never makes a network request. Preview tools pretend to be another device. */
async function fakeLoad(){ let f = null; try { f = await IDB.get('meta', 'fakeCloud'); } catch (e) {} return Object.assign({latest:null, etag:'', days:{}, photos:{}, marker:null, n:0}, f || {}); }
async function fakeSave(f){ await IDB.put('meta', f, 'fakeCloud'); }
const fakeEtag = f => 'pv' + (++f.n) + Math.random().toString(36).slice(2, 6);
async function fakeFetch(query, init){
  if (!PREVIEW) throw new Error('No pretend cloud here.');
  const q = new URLSearchParams(query), op = q.get('op'), post = init && init.method === 'POST';
  if (navigator.onLine === false) throw Object.assign(new Error('Couldn\'t reach the backup. Check your connection.'), {network:true});
  const f = await fakeLoad(), at = now();
  const J = (j, status) => new Response(JSON.stringify(j), {status:status || 200, headers:{'content-type':'application/json'}});
  await sleep(120 + Math.random() * 200);
  if (op === 'pull') {
    if (!f.latest) return J({ok:true, none:true, etag:'', at:at});
    const have = q.get('have') || '';
    if (have && have === f.etag) return J(Object.assign({ok:true, same:true, etag:f.etag, at:at}, q.get('hold') === '1' ? {migrated:!!f.marker} : {}));
    const o = JSON.parse(f.latest), j = {ok:true, etag:f.etag, backup:o, at:at};
    if (o.syncv !== 3) j.migrated = !!f.marker;
    return J(j);
  }
  if (op === 'save' && post) {
    const text = String(init.body || ''); let o = null; try { o = JSON.parse(text); } catch (e) {}
    if (!o || o.app !== 'yumyumtumtum' || o.syncv !== 3 || !o.wid) return J({ok:false, error:'That copy is missing its sync details.'}, 400);
    const want = q.get('if') || '';
    if (!want) return J({ok:false, missingIf:true, error:'A save has to say which copy it replaces.'}, 400);
    if (want === 'none' ? !!f.latest : want !== f.etag) return J({ok:false, conflict:true, etag:f.etag, at:at, error:'Your other device just changed something. Getting it first.'});
    f.latest = text; f.etag = fakeEtag(f);
    if (want === 'none' && !f.marker) f.marker = {at:at, first:true};
    let daily = false; const day = q.get('day') || at.slice(0, 10);
    if (q.get('daily') === '1' && !f.days[day]) { f.days[day] = {text:text, at:at}; daily = true; Object.keys(f.days).sort().reverse().slice(30).forEach(d => { delete f.days[d]; }); }
    await fakeSave(f);
    return J({ok:true, at:at, size:text.length, etag:f.etag, recipes:o.recipes.length, daily:daily, wid:o.wid});
  }
  if (op === 'photo' && post) {
    const id = cleanRef(q.get('id')), b = init.body, h = await sha256Hex(b);
    if (f.photos[id]) return J(f.photos[id].h === h ? {ok:true, id:id, size:b.size, hash:h, existed:true} : {ok:false, photoMismatch:true, id:id, error:'A different photo is already saved under that name.'});
    await IDB.put('meta', b, 'fakePhoto:' + id); f.photos[id] = {h:h, size:b.size}; await fakeSave(f);
    return J({ok:true, id:id, size:b.size, hash:h});
  }
  if (op === 'photo') { const id = cleanRef(q.get('id')); let b = null; try { b = await IDB.get('meta', 'fakePhoto:' + id); } catch (e) {} return b ? new Response(b, {status:200, headers:{'content-type':b.type || 'image/jpeg'}}) : J({ok:false, error:'That photo wasn’t found.'}, 404); }
  if (op === 'photocheck') { const id = cleanRef(q.get('id')); return J(f.photos[id] ? {ok:true, id:id, size:f.photos[id].size, hash:f.photos[id].h} : {ok:false, missing:true, id:id}); }
  if (op === 'migrate' && post) { const already = !!f.marker; if (!f.marker) { f.marker = {at:at}; await fakeSave(f); } return J({ok:true, migrated:true, already:already, at:at}); }
  if (op === 'info') { if (!f.latest && !Object.keys(f.days).length) return J({ok:false, empty:true, error:'There’s no backup in the cloud for that code.'}); return J({ok:true, latest:f.latest ? {at:JSON.parse(f.latest).exportedAt || at, size:f.latest.length} : null, days:Object.keys(f.days).sort().reverse().map(d => ({day:d, at:f.days[d].at, size:f.days[d].text.length})), migrated:!!f.marker, at:at}); }
  if (op === 'get') { const d = q.get('day') || 'latest', t = d === 'latest' ? f.latest : f.days[d] && f.days[d].text; return t ? new Response(t, {status:200, headers:{'content-type':'application/json'}}) : J({ok:false, error:'That backup wasn’t found.'}, 404); }
  return J({ok:false, error:'Unknown request.'}, 400);
}
function fakeToolsHTML(){
  const b = (act, label) => '<button class="btn ghost sm" data-act="' + act + '">' + label + '</button>';
  return '<div class="pvtools"><h3>Preview: pretend to be your other device</h3><p class="hint">These change the pretend cloud the way your tablet would. Then tap Sync now.</p><div class="acts wrapacts">'
    + b('pvadd', 'Add 15 test recipes') + b('pvedit', 'Other device: change a recipe') + b('pvconflict', 'Edit the same recipe on both') + b('pvdelone', 'Other device: delete a recipe you changed') + b('pvmass', 'Other device: delete 12 recipes') + b('pvmade', 'Old app: Made it once')
    + b('pvolddel', 'Old app: delete a recipe you changed') + b('pvphoto', 'Other device: add a photo it hasn\'t sent yet') + b('pvphotosend', 'Other device: send that photo')
    + b('pvold', 'Make the cloud an old app\'s copy') + b('pvreset', 'Reset the pretend cloud') + '</div></div>';
}
async function fakeEditCloud(fn, msg){
  const f = await fakeLoad();
  if (!f.latest) { toast('Turn on sync and tap Sync now first'); return; }
  const o = JSON.parse(f.latest);
  const res = fn(o, f);
  if (res === false) return;
  f.latest = JSON.stringify(o); f.etag = fakeEtag(f); await fakeSave(f);
  toast(msg + ' Tap Sync now.');
}
const PV_TAB = {dev:'tablet', w:0, c:0, off:0};
const pvRecs = o => o.recipes.filter(r => r && !r.sample);
const pvWid = o => { const w = 'wtab' + uid(); o.prev = o.wid || ''; o.wid = w; o.chain = YSync.nextChain(o.chain, w); };
const PV = {
  pvadd: () => { const t = Date.now(); for (let i = 1; i <= 15; i++) putRecipe({id:'pv-' + t.toString(36) + '-' + i, title:'Test recipe ' + i, platform:'none', source:'', url:'', ingredients:['1 cup test'], steps:['Test it'], notes:'', tags:['test'], collections:[], meal:[], rating:0, fav:false, madeCount:0, createdAt:now()}); toast('Added 15 test recipes'); },
  pvedit: () => fakeEditCloud(o => { const r = pvRecs(o)[0]; if (!r) { toast('The pretend cloud has no recipes yet'); return false; } const i = o.recipes.indexOf(r); o.recipes[i] = YSync.stampEdit(r, Object.assign({}, r, {notes:((r.notes || '') + ' Changed on the tablet.').trim(), updatedAt:now()}), PV_TAB); pvWid(o); }, 'The tablet changed the notes on “' + ((list().find(r => !r.sample) || {}).title || 'a recipe') + '”.'),
  pvconflict: async () => {
    const L = list().find(r => !r.sample); if (!L) { toast('Add a recipe first'); return; }
    await fakeEditCloud(o => { const i = o.recipes.findIndex(r => r.id === L.id); if (i < 0) { toast('Sync once first, so the cloud has this recipe'); return false; } const r = o.recipes[i]; o.recipes[i] = YSync.stampEdit(r, Object.assign({}, r, {title:L.title.replace(/ \((tablet|phone)\)$/, '') + ' (tablet)', updatedAt:now()}), PV_TAB); pvWid(o); }, 'The tablet renamed it.');
    putRecipe(Object.assign({}, Store.recipes.get(L.id), {title:L.title.replace(/ \((tablet|phone)\)$/, '') + ' (phone)'}));
    toast('Renamed “' + L.title + '” here and on the pretend tablet. Tap Sync now.');
  },
  pvdelone: async () => {
    const L = list().find(r => !r.sample); if (!L) { toast('Add a recipe first'); return; }
    await fakeEditCloud(o => { const i = o.recipes.findIndex(r => r.id === L.id); if (i < 0) { toast('Sync once first'); return false; } o.recipes.splice(i, 1); o.sync = o.sync || {}; o.sync.gone = Object.assign({}, o.sync.gone, {['r:' + L.id]:Date.now()}); o.sync.gonev = Object.assign({}, o.sync.gonev, {['r:' + L.id]:YSync.hlcNow(PV_TAB)}); pvWid(o); }, 'The tablet deleted it.');
    putRecipe(Object.assign({}, Store.recipes.get(L.id), {notes:((L.notes || '') + ' Changed here after.').trim()}));
  },
  pvmass: () => fakeEditCloud(o => { const rs = pvRecs(o).slice(0, 12); if (rs.length < 3) { toast('Add 15 test recipes and sync first'); return false; } o.sync = o.sync || {}; o.sync.gone = Object.assign({}, o.sync.gone); o.sync.gonev = Object.assign({}, o.sync.gonev); rs.forEach(r => { o.sync.gone['r:' + r.id] = Date.now(); o.sync.gonev['r:' + r.id] = YSync.hlcNow(PV_TAB); }); o.recipes = o.recipes.filter(r => rs.indexOf(r) < 0); pvWid(o); }, 'The tablet deleted 12 recipes.'),
  pvmade: () => fakeEditCloud(o => { const r = pvRecs(o)[0]; if (!r) return false; r.madeCount = (+r.madeCount || 0) + 1; r.lastMade = now(); r.updatedAt = now(); delete o.syncv; delete o.wid; delete o.chain; delete o.prev; }, 'An old YumYum marked “' + ((list().find(r => !r.sample) || {}).title || 'a recipe') + '” as made.'),
  pvold: () => fakeEditCloud((o, f) => { ['syncv', 'wid', 'prev', 'chain', 'by', 'mig'].forEach(k => { delete o[k]; }); if (o.sync) { delete o.sync.gonev; delete o.sync.keyH; } f.marker = null; SY.migrated = false; saveSY(true); }, 'The cloud now looks like an old YumYum saved it.'),
  pvolddel: async () => {
    // ChatGPT's v0.9 case: changed here first (not sent), then an old YumYum deletes it (a delete with only a time)
    const L = list().find(r => !r.sample && !SY.rv['del:there:' + r.id] && !SY.held[r.id]); if (!L) { toast('Add a recipe first'); return; }
    putRecipe(Object.assign({}, Store.recipes.get(L.id), {notes:((L.notes || '') + ' Changed here first.').trim()}));
    await new Promise(r => setTimeout(r, 1100));
    await fakeEditCloud(o => { const i = o.recipes.findIndex(r => r.id === L.id); if (i < 0) { toast('Sync once first'); return false; } o.recipes.splice(i, 1); o.sync = o.sync || {}; o.sync.gone = Object.assign({}, o.sync.gone, {['r:' + L.id]:Date.now()}); if (o.sync.gonev) delete o.sync.gonev['r:' + L.id]; pvWid(o); }, 'An old YumYum deleted “' + L.title + '” after you changed it here. Tap Sync now a few times: it stays until you answer.');
  },
  pvphoto: async () => {
    // the pretend tablet adds a photo to a recipe and saves the recipe, but the photo itself hasn't gone up yet
    const c = document.createElement('canvas'); c.width = c.height = 240; const g = c.getContext('2d');
    g.fillStyle = '#e8a33d'; g.fillRect(0, 0, 240, 240); g.fillStyle = '#7a3e12'; g.beginPath(); g.arc(120, 120, 80, 0, 7); g.fill();
    const blob = await new Promise(res => c.toBlob(res, 'image/jpeg', 0.8));
    const id = 'pvph-' + uid();
    await fakeEditCloud(o => { const r = pvRecs(o).find(x => !x.photoRef && !x.photoKey) || pvRecs(o)[0]; if (!r) { toast('The pretend cloud has no recipes yet'); return false; } const i = o.recipes.indexOf(r); const n = YSync.stampEdit(r, Object.assign({}, r, {photoRef:id, updatedAt:now()}), PV_TAB); delete n.photoKey; o.recipes[i] = n; pvWid(o); }, 'The pretend tablet added a photo to a recipe but hasn\'t sent the photo yet.');
    try { await IDB.put('meta', {id:id, blob:blob}, 'fakePending'); } catch (e) {}
  },
  pvphotosend: async () => {
    let p = null; try { p = await IDB.get('meta', 'fakePending'); } catch (e) {}
    if (!p || !p.blob) { toast('Tap “Other device: add a photo it hasn\'t sent yet” first'); return; }
    const f = await fakeLoad(); const h = await sha256Hex(p.blob);
    await IDB.put('meta', p.blob, 'fakePhoto:' + p.id); f.photos[p.id] = {h:h, size:p.blob.size}; await fakeSave(f);
    try { await IDB.del('meta', 'fakePending'); } catch (e) {}
    toast('The pretend tablet sent the photo. Tap Sync now.');
  },
  pvreset: async () => { const ok = await confirmBox({title:'Reset the pretend cloud?', msg:'Empties the pretend cloud in this preview. Your preview recipes stay.', ok:'Reset'}); if (!ok) return; await fakeSave({latest:null, etag:'', days:{}, photos:{}, marker:null, n:0}); syncResetFor(); redrawCloud(); toast('The pretend cloud is empty'); }
};

bootP.then(() => {
  if (CLOUD.on) setTimeout(() => syncRun(false), 2500);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') saveSY(true);
    if (!CLOUD.on) return;
    if (document.visibilityState === 'visible') { if (Date.now() - SYNC.lastPull > 15e3) setTimeout(() => syncRun(false), 600); }
    else if (SYNC.pendMajor || (SYNC.pendMinorAt && Date.now() - SYNC.pendMinorAt > 15 * 60e3)) syncRun('bg');
  });
  window.addEventListener('online', () => { if (CLOUD.on) setTimeout(() => syncRun(false), 3000); });
  setInterval(() => {
    if (!CLOUD.on || document.visibilityState !== 'visible') return;
    if (Date.now() - SYNC.lastPull > SYNC_POLL) syncRun(false);
    else if (SYNC.pendMinorAt && Date.now() - SYNC.pendMinorAt > SYNC_LAZY) syncRun(false);
  }, 30e3);
});

async function removeExamples(){
  const ex = list().filter(r => r.sample);
  const ok = await confirmBox({title:'Remove the examples?', msg:'Deletes ' + plural(ex.length, 'example recipe') + ' and any example collections you haven\'t used. Your own recipes stay.', ok:'Remove'});
  if (!ok) return;
  ex.forEach(r => delRecipe(r.id));
  Array.from(Store.cols.values()).forEach(c => { if (c.sample && !list().some(r => (r.collections || []).indexOf(c.id) >= 0)) delCol(c.id); });
  toast('Examples removed');
}

document.addEventListener('submit', e => {
  if (e.target && e.target.id === 'simform') { e.preventDefault(); const el = $('#simq'); const v = el ? el.value.trim() : ''; if (!v) { if (el) el.focus(); return; } el.blur(); const r = cur(); if (r && r.id) findSimilar(r.id, v); return; }
  if (e.target && e.target.id === 'nameform') { e.preventDefault(); const v = ($('#hname') || {}).value || ''; if (!v.trim()) return; const el = $('#hname'); if (el) el.blur(); putSettings({name:v.trim().slice(0, 40)}); refresh(); toast('Nice to meet you, ' + v.trim().split(' ')[0] + '!'); }
});
