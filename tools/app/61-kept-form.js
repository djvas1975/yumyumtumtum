/* ---------- v2.4.1: keep an unsaved Save/Edit form when Dave leaves YumYum (Instagram, the gallery, Share > YumYum) ----------
   Android can close a web app in the background, and Share > YumYum reloads it, so the form is kept in localStorage when
   YumYum goes to the background and put back when it opens again (within 3 hours). Closing or saving the form drops it. */
const DRAFT_KEY = 'yyt-draft-v1', DRAFT_MS = 3 * 3600e3;
function draftSave(){
  try {
    if (!F || F.saved || F.closed || !$('#edform')) return;
    const v = {};
    FSNAP.concat(['#f-url', '#f-notes']).forEach(s => { const el = $(s); v[s] = el ? el.value : ''; });
    if (!Object.values(v).some(x => String(x).trim()) && !F.photoKey && !F.tags.length) return;
    let imp = null; try { if (F.readState === 'done' && F.imp && JSON.stringify(F.imp).length < 60000) imp = F.imp; } catch (e) {}
    const read = F.readState === 'failed' ? {lastReadUrl:F.lastReadUrl, readState:'failed', readMsg:F.readMsg, readHint:F.readHint, readCopy:F.readCopy}
      : imp ? {lastReadUrl:F.lastReadUrl, readState:'done', imp:imp} : {};
    localStorage.setItem(DRAFT_KEY, JSON.stringify(Object.assign({at:Date.now(), id:F.id, v:v, titleAuto:F.titleAuto, fromShare:F.fromShare,
      meal:Array.from(F.meal), tags:F.tags.slice(), cols:Array.from(F.cols), photoKey:F.photoKey || null, photoUrl:F.photoUrl || null,
      uploadedLocal:F.uploadedLocal.slice(), ai:F.ai || null, filled:F.filled || null, igAt:F.igAt || 0, book:F.book ? Object.assign({}, F.book, {pics:null}) : null, clip:F.clip || null, noPic:!!F.noPic}, read)));
  } catch (e) {}
}
function draftClear(){ try { localStorage.removeItem(DRAFT_KEY); } catch (e) {} }
function draftLoad(){
  let d = null; try { d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch (e) { d = null; }
  if (!d || !d.v || Date.now() - (d.at || 0) > DRAFT_MS) { draftClear(); return null; }
  return d;
}
// on opening: put back a kept form. A screenshot or video shared to YumYum goes into it only when it's waiting for one
// (a link with no recipe yet, or Open in Instagram was tapped); otherwise, or with a different shared link, it starts fresh.
function resumeDraft(pre){
  const d = draftLoad(); if (!d) return false;
  const link = pre && [pre.url, pre.text, pre.title].filter(Boolean).join(' ').match(/https?:\/\/[^\s]+/i);
  const waiting = !!((d.igAt || (d.v['#f-url'] || '').trim()) && !(d.v['#f-ing'] || '').trim() && !(d.v['#f-steps'] || '').trim());
  const r = d.id ? Store.recipes.get(d.id) : null;
  if ((link && normUrl(link[0]) !== normUrl(d.v['#f-url'] || '')) || (pre && (pre.image || pre.video) && !waiting) || (d.id && !r)) { draftClear(); return false; }
  openEditor(r, {resume:true});
  Object.entries(d.v).forEach(([s, val]) => { const el = $(s); if (el) el.value = val || ''; });
  Object.assign(F, {titleAuto:!!d.titleAuto, fromShare:!!d.fromShare, meal:new Set(d.meal || []), tags:d.tags || [], cols:new Set(d.cols || []),
    ai:d.ai || null, filled:d.filled || null, igAt:d.igAt || 0, igBack:!!d.igAt, uploadedLocal:d.uploadedLocal || [], clip:d.clip || null, book:d.book || null, noPic:!!d.noPic});
  if (F.book) bookFormCard();
  F.url = (d.v['#f-url'] || '').trim(); F.det = F.url ? detect(F.url) : null;
  if (d.photoKey) { F.photoKey = d.photoKey; if (IDB.db) IDB.get('photos', d.photoKey).then(b => { if (b && F && F.photoKey === d.photoKey) { const u = URL.createObjectURL(b); PHOTO_URLS.set(d.photoKey, u); F.preview = u; renderPrev(); } }).catch(() => {}); }
  else if (d.photoUrl) F.photoUrl = d.photoUrl;
  if (d.lastReadUrl) Object.assign(F, {lastReadUrl:d.lastReadUrl, readState:d.readState, readMsg:d.readMsg || '', readHint:d.readHint || '', readCopy:!!d.readCopy, imp:d.imp || null});
  renderDet(); renderPrev(); renderFMeals(); renderTags(); renderFCols(); renderVF();
  if (!d.lastReadUrl) scheduleRead();
  if (pre && pre.video) vfShared();
  else if (pre && pre.image) vfSharedPics(pre.image);
  toast('Picked up where you left off.');
  return true;
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { draftSave(); return; }
  // back from Instagram: the card asks for the screenshot
  if (F && F.igAt && !F.igBack && Date.now() - F.igAt < 30 * 60e3 && !F.vf) {
    F.igBack = true; renderDet();
    setTimeout(() => { const c = $('#f-igr'); if (c) c.scrollIntoView({block:'center', behavior:'smooth'}); }, 200);
  }
});
window.addEventListener('pagehide', draftSave);

// 3.1.1: the phone's Back is easy to press by accident, so with something unsaved in the form it asks first (Discard or Keep
// editing; Back again or a tap outside keeps editing). With nothing to lose the form just closes. Its X closes it as before.
const formSig = () => JSON.stringify([$$('#edform input:not([type=file]),#edform textarea').map(e => e.value), Array.from(F.meal), F.tags, Array.from(F.cols), F.photoId, F.photoKey, F.photoUrl]);
function formAsk(){
  if (!F || F.saved || sheetClose !== editorCleanup || !$('#edform')) return false;
  const a = document.activeElement; if (a && a.blur) a.blur(); // a tag still being typed counts
  const f = F, vf = f.vf && !/^(?:none|error)$/.test(f.vf.stage); // a picture or video being read counts too
  if (formSig() === f.was && !vf) return false;
  if (f.inboxId && !f.touch) return false; // YumYum filled it from the Inbox, and it's still there
  confirmBox({title:f.id || f.inboxId ? 'Discard your changes?' : 'Discard this recipe?', msg:f.inboxId ? "They aren't saved yet. The recipe itself stays in your Inbox." : f.id ? "They aren't saved yet." : "It isn't saved yet.", ok:'Discard', no:'Keep editing'})
    .then(yes => { if (yes && F === f && sheetClose === editorCleanup) closeSheet(); });
  return true;
}

// on the recipe page of a recipe Gemini wrote from a video
const aiNoteHTML = r => r.aiFill ? '<div class="fromnote ai">' + icon(r.aiFill.src === 'image' ? 'image' : 'play') + '<span>' + (r.aiFill.src === 'image' ? 'Gemini read this from a screenshot or photo' + (r.aiFill.lang ? ' and translated it from ' + esc(r.aiFill.lang) : '') + '.' : 'Gemini wrote this from the video.') + ' Check the amounts before you cook.'
  + ((r.aiFill.guesses || []).length ? ' It guessed: ' + esc(r.aiFill.guesses.slice(0, 3).join('; ').replace(/\.$/, '')) + '.' : '') + '</span></div>' : '';
