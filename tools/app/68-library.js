/* ---------- the Library (3.0 preview 3): your own cookbooks, magazines and eBooks ---------- */
// The books themselves stay on this device (IndexedDB "yumyum-books", apart from the recipes) or in OneDrive; they are never
// sent to YumYum's cloud, to Gemini or anywhere else. What syncs between the phone and the tablet is small and rides in the
// settings that already sync, one key per thing, so two devices never overwrite each other's:
//   bk:<book>        {t title, a author, k kind, z size, n pages, c [categories], f favorite, od {id, d, n}, add, open}  or {gone}
//   bp:<book>        {s section or page, f place in it (0-1), p how far (0-1), at}        written when a book is closed
//   bm:<book>:<id>   {s, f, l label, at}  or {gone}                                       one bookmark
// A book's id comes from its contents, so the same file opened on both devices is the same book.
const LDB = {
  db: null,
  open(){
    if (LDB.db) return Promise.resolve(LDB.db);
    return new Promise((res, rej) => {
      const rq = indexedDB.open('yumyum-books', 1);
      rq.onupgradeneeded = () => { ['files', 'covers'].forEach(n => { if (!rq.result.objectStoreNames.contains(n)) rq.result.createObjectStore(n); }); };
      rq.onsuccess = () => { LDB.db = rq.result; res(LDB.db); }; rq.onerror = () => rej(rq.error); rq.onblocked = () => rej(new Error('blocked'));
    });
  },
  async run(store, mode, fn){ const d = await LDB.open(); return new Promise((res, rej) => { const tx = d.transaction(store, mode), r = fn(tx.objectStore(store)); tx.oncomplete = () => res(r ? r.result : undefined); tx.onerror = tx.onabort = () => rej(tx.error || new Error('storage')); }); },
  get: (s, k) => LDB.run(s, 'readonly', o => o.get(k)), put: (s, v, k) => LDB.run(s, 'readwrite', o => o.put(v, k)),
  del: (s, k) => LDB.run(s, 'readwrite', o => o.delete(k)), keys: s => LDB.run(s, 'readonly', o => o.getAllKeys())
};
const LIB = {have:new Set(), covers:new Map(), loaded:false, sort:'open', q:'', cat:'', busy:'', tmp:new Map()};
const bookOf = id => { const b = Store.settings['bk:' + id]; return b && !b.gone ? Object.assign({id:id}, b) : null; };
const books = () => Object.keys(Store.settings).filter(k => k.slice(0, 3) === 'bk:').map(k => bookOf(k.slice(3))).filter(Boolean);
const bookPos = id => Store.settings['bp:' + id] || null;
const bookMarks = id => Object.keys(Store.settings).filter(k => k.indexOf('bm:' + id + ':') === 0 && !Store.settings[k].gone).map(k => Object.assign({id:k.split(':')[2]}, Store.settings[k])).sort((a, b) => a.s - b.s || a.f - b.f);
function putBook(id, ch){ const b = Object.assign({}, Store.settings['bk:' + id], ch); delete b.id; delete b.gone; putSettings({['bk:' + id]:b}); }
const bookCats = () => Array.from(new Set([].concat.apply([], books().map(b => b.c || [])))).sort((a, b) => a.localeCompare(b));
async function libLoad(){
  if (LIB.loaded) return; LIB.loaded = true;
  try { (await LDB.keys('files')).forEach(k => LIB.have.add(k)); for (const k of await LDB.keys('covers')) { const c = await LDB.get('covers', k); if (c) LIB.covers.set(k, URL.createObjectURL(c)); } }
  catch (e) {}
  if (books().length) refresh();
}

