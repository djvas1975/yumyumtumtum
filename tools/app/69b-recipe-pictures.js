/* ---------- recipe pictures (3.2): the picture that goes with a book's recipe, pictures for Yums that have none, and the food collection ---------- */
// In this order: a picture the person added, the book's own picture, the link's own picture, then one from YumYum's food
// collection. The first three are real photos, kept and synced like any photo. The last is only shown: nothing is saved
// on the recipe, so sync, backups and older versions never see it. A photo that's there is never replaced by any of this.
const PIC_LONG = 2000, PIC_Q = 0.86; // a book's picture is kept big enough to print about 6.5 inches wide
const jpegOf = (c, q) => new Promise(r => c.toBlob(r, 'image/jpeg', q || PIC_Q));
const picsDrop = p => { if (p) p.list.forEach(x => { if (x.u) URL.revokeObjectURL(x.u); x.u = ''; }); };
const canCrop = b => !!(b && b.crop);

/* ---------- finding them ---------- */
// one page: its words with their places, and its pictures. A page that is itself a picture (a scan) is looked at for photos.
// typed: the recipe's own page has real words in it, so this isn't a scanned book, and a page that is only a picture is a photo
async function pagePics(b, p, items, typed){
  const z = await b.size(p), it = items || (b.items ? await b.items(p) : []), text = YPic.lines(it); let pics = b.boxes ? await b.boxes(p) : [], photo = false; const full = pics.find(x => x.full), words = text.reduce((n, l) => n + l.t.split(' ').length, 0);
  if (full && typed && words < 40) photo = true;
  else if (full || !b.boxes) {
    const cv = await pageCanvas(b, p, 420), k = cv.width / z.w, px = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, whole = words < 40 && YPic.fullPhoto(px, cv.width, cv.height), a = whole ? [] : YPic.areas(px, cv.width, cv.height, text.map(l => ({x:l.x * k, y:l.y * k, w:l.w * k, h:l.h * k})));
    a.forEach(x => { const o = {x:x.x / k, y:x.y / k, w:x.w / k, h:x.h / k, a:x.a, d:full ? full.d : 1, scan:true}; if (!pics.some(q => !q.full && q.x < o.x + o.w * 0.5 && q.x + q.w > o.x + o.w * 0.5 && q.y < o.y + o.h * 0.5 && q.y + q.h > o.y + o.h * 0.5)) pics.push(o); });
    photo = whole;
  }
  const frames = pics.frames || []; pics = pics.filter(x => x.full || !YPic.under(x, text)); const big = pics.filter(x => !x.full)[0]; if (!photo && big && big.a > 0.45 && words < 40) photo = true;
  return {p:p, W:z.w, H:z.h, text:text, pics:pics, frames:frames, photo:photo, typed:text.length > 5 && !full, full:full && photo ? full : !big && photo ? {x:0, y:0, w:z.w, h:z.h, d:1, a:1} : null, n:YPic.edgeNum(text, z.h), all:text.map(l => l.t).join(' ')};
}
// the same picture at the same height on a page nearby is the chapter's ornament, not a photo of this dish
async function ornament(b, x, page){
  const look = async (p, q) => { const c = await b.crop(p, q, 24, 24 / Math.max(q.w, q.h)); return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; }, near = (a, c) => Math.abs(a.w - c.w) < 3 && Math.abs(a.h - c.h) < 3 && Math.abs(a.y - c.y) < 4; let me = null;
  for (const d of [1, -1, 2, -2, 3, -3]) { const g = await page(x.p + d), t = g && g.pics.find(q => !q.full && near(q, x.box)); if (!t) continue; if (!me) me = await look(x.p, x.box); const o = await look(x.p + d, t); let s = 0; const n = Math.min(me.length, o.length); for (let i = 0; i < n; i++) s += Math.abs(me[i] - o[i]); if (s / n < 9) return true; }
  return false;
}
// c: what Convert read ({R:{b}, s, e, found, oi}); i: the recipe picked. {list: [{p, box, d} or {s, src}], pick, sure}
async function bookPics(c, i){
  const b = c.R.b, r = c.found[i], out = []; let pick = null, sure = false;
  if (canCrop(b)) {
    const G = new Map(); let typed = false; const page = async p => { if (p < 0 || p >= b.n) return null; if (!G.has(p)) { let g = null; try { g = await pagePics(b, p, c.oi && c.oi.get(p), typed); } catch (e) {} G.set(p, g); } return G.get(p); };
    const pages = []; for (let p = c.s; p <= Math.min(c.e, c.s + 11); p++) { const g = await page(p); if (!g) continue; const own = YPic.owners(g.text.map(l => l.t), c.found); pages.push({g:g, mine:own.some(o => o.r === i), many:new Set(own.filter(o => o.r >= 0).map(o => o.r)).size}); }
    const here = pages.filter(x => x.mine), use = here.length ? here : pages; typed = use.length > 0 && use.every(x => x.g.typed);
    for (const x of use) if (b.boxes) { const keep = []; for (const q of x.g.pics) if (q.full || q.a > 0.3 || !await ornament(b, {p:x.g.p, box:q}, page)) keep.push(q); x.g.pics = keep; }
    use.forEach(x => { const m = YPic.match(x.g.pics, x.g.text, c.found, x.g.W, x.g.H, x.g.frames)[i]; x.g.pics.forEach((q, k) => { if (!q.full) out.push({p:x.g.p, box:q, d:q.d, a:q.a, near:m.pick === k, sure:m.pick === k && m.sure && !!here.length}); }); });
    pick = out.filter(x => x.sure).sort((x, y) => y.a - x.a)[0] || null; sure = !!pick;
    if (pick) { const g = G.get(pick.p), d = YPic.bleed(pick.box, g.W, g.H), o = d && await page(pick.p + (d === 'after' ? 1 : -1)); if (o && o.photo) { const q = o.pics.filter(x => !x.full)[0] || o.full; if (q) { pick = {p:o.p, box:q, d:q.d, a:q.a, near:true}; out.push(pick); } } } // the rest of that photo is on the page next to it
    if (!pick && use.length) { // a photo on a page of its own, next to the recipe
      const a = use[0].g, z = use[use.length - 1].g, B = await page(a.p - 1), A = await page(z.p + 1), own = use.map(x => x.g.all).join(' '), lone = use[0].many < 2, whole = g => g.pics.filter(x => !x.full)[0] || g.full, take = (g, near) => { const q = whole(g), x = {p:g.p, box:q, d:q.d, a:q.a, near:near}; out.push(x); return x; };
      const isPhoto = g => !!g && g.photo && !!whole(g) && !g.text.some(l => /^(?:ingredients|directions|method)\b/i.test(l.t)), cap = g => YPic.caption(g.all, r.title, lone ? own : ''), side = g => isPhoto(g) ? {photo:cap(g) !== 'no', names:cap(g) === 'yes'} : null, num = a.n ? YPic.printed(a.n, [B, A, await page(a.p - 2), await page(a.p + 2)].filter(Boolean).map(g => ({n:g.n, d:g.p - a.p}))) : 0;
      const f = a.W > a.H * 1.15 ? null : YPic.facing({before:side(B), after:side(A), num:num, long:z.p > a.p, several:!lone});
      [B, A].forEach((g, k) => { const q = side(g); if (!q || !q.photo) return; const x = take(g, !!f && f.side === (k ? 'after' : 'before')); if (x.near && f.sure) { pick = x; sure = true; } });
      if (!pick) for (const d of [-2, 2]) { const g = await page(d < 0 ? a.p + d : z.p + d); if (isPhoto(g) && cap(g) === 'yes') { pick = take(g, true); sure = true; break; } } // one page further, when its words name the dish
    }
  } else if (b.mode === 'flow' || b.html) {
    const T = []; let n = 0; for (let s = Math.max(0, c.s); s <= Math.min(c.e, c.s + 11, b.n - 1); s++) n = await flowTokens(b, s, T, out, n, c.s === c.e ? '' : 's' + s);
    await flowSizes(T, out); const ok = new Set(out.map((x, k) => x.bad ? -1 : k)), m = YPic.inOrder(T.filter(t => t.pic == null || ok.has(t.pic)), c.found)[i];
    if (m.pick >= 0) { pick = out[m.pick]; pick.near = true; sure = m.sure; } const at = T.findIndex(t => t.pic != null && out[t.pic] === pick);
    out.forEach((x, k) => { x.far = at < 0 ? 0 : Math.abs(T.findIndex(t => t.pic === k) - at); });
    if (c.s === c.e && !out.some(x => !x.bad)) { // a picture on a page of its own, next to the recipe
      const own = T.map(t => t.s || '').join(' '), lone = c.found.length === 1, by = {};
      for (const side of ['before', 'after']) { const s = c.s + (side === 'before' ? -1 : 1); if (s < 0 || s >= b.n) continue; const t2 = [], o2 = []; try { await flowTokens(b, s, t2, o2, 0, ''); await flowSizes(t2, o2); } catch (e) { continue; } const g = o2.filter(x => !x.bad), w = t2.map(t => t.s || '').join(' ').trim(), alt = t2.map(t => t.alt || '').join(' '); if (g.length !== 1 || w.length > 240) continue; const say = YPic.caption(alt, r.title) === 'yes' ? 'yes' : YPic.caption(w, r.title, lone ? own : ''); // a description like "missing image file" says nothing against it
        if (say === 'no') continue; out.push(g[0]); by[side] = g[0]; if (!sure && say === 'yes') { pick = g[0]; sure = true; } }
      if (!sure && lone && (by.before || by.after)) { const h = await bookHabit(b, c.s); if (h && by[h]) { pick = by[h]; sure = true; } }
    }
  }
  const list = out.filter(x => !x.bad).sort((x, y) => (y === pick) - (x === pick) || !!y.near - !!x.near || (x.far || 0) - (y.far || 0) || (y.a || 0) - (x.a || 0)).slice(0, 6), keep = [];
  for (const x of list) { try { if (await picThumb(b, x)) keep.push(x); } catch (e) {} }
  const k = keep.indexOf(pick); return {list:keep, pick:sure ? k : -1, sure:sure && k >= 0};
}
// where this e-book puts its photo pages, from the 120 parts around this one (looked at once per book)
async function bookHabit(b, s){
  if (b.habit != null) return b.habit; const K = []; for (let i = Math.max(0, s - 60); i < Math.min(b.n, s + 60); i++) { let k = ''; try { const d = htmlBody((await b.page(i)).html), t = blockText(d), n = d.querySelectorAll('img[src^="blob:"]').length; k = n === 1 && t.length < 240 ? 'P' : !n && YBook.recipes(t, {flow:true}).length ? 'R' : ''; } catch (e) {} K.push(k); }
  return b.habit = YPic.habit(K);
}
// the small copy shown in the form. A plain or faded block isn't a photo and is left out
async function picThumb(b, x){
  let c; if (x.src) { const im = await loadImg(x.src), k = Math.min(1, 360 / Math.max(im.naturalWidth, im.naturalHeight)); c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); }
  else c = await b.crop(x.p, x.box, 360, x.d);
  if (YPic.flat(c.getContext('2d').getImageData(0, 0, c.width, c.height).data, c.width)) return false; x.u = URL.createObjectURL(await jpegOf(c, 0.8)); return true;
}
// an e-book's page in reading order: its words and its pictures, each with the boxes it sits in
async function flowTokens(b, s, T, out, n, root){
  const d = document.implementation.createHTMLDocument('').body; d.innerHTML = b.html ? await b.html(s) : (await b.page(s)).html; const ids = new Map(), id = e => { if (!ids.has(e)) ids.set(e, root + '#' + ids.size); return ids.get(e); }; let cur = '', at = [];
  const flush = () => { const t = cur.replace(/\s+/g, ' ').trim(); if (t) T.push({s:t, path:at}); cur = ''; };
  const walk = (e, path) => { for (const k of Array.from(e.childNodes)) { if (k.nodeType === 3) { if (!cur.trim()) at = path; cur += k.nodeValue; continue; } if (k.nodeType !== 1) continue; const t = k.localName; if (t === 'br') { cur += ' '; continue; }
    if (t === 'img') { const u = k.getAttribute('src') || ''; if (/^blob:/.test(u)) { const f = k.closest('figure'); flush(); T.push({pic:n, alt:(k.getAttribute('alt') || '') + ' ' + (f ? f.textContent.slice(0, 200) : ''), path:path}); out.push({s:s, src:u, n:n}); n++; } continue; }
    const bl = BLOCK.test(t) || /^h[1-6]$/.test(t); if (bl) flush(); walk(k, bl ? path.concat(id(k)) : path); if (bl) flush(); } };
  walk(d, [root]); flush(); return n;
}
async function flowSizes(T, out){ // small pictures are ornaments; a very long or tall one isn't a photo of a dish
  for (let i = 0; i < out.length; i += 12) await Promise.all(out.slice(i, i + 12).map(async x => { try { const m = await loadImg(x.src), w = m.naturalWidth, h = m.naturalHeight; x.bad = w < 240 || h < 180 || Math.max(w, h) > Math.min(w, h) * 4; x.a = w * h / 1e6; } catch (e) { x.bad = true; } })); T.forEach(t => { if (t.pic != null) t.area = out[t.pic].a || 0; });
}

