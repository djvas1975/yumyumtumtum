/* ---------- events ---------- */
const A = {
  add: () => openEditor(null),
  back: () => back(),
  closesheet: () => closeSheet(),
  more: t => openMore(t.dataset.id || cur().id),
  edit: t => { const r = Store.recipes.get(t.dataset.id || cur().id); if (r) openEditor(r); },
  'delete': t => deleteRecipe(t.dataset.id || cur().id),
  addto: t => openAddTo(t.dataset.id || cur().id),
  made: () => markMade(cur().id),
  print: t => { const id = t.dataset.id || cur().id; closeSheet(); setTimeout(() => openPrint(id), 300); },
  printpaper: t => printSet('paper', t.dataset.k),
  holtags: t => { const id = t.dataset.id || cur().id; closeSheet(); setTimeout(() => openHolSheet(id), 300); },
  holpick: t => holPick(t.dataset.hol),
  holtab: t => { const r = cur(); if ((r.ht || 'holidays') === t.dataset.ht) return; r.ht = t.dataset.ht; refresh(); },
  holauto: () => holAutoAgain(),
  printopt: t => printSet(t.dataset.k, !(PRINT && PRINT.p[t.dataset.k])),
  printsize: t => printSet('size', t.dataset.k),
  printgo: t => printGo(t.dataset.id),
  copylink: t => { const r = Store.recipes.get(t.dataset.id || cur().id); closeSheet(); if (r && r.url) copyText(r.url); },
  filters: () => openFilters(),
  clearfilters: () => { S = Object.assign(SEARCH_DEFAULT(), {q:S.q}); drawFilters(); renderResults(); },
  clearall: () => { S = SEARCH_DEFAULT(); const q = $('#q'); if (q) q.value = ''; renderResults(); },
  // Batch 2: Search's My Yums / New ideas switch (New ideas is Discover's search for the same words)
  snew: () => { const v = (S.q || '').trim(); if (v.length < 2) { toast('Type what you\'re looking for first'); const q = $('#q'); if (q) q.focus(); return; } go({name:'discover', key:'q:' + v.slice(0, 80)}); },
  smine: t => { S.q = t.dataset.q || S.q; const prev = stack[stack.length - 2]; if (prev && prev.name === 'search') back(); else go({name:'search'}); },
  qclear: () => { S.q = ''; const q = $('#q'); if (q) { q.value = ''; q.focus(); } renderResults(); },
  sort: () => openSort(),
  newcol: () => openNewCol(),
  colmore: t => openColMore(t.dataset.id),
  renamecol: t => openRename(t.dataset.id),
  deletecol: t => deleteCol(t.dataset.id),
  rmphoto: () => B3_ACTS.f_nophoto(),
  install: () => installApp(),
  listen: t => listenVideo(t.dataset.id || cur().id),
  timers: () => openTimers(),
  vplay: t => playVideo(t.dataset.id || cur().id),
  vclose: () => closeVideo(),
  vsize: () => { if (!VP) return; VP.big = vpSize().w < (vpPreset(false) + vpPreset(true)) / 2; VP.cw = null; vpRemember(); vpPlace(); },
  tclose: () => closeTimers(),
  tpreset: t => { const r = cur().name === 'recipe' ? Store.recipes.get(cur().id) : null; tmStart(+t.dataset.min * 60000, '', r ? r.title : '', r ? r.id : ''); },
  tpad: () => { TM_PAD = {d:''}; tmRender(); },
  tkey: t => { const k = t.dataset.k; if (!TM_PAD) return; if (k === 'x') TM_PAD = null; else if (k === 'b') TM_PAD.d = TM_PAD.d.slice(0, -1); else if (TM_PAD.d.replace(/^0+/, '').length < 6) TM_PAD.d += k; tmRender(); },
  tpadgo: () => { if (!TM_PAD) return; const p = TM_PAD.d.replace(/^0+/, '').slice(-6).padStart(6, '0'); const ms = ((+p.slice(0, 2)) * 3600 + (+p.slice(2, 4)) * 60 + (+p.slice(4))) * 1000; const r = cur().name === 'recipe' ? Store.recipes.get(cur().id) : null; TM_PAD = null; if (!tmStart(ms, '', r ? r.title : '', r ? r.id : '')) tmRender(); },
  tadd: t => tmAdd(t.dataset.id, +t.dataset.ms || 60000),
  tpause: t => tmPause(t.dataset.id),
  tresume: t => tmResume(t.dataset.id),
  tstop: t => { const id = t.dataset.id; if (TM_ARM && TM_ARM.id === id && TM_ARM.until > Date.now()) { TM_ARM = null; tmRemove(id); return; } TM_ARM = {id:id, until:Date.now() + 3000}; tmRender(); setTimeout(() => { if (TM_ARM && TM_ARM.id === id && TM_ARM.until <= Date.now()) { TM_ARM = null; tmRender(); } }, 3100); },
  tquiet: () => tmQuiet(),
  tagain: t => tmAgain(t.dataset.id),
  tclear: t => tmRemove(t.dataset.id),
  trename: t => tmRename(t.dataset.id),
  cpopen: t => cpOpen(t.dataset.k, t.dataset.id),
  cppaste: t => cpPaste(t.dataset.k, t.dataset.id),
  cpuse: () => { const b = document.getElementById('cpbox'); const v = b ? b.value : ''; if (!v.trim()) { if (b) b.focus(); return; } applyCopied(v); },
  cpclose: () => hideCpPrompt(),
  usesimilar: t => useSimilar(t.dataset.id || cur().id),
  unsimilar: t => unSimilar(t.dataset.id || cur().id),
  simnext: t => { const id = t.dataset.id || cur().id; const r = Store.recipes.get(id); const n = r && r.similar ? r.similar.items.length : 0; if (n) { SIM.idx.set(id, ((SIM.idx.get(id) || 0) + 1) % n); refresh(); } },
  simretry: t => { const id = t.dataset.id || cur().id; SIM.tried.delete(id); SIM.err.delete(id); findSimilar(id); },
  getdetails: t => { closeSheet(); const id = t.dataset.id || cur().id; const r = Store.recipes.get(id); if (r && r.importedAt) { r.importedAt = null; } getDetails(id); },
  desc: t => t.classList.toggle('open'),
  'f-reread': () => { if (F && F.det) { F.lastReadUrl = ''; startRead(F.det.url); } },
  'f-pastetext': () => { const b = $('#f-pastebox'); if (!b) return; b.hidden = !b.hidden; if (!b.hidden) setTimeout(() => $('#f-paste').focus(), 30); },
  'f-parsetext': () => fSortPasted(false),
  'vf-pick': () => { const i = $('#f-vfile'); if (i) i.click(); },
  'vf-pickimg': () => { if (F) F.photoNext = 0; const i = $('#f-ifile'); if (i) i.click(); },
  'vf-photoshot': () => { if (!F) return; F.photoNext = Date.now(); const i = $('#f-ifile'); if (i) i.click(); },
  'vf-photo': () => { const j = F && F.vf; if (!j || !j.res) return; j.stage = 'write'; j.photoOnly = true; renderVF(); addDishPhoto(j, j.res).catch(() => false).then(ok => dishPhotoDone(j, ok)); },
  'vf-yt': () => { const id = vfYt(); if (id) vfStart({youtube:id}); },
  'vf-cancel': () => { vfCancel(); renderVF(); renderDet(); toast('Stopped.'); },
  'vf-askgo': () => vfAskGo(false),
  'vf-askalways': () => vfAskGo(true),
  'vf-close': () => { vfCancel(); renderVF(); renderDet(); },
  'vf-undo': () => vfUndo(),
  'clip-add': () => clipTry(false),
  'clip-remove': () => { if (!F) return; F.clip = null; const u = $('#f-url'); if (u) { u.value = ''; onUrlInput(); } renderVF(); },
  'ig-open': () => { if (!F) return; F.igAt = Date.now(); F.igBack = false; draftSave(); }, // the link itself opens Instagram
  'vf-retry': () => { const j = F && F.vf; if (!j) return; const src = j.images ? {images:j.images} : j.file ? {file:j.file} : {youtube:j.yt}; vfStart(src); },
  'vf-use': () => vfUse(),
  'f-newcol': () => { if (!F) return; F.showNew = !F.showNew; renderFCols(); if (F.showNew) setTimeout(() => $('#f-newcol').focus(), 30); },
  'f-addcol': () => fAddCol(),
  export: () => exportBackup(),
  rmexamples: () => removeExamples(),
  fyrefresh: t => forYouRefresh(t.dataset.s),
  fyfilter: () => openFyFilter(),
  fyfpick: t => fySet(t.dataset.g, t.dataset.v, t.getAttribute('aria-pressed') !== 'true'),
  fyfx: t => fySet(t.dataset.g, t.dataset.v, false),
  fyfclear: () => fyClear(),
  fymore: () => { DISC.fshown += 24; redrawDiscover(); },
  homef: t => { HOME_F = t.dataset.k; refresh(); },
  theme: t => setTheme(t.dataset.k),
  holhub: t => go({name:'hol', key:'_all', ht:t.dataset.ht}),
  uwopen: () => { DISC.uw = true; loadCook(COOK.error ? true : false); redrawDiscover(); },
  dmorel: t => moreLike(t.dataset.id, true),
  dlessl: t => moreLike(t.dataset.id, false),
  dskip: t => skipIdea(t.dataset.id),
  dretry: () => { const r = cur(); loadFeed(r.key || 'foryou', true); },
  dmore: () => { const r = cur(); r.shown = (r.shown || 24) + 24; redrawDiscover(); },
  tastereset: () => resetTaste(),
  padd: () => { const i = $('#pq'); if (!i) return; const v = i.value; if (!v.trim()) { i.focus(); return; } const added = addPantry(v); i.value = ''; drawSug(''); if (!added.length) toast('Already in your kitchen'); },
  pclear: () => clearPantry(),
  cookready: () => { const r = cur(); r.readyOnly = !r.readyOnly; redrawCook(); },
  cookmore: () => { const r = cur(); r.shown = (r.shown || 12) + 12; redrawCook(); },
  cookwmore: () => { const r = cur(); r.wshown = (r.wshown || 12) + 12; redrawCook(); },
  cookretry: () => loadCook(true),
  catretry: () => loadFeed('k:' + cur().key, true),
  holretry: () => loadFeed(holKey(cur()), true),
  holmore: () => { const r = cur(); r.mshown = (r.mshown || 12) + 12; refresh(); },
  cloudon: () => openCloudOn(),
  cloudstart: () => cloudStart(),
  cloudnow: async () => { if (navigator.onLine === false) { redrawCloud(); toast('You\'re offline. Changes wait here and go out when you\'re back online.'); return; } await syncRun(true); toast(syncReport(await syncSettled())); },
  syncmigrate: () => syncMigrate(),
  rvlist: () => { closeSheet(); setTimeout(openReview, 60); },
  rvopen: t => { closeSheet(); setTimeout(() => openFieldReview(t.dataset.id), 60); },
  rvkeep: t => rvField(t.dataset.id, t.dataset.fld, false),
  rvother: t => rvField(t.dataset.id, t.dataset.fld, true),
  rvyes: t => rvAnswer(t.dataset.kind, t.dataset.id, true),
  rvno: t => rvAnswer(t.dataset.kind, t.dataset.id, false),
  synchealth: () => { closeSheet(); setTimeout(() => openHealth(), 60); },
  syncactivity: () => { closeSheet(); setTimeout(openActivity, 60); },
  rsadd: () => restoreGo('add'),
  rsreplace: () => restoreReplaceAsk(),
  rsreplacego: () => restoreGo('replace'),
  pvadd: () => PV.pvadd(), pvedit: () => PV.pvedit(), pvconflict: () => PV.pvconflict(), pvdelone: () => PV.pvdelone(), pvmass: () => PV.pvmass(), pvmade: () => PV.pvmade(), pvold: () => PV.pvold(), pvolddel: () => PV.pvolddel(), pvphoto: () => PV.pvphoto(), pvphotosend: () => PV.pvphotosend(), pvreset: () => PV.pvreset(),
  cloudmenu: () => cloudMenu(),
  cloudcode: () => { closeSheet(); setTimeout(() => codeSheet('Your code', 'Type this code on your tablet or a new phone (Me > Sync &amp; backup > I have a code) to use the same Yums there.', fmtCode(CLOUD.key), '<div class="sh-foot"><button class="btn primary big" data-act="closesheet">Done</button></div>'), 60); },
  cloudcopy: t => copyText(t.dataset.code),
  cloudshare: t => { try { navigator.share({title:'YumYum recovery code', text:'My YumYum recovery code: ' + t.dataset.code}).catch(() => {}); } catch (e) {} },
  cloudrestore: () => openCloudRestore(),
  cloudoff: () => cloudOff(),
  crfind: () => crFind(),
  crjoin: () => crJoin(),
  cloudjoin: () => openCloudJoin(),
  crgo: () => crGo(),
  setcat: t => openCatSheet(t.dataset.id || cur().id),
  catsave: () => catSave(false),
  catauto: () => catSave(true),
  noname: () => putSettings({nameSkip:true}),
  shareapp: () => shareApp(),
  swapnote: t => saveSwapNote(t.dataset.id, +t.dataset.i),
  seelist: t => go({name:'list', lview:'recipe', focus:t.dataset.id}),
  tolist: t => { const r = Store.recipes.get(t.dataset.id || cur().id); if (r) openToList(listFrom(r)); },
  tolistp: t => { const it = DISC.byId.get(t.dataset.id); const st = it && DISC.read.get(normUrl(it.url)); if (st && st.j) openToList({title:(st.j.title || it.title), ingredients:st.j.ingredients}); },
  tladd: () => tlAdd(),
  listmenu: () => listMenu(),
  glistshare: () => shareList(),
  glistclearc: () => clearList(true),
  glistclear: () => clearList(false),
  gdone: () => doneShopping(),
  catmore: () => { const r = cur(); r.mshown = (r.mshown || 12) + 12; refresh(); },
  nvadd: () => { const i = $('#neverin'); if (!i) return; const v = i.value.trim(); if (!v) { i.focus(); return; } i.value = ''; i.blur(); addNever(v); }
};
Object.assign(A, B3_ACTS); // Batch 3's taps (servings and units, cooking mode, the Inbox, duplicates, My kitchen)
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && e.target.id === 'neverin') { e.preventDefault(); A.nvadd(); } });
document.addEventListener('click', e => {
  const t = e.target.closest('[data-dsave],[data-dnope],[data-dopen],[data-dk],[data-dfind],[data-fav],[data-open],[data-go],[data-col],[data-act],[data-f],[data-ff],[data-hf],[data-rate],[data-tab],[data-fm],[data-fc],[data-rmtag],[data-tc],[data-sort],[data-tagq],[data-step],[data-jump],[data-swap],[data-lview],[data-csort],[data-rcat],[data-crpick],[data-tstart]');
  if (!t) return;
  const d = t.dataset;
  if (d.tstart) { const tm = tmStart(+d.tstart, d.tname, d.tsub, d.trid); if (tm) toast('Timer started: ' + tm.name + ' · ' + tmFmt(tm.dur)); return; }
  if (d.crpick) { if (CR) { CR.pick = d.crpick; crRedraw(); } return; }
  if (d.csort) { const r = cur(); r.sort = d.csort; refresh(); return; }
  if (d.rcat) { catToggle(d.rcat); return; }
  if (d.swap != null) { openSwap(+d.swap); return; }
  if (d.lview) { putSettings({listView:d.lview}); const r = cur(); r.lview = d.lview; r.focus = ''; redrawList(); return; }
  if (d.dsave) { e.preventDefault(); saveDiscovered(d.dsave); return; }
  if (d.dnope) { e.preventDefault(); hideDiscovered(d.dnope); return; }
  if (d.dopen) { openDiscover(d.dopen); return; }
  if (d.dk) { const r = cur(); r.key = d.dk; r.shown = 24; r.scroll = 0; if (d.dk.indexOf('c:') === 0) { const T = tasteStore(), k = 'cuisine:' + d.dk.slice(2).toLowerCase(); putSettings({taste:Object.assign({}, T, {w:Object.assign({}, T.w, {[k]:Math.min(6, (T.w[k] || 0) + 0.2)})})}); } show(false); return; }
  if (d.dfind) { go({name:'discover', key:'q:' + d.dfind}); return; }
  if (d.fav) { e.preventDefault(); toggleFav(d.fav); return; }
  if (d.open) { go({name:'recipe', id:d.open}); return; }
  if (d.tab) { if (cur().name === d.tab && (stack.length === 1 || d.tab === 'me' || d.tab === 'inbox')) { window.scrollTo({top:0, behavior:'smooth'}); return; } go({name:d.tab, tab:d.tab === 'cook' || d.tab === 'discover'}); return; }
  if (d.go) { go({name:d.go, focus:d.focus === '1'}); return; }
  if (d.col) { go({name:'col', id:d.col}); return; }
  if (d.hf) { S = SEARCH_DEFAULT(); const p = d.hf.split(':'); toggleF(p[0], p[1]); go({name:'search'}); return; }
  if (d.f) { const p = d.f.split(':'); toggleF(p[0], p[1]); renderResults(); return; }
  if (d.ff) { const p = d.ff.split(':'); toggleF(p[0], p[1]); drawFilters(); renderResults(); return; }
  if (d.sort) { S.sort = d.sort; closeSheet(); renderResults(); return; }
  if (d.rate) { rate(cur().id, +d.rate); return; }
  if (d.fm) { if (F.meal.has(d.fm)) F.meal.delete(d.fm); else F.meal.add(d.fm); renderFMeals(); renderPrev(); return; }
  if (d.fc) { if (F.cols.has(d.fc)) F.cols.delete(d.fc); else F.cols.add(d.fc); renderFCols(); return; }
  if (d.rmtag != null) { F.tags.splice(+d.rmtag, 1); renderTags(); return; }
  if (d.tc) { toggleRecipeCol(addToRid, d.tc); return; }
  if (d.tagq) { S = SEARCH_DEFAULT(); S.q = d.tagq; go({name:'search'}); return; }
  if (d.step != null) { const id = cur().id; const c = (CHECKS[id] = CHECKS[id] || {}); const k = 's' + d.step; c[k] = !c[k]; t.classList.toggle('done', c[k]); return; }
  if (d.jump) { const el = document.getElementById(d.jump), pn = el && $('.dbody.r2') && el.closest('.rpane'); if (pn) recipePane(pn.dataset.pane); else if (el) el.scrollIntoView({behavior:'smooth', block:'start'}); return; }
  if (d.act && A[d.act]) A[d.act](t, e);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('#modal').hidden) { e.preventDefault(); closeModal(false); } else if (!$('#sheet').hidden) { e.preventDefault(); closeSheet(); } return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('article[data-open],article[data-dopen]')) { e.preventDefault(); e.target.click(); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.matches('input[data-chk]')) { const id = cur().id; (CHECKS[id] = CHECKS[id] || {})[t.dataset.chk] = t.checked; }
  else if (t.matches('input[data-gearck]')) gearToggle(t.dataset.gearck, t.checked);
  else if (t.matches('input[data-prep]')) prepChanged(t);
  else if (t.matches('input[data-pvib]')) pvInboxFiles(t);
  else if (t.matches('input[data-gemauto]')) gemSet(t.checked ? 'auto' : 'ask');
  else if (t.matches('input[data-gemstock]')) gemStockSet(t.checked);
  else if (t.id === 'myname') { const v = t.value.trim().slice(0, 40); if (v !== (Store.settings.name || '')) { putSettings({name:v}); toast('Name saved'); } }
  else if (t.id === 'restore') { const f = t.files && t.files[0]; t.value = ''; if (f) restoreBackup(f); }
  else if (t.id === 'hfile') { const f = t.files && t.files[0]; t.value = ''; if (f) healthFile(f); }
});
document.addEventListener('error', e => {
  const t = e.target; if (!t || t.tagName !== 'IMG') return;
  // 3.2: a photo that won't load gives way to the food collection's picture, and that to the drawing
  if (t.hasAttribute('data-ph')) { const f = t.getAttribute('data-fb'); if (f) { t.removeAttribute('data-fb'); t.setAttribute('data-stock', ''); t.src = f; if (t.closest('.hero-media')) t.insertAdjacentHTML('afterend', STOCKB); } else { const b = t.parentNode && $('.stockb', t.parentNode); if (b) b.remove(); t.remove(); } return; }
  // recipe-site photos that won't load straight onto the phone go through the reader instead
  if (t.hasAttribute('data-dimg')) { if (!t.dataset.tried && canRead()) { t.dataset.tried = '1'; t.src = READER + '/api/image?url=' + encodeURIComponent(t.getAttribute('src')); } else t.remove(); }
}, true);