/* the shelf */
const BOOK_SORTS = [['open', 'Recently opened'], ['add', 'Newest'], ['t', 'Title'], ['a', 'Author']];
const bookSeg = on => '<div class="seg2 rbseg" role="tablist" aria-label="Recipes or books"><button role="tab" aria-selected="' + (on === 'yums') + '"' + (on === 'yums' ? ' class="on"' : '') + ' data-act="segyums">Recipes</button><button role="tab" aria-selected="' + (on === 'books') + '"' + (on === 'books' ? ' class="on"' : '') + ' data-act="segbooks">Books</button></div>';
const pct = p => Math.max(0, Math.min(100, Math.round((p || 0) * 100)));
function bookCover(b, cls){
  const u = LIB.covers.get(b.id);
  return '<span class="bkc' + (cls ? ' ' + cls : '') + '">' + (u ? '<img src="' + u + '" alt="">' : '<span class="bkc-d k-' + esc(b.k) + '"><b>' + esc(b.t) + '</b>' + (b.a ? '<i>' + esc(b.a) + '</i>' : '') + '</span>') + '</span>';
}
const bookHere = b => LIB.have.has(b.id);
function bookCard(b){
  const p = bookPos(b.id), here = bookHere(b);
  return '<article class="bk"><button class="bk-go" data-act="bkopen" data-id="' + esc(b.id) + '" aria-label="Open ' + esc(b.t) + '">' + bookCover(b) + '<span class="bk-t"><b>' + esc(b.t) + '</b><small>' + esc(b.a || YBook.NAMES[b.k] || '') + '</small></span>'
    + (p ? '<span class="bkbar" role="img" aria-label="' + pct(p.p) + '% read"><i style="width:' + pct(p.p) + '%"></i></span>' : '')
    + '<small class="bk-w">' + (here ? icon('check') + 'On this device' : b.od ? icon('download') + 'In OneDrive' : icon('download') + 'Not on this device') + '</small></button>'
    + '<button class="iconbtn bk-m" data-act="bkmenu" data-id="' + esc(b.id) + '" aria-label="Options for ' + esc(b.t) + '">' + icon('more') + '</button></article>';
}
function shelfItems(){
  const q = LIB.q.trim().toLowerCase(), c = LIB.cat;
  const l = books().filter(b => (!q || (b.t + ' ' + (b.a || '') + ' ' + (b.c || []).join(' ')).toLowerCase().indexOf(q) >= 0) && (!c || (c === '_fav' ? b.f : c === '_here' ? bookHere(b) : (b.c || []).indexOf(c) >= 0)));
  const s = LIB.sort, by = k => (x, y) => String(x[k] || '\uffff').localeCompare(String(y[k] || '\uffff'), 'en', {numeric:true, sensitivity:'base'});
  return l.sort(s === 't' ? by('t') : s === 'a' ? by('a') : s === 'add' ? (x, y) => (y.add || 0) - (x.add || 0) : (x, y) => (y.open || y.add || 0) - (x.open || x.add || 0));
}
function shelfHTML(){
  const all = books(), l = shelfItems();
  if (!all.length) return '<div class="empty"><h3>Your bookshelf is empty</h3><p>Add cookbooks, magazines and other eBooks you own. PDF and EPUB work best. MOBI, AZW3, CBZ, CBR, Word, text, web pages and pictures open too.</p><button class="btn primary" data-act="bkadd">' + icon('plus') + 'Add a book</button></div>';
  return l.length ? '<div class="bkgrid">' + l.map(bookCard).join('') + '</div>' : '<div class="empty small"><h3>No books match</h3><p>Try another word or category.</p><button class="btn ghost" data-act="bkclear">Show all books</button></div>';
}
function readingNow(){ return books().filter(b => { const p = bookPos(b.id); return p && p.p < 0.995; }).sort((a, b) => (b.open || 0) - (a.open || 0))[0]; }
function continueCard(){
  const b = readingNow(); if (!b) return '';
  const p = bookPos(b.id);
  return '<button class="bkcont" data-act="bkopen" data-id="' + esc(b.id) + '">' + bookCover(b, 'sm') + '<span class="bk-t"><small>Continue reading</small><b>' + esc(b.t) + '</b><span class="bkbar"><i style="width:' + pct(p.p) + '%"></i></span><small>' + pct(p.p) + '% · ' + esc(fmtDate(new Date(b.open || p.at).toISOString())) + '</small></span>' + icon('back', 'flip') + '</button>';
}
V.books = () => {
  libLoad();
  const all = books(), cats = bookCats();
  let h = rootHead('Books', all.length ? plural(all.length, 'book') : 'Cookbooks and magazines you own', '<button class="btn primary sm" data-act="bkadd">' + icon('plus') + 'Add</button>') + '<div class="wrap">' + bookSeg('books');
  if (LIB.busy) h += '<p class="readst bkbusy" role="status"><span class="spin sm"></span>' + esc(LIB.busy) + '</p>';
  if (all.length) {
    h += continueCard()
      + '<div class="searchbox">' + icon('search') + '<input id="lq" type="search" enterkeyhint="search" placeholder="Search your books" autocomplete="off" aria-label="Search your books" value="' + esc(LIB.q) + '"></div>'
      + '<div class="chips scroll-x" data-sx="bkc">' + [['', 'All'], ['_fav', 'Favorites'], ['_here', 'On this device']].concat(cats.map(c => [c, c])).map(c => '<button class="chip' + (LIB.cat === c[0] ? ' on' : '') + '" data-act="bkcat" data-k="' + esc(c[0]) + '" aria-pressed="' + (LIB.cat === c[0]) + '">' + esc(c[1]) + '</button>').join('') + '</div>'
      + '<div class="chips scroll-x bksorts" data-sx="bks" role="group" aria-label="Sort">' + BOOK_SORTS.map(s => '<button class="chip' + (LIB.sort === s[0] ? ' on' : '') + '" data-act="bksort" data-k="' + s[0] + '" aria-pressed="' + (LIB.sort === s[0]) + '">' + s[1] + '</button>').join('') + '</div>';
  }
  return h + '<div id="shelf">' + shelfHTML() + '</div><p class="hint bkpriv">Your books stay on this device or in your OneDrive. Only titles, bookmarks and your place sync.</p></div>';
};
function mountBooks(){ const q = $('#lq'); if (q) q.addEventListener('input', () => { LIB.q = q.value; $('#shelf').innerHTML = shelfHTML(); }); }
function homeBooks(){
  if (!books().length) return '';
  libLoad();
  const c = continueCard(), l = books().sort((a, b) => (b.open || b.add || 0) - (a.open || a.add || 0)).slice(0, 8);
  return '<section class="sec"><div class="sec-h"><h2>Your books</h2><button class="link" data-act="segbooks">See all</button></div>' + (c || '<div class="row scroll-x" data-sx="hbk">' + l.map(bookCard).join('') + '</div>') + '</section>';
}