/* ---------- on the form ---------- */
const bookOpen = k => RD && RD.b && k && RD.id === k.ref.id ? RD.b : null; // the book is still open behind the form
function bookPicsHTML(k){
  const P = k.pics, crop = canCrop(bookOpen(k)); if (!P || (!P.list.length && !crop)) return ''; const n = P.list.length, on = P.pick >= 0 && F.photoKey && k.pk && k.pk.key === F.photoKey;
  return '<div class="bkpics" id="f-bkpics"><p class="gsub">Picture</p><p class="hint">' + (on ? (P.sure && P.pick === P.first ? 'YumYum found this picture with the recipe.' : 'This picture will be the recipe\u2019s photo.') : n ? (P.none ? 'No picture from the book.' : n > 1 ? 'Which picture goes with this recipe? YumYum wasn\u2019t sure, so it didn\u2019t add one.' : 'Is this the picture of this recipe? YumYum wasn\u2019t sure, so it didn\u2019t add it.') : 'YumYum didn\u2019t find a picture with this recipe.') + '</p>'
    + (n ? '<div class="bkpl" role="group" aria-label="Pictures from the book">' + P.list.map((x, i) => '<button type="button" class="bkpi' + (on && i === P.pick ? ' on' : '') + '" data-act="bkpic" data-i="' + i + '" aria-pressed="' + !!(on && i === P.pick) + '" aria-label="Picture ' + (i + 1) + (x.p != null ? ', page ' + (x.p + 1) : '') + '"><img src="' + esc(x.u) + '" alt="">' + (on && i === P.pick ? icon('check') : '') + '</button>').join('') + '</div>' : '')
    + '<div class="bkpb">' + (crop ? '<button type="button" class="btn ghost" data-act="bkcrop">' + icon('image') + 'Crop it from the page</button>' : '') + (on ? '<button type="button" class="btn plain" data-act="bkpic" data-i="-1">No picture</button>' : '') + '</div></div>';
}
function bookPicsNow(){ const e = $('#f-bkpics'); if (e && F && F.book) { const t = document.createElement('div'); t.innerHTML = bookPicsHTML(F.book); e.replaceWith(t.firstChild || document.createTextNode('')); } }
// the picture tapped (or found) becomes the recipe's photo, cut from the book at its own sharpness
async function bookPicUse(i){
  const f = F, k = f && f.book, P = k && k.pics; if (!P) return;
  if (i < 0) { if (k.pk && f.photoKey === k.pk.key) B3_ACTS.f_nophoto(); P.pick = -1; P.none = true; bookPicsNow(); return; }
  if (P.first == null) P.first = P.sure ? i : -1; const x = P.list[i], b = bookOpen(k); if (!x || k.taking) return; k.taking = true;
  try {
    let blob; if (x.src) { const o = await (await fetch(x.src)).blob(); blob = o.size < 1.5e6 && /^image\/jpeg$/.test(o.type) && await fits(o) ? o : await compress(o, PIC_LONG, PIC_Q); } else { if (!b) throw new Error('The book isn\'t open anymore.'); blob = await jpegOf(await b.crop(x.p, x.box, PIC_LONG, x.d)); }
    if (F === f) { await handlePhoto(new File([blob], 'book.jpg', {type:'image/jpeg'}), {asis:true}); if (F === f && f.photoKey) { k.pk = {key:f.photoKey, at:x.src ? {s:x.s, n:x.n} : {p:x.p, b:[x.box.x, x.box.y, x.box.w, x.box.h].map(v => Math.round(v * 10) / 10)}}; P.pick = i; P.none = false; } }
  } catch (e) { if (F === f) toast('That picture couldn\u2019t be taken from the book. You can still add a photo yourself.'); }
  k.taking = false; if (F === f) bookPicsNow();
}
const fits = async o => { const m = await createImageBitmap(o), ok = Math.max(m.width, m.height) <= PIC_LONG; m.close(); return ok; };
// where the picture came from stays with the recipe, so it can be taken again later in any size
function bookPicNote(ref){ const k = F && F.book; delete ref.pic; if (k && k.pk && F.photoKey && k.pk.key === F.photoKey) ref.pic = k.pk.at; }
/* Crop it from the page: drag a box around the picture. Drag again to change it. */
let CROP = null;
async function cropOpen(){
  const k = F && F.book, b = bookOpen(k); if (!canCrop(b)) return; compareClose(); const P = k.pics || (k.pics = {list:[], pick:-1, sure:false}), x = P.list[Math.max(0, P.pick)];
  CROP = {b:b, p:x && x.p != null ? x.p : k.ref.s, box:null, d:0}; const e = document.createElement('div'); e.id = 'cmp'; e.className = 'crop'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); e.setAttribute('aria-label', 'Crop the picture from the page');
  e.innerHTML = '<header class="cmp-h"><b>Crop the picture</b><button class="iconbtn" data-act="cmpclose" aria-label="Close">' + icon('x') + '</button></header><div class="crop-b"><p class="hint">Drag a box around the picture. Drag again to change it.</p><div class="cvpn"><button class="iconbtn" data-act="crpp" data-d="-1" aria-label="Page before">' + icon('back') + '</button><b id="crp-n"></b><button class="iconbtn" data-act="crpp" data-d="1" aria-label="Page after">' + icon('back', 'flip') + '</button></div><div class="cvpic" id="crp-p"></div></div><footer class="crop-f"><button class="btn primary wide" data-act="crpuse" id="crp-u" disabled>Use this picture</button></footer>';
  document.body.appendChild(e); navSync(); $('[data-act="cmpclose"]', e).focus(); cropDraw().catch(() => {});
}
async function cropDraw(){
  const c = CROP, e = $('#crp-p'); if (!c || !e) return; const p = c.p, z = await c.b.size(p), H = Math.max(200, e.parentNode.clientHeight - 120), W = Math.min(e.clientWidth || 320, H * z.w / z.h); $('#crp-n').textContent = 'Page ' + (p + 1); $$('[data-act="crpp"]').forEach(t => { t.disabled = p + +t.dataset.d < 0 || p + +t.dataset.d >= c.b.n; });
  const cv = await pageCanvas(c.b, p, W * Math.min(2, window.devicePixelRatio || 1)); if (CROP !== c || c.p !== p || !e.isConnected) return; cv.style.cssText = 'width:100%;height:100%;display:block';
  const draw = () => { e.replaceChildren(boxPage(cv, z, W, p, () => c.box ? [c.box] : [], () => '\u2713', b => { c.box = b; draw(); })); $('#crp-u').disabled = !c.box; }; draw();
}
async function cropUse(){
  const c = CROP, P = F && F.book && F.book.pics; if (!c || !c.box || !P) return; const box = {x:c.box.x, y:c.box.y, w:c.box.w, h:c.box.h}, x = {p:c.p, box:box, d:0, own:true};
  try { const g = c.b.boxes ? await c.b.boxes(c.p) : []; x.d = g.filter(q => q.x < box.x + box.w && q.x + q.w > box.x && q.y < box.y + box.h && q.y + q.h > box.y).reduce((m, q) => Math.max(m, q.d), 0); x.u = URL.createObjectURL(await jpegOf(await c.b.crop(c.p, box, 360, x.d), 0.8)); } catch (e) { toast('That part couldn\u2019t be cropped. Try again.'); return; }
  compareClose(); P.list = P.list.filter(q => !q.own); P.list.unshift(x); P.first = -1; await bookPicUse(0);
}
Object.assign(B3_ACTS, {
  bkpic: t => bookPicUse(+t.dataset.i), bkcrop: () => cropOpen(), crpuse: () => cropUse(), crpp: t => { const c = CROP; if (!c) return; c.p = Math.max(0, Math.min(c.b.n - 1, c.p + +t.dataset.d)); c.box = null; $('#crp-u').disabled = true; cropDraw().catch(() => {}); },
  f_nophoto: () => { if (!F) return; F.photoId = null; F.photoKey = null; F.photoData = null; F.preview = null; F.photoUrl = (F.det && F.det.ytId) ? 'https://i.ytimg.com/vi/' + F.det.ytId + '/hqdefault.jpg' : null; F.noPic = true; renderPrev(); bookPicsNow(); }
});
// Gemini read the page from a copy 1080 wide: the dish it pointed to is cut from the page itself instead
async function bookDish(job, r){
  const k = F && F.book, b = bookOpen(k), n = k ? k.ref.e - k.ref.s + 1 : 0; if (!canCrop(b) || !job.sent || job.sent.length !== n) return null; const p = k.ref.s + r.photo.pic - 1, z = await b.size(p), q = r.photo.box, box = {x:q[1] / 1000 * z.w, y:q[0] / 1000 * z.h, w:(q[3] - q[1]) / 1000 * z.w, h:(q[2] - q[0]) / 1000 * z.h};
  if (Math.min(box.w, box.h) < z.w * 0.1 || Math.max(box.w, box.h) > Math.min(box.w, box.h) * 4) return null; const g = b.boxes ? await b.boxes(p) : [], d = g.reduce((m, x) => Math.max(m, x.d), 0), hit = g.find(x => !x.full && near4(x, box));
  return {p:p, box:hit || box, d:d};
}
const near4 = (a, b) => { const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y), i = w > 0 && h > 0 ? w * h : 0; return i > 0.6 * (a.w * a.h + b.w * b.h - i); };

