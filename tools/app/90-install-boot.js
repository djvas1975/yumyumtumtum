/* ---------- install + sharing (installed phone app only) ---------- */
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; refresh(); });
window.addEventListener('appinstalled', () => { installEvt = null; refresh(); toast('Installed. Look for YumYum on your home screen.'); });
async function installApp(){
  if (!installEvt) { toast('Use Chrome\'s menu and tap Install app.'); return; }
  const e = installEvt; installEvt = null;
  try { await e.prompt(); await e.userChoice; } catch (err) {}
  refresh();
}
function readShare(){
  if (window.top !== window) return null;
  let p; try { p = new URLSearchParams(location.search); } catch (e) { return null; }
  const go0 = p.get('go');
  const importCarnitas = p.get('import') === 'magazine-carnitas';
  const out = {add:p.has('add'), cook:p.has('cook') || go0 === 'cook', go:go0 === 'list' ? go0 : '', timers:go0 === 'timers', title:(p.get('title') || '').trim(), text:(p.get('text') || '').trim(), url:(p.get('url') || '').trim(), video:p.get('video') === '1', image:Math.min(4, parseInt(p.get('image'), 10) || 0)};
  if (!out.add && !out.cook && !out.go && !out.timers && !out.title && !out.text && !out.url && !out.video && !out.image && !importCarnitas) return null;
  out.importCarnitas = importCarnitas;
  try { history.replaceState(history.state, '', location.pathname); } catch (e) {}
  return out;
}


/* Explicit one-tap import for the photographed carnitas recipe. No data reset or overwrites. */
function importMagazineCarnitas(){
  const data = {"id":"r-magazine-instant-pot-carnitas-2026","title":"Pork Carnitas (Instant Pot — Magazine Recipe)","description":"Classic, kid-friendly pork carnitas. The original magazine says citrus juices and beer keep this pork tender and flavorful.","url":"","platform":"none","source":"Instant Pot recipe magazine photograph","photoUrl":"https://i.ytimg.com/vi/BysDTg8XxT4/hqdefault.jpg","videoUrl":"https://www.youtube.com/watch?v=BysDTg8XxT4","meal":["Dinner"],"time":60,"servings":8,"cuisine":"Mexican","tags":["pork","carnitas","Instant Pot","pressure cooker","tacos","kid-friendly","magazine clipping"],"collections":[],"ingredients":["1 tablespoon vegetable oil","1 (4-pound) boneless pork shoulder, cut into 4 pieces","1 (12-ounce) bottle beer","1/2 cup fresh orange juice","1/4 cup fresh lime juice","1 tablespoon chopped garlic","1 teaspoon chopped fresh oregano","2 teaspoons chili powder","2 teaspoons cumin","2 teaspoons salt","1 teaspoon ground black pepper","Tortillas, for serving","Toppings: pickled red onions, guacamole, cilantro leaves, lime wedges"],"steps":["Select Sauté on the Instant Pot and add vegetable oil. When hot, working in 2 batches, add the pork and brown about 4 minutes per side.","Pour beer, orange juice, lime juice, garlic, oregano, chili powder, cumin, salt and pepper over the pork. Scrape any browned bits off the bottom to prevent a burn warning.","Lock the lid, set the valve to Sealing, and Pressure Cook on High for 30 minutes.","When the time is up, carefully use quick pressure release as directed by your Instant Pot manual. Open when safe.","Remove the pork to a baking sheet and shred it with two forks.","If desired, spread the shredded pork on the baking sheet and broil about 2 minutes to crisp the edges.","Divide between tortillas. Add pickled red onions, guacamole, cilantro and lime wedges to serve."],"srcNotes":["Original: photographed Instant Pot recipe magazine, title “Pork Carnitas — Classic, Kid-Friendly.” Magazine title and issue are not known.","Cooking demonstration available from the video play button: The Pot Heads; its recipe is similar, not identical.","Another closely matching video and recipe: https://damndelicious.net/2018/09/07/instant-pot-pork-carnitas/ . Seasoning amounts differ.","Original magazine states 1 hour total, 30 minutes active, 8 servings.","Cover image is from the related cooking video, not the magazine photograph."],"rating":0,"fav":false,"madeCount":0};
  const existing = Store.recipes.get(data.id);
  if (existing) { toast('Pork Carnitas is already saved'); go({name:'recipe',id:existing.id}); return; }
  const r = Object.assign({}, data, {createdAt:now()});
  putRecipe(r);
  toast('Pork Carnitas added to YumYum');
  go({name:'recipe',id:r.id});
}