/* adding books */
async function bookId(f){ // from its size and four pieces of it, so a 300 MB magazine doesn't have to be read whole
  const P = 262144, parts = [String(f.size)]; for (const at of [0, Math.floor(f.size / 3), Math.floor(f.size * 2 / 3), Math.max(0, f.size - P)]) parts.push(f.slice(at, at + P));
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', await new Blob(parts).arrayBuffer()));
  return Array.from(h.slice(0, 10), x => x.toString(16).padStart(2, '0')).join('');
}
const headOf = async f => new Uint8Array(await f.slice(0, 1200).arrayBuffer());
async function roomFor(n){ try { const e = await navigator.storage.estimate(); if (e.quota && e.quota - e.usage < n * 1.15 + 2e7) return false; } catch (e) {} return true; }
const mb = n => n >= 1e6 ? Math.round(n / 1e6) + ' MB' : Math.max(1, Math.round(n / 1000)) + ' KB';
async function addFiles(files, od){
  const list = Array.from(files || []).filter(Boolean); if (!list.length) return [];
  const added = [], bad = [];
  let jobs = [], imgs = [];
  for (const f of list) { const k = YBook.kind(f.name, await headOf(f)); if (!k.k) bad.push([f.name, k.why]); else if (k.k === 'img' && !od) imgs.push(f); else jobs.push({f:f, k:k.k, name:f.name}); }
  // several pictures picked together are the pages of one book
  if (imgs.length) { imgs.sort((a, b) => YBook.natural(a.name, b.name)); jobs.push({f:imgs.length > 1 ? new Blob(imgs) : imgs[0], pics:imgs, k:'img', name:imgs[0].name}); }
  for (const j of jobs) {
    LIB.busy = 'Adding ' + YBook.titleFrom(j.name) + '…'; if (cur().name === 'books') refresh();
    try {
      if (!await roomFor(j.f.size)) throw new Error('This device doesn\'t have room for it (' + mb(j.f.size) + ').');
      const id = await bookId(j.f), file = j.pics ? {pics:j.pics.map(p => p.slice(0, p.size, p.type || 'image/jpeg'))} : j.f, had = bookOf(id);
      let bk = null, info = {};
      try { bk = await openEngine(j.k, file); info = {t:(bk.title || '').slice(0, 160), a:(bk.author || '').slice(0, 120), n:bk.n}; const c = await coverOf(bk); if (c) { await LDB.put('covers', c, id); const o = LIB.covers.get(id); if (o) URL.revokeObjectURL(o); LIB.covers.set(id, URL.createObjectURL(c)); } }
      finally { if (bk) bk.close(); }
      await LDB.put('files', file, id); LIB.have.add(id);
      if (!had) putBook(id, Object.assign({k:j.k, z:j.f.size, add:Date.now(), c:[], f:false}, info, {t:info.t || YBook.titleFrom(j.name), od:od || null, fn:String(j.name).slice(0, 160)}));
      else if (od && !had.od) putBook(id, {od:od});
      added.push(id);
    } catch (e) { bad.push([j.name, e && e.name === 'QuotaExceededError' ? 'This device is out of room.' : (e && e.message) || 'It couldn\'t be opened.']); }
  }
  LIB.busy = ''; try { if (added.length) ibAskPersist(); } catch (e) {}
  refresh();
  if (bad.length) openSheet(sheetHead(added.length ? 'Some files weren\'t added' : 'That didn\'t open') + '<div class="sh-body">' + bad.map(b => '<div class="bkbad"><b>' + esc(b[0]) + '</b><span>' + esc(b[1]) + '</span></div>').join('') + '</div><div class="sh-foot"><button class="btn primary big" data-act="closesheet">OK</button></div>', {label:'Files that weren\'t added'});
  else if (added.length) toast(added.length === 1 ? 'Added ' + bookOf(added[0]).t : 'Added ' + plural(added.length, 'book'), added.length === 1 ? {label:'Open', fn:() => openBook(added[0])} : null);
  return added;
}
async function coverOf(bk){
  try {
    const src = await bk.cover(); if (!src) return null;
    const im = src instanceof Blob ? await createImageBitmap(src) : src, s = Math.min(1, 360 / im.width), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(im.width * s)); c.height = Math.max(1, Math.round(im.height * s));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(r, 'image/jpeg', 0.8));
  } catch (e) { return null; }
}
function pickFiles(forId){
  let i = $('#bkfile'); if (i) i.remove();
  i = document.createElement('input'); i.type = 'file'; i.id = 'bkfile'; i.multiple = !forId; i.className = 'vh'; i.accept = 'application/*,text/*,image/*,.pdf,.epub,.mobi,.azw,.azw3,.cbz,.cbr,.docx'; i.tabIndex = -1; i.setAttribute('aria-hidden', 'true');
  document.body.appendChild(i);
  i.addEventListener('change', async () => {
    const fs = Array.from(i.files || []); i.remove(); closeSheet(); if (!fs.length) return;
    const got = await addFiles(fs);
    if (forId && got.length) { if (got.indexOf(forId) >= 0) openBook(forId); else toast('That\'s a different file, so it was added as its own book.'); }
  });
  i.click();
}
function addSheet(){
  openSheet(sheetHead('Add books') + '<div class="sh-body"><button class="uwopen" data-act="bkpick">' + icon('folder') + '<span><b>Choose files</b><small>From this device. If the OneDrive app is installed, it may be listed in the file picker too.</small></span></button>'
    + '<button class="uwopen" data-act="odopen">' + icon('globe') + '<span><b>Browse OneDrive</b><small>' + (OD.client() ? 'Pick a folder or a book. YumYum can only read, never change anything.' : 'Needs a one-time setup first') + '</small></span></button>'
    + '<p class="hint">Opens: PDF, EPUB, MOBI, AZW, AZW3, CBZ, CBR, Word (.docx), text, web pages (.html), JPG and PNG. Books locked by the store that sold them (DRM) won\'t open.</p></div>', {label:'Add books'});
}

