/* ---------- the recipe's video in a floating player you can drag out of the way ---------- */
// TikTok (its official embed player), Instagram reels, YouTube, Facebook videos, and a website recipe card's own video.
let VP = null; // {id, tall, big, x, y}
const VP_LS = 'yyt-vplayer';
function vidOf(r){
  if (!r) return null;
  const u = r.videoUrl || r.mediaUrl || r.url || '';
  if (r.platform === 'youtube' || (r.videoUrl && /(?:youtube[.]com|youtu[.]be)/.test(r.videoUrl))) {
    const id = (u.match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{6,})/) || [])[1];
    if (id) return {src:'https://www.youtube.com/embed/' + id + '?autoplay=1&playsinline=1&rel=0', tall:/shorts\//.test(u)};
  }
  if (r.platform === 'tiktok') {
    if (/\/photo\//.test(u)) return null;
    const id = (u.match(/\/video\/(\d{8,})/) || [])[1];
    return id ? {src:'https://www.tiktok.com/player/v1/' + id + '?autoplay=1&rel=0&description=0&music_info=0', tall:true} : {resolve:true, tall:true};
  }
  if (r.platform === 'instagram') {
    const m = u.match(/instagram\.com\/(?:[\w.]+\/)?(reels?|tv)\/([\w-]{5,})/i);
    if (m) return {src:'https://www.instagram.com/' + (/^reel/i.test(m[1]) ? 'reel' : 'tv') + '/' + m[2] + '/embed/', tall:true, ig:true};
  }
  if (r.platform === 'facebook' && /\/(videos?|reel|watch)\b|fb\.watch|\/share\/(v|r)\//.test(u)) return {src:'https://www.facebook.com/plugins/video.php?href=' + encodeURIComponent(u) + '&show_text=false&autoplay=true', tall:/\/reel|\/share\/r\//.test(u)};
  const v = r.video;
  if (v && v.kind === 'youtube' && v.id) return {src:'https://www.youtube.com/embed/' + encodeURIComponent(v.id) + '?autoplay=1&playsinline=1&rel=0', tall:false};
  if (v && v.kind === 'vimeo' && v.id) return {src:'https://player.vimeo.com/video/' + encodeURIComponent(v.id) + '?autoplay=1&playsinline=1', tall:false};
  if (v && v.kind === 'file' && /^https:\/\//.test(v.src || '')) return {file:v.src, poster:v.poster || '', tall:false};
  return null;
}
function vpSaved(){ try { return JSON.parse(localStorage.getItem(VP_LS) || '{}') || {}; } catch (e) { return {}; } }
function vpRemember(){
  if (!VP) return;
  const o = Object.assign(vpSaved(), {x:VP.x, y:VP.y, big:VP.big});
  o[VP.tall ? 'wt' : 'ww'] = VP.cw || null; // a size set by pinching, kept apart for tall and wide videos
  try { localStorage.setItem(VP_LS, JSON.stringify(o)); } catch (e) {}
}
async function playVideo(id){
  const r = Store.recipes.get(id); if (!r) return;
  if (VP && VP.id === id) { closeVideo(); return; }
  let v = vidOf(r); if (!v) return;
  if (v.resolve) {
    // a TikTok share link: the reader finds the full video address once, and the recipe keeps it
    if (!canRead()) { window.open(r.url, '_blank', 'noopener'); return; }
    vpShow(r, {loading:true, tall:true});
    try {
      const j = await readLink(r.url);
      const r2 = Store.recipes.get(id);
      if (r2 && j.finalUrl && /\/video\/\d{8,}/.test(j.finalUrl)) putRecipe(Object.assign({}, r2, {mediaUrl:j.finalUrl}));
    } catch (e) {}
    if (!VP || VP.id !== id) return;
    v = vidOf(Store.recipes.get(id));
    if (!v || v.resolve) { closeVideo(); toast("Couldn't load that video here. Opening TikTok."); window.open(r.url, '_blank', 'noopener'); return; }
  }
  vpShow(r, v);
}
// A website recipe saved before v2.0.1 has no video yet (the reader only looked in the recipe card's data, and many blogs
// put the YouTube video in the post). The first time it's opened, read the link again in the background for the video
// only; once per reader version, so it doesn't ask every time.
const VCK = new Set();
const needsVideoCheck = r => !!r && (r.platform === 'web' || r.platform === 'pinterest') && !!r.url && !r.sample && !r.video
  && r.videoCk !== READER_V && canRead() && !VCK.has(r.id) && !READING.has(r.id);
async function videoCheck(id){
  const r = Store.recipes.get(id);
  if (!needsVideoCheck(r)) return;
  VCK.add(id);
  let j = null;
  try { j = await readLink(r.url); }
  catch (e) { if (navigator.onLine === false || /Couldn't reach/.test(e && e.message || '')) return; } // offline: try again next time
  const r2 = Store.recipes.get(id); if (!r2 || r2.video) return;
  const u = {videoCk:READER_V};
  if (j && j.video) u.video = j.video;
  putRecipe(Object.assign({}, r2, u));
}
function vpShow(r, v){
  const sv = vpSaved();
  VP = {id:r.id, tall:!!v.tall, ig:!!v.ig, big:!!sv.big, x:sv.x, y:sv.y, cw:(v.tall ? sv.wt : sv.ww) || null};
  let el = document.getElementById('vplayer');
  if (!el) { el = document.createElement('div'); el.id = 'vplayer'; el.setAttribute('role', 'dialog'); document.body.appendChild(el); vpGestures(el); }
  vpLive(false);
  const hints = sv.hints || 0;
  if (hints < 3 && !v.loading) { try { localStorage.setItem(VP_LS, JSON.stringify(Object.assign(sv, {hints:hints + 1}))); } catch (e) {} }
  const p = PLAT[r.platform] || PLAT.web;
  const media = v.loading ? '<div class="vp-wait"><span class="spin"></span></div>'
    : v.file ? '<video src="' + esc(v.file) + '"' + (v.poster ? ' poster="' + esc(v.poster) + '"' : '') + ' controls autoplay playsinline></video>'
    : '<iframe src="' + esc(v.src) + '" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" title="' + esc(r.title || 'Video') + '"></iframe>';
  el.setAttribute('aria-label', 'Video: ' + (r.title || ''));
  el.innerHTML = '<div class="vp-bar"><span class="vp-grip" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><span class="vp-t">' + esc(r.platform === 'web' ? 'Video' : p.name) + '</span>'
    + '<button class="vp-b" data-act="vsize" aria-label="' + (VP.big ? 'Make smaller' : 'Make bigger') + '">' + icon(VP.big ? 'shrink' : 'grow') + '</button>'
    + '<button class="vp-b" data-act="vclose" aria-label="Close video">' + icon('x') + '</button></div><div class="vp-body">' + media
    + '<div class="vp-touch" aria-hidden="true"></div>' + (hints < 3 && !v.loading ? '<div class="vp-hint" aria-hidden="true">Pinch to resize<br>Tap to use its buttons</div>' : '') + '</div>';
  el.hidden = false;
  vpPlace();
  refresh();
}
function closeVideo(){ const el = document.getElementById('vplayer'); if (el) { el.innerHTML = ''; el.hidden = true; } vpLive(false); VP = null; refresh(); }
// size: portrait videos (TikTok, Reels, Shorts) are tall and narrow; the rest are wide. The bigger/smaller button picks
// one of two sizes; pinching sets any size in between the smallest and biggest that fit (VP.cw, a share of the width).
function vpPreset(big){
  const W = window.innerWidth;
  let w = VP.tall ? (big ? 0.7 : 0.44) * W : (big ? 0.94 : 0.62) * W;
  if (VP.ig) w = Math.max(w, Math.min(W * 0.92, big ? 400 : 300));
  return Math.min(w, VP.tall ? 360 : 640);
}
function vpLimits(){
  const W = window.innerWidth, H = window.innerHeight, ratio = VP.ig ? 1.75 : VP.tall ? 16 / 9 : 9 / 16;
  const max = Math.max(150, Math.min(W - 16, (H - 160) / ratio, VP.tall ? 520 : 1000));
  let min = VP.tall ? Math.max(110, W * 0.28) : Math.max(170, W * 0.42);
  if (VP.ig) min = Math.max(min, Math.min(300, W - 16)); // Instagram's player needs room for its own header
  return {min:Math.min(min, max), max:max, ratio:ratio};
}
function vpSize(){
  const L = vpLimits();
  const w = Math.round(Math.max(L.min, Math.min(L.max, VP.cw ? VP.cw * window.innerWidth : vpPreset(VP.big))));
  return {w:w, h:Math.round(w * L.ratio)};
}
function vpPlace(){
  const el = document.getElementById('vplayer'); if (!el || !VP) return;
  const s = vpSize(), bar = 44, W = window.innerWidth, H = window.innerHeight;
  el.style.width = s.w + 'px';
  el.classList.toggle('narrow', s.w < 240);
  el.querySelector('.vp-body').style.height = s.h + 'px';
  const maxX = W - s.w - 8, maxY = H - s.h - bar - 80;
  let x = VP.x == null ? maxX : VP.x * W, y = VP.y == null ? 72 : VP.y * H;
  x = Math.max(8, Math.min(maxX, x)); y = Math.max(8, Math.min(Math.max(8, maxY), y));
  el.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
  VP.px = x; VP.py = y;
  // the bigger/smaller button follows the size, pinched or not
  const big = s.w >= (vpPreset(false) + vpPreset(true)) / 2, b = el.querySelector('[data-act="vsize"]');
  if (b && b.dataset.big !== String(big)) { b.dataset.big = String(big); b.innerHTML = icon(big ? 'shrink' : 'grow'); b.setAttribute('aria-label', big ? 'Make smaller' : 'Make bigger'); }
}
// Like Android's own picture-in-picture window: one finger moves it (on the bar or the video), two fingers pinch it
// bigger or smaller. A web page can't pass a tap into another site's player, so a clean tap on the video steps the touch
// layer aside for a few seconds and the video's own buttons (play, pause, sound) take the next taps.
function vpGestures(el){
  const pts = new Map();
  let g = null, raf = 0, tapAt = 0, tapT = 0;
  const rebase = () => {
    const a = [...pts.values()];
    if (!a.length || !VP) return;
    const s = vpSize(), tot = s.h + 44;
    if (a.length >= 2) {
      const p = a[0], q = a[1], cx = (p.x + q.x) / 2, cy = (p.y + q.y) / 2;
      Object.assign(g, {n:2, d0:Math.max(24, Math.hypot(p.x - q.x, p.y - q.y)), w0:s.w, fx:(cx - VP.px) / s.w, fy:(cy - VP.py) / tot, moved:true, pinched:true});
    } else Object.assign(g, {n:1, sx:a[0].x, sy:a[0].y, x0:VP.px, y0:VP.py});
  };
  const apply = () => {
    raf = 0;
    const a = [...pts.values()];
    if (!g || !VP || !a.length) return;
    const W = window.innerWidth, H = window.innerHeight;
    if (g.n === 2 && a.length >= 2) {
      const p = a[0], q = a[1], L = vpLimits();
      const w = Math.max(L.min, Math.min(L.max, g.w0 * Math.hypot(p.x - q.x, p.y - q.y) / g.d0));
      VP.cw = w / W;
      // keep the spot between the fingers under the fingers
      VP.x = ((p.x + q.x) / 2 - g.fx * w) / W; VP.y = ((p.y + q.y) / 2 - g.fy * (Math.round(w * L.ratio) + 44)) / H;
    } else if (g.n === 1 && g.moved) {
      VP.x = (g.x0 + a[0].x - g.sx) / W; VP.y = (g.y0 + a[0].y - g.sy) / H;
    }
    vpPlace();
  };
  el.addEventListener('pointerdown', e => {
    if (!VP) return;
    if (e.target.tagName === 'VIDEO' && el.classList.contains('live')) { vpLive(true, 8000); return; } // using a video file's own buttons
    if (e.target.closest('button') || !e.target.closest('.vp-bar, .vp-touch')) return;
    if (!pts.size) g = {t:Date.now(), moved:false, onVideo:!!e.target.closest('.vp-touch')};
    if (!g || pts.size >= 2) return;
    pts.set(e.pointerId, {x:e.clientX, y:e.clientY});
    rebase();
    el.classList.add('drag');
    const h = el.querySelector('.vp-hint'); if (h) h.remove();
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault();
  });
  el.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p || !g) return;
    p.x = e.clientX; p.y = e.clientY;
    if (g.n === 1 && !g.moved && Math.hypot(p.x - g.sx, p.y - g.sy) > 8) g.moved = true;
    if (!raf) raf = requestAnimationFrame(apply);
  });
  const end = e => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size) { rebase(); return; } // one finger still down: keep moving with it
    const tap = g && !g.moved && g.onVideo && e.type === 'pointerup' && Date.now() - g.t < 450;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    el.classList.remove('drag');
    if (VP && g && g.moved) { VP.x = VP.px / window.innerWidth; VP.y = VP.py / window.innerHeight; vpRemember(); }
    g = null;
    // step aside on the tap's click, not before it, so that same tap doesn't land on the video's own buttons
    if (tap) { tapAt = Date.now(); clearTimeout(tapT); tapT = setTimeout(() => vpLive(true, 5000), 500); }
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('click', e => {
    if (!e.target.closest('.vp-touch')) return;
    e.preventDefault();
    if (Date.now() - tapAt < 600) { clearTimeout(tapT); tapAt = 0; vpLive(true, 5000); }
  });
}
// the video's own buttons take taps for a few seconds (longer once one was used), then moving and pinching are back
let VP_LIVE = 0;
function vpLive(on, ms){
  clearTimeout(VP_LIVE);
  const el = document.getElementById('vplayer'); if (!el) return;
  el.classList.toggle('live', !!on);
  if (on) VP_LIVE = setTimeout(() => vpLive(false), ms || 5000);
}
// a tap inside the player moves the phone's focus into it; a tap back on YumYum brings it back out
window.addEventListener('blur', () => setTimeout(() => { const el = document.getElementById('vplayer'); if (el && el.classList.contains('live') && el.contains(document.activeElement)) vpLive(true, 8000); }, 0));
window.addEventListener('focus', () => { const el = document.getElementById('vplayer'); if (el && el.classList.contains('live')) vpLive(false); });
window.addEventListener('resize', () => { if (VP) vpPlace(); });