/* ---------- boot ---------- */
async function startLocal(){
  Store.mode = 'local';
  try {
    await IDB.open();
    const res = await Promise.all([IDB.all('recipes'), IDB.all('collections'), IDB.get('meta', 'settings'), IDB.get('meta', 'seeded')]);
    Store.local = 'idb';
    if (res[0].length || res[1].length || res[3]) fill({recipes:res[0], collections:res[1], settings:res[2] || {}});
    else {
      const old = readLS(LOCAL_KEY);
      if (old) fill(old); else loadExamples();
      await Promise.all(list().map(r => IDB.put('recipes', clone(r)))
        .concat(Array.from(Store.cols.values()).map(c => IDB.put('collections', clone(c))))
        .concat([IDB.put('meta', clone(Store.settings), 'settings'), IDB.put('meta', true, 'seeded')]));
    }
    try { if (window.top === window && navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
    await syncLoad();
  } catch (e) {
    Store.local = 'ls';
    const saved = readLS(LOCAL_KEY);
    if (saved) fill(saved); else loadExamples();
  }
  bootDone();
}
async function boot(){ try { await bootUp(); } finally { NAV.boot = false; navSync(); } } // while starting, a shared link's or a shortcut's place has nothing before it
async function bootUp(){
  const framed = !!(window.claude && typeof window.claude.use === 'function');
  const share = readShare();
  if (framed) {
    const cache = readLS(CACHE_KEY);
    if (cache) fill(cache); else loadExamples();
    show(true);
    let db = null;
    try { db = await window.claude.use('db'); } catch (e) { db = null; }
    if (db) {
      Store.db = db; Store.mode = 'cloud'; bootDone();
      let warned = false;
      const onErr = () => { if (!warned) { warned = true; toast("Couldn't reach your Yums. Reload to try again."); } };
      try {
        db.collection('recipes').onSnapshot(s => { Store.recipes = new Map(s.docs.filter(x => x.exists).map(x => [x.id, Object.assign({}, x.data(), {id:x.id})])); saveSoon(CACHE_KEY); refresh(); }, onErr);
        db.collection('collections').onSnapshot(s => { Store.cols = new Map(s.docs.filter(x => x.exists).map(x => [x.id, Object.assign({}, x.data(), {id:x.id})])); saveSoon(CACHE_KEY); refresh(); }, onErr);
        db.doc('meta/settings').onSnapshot(s => { if (s.exists) { Store.settings = Object.assign({}, DEFAULT_SETTINGS, s.data()); saveSoon(CACHE_KEY); refresh(); } }, onErr);
      } catch (e) { onErr(); }
      refresh();
      try { const res = await Promise.all([window.claude.use('assets'), window.claude.use('downloads')]); Store.assets = res[0]; Store.downloads = res[1]; refresh(); } catch (e) {}
      return;
    }
    await startLocal(); refresh();
    return;
  }
  await startLocal();
  try { await inboxLoad(!!(share && (share.image || share.video))); } catch (e) {}
  try { dupScan(); } catch (e) {}
  show(true);
  if (share && share.importCarnitas) importMagazineCarnitas();
  tmLoad(); tmSchedule(); tmRender();
  try { if (await OD.landed()) return bootEnd(); } catch (e) {}
  if (share && share.timers) openTimers();
  else if (share && share.go && !share.add) go({name:share.go});
  else if (share && share.cook && !share.add) go({name:'cook'});
  // Batch 3 (Decision 1): a shared link, screenshot or video goes to the Inbox first, unless an unsaved form is waiting for it
  // (an Inbox that couldn't keep it safely says so, and the share opens Save a recipe as before)
  else if (share && !share.timers && !share.importCarnitas && !share.add && !PREVIEW && (shareLink(share) || share.image || share.video) && !draftJoins(share) && await inboxAddShare(share)) { /* in the Inbox */ }
  else if (share && !share.timers && !share.importCarnitas) { if (!resumeDraft(share)) openEditor(null, (share.title || share.text || share.url || share.video || share.image) ? share : null); }
  else if (!share) resumeDraft(null);
  bootEnd();
}
function bootEnd(){
  setTimeout(() => { try { inboxPump(); } catch (e) {} }, 1500); picsStart();
  if ('serviceWorker' in navigator && PREVIEW) previewCleanup();
  else if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
}
// 0.5a: a preview never keeps a YumYum service worker (so no offline copy and no Share > YumYum there). If one was left
// on this address by an earlier visit or an earlier preview, it's taken off, with YumYum's own saved copies (the yyt-
// and share-in caches). Other apps on the same address (Artistry, scoped to /crafts/) and the recipes kept here
// (IndexedDB) are left alone. The real app never runs this.
async function previewCleanup(){
  try {
    const scope = new URL('./', location.href).href;
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.filter(r => r.scope === scope).map(r => r.unregister()));
    if (window.caches) { const keys = await caches.keys(); await Promise.all(keys.filter(k => k.startsWith('yyt-') || k === 'share-in').map(k => caches.delete(k))); }
  } catch (e) {}
}
$('#tabs').innerHTML = navHTML();
try { themeBar(); } catch (e) {}
boot();
})();