/* one book's options */
function bookMenu(id){
  const b = bookOf(id); if (!b) return;
  const here = bookHere(b);
  menuSheet([mi('bkopen', 'home', 'Open', id), mi('bkfav', b.f ? 'heartf' : 'heart', b.f ? 'Remove from favorites' : 'Add to favorites', id), mi('bkedit', 'edit', 'Title, author and categories', id),
    here ? (b.od ? mi('bkoff', 'x', 'Take it off this device<small class="msub">It stays in your OneDrive and on your shelf</small>', id) : '') : mi('bkget', 'download', b.od ? 'Keep it on this device' : 'Add its file to this device', id),
    mi('bkdel', 'trash', 'Remove from my books', id, 'danger')], b.t);
}
function bookEdit(id){
  const b = bookOf(id); if (!b) return;
  openSheet(sheetHead('About this book') + '<form class="sh-body" id="bkform" autocomplete="off"><div class="field"><label class="lbl" for="bk-t">Title</label><input class="inp" id="bk-t" maxlength="160" value="' + esc(b.t) + '"></div><div class="field"><label class="lbl" for="bk-a">Author</label><input class="inp" id="bk-a" maxlength="120" value="' + esc(b.a || '') + '"></div>'
    + '<div class="field"><label class="lbl" for="bk-c">Categories <span class="opt">separate with commas</span></label><input class="inp" id="bk-c" maxlength="200" placeholder="Mexican, Magazines, Baking" value="' + esc((b.c || []).join(', ')) + '"></div>'
    + '<p class="hint">' + esc(YBook.NAMES[b.k] || '') + ' · ' + mb(b.z || 0) + (b.fn ? ' · ' + esc(b.fn) : '') + '</p></form><div class="sh-foot"><button class="btn primary big" type="submit" form="bkform">Save</button></div>', {label:'About this book'});
  $('#bkform').addEventListener('submit', e => { e.preventDefault(); const c = Array.from(new Set($('#bk-c').value.split(',').map(x => x.trim().slice(0, 30)).filter(Boolean))).slice(0, 12); putBook(id, {t:$('#bk-t').value.trim() || b.t, a:$('#bk-a').value.trim(), c:c}); closeSheet(); toast('Saved'); });
}
async function bookRemove(id){
  const b = bookOf(id); closeSheet(); if (!b) return;
  const rs = list().filter(r => r.book && r.book.id === id).length;
  if (!await confirmBox({title:'Remove “' + b.t + '”?', msg:'It comes off your shelf on all your devices, with its bookmarks and your place in it.' + (b.od ? ' The file in your OneDrive isn\'t touched.' : bookHere(b) ? ' YumYum\'s copy on this device is deleted.' : '') + (rs ? ' The ' + plural(rs, 'recipe') + ' you saved from it stay' + (rs === 1 ? 's.' : '.') : ''), ok:'Remove'})) return;
  const s = {['bk:' + id]:{gone:Date.now()}}; if (bookPos(id)) s['bp:' + id] = {gone:Date.now(), p:0, s:0, f:0}; bookMarks(id).forEach(m => { s['bm:' + id + ':' + m.id] = {gone:Date.now()}; });
  putSettings(s); await bookDrop(id, true); toast('Removed');
}
async function bookDrop(id, cover){ LIB.have.delete(id); try { await LDB.del('files', id); if (cover) await LDB.del('covers', id); } catch (e) {} if (cover) { const u = LIB.covers.get(id); if (u) URL.revokeObjectURL(u); LIB.covers.delete(id); } refresh(); }
// the file to open: this device's copy, else a fresh one from OneDrive (kept only while it's open, unless asked to keep it)
async function bookFile(b, keep){
  if (LIB.tmp.has(b.id) && !keep) return LIB.tmp.get(b.id);
  if (bookHere(b)) { const f = await LDB.get('files', b.id); if (f) return f; LIB.have.delete(b.id); }
  if (!b.od) { const e = new Error('This book\'s file isn\'t on this device.'); e.pick = true; throw e; }
  const f = await OD.download(b.od);
  if (keep) { if (!await roomFor(f.size)) throw new Error('This device doesn\'t have room for it (' + mb(f.size) + ').'); await LDB.put('files', f, b.id); LIB.have.add(b.id); refresh(); } else { LIB.tmp.clear(); LIB.tmp.set(b.id, f); }
  return f;
}