/* ---------- Yums that already exist and have no picture ---------- */
// Only a photo is added, only when there's still none, and nothing else on the recipe changes. What was tried is remembered
// on this device, so a page with no picture isn't asked about again for two weeks. "Remove photo" is an answer: it stays off.
const PICTRY = 'yyt-pictry', PIC_WAIT = 14 * 864e5, PICS_A_VISIT = 6;
const picTried = () => { const t = readLS(PICTRY) || {}, now = Date.now(); Object.keys(t).forEach(k => { if (!(Math.abs(now - t[k]) < PIC_WAIT)) delete t[k]; }); return t; }; // only those still inside their two weeks
function picTry(id){ const t = picTried(); t[id] = Date.now(); writeLS(PICTRY, t); }
// a photo that changed to none (fs.photo with no photo) was taken off by hand, also on a version that didn't write noPic yet
const noPhoto = r => photoOpen(r) && !r.sample && !(r._y && r._y.fs && r._y.fs.photo);
async function picAdd(id, ph, more){ // the last look before it's kept: a photo added meanwhile wins
  const r = Store.recipes.get(id); if (!noPhoto(r)) { if (ph.photoKey) delPhotoKey(ph.photoKey); return false; } putRecipe(Object.assign({}, r, foundPhoto(ph), more || {})); return true;
}
let PICB = false;
// saved from a book that's on this device: look once, and add it only when it's certain
async function bookPicLate(id){
  const r = Store.recipes.get(id), m = r && r.book && bookOf(r.book.id); if (PICB || !onPhone() || !noPhoto(r) || !m || !bookHere(m) || picTried()[id] || F || RD) return; PICB = true; picTry(id); let b = null, got = null;
  try {
    b = await openEngine(m.k, await bookFile(m)); const s = Math.max(0, Math.min(b.n - 1, r.book.s)), e = Math.min(b.n - 1, r.book.e == null ? s : r.book.e); let t = ''; for (let p = s; p <= e; p++) t += (t ? '\f' : '') + (b.mode === 'pages' ? await b.text(p) : blockText(htmlBody((await b.page(p)).html)));
    const same = x => YBook.squash(x.title) === YBook.squash(r.title), found = YBook.recipes(t, {flow:b.mode === 'flow'}); let i = found.findIndex(same); if (i < 0 && found.length === 1) i = 0; if (i < 0) { found.push({title:r.title, ingredients:r.ingredients || [], steps:r.steps || [], notes:[], left:[]}); i = found.length - 1; }
    got = await bookPics({R:{b:b}, s:s, e:e, found:found}, i);
    if (got.sure) { const x = got.list[got.pick], blob = x.src ? await compress(await (await fetch(x.src)).blob(), PIC_LONG, PIC_Q) : await jpegOf(await b.crop(x.p, x.box, PIC_LONG, x.d)), key = 'p-' + uid(); await IDB.put('photos', blob, key); PHOTO_URLS.set(key, URL.createObjectURL(blob)); await picAdd(id, {photoKey:key, photoId:null, photoData:null, photoUrl:null}); }
  } catch (e) {} finally { picsDrop(got); if (b) try { b.close(); } catch (e) {} PICB = false; }
}
const htmlBody = h => { const d = document.implementation.createHTMLDocument('').body; d.innerHTML = h; return d; };
// saved from a link: the same reader is asked again, quietly, one at a time, a few each time YumYum opens
let PIC_N = 0;
const picQuiet = () => document.visibilityState === 'visible' && navigator.onLine !== false && !F && !RD && !['busy', 'hold', 'pend', 'setup', 'fail'].includes(syncStatus().k); // not while the other device may have something newer
async function picPump(){
  if (!onPhone() || !canRead() || PIC_N >= PICS_A_VISIT) return; const T = picTried(), r = list().filter(x => noPhoto(x) && x.url && /^(?:web|pinterest|tiktok|instagram|facebook)$/.test(x.platform) && !x.igLocked && !T[x.id] && !READING.has(x.id)).sort((a, b) => Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0))[0]; if (!r) return;
  if (!picQuiet()) { setTimeout(picPump, 60000); return; } PIC_N++;
  try { const j = await readLink(r.url); picTry(r.id); if (j && j.image && noPhoto(Store.recipes.get(r.id))) await picAdd(r.id, await savePhotoFromUrl(j.image)); } catch (e) { if (navigator.onLine !== false && !/Couldn't reach/.test(e && e.message || '')) picTry(r.id); }
  setTimeout(picPump, 8000);
}

/* ---------- the food collection ---------- */
// Which picture a Yum gets is worked out when it's shown. Gemini's choice, when it's on and has answered, comes before
// YumYum's own match; either way a missing file falls back to the next closest picture and then to the drawing
const STOCK_AI = 'yyt-stock-ai', STOCK_ON = 'yyt-stock-gem'; let STOCK_PICK = null; const STOCK_M = new Map();
const stockSig = r => (r.title || '') + '|' + catsOf(r).join(',') + '|' + (r.ingredients || []).length;
function stockKey(r){
  if (!YPic.HAVE.length || r.sample) return ''; const s = stockSig(r), a = (STOCK_PICK || (STOCK_PICK = readLS(STOCK_AI) || {}))[r.id], m = STOCK_M.get(r.id); if (a && a.s === s && a.k && gemStock()) { const k = YPic.near(a.k, YPic.HAVE); if (k) return k; }
  if (m && m.s === s) return m.k; const k = YPic.near(YPic.food({title:r.title, cats:catsOf(r), foods:(r.ingredients || []).filter(x => !isHead(x)).slice(0, 12).map(x => foodsIn(x)[0]).filter(Boolean)}), YPic.HAVE); STOCK_M.set(r.id, {s:s, k:k}); return k;
}
const stockUrl = (k, big) => k ? 'vendor/r2/food/' + k + (big ? '' : '-s') + '.webp' : '';
const stockSrc = (r, big) => r.photoKey || r.photoRef || photoSrc(r) ? '' : stockUrl(stockKey(r), big);
const gemStock = () => { try { return localStorage.getItem(STOCK_ON) === '1'; } catch (e) { return false; } };
function gemStockSet(on){ try { localStorage.setItem(STOCK_ON, on ? '1' : '0'); } catch (e) {} refresh(); if (on) stockAsk(); }
function gemStockHTML(){ return YPic.HAVE.length ? '<label class="gemsw"><input type="checkbox" data-gemstock' + (gemStock() ? ' checked' : '') + '><span>Let Gemini pick stock photos for Yums with no picture</span></label><p class="hint">' + (gemStock() ? 'On: for each Yum with no picture, its name and up to 8 of its ingredient lines are sent to Google\u2019s Gemini (free tier), nothing else.' : 'Off: YumYum picks them itself, on this device. If you turn it on, the name and up to 8 ingredient lines of each Yum with no picture are sent to Google\u2019s Gemini (free tier). No photos, notes or links.') + ' Google may use what\u2019s sent on the free tier to improve its products. The recipe page says \u201cStock photo\u201d either way.</p>' : ''; }
let STOCK_BUSY = false;
async function stockAsk(){
  if (STOCK_BUSY || !gemStock() || !YPic.HAVE.length || !canRead() || navigator.onLine === false) return; const have = readLS(STOCK_AI) || {}, l = list().filter(r => !r.sample && !r.photoKey && !r.photoRef && !photoSrc(r) && (!have[r.id] || have[r.id].s !== stockSig(r))).slice(0, 30); if (!l.length) return; STOCK_BUSY = true;
  try {
    const q = l.map(r => ({t:String(r.title || '').slice(0, 120), i:(r.ingredients || []).filter(x => !isHead(x)).slice(0, 8).map(x => String(x).slice(0, 60))})), res = await fetch(READER + '/api/video?op=pick', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({items:q, have:YPic.HAVE})}), j = await res.json();
    if (j && j.ok && Array.isArray(j.picks)) { const now = readLS(STOCK_AI) || {}; Object.keys(now).forEach(k => { if (!Store.recipes.has(k)) delete now[k]; }); l.forEach((r, n) => { now[r.id] = {s:stockSig(r), k:YPic.HAVE.indexOf(j.picks[n]) >= 0 ? j.picks[n] : ''}; }); writeLS(STOCK_AI, now); STOCK_PICK = now; refresh(); }
  } catch (e) {} STOCK_BUSY = false;
}
function picsStart(){ setTimeout(() => { picPump().catch(() => {}); stockAsk().catch(() => {}); }, 12000); }

