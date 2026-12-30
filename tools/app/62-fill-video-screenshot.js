/* ---------- fill in from a video (Gemini, free tier; v2.3) ----------
   Vercel (api/video.js) holds Dave's Gemini key. It starts an upload and gives the phone a one-time upload address;
   the phone sends the video straight to Gemini (Vercel can't pass on pieces as big as Gemini wants). Gemini gets it
   ready, writes the recipe as JSON, and the video is deleted. A YouTube link goes straight to Gemini. Nothing is
   filled in until Dave taps Use it on the preview. */
const VAPI = READER + '/api/video';
const formHasPhoto = () => !!(F && (F.photoId || F.photoKey || F.photoData || (F.photoUrl && !/i\.ytimg\.com/.test(F.photoUrl))));
const vfYt = () => F && F.det && F.det.platform === 'youtube' && /^[\w-]{11}$/.test(F.det.ytId || '') ? F.det.ytId : '';
async function vPost(op, body, signal){
  const res = await fetch(VAPI + '?op=' + op, {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(body || {}), signal:signal});
  let j = null; try { j = await res.json(); } catch (e) { j = null; }
  if (!j) throw new Error('Gemini didn’t answer. Try again in a minute.');
  if (!j.ok) throw new Error(j.error || 'Something went wrong. Try again.');
  return j;
}
function renderVFRow(){
  const box = $('#f-vfrow'); if (!box || !F) return;
  const yt = vfYt();
  box.innerHTML = F.vf ? '' : yt
    ? '<button type="button" class="vfbtn" data-act="vf-yt">' + icon('play') + 'Fill in from this video</button><button type="button" class="linkbtn sm" data-act="vf-pick">or pick a saved video</button>'
    : '<button type="button" class="vfbtn" data-act="vf-pick">' + icon('play') + 'Fill in from a video</button>';
  // v2.4: screenshots of a caption (or a photo of a cookbook page), read by Gemini
  if (!F.vf) box.innerHTML += '<button type="button" class="vfbtn" data-act="vf-pickimg">' + icon('image') + 'Fill in from a screenshot</button><button type="button" class="vfbtn" data-act="f-pasteway">' + icon('copy') + 'Paste recipe text</button>' + (F.id ? '' : '<button type="button" class="vfbtn" data-act="f-frombook">' + icon('yums') + 'From a cookbook</button>');
}
function vfStart(src){
  if (!F) return;
  if (src.images) { picStart(src.images); return; }
  if (!canRead()) { toast('Fill in from a video works in the installed app.'); return; }
  if (navigator.onLine === false) { toast("You're offline. Connect and try again."); return; }
  if (src.file && src.file.size > 400 * 1024 * 1024) { toast('That video is over 400 MB. Try a shorter one.'); return; }
  if (src.file && src.file.type && !/^video\//.test(src.file.type)) { toast("That file isn't a video."); return; }
  vfCancel();
  F.vf = {f:F, src:src.file ? 'file' : 'youtube', file:src.file || null, yt:src.youtube || '', stage:src.file ? 'upload' : 'write', pct:0, name:'', ctrl:new AbortController(), tries:0};
  renderVF(); renderVFRow();
  vfRun(F.vf);
}
function vfCancel(){
  const j = F && F.vf; if (!j) return;
  j.dead = true;
  try { j.ctrl.abort(); } catch (e) {}
  try { if (j.xhr) j.xhr.abort(); } catch (e) {}
  if (j.name) vPost('drop', {name:j.name}).catch(() => {});
  j.name = '';
  F.vf = null;
}
async function vfRun(job){
  const live = () => !job.dead && F === job.f && F.vf === job;
  try {
    if (job.images) {
      // shrink and slice on the phone, so the pictures fit in one request to Vercel (4.5 MB at most)
      const pics = await prepPics(job.images);
      if (!live()) return;
      job.sent = pics;
      job.stage = 'write'; renderVF();
      const base0 = F.id ? Store.recipes.get(F.id) : null;
      const j0 = await vPost('image', {images:pics, title:($('#f-title') || {}).value || '', caption:(F.imp && F.imp.caption) || (base0 && base0.caption) || ''}, job.ctrl.signal);
      if (!live()) return;
      job.res = j0.recipe; job.stage = j0.recipe && j0.recipe.isRecipe ? 'done' : 'none';
      // v2.5.1: a picture just for the photo, or food with no recipe while the form already has one -> only the photo
      if (job.photoOnly || (job.stage === 'none' && !fNothingToReplace() && j0.recipe && j0.recipe.photo && !formHasPhoto())) {
        const ok = await addDishPhoto(job, j0.recipe).catch(() => false);
        if (ok || job.photoOnly) { dishPhotoDone(job, ok); return; }
      }
      // v2.4.1: nothing to replace (Ingredients and Directions empty) -> fill in right away, with Undo; else the preview asks first
      if (job.stage === 'done' && fNothingToReplace()) { vfUse(true); return; }
      renderVF();
      return;
    }
    let dur = 0;
    if (job.file) {
      // how long it is (long videos use Gemini's lighter setting), and a picture from it for a recipe with no photo yet
      const meta = await videoMeta(job.file, !formHasPhoto());
      dur = meta.dur || 0; job.frame = meta.frame || null;
      if (!live()) return;
      let file = null;
      while (!file) {
        const s = await vPost('start', {size:job.file.size, type:job.file.type || 'video/mp4'}, job.ctrl.signal);
        if (!live()) return;
        try { file = await vfSend(s.up, job); }
        catch (e) { if (job.dead || ++job.tries > 1) throw e; job.pct = 0; renderVF(); await sleep(1500); if (!live()) return; } // one fresh try after a dropped upload
      }
      job.name = file.name; job.stage = 'wait'; renderVF();
      let st = file.state || 'PROCESSING';
      const t0 = Date.now();
      while (st !== 'ACTIVE') {
        if (st === 'FAILED') throw new Error('Gemini couldn’t open that video. Try a different file.');
        if (Date.now() - t0 > 180000) throw new Error('Gemini is taking too long to get the video ready. Try again.');
        await sleep(2500);
        if (!live()) return;
        st = (await vPost('state', {name:job.name}, job.ctrl.signal)).state;
      }
    }
    job.stage = 'write'; renderVF();
    const base = F.id ? Store.recipes.get(F.id) : null;
    const body = {dur:Math.round(dur), title:($('#f-title') || {}).value || '', caption:(F.imp && F.imp.caption) || (base && base.caption) || ''};
    if (job.yt) body.youtube = job.yt; else body.name = job.name;
    const j = await vPost('make', body, job.ctrl.signal);
    job.name = ''; // the server deleted it
    if (!live()) return;
    job.res = j.recipe; job.stage = j.recipe && j.recipe.isRecipe ? 'done' : 'none';
    renderVF();
  } catch (e) {
    if (job.dead || (e && e.name === 'AbortError')) return;
    if (job.name) { vPost('drop', {name:job.name}).catch(() => {}); job.name = ''; }
    if (!live()) return;
    job.stage = 'error';
    job.msg = e instanceof TypeError ? "Couldn't reach Gemini. Check your connection and try again." : (e.message || 'Something went wrong. Try again.');
    renderVF();
  }
}
// the phone sends the whole video to Gemini's one-time upload address (an XMLHttpRequest, so there's a progress bar)
function vfSend(url, job){
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest(); job.xhr = x;
    x.open('POST', url);
    x.setRequestHeader('X-Goog-Upload-Command', 'upload, finalize');
    x.setRequestHeader('X-Goog-Upload-Offset', '0');
    let last = 0;
    x.upload.onprogress = e => { if (e.lengthComputable && !job.dead) { job.pct = e.loaded / e.total; const t = Date.now(); if (t - last > 250 || job.pct >= 1) { last = t; renderVF(); } } };
    x.onload = () => {
      let j = null; try { j = JSON.parse(x.responseText); } catch (e) { j = null; }
      const f = j && (j.file || j);
      if (x.status >= 200 && x.status < 300 && f && /^files\//.test(f.name || '')) resolve(f);
      else reject(new Error('The video didn’t finish sending. Try again.'));
    };
    x.onerror = () => reject(new Error("The video didn't send. Check your connection and try again."));
    x.onabort = () => reject(Object.assign(new Error('Stopped'), {name:'AbortError'}));
    x.send(job.file);
  });
}
/* fill in from a screenshot (v2.4): pictures go to Gemini through Vercel (api/video.js, op=image) */
function picStart(files){
  if (!canRead()) { toast('Fill in from a screenshot works in the installed app.'); return; }
  if (navigator.onLine === false) { toast("You're offline. Connect and try again."); return; }
  const imgs = files.filter(f => f && (/^image\//.test(f.type || '') || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name || '')));
  if (!imgs.length) { toast("That isn't a picture."); return; }
  vfCancel();
  // "Add a photo" on the filled card opened the picker: this picture is only for the photo
  const photoOnly = !!(F.photoNext && Date.now() - F.photoNext < 5 * 60 * 1000); F.photoNext = 0;
  F.vf = {f:F, src:'image', images:imgs, stage:'shrink', pct:0, name:'', ctrl:new AbortController(), tries:0, photoOnly};
  renderVF(); renderDet();
  clipTry(true);
  vfRun(F.vf);
}
const PIC_W = 1080, PIC_SLICE = 2200, PIC_OVER = 120, PIC_MAX = 8, PIC_BUDGET = 3.0 * 1024 * 1024;
const blobB64 = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).replace(/^data:[^,]*,/, '')); r.onerror = () => rej(new Error("Couldn't read that picture.")); r.readAsDataURL(b); });
const canvasJpeg = (c, q) => new Promise(res => c.toBlob(b => res(b), 'image/jpeg', q));
async function openPic(file){
  try { return await createImageBitmap(file); } catch (e) {}
  // some phones' formats (HEIC) Chrome can't open: an <img> sometimes can
  return await new Promise(res => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { res(im); setTimeout(() => URL.revokeObjectURL(u), 1000); }; im.onerror = () => { URL.revokeObjectURL(u); res(null); }; im.src = u; });
}
// each picture at most 1080 wide; a tall one (a scrolling screenshot) is cut into overlapping pieces so the words stay
// big enough to read; everything as JPEG, made smaller if the whole set is over budget
async function prepPics(files){
  const pieces = [];
  for (const f of files) {
    const im = await openPic(f);
    if (!im) {
      if (f.size <= 1.5 * 1024 * 1024 && /^image\/(jpeg|png|webp|heic|heif)$/.test(f.type || '')) { pieces.push({raw:f}); continue; }
      throw new Error("Couldn't open that picture. Try a screenshot instead.");
    }
    const w = im.width || im.naturalWidth, h = im.height || im.naturalHeight;
    if (!w || !h) throw new Error("Couldn't open that picture. Try a screenshot instead.");
    const k = Math.min(1, PIC_W / w), W = Math.round(w * k), H = Math.round(h * k);
    const step = PIC_SLICE - PIC_OVER, n = H <= PIC_SLICE + 400 ? 1 : Math.ceil((H - PIC_OVER) / step);
    for (let i = 0; i < n; i++) {
      const y = n === 1 ? 0 : Math.min(i * step, H - PIC_SLICE), sh = n === 1 ? H : PIC_SLICE;
      const c = document.createElement('canvas'); c.width = W; c.height = sh;
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, sh);
      g.drawImage(im, 0, y / k, w, sh / k, 0, 0, W, sh);
      pieces.push({canvas:c});
    }
    try { im.close && im.close(); } catch (e) {}
  }
  if (pieces.length > PIC_MAX) throw new Error('That’s too much to read at once. Send up to 4 screenshots, or a shorter one.');
  for (const q of [0.8, 0.62, 0.45]) {
    const out = [];
    let total = 0;
    for (const p of pieces) {
      if (p.raw) { out.push({data:await blobB64(p.raw), type:p.raw.type}); total += p.raw.size; continue; }
      const b = await canvasJpeg(p.canvas, q);
      if (!b) throw new Error("Couldn't get that picture ready. Try again.");
      out.push({data:await blobB64(b), type:'image/jpeg'}); total += b.size;
    }
    if (total <= PIC_BUDGET) return out;
  }
  throw new Error('Those pictures are too big to send together. Try fewer at a time.');
}
// pictures shared to YumYum (Share > YumYum from a screenshot or the gallery): the service worker kept them
async function vfSharedPics(n){
  const fs = [];
  if (!PREVIEW) try { // a preview takes no shares (0.5a)
    const c = await caches.open('share-in');
    for (let i = 0; i < n; i++) {
      const key = new URL('./shared-image-' + i, location.href).href;
      const res = await c.match(key);
      if (!res) continue;
      const b = await res.blob();
      fs.push(new File([b], decodeURIComponent(res.headers.get('x-name') || 'picture.jpg'), {type:b.type || res.headers.get('content-type') || 'image/jpeg'}));
      await c.delete(key);
    }
  } catch (e) {}
  if (!F) return;
  if (!fs.length) { toast("Couldn't open the shared picture. Tap Fill in from a screenshot and pick it."); return; }
  if (gemAuto()) vfStart({images:fs}); else vfAsk({images:fs});
}
// a shared screenshot or video in the form, waiting for a tap before Gemini reads it (Gemini first-use choice)
function vfAsk(job){ if (!F) return; F.vf = {f:F, stage:'ask', src:job.file ? 'file' : 'image', images:job.images || [], file:job.file || null}; renderVF(); renderVFRow(); }
function vfAskGo(always){ if (!F || !F.vf || F.vf.stage !== 'ask') return; const j = F.vf; if (always) { gemSetQuiet('auto'); setTimeout(() => { try { inboxPump(); } catch (e) {} }, 0); } F.vf = null; vfStart(j.src === 'file' ? {file:j.file} : {images:j.images}); }
// length in seconds, and (when asked) a picture from about 40% in, for the recipe photo
function videoMeta(file, wantFrame){
  return new Promise(resolve => {
    const v = document.createElement('video'), u = URL.createObjectURL(file);
    let done = false;
    const fin = o => { if (done) return; done = true; clearTimeout(t); try { v.removeAttribute('src'); v.load(); } catch (e) {} URL.revokeObjectURL(u); resolve(o); };
    const t = setTimeout(() => fin({dur:isFinite(v.duration) ? v.duration : 0}), 8000);
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.onloadedmetadata = () => { const d = isFinite(v.duration) ? v.duration : 0; if (!wantFrame || !d) { fin({dur:d}); return; } v.currentTime = Math.min(d * 0.4, Math.max(0.5, d - 0.5)); };
    v.onseeked = () => {
      try {
        const w = v.videoWidth, h = v.videoHeight; if (!w || !h) { fin({dur:v.duration}); return; }
        const k = Math.min(1, 1400 / Math.max(w, h)), c = document.createElement('canvas');
        c.width = Math.round(w * k); c.height = Math.round(h * k);
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        c.toBlob(b => fin({dur:v.duration, frame:b}), 'image/jpeg', 0.85);
      } catch (e) { fin({dur:v.duration}); }
    };
    v.onerror = () => fin({dur:0});
    v.src = u;
  });
}
function renderVF(){
  const box = $('#f-vf'); if (!box || !F) return;
  const j = F.vf;
  if (!j) { box.innerHTML = F.filled ? filledHTML(F.filled) : ''; return; }
  const cancel ='<button type="button" class="linkbtn sm" data-act="vf-cancel">Cancel</button>';
  if (j.stage === 'upload') { const p = Math.round(j.pct * 100); box.innerHTML = '<div class="vfcard"><div class="vf-h"><span class="spin sm"></span><b>Sending the video to Gemini</b><span class="vf-pct">' + p + '%</span></div><div class="vfbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p + '"><i style="width:' + p + '%"></i></div><div class="vf-row">' + (j.tries ? '<span class="vf-fine">Trying again…</span>' : '<span class="vf-fine">Keep YumYum open until it’s done.</span>') + cancel + '</div></div>'; return; }
  const pic = j.src === 'image', many = pic && j.images.length > 1;
  if (j.stage === 'ask') { box.innerHTML = '<div class="vfcard"><div class="vf-h">' + icon(pic ? 'image' : 'play') + '<b>' + (pic ? (many ? 'Read these pictures' : 'Read this screenshot') : 'Read this video') + ' with Gemini?</b></div><p class="vf-fine">' + esc(GEM_WHY) + '</p><div class="opt-b"><button type="button" class="btn primary sm" data-act="vf-askgo">Read it with Gemini</button>' + (gemChoice() ? '' : '<button type="button" class="btn ghost sm" data-act="vf-askalways">Always read shared ones</button>') + cancel + '</div></div>'; return; }
  if (j.stage === 'shrink') { box.innerHTML = '<div class="vfcard"><div class="vf-h"><span class="spin sm"></span><b>Getting the ' + (many ? 'pictures' : 'picture') + ' ready</b></div><div class="vf-row"><span class="vf-fine">A second or two.</span>' + cancel + '</div></div>'; return; }
  if (j.stage === 'wait' || j.stage === 'write') { box.innerHTML = '<div class="vfcard"><div class="vf-h"><span class="spin sm"></span><b>' + (j.stage === 'wait' ? 'Gemini is getting the video ready' : j.photoOnly ? 'Gemini is finding the dish' : pic ? 'Gemini is reading the ' + (many ? 'pictures' : 'picture') : 'Gemini is watching it and writing the recipe') + '</b></div><div class="vf-row"><span class="vf-fine">' + (j.stage === 'wait' ? 'A few seconds.' : pic ? 'Usually 10 to 20 seconds.' : 'Usually under a minute.') + '</span>' + cancel + '</div></div>'; return; }
  if (j.stage === 'error') { box.innerHTML = '<div class="vfcard bad"><div class="vf-h">' + icon('x') + '<b>' + esc(j.msg) + '</b></div><div class="opt-b"><button type="button" class="btn primary sm" data-act="vf-retry">Try again</button><button type="button" class="btn ghost sm" data-act="vf-close">Close</button></div></div>'; return; }
  if (j.stage === 'none') { box.innerHTML = '<div class="vfcard"><div class="vf-h"><b>' + (pic ? 'Gemini didn’t find a recipe in ' + (many ? 'these pictures' : 'that picture') + '.' : 'Gemini didn’t find a recipe in this video.') + '</b></div>' + (pic ? '<p class="vf-fine">On a reel, tap “more” on the caption first so the whole recipe is on screen.</p>' : '') + '<div class="opt-b"><button type="button" class="btn ghost sm" data-act="' + (pic ? 'vf-pickimg' : 'vf-pick') + '">' + (pic ? 'Pick other pictures' : 'Pick another video') + '</button><button type="button" class="btn ghost sm" data-act="vf-close">Close</button></div></div>'; return; }
  const r = j.res;
  const ni = countItems(r.ingredients), ns = countItems(r.steps);
  const facts = [ni ? plural(ni, 'ingredient') : '', ns ? plural(ns, 'step') : '', r.notes.length ? plural(r.notes.length, 'tip') : '', r.equipment.length ? 'cookware' : '', r.totalTime ? r.totalTime + ' min' : '', r.servings ? 'serves ' + r.servings : ''].filter(Boolean);
  const showI = r.ingredients.filter(x => !isHead(x)).slice(0, 4), showS = r.steps.filter(x => !isHead(x)).slice(0, 2);
  const hasIng = $('#f-ing').value.trim(), hasSteps = $('#f-steps').value.trim();
  const repl = [hasIng && ni ? 'Ingredients' : '', hasSteps && ns ? 'Directions' : ''].filter(Boolean);
  box.innerHTML = '<div class="vfcard ok"><div class="vf-h">' + icon('check') + '<b>' + (pic ? 'Gemini read the recipe' : 'Gemini wrote the recipe') + '</b></div>'
    + (r.title ? '<p class="vf-title">' + esc(r.title) + '</p>' : '')
    + '<p class="vf-fine">' + esc(facts.join(' · ')) + (pic && r.language ? ' · Translated from ' + esc(r.language) + ', amounts and units kept as written' : '') + '</p>'
    + (showI.length ? '<ul class="vf-list">' + showI.map(x => '<li>' + esc(x) + '</li>').join('') + (ni > showI.length ? '<li class="vf-more">and ' + (ni - showI.length) + ' more</li>' : '') + '</ul>' : '')
    + (showS.length ? '<ol class="vf-list">' + showS.map(x => '<li>' + esc(x) + '</li>').join('') + (ns > showS.length ? '<li class="vf-more">and ' + plural(ns - showS.length, 'more step') + '</li>' : '') + '</ol>' : '')
    + (r.guesses.length ? '<p class="vf-guess"><b>It guessed:</b> ' + esc(r.guesses.slice(0, 3).join('; ')) + '</p>' : '')
    + (repl.length ? '<p class="vf-warn">This replaces what’s in ' + esc(joinList(repl)) + ' now.</p>' : '')
    + (j.frame && !formHasPhoto() ? '<p class="vf-fine">Adds a picture from the video as the photo.</p>' : '')
    + (pic && !$('#f-url').value.trim() ? '<p class="vf-fine">Tip: paste the post’s link in the Link box too (in the app: Share, then Copy link), so you can open the video from the recipe.</p>' : '')
    + '<div class="opt-b"><button type="button" class="btn primary sm" data-act="vf-use">Use it</button>' + (pic && r.photo && !formHasPhoto() && (hasIng || hasSteps) ? '<button type="button" class="btn ghost sm" data-act="vf-photo">' + icon('image') + 'Just add the photo</button>' : '') + '<button type="button" class="btn ghost sm" data-act="vf-close">Not now</button></div>'
    + '<p class="vf-fine">' + (pic ? 'Read by Gemini from your ' + (many ? 'pictures' : 'picture') : 'Written by Gemini from the video') + '. Check the amounts before you cook.</p></div>';
}
