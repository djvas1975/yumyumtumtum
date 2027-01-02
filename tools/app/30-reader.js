/* ---------- recipe reader (installed phone app) ---------- */
// A preview (see the check at the top of the page) uses its own address's API, never the real one.
const PREVIEW = !!window.YYT_PREVIEW;
const READER = PREVIEW ? location.origin : 'https://yumyumtumtum.vercel.app';
const READER_V = '19'; // bump when the reader changes, so phones don't get yesterday's saved answers
const canRead = () => window.top === window && location.protocol === 'https:' && !(window.claude && typeof window.claude.use === 'function');
const isHead = s => /^##\s/.test(s || '');
const countItems = a => (a || []).filter(x => !isHead(x)).length;
const joinList = a => a.length < 2 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
// 3.2: a photo YumYum finds by itself (the link's, or the book's) goes only on a recipe with none, with none on its way from
// the other device, and with none taken off on purpose. picAuto marks it, so sync always prefers a photo picked by hand
// (an older version left only the stamp of the change, not noPic)
const photoOpen = r => !!r && !r.noPic && !r.photoRef && !hasOwnPhoto(r) && !YSync.photoByHand(r);
const foundPhoto = ph => ph && ph.photoKey ? Object.assign({}, ph, {picAuto:ph.photoKey}) : ph;
const hasOwnPhoto = r => !!(r.photoKey || r.photoId || r.photoData || (r.photoUrl && !/i\.ytimg\.com/.test(r.photoUrl)));
function jumpUrl(r){ return (r.platform === 'web' && r.anchor) ? r.url.replace(/#.*$/, '') + '#' + encodeURIComponent(r.anchor) : r.url; }
async function readLink(url){
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 45000);
  let j = null, err = null;
  try {
    const res = await fetch(READER + '/api/recipe?url=' + encodeURIComponent(url) + '&v=' + READER_V, {signal:ctrl.signal});
    j = await res.json();
    if (!j.ok) { const e = new Error((j.error || "Couldn't read that page.").replace(/\.?$/, '.')); if (j.hint) e.hint = j.hint; throw e; }
  } catch (e) {
    err = e && e.name === 'AbortError' ? new Error('That site took too long to answer.') : e instanceof TypeError ? new Error("Couldn't reach the recipe reader. Check your connection.") : e;
  } finally { clearTimeout(t); }
  // a website that turned the reader away (or showed it no recipe): ask the site itself, from this phone
  const web = (detect(url) || {}).platform === 'web';
  if (web && (err || j.kind !== 'recipe' || !countItems(j.ingredients))) {
    let w = null;
    try { w = await wpRead(url); } catch (e) { w = null; }
    if (w) return w;
  }
  if (err) { if (web) err.canCopy = true; throw err; }
  return j;
}
// Most food blogs run WordPress, and WordPress shares its posts with other sites on purpose (its REST API sends the
// "other sites may read this" header). So when a site turns the recipe reader's server away, the phone asks the site
// for the post the same way it opens the page, and the reader sorts out the recipe card in what comes back.
const decodeHTML = s => { const d = document.createElement('textarea'); d.innerHTML = String(s || ''); return d.value; };
async function wpRead(url){
  let u; try { u = new URL(url); } catch (e) { return null; }
  const pid = /^\d+$/.test(u.searchParams.get('p') || '') ? u.searchParams.get('p') : '';
  const slug = pid ? '' : decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() || '').replace(/\.html?$/, '');
  if (!pid && !/^[\w%-]{3,200}$/.test(slug)) return null;
  const f = '_fields=id,link,title,content,yoast_head_json,jetpack_featured_media_url';
  const q = pid ? '/' + pid : '';
  const tries = [u.origin + '/wp-json/wp/v2/posts' + q + '?' + (pid ? '' : 'slug=' + encodeURIComponent(slug) + '&') + f];
  if (!pid) tries.push(u.origin + '/wp-json/wp/v2/pages?slug=' + encodeURIComponent(slug) + '&' + f);
  tries.push(u.origin + '/?rest_route=/wp/v2/posts' + q + '&' + (pid ? '' : 'slug=' + encodeURIComponent(slug) + '&') + f);
  for (const api of tries) {
    let post = null;
    const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 12000);
    try {
      const res = await fetch(api, {signal:ctrl.signal, credentials:'omit', headers:{Accept:'application/json'}});
      if (!res.ok) continue;
      const j = await res.json();
      post = Array.isArray(j) ? j[0] : j;
    } catch (e) {
      if (e instanceof TypeError) break; // the site said no to the phone too
      continue;
    } finally { clearTimeout(t); }
    if (!post || !post.content || !post.content.rendered) continue;
    const y = post.yoast_head_json || {};
    const graph = y.schema ? [].concat(y.schema['@graph'] || y.schema) : [];
    const body = {url:post.link || url, html:post.content.rendered, ld:graph, title:decodeHTML(post.title && post.title.rendered) || y.og_title || '',
      image:post.jetpack_featured_media_url || ((y.og_image || [])[0] || {}).url || '', site:y.og_site_name || ''};
    const res2 = await fetch(READER + '/api/recipe', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(body)});
    const j2 = await res2.json();
    return j2 && j2.ok ? j2 : null;
  }
  return null;
}
async function savePhotoFromUrl(imgUrl){
  const res = await fetch(READER + '/api/image?url=' + encodeURIComponent(imgUrl));
  if (!res.ok) throw new Error('photo');
  const blob = await res.blob();
  if (onPhone()) {
    const small = await compress(blob, 1400, 0.82);
    const key = 'p-' + uid();
    await IDB.put('photos', small, key);
    PHOTO_URLS.set(key, URL.createObjectURL(small));
    return {photoKey:key, photoId:null, photoData:null, photoUrl:null};
  }
  const small = await compress(blob, 720, 0.72);
  return {photoData:await blobToDataURL(small), photoKey:null, photoId:null, photoUrl:null};
}
function looksGeneric(r){
  const t = (r.title || '').trim(); if (!t) return true;
  const d = detect(r.url || '');
  return t === hostOf(r.url) || Object.keys(PLAT).some(k => t === PLAT[k].name + ' recipe') || !!(d && d.title && t === d.title) || /^[\d,.]+\s*[KkMm]?\s+(likes?|views?|comments?)\b/i.test(t);
}
// recipe details from the reader, filling only what the recipe doesn't have yet
function importFields(r, j){
  const u = {};
  const empty = v => !v || (Array.isArray(v) && !v.length);
  const setIf = (k, v) => { if (empty(r[k]) && !empty(v)) u[k] = v; };
  setIf('ingredients', (j.ingredients || []).slice(0, 200));
  setIf('steps', (j.steps || []).slice(0, 150));
  setIf('srcNotes', (j.notes || []).slice(0, 60));
  setIf('equipment', (j.equipment || []).slice(0, 40));
  setIf('nutrition', (j.nutrition || []).slice(0, 12));
  if (!r.time && j.totalTime) u.time = j.totalTime;
  if (!r.prepTime && j.prepTime) u.prepTime = j.prepTime;
  if (!r.cookTime && j.cookTime) u.cookTime = j.cookTime;
  if (!r.servings && j.servings) u.servings = j.servings;
  setIf('yieldText', j.yieldText); setIf('cuisine', j.cuisine); setIf('meal', j.meals);
  ['description', 'author', 'siteName', 'anchor', 'caption', 'recipeUrl'].forEach(k => setIf(k, j[k]));
  if (j.caption && r.caption && j.caption.length > r.caption.length + 20) u.caption = j.caption;
  // the video: a website recipe card's own, and the full address of a social post (a TikTok share link has no video number)
  if (j.video && !r.video) u.video = j.video;
  if (r.platform === 'web' || r.platform === 'pinterest') u.videoCk = READER_V; // looked for one with this reader
  if (j.finalUrl && r.platform && r.platform !== 'web' && j.finalUrl !== r.url && !r.mediaUrl && /^https:\/\//.test(j.finalUrl)) u.mediaUrl = j.finalUrl;
  // what's said in a TikTok video (TikTok's own captions of the talking)
  if (j.speech && !r.speech) u.speech = String(j.speech).slice(0, 8000);
  else if (!j.speech && !r.speech && r.platform === 'tiktok') u.speechChecked = true;
  if (j.title && looksGeneric(r)) u.title = j.title.slice(0, 140);
  // the lists came from an earlier read of the same caption (or a cut-off start of it) and weren't
  // changed since: use the new read, which may have the whole caption or read it better
  if (r.caption && j.caption && fromLastRead(r) && sq(j.caption).startsWith(sq(r.caption).replace(/(\.\.\.|…)$/, '').slice(0, 200))) {
    const ni = (j.ingredients || []).slice(0, 200), ns = (j.steps || []).slice(0, 150);
    if (countItems(ni) && JSON.stringify(ni) !== JSON.stringify(r.ingredients || [])) u.ingredients = ni;
    if (countItems(ns) && JSON.stringify(ns) !== JSON.stringify(r.steps || [])) u.steps = ns;
    if (j.title && r.title !== j.title && sq(r.caption).startsWith(sq(r.title))) u.title = j.title.slice(0, 140);
  }
  if (r.captionCut && !j.captionCut) u.captionCut = false;
  else if (j.captionCut && (!r.caption || !j.caption || j.caption.length >= r.caption.length)) u.captionCut = true;
  if (u.ingredients || u.steps) u.impSig = listSig(u.ingredients || r.ingredients, u.steps || r.steps);
  u.importedAt = now();
  return u;
}
const sq = s => String(s || '').replace(/\s+/g, ' ').trim();
function listSig(ing, steps){
  const t = JSON.stringify([ing || [], steps || []]); let h = 5381;
  for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
  return h.toString(36) + '.' + t.length;
}
// ingredients and steps are still exactly what a link read gave (older saves have no record, so trust the import)
function fromLastRead(r){
  if (!r.importedAt) return false;
  return r.impSig ? r.impSig === listSig(r.ingredients, r.steps) : true;
}
async function enrichRecipe(id, j){
  const r0 = Store.recipes.get(id); if (!r0) return null;
  let photo = null;
  if (photoOpen(r0) && j.image) { try { photo = await savePhotoFromUrl(j.image); } catch (e) {} }
  const r = Store.recipes.get(id);
  if (!r) { if (photo && photo.photoKey) delPhotoKey(photo.photoKey); return null; }
  const u = importFields(r, j);
  if (photo && !photoOpen(r)) { if (photo.photoKey) delPhotoKey(photo.photoKey); photo = null; }
  putRecipe(Object.assign({}, r, u, foundPhoto(photo) || {}));
  return {u:u, photo:!!photo};
}
function foundList(u, photo){
  const parts = [];
  if (countItems(u.ingredients)) parts.push(plural(countItems(u.ingredients), 'ingredient'));
  if (countItems(u.steps)) parts.push(plural(countItems(u.steps), 'step'));
  if ((u.srcNotes || []).length) parts.push('notes');
  if ((u.equipment || []).length) parts.push('cookware');
  if (photo) parts.push('a photo');
  return parts;
}
const READING = new Set();
async function getDetails(id){
  const r = Store.recipes.get(id);
  if (!r || !r.url || READING.has(id)) return;
  if (!canRead()) { toast('Open YumYum from your home screen to pull in recipe details.'); return; }
  READING.add(id); refresh();
  try {
    const j = await readLink(r.url);
    const res = await enrichRecipe(id, j);
    const parts = res ? foundList(res.u, res.photo) : [];
    toast(parts.length ? 'Added ' + joinList(parts) : "Couldn't find a recipe on that page. You can paste the recipe text from Edit.");
  } catch (e) { if (e && e.canCopy) CP_FAIL.add(id); toast(e.message || "Couldn't read that page."); }
  finally { READING.delete(id); refresh(); }
}