/* ---------- OneDrive, read only (Microsoft Graph, sign-in with PKCE in the page, no server and no secret) ---------- */
// Needs an app registration made once in Microsoft's portal; its Application (client) ID is a public number, not a password,
// and is typed in here. YumYum asks only for Files.Read. The sign-in happens on Microsoft's own page. The access token is
// kept in memory; the refresh token (Microsoft ends it after 24 hours for web apps) only in this tab's sessionStorage, gone
// when YumYum is closed. Neither is ever synced, backed up, logged or put in an address.
const OD = (function(){
  const AUTH = 'https://login.microsoftonline.com/consumers/oauth2/v2.0/', GRAPH = 'https://graph.microsoft.com/v1.0', SCOPE = 'Files.Read offline_access', K = 'yyt-od-client', RT = 'yyt-od-rt', PK = 'yyt-od-pk';
  let tok = '', until = 0;
  const get = (s, k) => { try { return s.getItem(k) || ''; } catch (e) { return ''; } }, set = (s, k, v) => { try { v ? s.setItem(k, v) : s.removeItem(k); } catch (e) {} };
  const client = () => { const c = get(localStorage, K); return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(c) ? c : ''; };
  const back = () => location.origin + location.pathname;
  const b64 = u => btoa(String.fromCharCode.apply(null, u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const rnd = n => b64(crypto.getRandomValues(new Uint8Array(n)));
  async function signIn(){
    const v = rnd(48), st = rnd(18), ch = b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v))));
    set(sessionStorage, PK, JSON.stringify({v:v, st:st, at:Date.now()}));
    location.href = AUTH + 'authorize?' + new URLSearchParams({client_id:client(), response_type:'code', redirect_uri:back(), response_mode:'fragment', scope:SCOPE, state:st, code_challenge:ch, code_challenge_method:'S256'});
  }
  async function token(body){
    const r = await fetch(AUTH + 'token', {method:'POST', headers:{'content-type':'application/x-www-form-urlencoded'}, body:new URLSearchParams(Object.assign({client_id:client(), scope:SCOPE}, body)), credentials:'omit', referrerPolicy:'no-referrer'});
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) { out(); throw Object.assign(new Error('Sign in to OneDrive again.'), {signin:true}); }
    tok = j.access_token; until = Date.now() + (Math.max(60, +j.expires_in || 3600) - 60) * 1000; if (j.refresh_token) set(sessionStorage, RT, j.refresh_token);
    return tok;
  }
  // back from Microsoft's page: #code=…&state=… is taken out of the address first, then checked and traded for a token
  async function landed(){
    if (!/^#(?:.*&)?(?:code|error)=/.test(location.hash) || !get(sessionStorage, PK)) return false;
    const p = new URLSearchParams(location.hash.slice(1)); let k = {}; try { k = JSON.parse(get(sessionStorage, PK)); } catch (e) {}
    set(sessionStorage, PK, ''); try { history.replaceState(null, '', location.pathname); } catch (e) {}
    if (!p.get('code') || !k.st || p.get('state') !== k.st || Date.now() - k.at > 900e3) { toast(p.get('error') === 'access_denied' ? 'OneDrive wasn\'t connected.' : 'That sign-in didn\'t finish. Try again.'); return true; }
    try { await token({grant_type:'authorization_code', code:p.get('code'), redirect_uri:back(), code_verifier:k.v}); go({name:'od'}); } catch (e) { toast(e.message); }
    return true;
  }
  async function access(){ if (tok && Date.now() < until) return tok; const r = get(sessionStorage, RT); if (r && client()) return token({grant_type:'refresh_token', refresh_token:r}); throw Object.assign(new Error('Sign in to OneDrive to open this book.'), {signin:true}); }
  async function api(path){
    if (navigator.onLine === false) throw new Error('You\'re offline. Books kept on this device still open.');
    for (let i = 0; i < 2; i++) {
      const r = await fetch(GRAPH + path, {headers:{Authorization:'Bearer ' + await access()}, credentials:'omit', referrerPolicy:'no-referrer'}).catch(e => { if (e.signin) throw e; throw new Error('Couldn\'t reach OneDrive. Check your connection.'); });
      if (r.status === 401 && !i) { tok = ''; continue; }
      if (r.status === 404) throw new Error('That file isn\'t in your OneDrive anymore.');
      if (r.status === 429 || r.status >= 500) throw new Error('OneDrive is busy. Try again in a minute.');
      if (!r.ok) throw Object.assign(new Error('OneDrive said no to that. Sign in again.'), {signin:r.status === 401 || r.status === 403});
      return r.json();
    }
  }
  const FILE = /\.(?:pdf|epub|mobi|azw3?|cbz|cbr|docx|txt|x?html?|jpe?g|png)$/i;
  async function folder(id){
    const out = []; let p = '/me/drive/' + (id ? 'items/' + encodeURIComponent(id) : 'root') + '/children?$select=id,name,size,folder,file&$top=200';
    for (let i = 0; p && i < 10; i++) { const j = await api(p); (j.value || []).forEach(x => { if (x.folder) out.push({id:x.id, n:x.name, dir:true, c:x.folder.childCount}); else if (x.file && FILE.test(x.name)) out.push({id:x.id, n:x.name, z:x.size}); }); const nx = j['@odata.nextLink'] || ''; p = nx.indexOf(GRAPH + '/') === 0 ? nx.slice(GRAPH.length) : ''; }
    return out.sort((a, b) => (b.dir ? 1 : 0) - (a.dir ? 1 : 0) || YBook.natural(a.n, b.n));
  }
  async function download(o){
    const j = await api('/me/drive/items/' + encodeURIComponent(o.id) + '?$select=id,name,size,@microsoft.graph.downloadUrl'), u = j['@microsoft.graph.downloadUrl'];
    let h = ''; try { const x = new URL(u); if (x.protocol === 'https:') h = x.hostname; } catch (e) {}
    if (!/(?:^|\.)(?:1drv\.com|sharepoint\.com|microsoftpersonalcontent\.com|livefilestore\.com|onedrive\.com)$/.test(h)) throw new Error('OneDrive didn\'t give a safe address for that file.');
    const r = await fetch(u, {credentials:'omit', referrerPolicy:'no-referrer'}).catch(() => null); if (!r || !r.ok) throw new Error('The book didn\'t download. Check your connection and try again.'); // no token on this address
    const b = await r.blob(); return new File([b], j.name || o.n || 'book');
  }
  function out(){ tok = ''; until = 0; set(sessionStorage, RT, ''); set(sessionStorage, PK, ''); }
  return {client, setClient:v => set(localStorage, K, String(v || '').trim().toLowerCase()), back, signIn, landed, folder, download, signedIn:() => !!(tok || get(sessionStorage, RT)), out, _expire:() => { until = 0; }};
})();
const ODV = {path:[], items:null, err:null, busy:false, pick:new Set()};
async function odLoad(){
  ODV.items = null; ODV.err = null; ODV.pick.clear(); const f = ODV.path[ODV.path.length - 1], at = ODV.path.length; refresh();
  try { const it = await OD.folder(f && f.id); if (ODV.path.length === at) ODV.items = it; } catch (e) { ODV.err = e; }
  refresh();
}
V.od = () => {
  const head = backBar('<div class="ph-t"><h1 class="title sm">OneDrive</h1><p class="ph-sub">' + esc(ODV.path.length ? ODV.path.map(x => x.n).join(' / ') : 'Read only') + '</p></div>' + (OD.signedIn() ? '<button class="btn ghost sm" data-act="odout">Sign out</button>' : '')) + '<div class="wrap">';
  if (!OD.client()) return head + '<section class="panel"><h2>One-time setup</h2><p>Microsoft only lets an app browse your OneDrive after it\'s registered in Microsoft\'s portal under your own account. That gives you an Application (client) ID. It\'s a public number, not a password.</p><ol class="odsteps"><li>In Microsoft Entra, open App registrations, then New registration.</li><li>Pick “Personal Microsoft accounts only”.</li><li>Add a redirect address of the kind “Single-page application”: <code>' + esc(OD.back()) + '</code></li><li>Copy the Application (client) ID here.</li></ol><form id="odform" class="ncform"><input class="inp" id="odid" placeholder="00000000-0000-0000-0000-000000000000" aria-label="Application (client) ID" autocomplete="off" maxlength="40"><button class="btn primary" type="submit">Save</button></form><p class="hint">Until then, Choose files works, and OneDrive may show up in your phone\'s file picker if its app is installed.</p></section></div>';
  if (!OD.signedIn() || (ODV.err && ODV.err.signin)) return head + '<div class="empty"><h3>Connect OneDrive</h3><p>You sign in on Microsoft\'s page. YumYum gets permission to read files, not to change or delete them, and never sees your password. Microsoft asks again about once a day.</p><button class="btn primary" data-act="odin">Sign in with Microsoft</button><button class="btn ghost" data-act="odreset">Change the client ID</button></div></div>';
  let h = head + (ODV.path.length ? '<button class="btn ghost sm" data-act="odup">' + icon('back') + 'Up a folder</button>' : '');
  if (LIB.busy) h += '<p class="readst bkbusy" role="status"><span class="spin sm"></span>' + esc(LIB.busy) + '</p>';
  if (ODV.err) return h + '<div class="empty small"><h3>OneDrive didn\'t answer</h3><p>' + esc(ODV.err.message) + '</p><button class="btn ghost" data-act="odretry">Try again</button></div></div>';
  if (!ODV.items) return h + '<p class="readst" role="status"><span class="spin sm"></span>Opening…</p></div>';
  const have = new Set(books().map(b => b.od && b.od.id).filter(Boolean)), f = ODV.items.filter(x => !x.dir);
  return h + (ODV.items.length ? '<div class="odl">' + ODV.items.map(x => x.dir ? '<button class="odi" data-act="oddir" data-id="' + esc(x.id) + '" data-n="' + esc(x.n) + '">' + icon('folder') + '<span><b>' + esc(x.n) + '</b><small>' + plural(x.c || 0, 'item') + '</small></span>' + icon('back', 'flip') + '</button>'
      : '<button class="odi' + (ODV.pick.has(x.id) ? ' on' : '') + '" data-act="odpick" data-id="' + esc(x.id) + '" aria-pressed="' + ODV.pick.has(x.id) + '"' + (have.has(x.id) ? ' disabled' : '') + '><span class="odck">' + icon('check') + '</span><span><b>' + esc(x.n) + '</b><small>' + (have.has(x.id) ? 'On your shelf' : mb(x.z || 0)) + '</small></span></button>').join('') + '</div>' : '<div class="empty small"><h3>No books in this folder</h3></div>')
    + (f.length ? '<div class="odfoot"><button class="btn ghost" data-act="odall">' + (ODV.pick.size ? 'Clear' : 'Pick all') + '</button><button class="btn primary" data-act="odadd"' + (ODV.pick.size && !LIB.busy ? '' : ' disabled') + '>Add ' + (ODV.pick.size ? plural(ODV.pick.size, 'book') : 'books') + '</button></div>' : '') + '</div>';
};
async function odAdd(){
  const pick = (ODV.items || []).filter(x => ODV.pick.has(x.id)); let n = 0;
  for (const x of pick) {
    LIB.busy = 'Getting ' + x.n + '…'; refresh();
    try { const f = await OD.download({id:x.id, n:x.n}); n += (await addFiles([f], {id:x.id, n:x.n.slice(0, 160)})).length; } catch (e) { LIB.busy = ''; if (e.signin) { ODV.err = e; refresh(); return; } toast(x.n + ': ' + e.message); }
  }
  LIB.busy = ''; ODV.pick.clear(); refresh(); if (n) toast('Added ' + plural(n, 'book') + ' from OneDrive', {label:'See them', fn:() => go({name:'books', tab:true})});
}
function libMount(r){
  if (r.name === 'books') mountBooks();
  if (r.name === 'od') { const f = $('#odform'); if (f) f.addEventListener('submit', e => { e.preventDefault(); OD.setClient($('#odid').value); if (!OD.client()) { toast('That doesn\'t look like a client ID.'); return; } refresh(); }); else if (OD.client() && OD.signedIn() && !ODV.items && !ODV.err && !ODV.busy) { ODV.busy = true; odLoad().then(() => { ODV.busy = false; }); } }
}
Object.assign(B3_ACTS, {
  segyums: () => { if (cur().name !== 'yums') go({name:'yums'}); }, segbooks: () => go({name:'books', tab:true}),
  bkadd: () => addSheet(), bkpick: () => pickFiles(), bkcat: t => { LIB.cat = t.dataset.k; refresh(); }, bksort: t => { LIB.sort = t.dataset.k; refresh(); }, bkclear: () => { LIB.q = ''; LIB.cat = ''; refresh(); },
  bkopen: t => { closeSheet(); openBook(t.dataset.id); }, bkmenu: t => bookMenu(t.dataset.id), bkedit: t => { closeSheet(); setTimeout(() => bookEdit(t.dataset.id), 60); },
  bkfav: t => { const b = bookOf(t.dataset.id); closeSheet(); if (b) { putBook(b.id, {f:!b.f}); toast(b.f ? 'Removed from favorites' : 'Added to favorites'); } },
  bkoff: t => { closeSheet(); bookDrop(t.dataset.id).then(() => toast('Off this device. It opens from OneDrive now.')); }, bkdel: t => bookRemove(t.dataset.id),
  bkget: async t => { const b = bookOf(t.dataset.id); closeSheet(); if (!b) return; if (!b.od) { pickFiles(b.id); return; } LIB.busy = 'Getting ' + b.t + '…'; refresh(); try { await bookFile(b, true); toast('Kept on this device. It opens offline now.'); } catch (e) { toast(e.message); if (e.signin) go({name:'od'}); } LIB.busy = ''; refresh(); },
  odopen: () => { closeSheet(); ODV.path = []; ODV.items = null; ODV.err = null; go({name:'od'}); }, odin: () => OD.signIn(), odout: () => { OD.out(); ODV.items = null; ODV.path = []; refresh(); }, odreset: () => { OD.out(); OD.setClient(''); ODV.err = null; refresh(); },
  oddir: t => { ODV.path.push({id:t.dataset.id, n:t.dataset.n}); odLoad(); }, odup: () => { ODV.path.pop(); odLoad(); }, odretry: () => odLoad(), odpick: t => { const i = t.dataset.id; ODV.pick.has(i) ? ODV.pick.delete(i) : ODV.pick.add(i); refresh(); },
  odall: () => { if (ODV.pick.size) ODV.pick.clear(); else { const have = new Set(books().map(b => b.od && b.od.id)); ODV.items.filter(x => !x.dir && !have.has(x.id)).forEach(x => ODV.pick.add(x.id)); } refresh(); }, odadd: () => odAdd()
});

