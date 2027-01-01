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
const LIB = {have:new Set(), covers:new Map(), loaded:false, sort:'open', q:'', cat:'', busy:'', tmp:new Map(), dl:null};
const bookOf = id => { const b = Store.settings['bk:' + id]; return b && !b.gone ? Object.assign({id:id}, b) : null; };
const books = () => Object.keys(Store.settings).filter(k => k.slice(0, 3) === 'bk:').map(k => bookOf(k.slice(3))).filter(Boolean);
const bookPos = id => Store.settings['bp:' + id] || null;
const bookMarks = id => Object.keys(Store.settings).filter(k => k.indexOf('bm:' + id + ':') === 0 && !Store.settings[k].gone).map(k => Object.assign({id:k.split(':')[2]}, Store.settings[k])).sort((a, b) => a.s - b.s || a.f - b.f);
// magazines have their own section; the name says so, or a person does under Title, author and kind
const isMag = n => /\b(?:magazine|quarterly|weekly|monthly|issue|vol(?:ume)?\.?\s*\d+)\b|\b(?:jan|feb|mar|apr|may|june?|july?|aug|sept?|oct|nov|dec)[a-z]*[\s_.-]+(?:\d{1,2}[\s_.,-]+)?(?:19|20)\d\d\b|\b(?:spring|summer|fall|autumn|winter|holiday)[\s_.-]+(?:19|20)\d\d\b/i.test(String(n || ''));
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
const bookSeg = on => '<div class="seg2 rbseg" role="tablist" aria-label="Yums or books"><button role="tab" aria-selected="' + (on === 'yums') + '"' + (on === 'yums' ? ' class="on"' : '') + ' data-act="segyums">Yums</button><button role="tab" aria-selected="' + (on === 'books') + '"' + (on === 'books' ? ' class="on"' : '') + ' data-act="segbooks">Books</button></div>';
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
    + '<small class="bk-w">' + (here ? icon('check') + 'Downloaded' : b.od ? icon('globe') + 'In OneDrive' : icon('download') + 'Not on this device') + '</small></button>'
    + '<button class="iconbtn bk-m" data-act="bkmenu" data-id="' + esc(b.id) + '" aria-label="Options for ' + esc(b.t) + '">' + icon('more') + '</button></article>';
}
function shelfItems(){
  const q = LIB.q.trim().toLowerCase(), c = LIB.cat;
  const l = books().filter(b => (!q || (b.t + ' ' + (b.a || '') + ' ' + (b.c || []).join(' ')).toLowerCase().indexOf(q) >= 0) && (!c || (c === '_fav' ? b.f : c === '_here' ? bookHere(b) : c === '_mag' ? b.mg : c === '_bk' ? !b.mg : (b.c || []).indexOf(c) >= 0)));
  return shelfSort(l);
}
function shelfSort(l){
  const s = LIB.sort, by = k => (x, y) => String(x[k] || '\uffff').localeCompare(String(y[k] || '\uffff'), 'en', {numeric:true, sensitivity:'base'});
  return l.sort(s === 't' ? by('t') : s === 'a' ? by('a') : s === 'add' ? (x, y) => (y.add || 0) - (x.add || 0) : (x, y) => (y.open || y.add || 0) - (x.open || x.add || 0));
}
function shelfHTML(){
  const all = books(), l = shelfItems();
  if (!all.length) return '<div class="empty"><h3>Your bookshelf is empty</h3><p>Add cookbooks, magazines and other eBooks you own. PDF and EPUB work best. MOBI, AZW3, CBZ, CBR, Word, text, web pages and pictures open too.</p><button class="btn primary" data-act="bkadd">' + icon('plus') + 'Add a book</button></div>';
  if (!LIB.cat && !LIB.q.trim() && LIB.sort === 'open' && all.length > 3) return shelfRows(all);
  return l.length ? '<div class="bkgrid">' + l.map(bookCard).join('') + '</div>' : '<div class="empty small"><h3>No books match</h3><p>Try another word or category.</p><button class="btn ghost" data-act="bkclear">Show all books</button></div>';
}
// the front of the Library: a row for each part that has something in it, then every cookbook
function shelfRows(all){
  const by = f => all.slice().sort((x, y) => (y[f] || y.add || 0) - (x[f] || x.add || 0)), sec = (t, k, l, grid) => l.length ? '<section class="sec bksec"><div class="sec-h"><h2>' + t + '</h2>' + (k ? '<button class="link" data-act="bkcat" data-k="' + k + '" aria-label="See all: ' + t + '">See all</button>' : '') + '</div><div class="' + (grid ? 'bkgrid' : 'row scroll-x') + '"' + (grid ? '' : ' data-sx="bk' + k + t.length + '"') + '>' + l.map(bookCard).join('') + '</div></section>' : '';
  const ck = shelfSort(all.filter(b => !b.mg)), here = all.filter(bookHere), recent = by('add').filter(b => Date.now() - (b.add || 0) < 30 * 864e5).slice(0, 8);
  return sec('Favorites', '_fav', by('open').filter(b => b.f).slice(0, 12)) + sec('Recently added', '', recent) + sec('My cookbooks', '_bk', ck, true) + sec('Magazines', '_mag', by('open').filter(b => b.mg).slice(0, 12)) + sec('Downloaded', '_here', here.sort((x, y) => (y.open || y.add || 0) - (x.open || x.add || 0)).slice(0, 12));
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
  let h = rootHead('Books', all.length ? plural(all.length, 'book') : 'Cookbooks and magazines you own', '<button class="btn primary sm" data-act="bkadd">' + icon('plus') + 'Add</button>') + '<div class="wrap">' + bookSeg('books') + busyHTML();
  if (all.length) {
    h += continueCard()
      + '<div class="searchbox">' + icon('search') + '<input id="lq" type="search" enterkeyhint="search" placeholder="Search your books" autocomplete="off" aria-label="Search your books" value="' + esc(LIB.q) + '"></div>'
      + '<div class="chips scroll-x" data-sx="bkc">' + [['', 'All'], ['_bk', 'My cookbooks'], ['_mag', 'Magazines'], ['_fav', 'Favorites'], ['_here', 'Downloaded']].concat(cats.map(c => [c, c])).map(c => '<button class="chip' + (LIB.cat === c[0] ? ' on' : '') + '" data-act="bkcat" data-k="' + esc(c[0]) + '" aria-pressed="' + (LIB.cat === c[0]) + '">' + esc(c[1]) + '</button>').join('') + '</div>'
      + '<div class="chips scroll-x bksorts" data-sx="bks" role="group" aria-label="Sort">' + BOOK_SORTS.map(s => '<button class="chip' + (LIB.sort === s[0] ? ' on' : '') + '" data-act="bksort" data-k="' + s[0] + '" aria-pressed="' + (LIB.sort === s[0]) + '">' + s[1] + '</button>').join('') + '</div>';
  }
  return h + '<button class="uwopen odgo" data-act="odopen">' + icon('globe') + '<span><b>Browse OneDrive</b><small>' + esc(!OD.client() ? 'Needs a one-time setup first' : Store.settings.odhome ? Store.settings.odhome.n : 'Open your cookbook folder') + '</small></span>' + icon('back', 'flip') + '</button><div id="shelf">' + shelfHTML() + '</div><p class="hint bkpriv">Your books stay on this device or in your OneDrive. Only titles, bookmarks and your place sync.</p></div>';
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
      try { bk = await openEngine(j.k, file); info = {t:(bk.title || '').replace(/&amp;/g, '&').replace(/&#0?39;|&apos;/g, '\'').replace(/&quot;/g, '"').slice(0, 160), a:(bk.author || '').slice(0, 120), n:bk.n}; const c = await coverOf(bk); if (c) { await LDB.put('covers', c, id); const o = LIB.covers.get(id); if (o) URL.revokeObjectURL(o); LIB.covers.set(id, URL.createObjectURL(c)); } }
      finally { if (bk) bk.close(); }
      await LDB.put('files', file, id); LIB.have.add(id);
      if (!had) putBook(id, Object.assign({k:j.k, z:j.f.size, add:Date.now(), c:[], f:false, mg:isMag(j.name + ' ' + (info.t || '')) ? 1 : 0}, info, {t:info.t || YBook.titleFrom(j.name), od:od || null, fn:String(j.name).slice(0, 160)}));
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
  menuSheet([mi('bkopen', 'home', 'Open', id), mi('bkfav', b.f ? 'heartf' : 'heart', b.f ? 'Remove from favorites' : 'Add to favorites', id), mi('bkedit', 'edit', 'Title, author and kind', id),
    here ? (b.od ? mi('bkoff', 'x', 'Remove the download<small class="msub">The book stays in your OneDrive and your library</small>', id) + mi('bknew', 'download', 'Get the latest copy from OneDrive', id) : '') : mi('bkget', 'download', b.od ? 'Download it to read offline<small class="msub">' + mb(b.z || 0) + '</small>' : 'Add its file to this device', id),
    mi('bkdel', 'trash', 'Remove from my books', id, 'danger')], b.t);
}
function bookEdit(id){
  const b = bookOf(id); if (!b) return;
  openSheet(sheetHead('About this book') + '<form class="sh-body" id="bkform" autocomplete="off"><div class="field"><label class="lbl" for="bk-t">Title</label><input class="inp" id="bk-t" maxlength="160" value="' + esc(b.t) + '"></div><div class="field"><label class="lbl" for="bk-a">Author</label><input class="inp" id="bk-a" maxlength="120" value="' + esc(b.a || '') + '"></div>'
    + '<div class="field"><label class="lbl" for="bk-c">Categories <span class="opt">separate with commas</span></label><input class="inp" id="bk-c" maxlength="200" placeholder="Mexican, Magazines, Baking" value="' + esc((b.c || []).join(', ')) + '"></div>'
    + '<label class="bkok"><input type="checkbox" id="bk-m"' + (b.mg ? ' checked' : '') + '><span>It\'s a magazine</span></label><p class="hint">' + esc(YBook.NAMES[b.k] || '') + ' · ' + mb(b.z || 0) + (b.fn ? ' · ' + esc(b.fn) : '') + '</p></form><div class="sh-foot"><button class="btn primary big" type="submit" form="bkform">Save</button></div>', {label:'About this book'});
  $('#bkform').addEventListener('submit', e => { e.preventDefault(); const c = Array.from(new Set($('#bk-c').value.split(',').map(x => x.trim().slice(0, 30)).filter(Boolean))).slice(0, 12); putBook(id, {t:$('#bk-t').value.trim() || b.t, a:$('#bk-a').value.trim(), c:c, mg:$('#bk-m').checked ? 1 : 0}); closeSheet(); toast('Saved'); });
}
async function bookRemove(id){
  const b = bookOf(id); closeSheet(); if (!b) return;
  const rs = list().filter(r => r.book && r.book.id === id).length;
  if (!await confirmBox({title:'Remove “' + b.t + '”?', msg:'It comes off your shelf on all your devices, with its bookmarks and your place in it.' + (b.od ? ' The file in your OneDrive isn\'t touched.' : bookHere(b) ? ' YumYum\'s copy on this device is deleted.' : '') + (rs ? ' The ' + plural(rs, 'Yum') + ' you saved from it stay' + (rs === 1 ? 's.' : '.') : ''), ok:'Remove'})) return;
  const s = {['bk:' + id]:{gone:Date.now()}}; if (bookPos(id)) s['bp:' + id] = {gone:Date.now(), p:0, s:0, f:0}; bookMarks(id).forEach(m => { s['bm:' + id + ':' + m.id] = {gone:Date.now()}; });
  putSettings(s); await bookDrop(id, true); toast('Removed');
}
async function bookDrop(id, cover){ LIB.have.delete(id); try { await LDB.del('files', id); if (cover) await LDB.del('covers', id); } catch (e) {} if (cover) { const u = LIB.covers.get(id); if (u) URL.revokeObjectURL(u); LIB.covers.delete(id); } refresh(); }
// the file to open: this device's copy, else a fresh one from OneDrive (kept only while it's open, unless asked to keep it)
async function bookFile(b, keep, onp){
  if (LIB.tmp.has(b.id)) { const f = LIB.tmp.get(b.id); if (keep) { await LDB.put('files', f, b.id); LIB.have.add(b.id); refresh(); } return f; }
  if (bookHere(b)) { const f = await LDB.get('files', b.id); if (f) return f; LIB.have.delete(b.id); }
  if (!b.od) { const e = new Error('This book\'s file isn\'t on this device.'); e.pick = true; throw e; }
  const f = await odGet(b, keep, onp);
  if (keep) { await LDB.put('files', f, b.id); LIB.have.add(b.id); if (!LIB.covers.has(b.id) || !b.n) await bookLearn(b.id, f); refresh(); } else { LIB.tmp.clear(); LIB.tmp.set(b.id, f); }
  return f;
}
// a book added from OneDrive by name: its own title, author, length and cover, from the file
async function bookLearn(id, file, eng){
  const b = bookOf(id); if (!b) return; let bk = eng;
  try {
    if (!bk) bk = await openEngine(b.k, file);
    const ch = {n:bk.n}; if (b.od && b.t === YBook.titleFrom(b.od.n) && bk.title) ch.t = bk.title.slice(0, 160); if (!b.a && bk.author) ch.a = bk.author.slice(0, 120); if (b.n !== ch.n || ch.t || ch.a) putBook(id, ch);
    if (!LIB.covers.has(id) || !b.n) { const c = await coverOf(bk); if (c && bookOf(id)) { await LDB.put('covers', c, id); const o = LIB.covers.get(id); if (o) URL.revokeObjectURL(o); LIB.covers.set(id, URL.createObjectURL(c)); } }
  } catch (e) {} finally { if (bk && !eng) bk.close(); }
}

/* ---------- OneDrive, read only (Microsoft Graph, sign-in with PKCE in the page, no server and no secret) ---------- */
// Needs an app registration made once in Microsoft's portal; its Application (client) ID is a public number, not a password.
// YumYum asks only for Files.Read. The sign-in happens on Microsoft's own page. The access token is kept in memory; the
// refresh token (Microsoft ends it after 24 hours for web apps) only in this tab's sessionStorage, gone when YumYum is closed.
// Neither is ever synced, backed up, logged or put in an address.
// Signing out, signing in and changing the ID each start a new "turn" (gen): anything still on its way from an earlier turn
// is stopped, and an answer that comes back anyway is thrown away, so it can't sign anyone back in or show another account's files.
const OD_CLIENT = ''; // the ID, once YumYum is registered (then nobody has to type it)
const OD_TEST = 'https://yumyumtumtum-git-yumyum-30-yumyumtumtum.vercel.app/'; // the one preview address that can be registered: it stays the same from build to build
const OD = (function(){
  const AUTH = 'https://login.microsoftonline.com/consumers/oauth2/v2.0/', GRAPH = 'https://graph.microsoft.com/v1.0', SCOPE = 'Files.Read offline_access', K = 'yyt-od-client', RT = 'yyt-od-rt', PK = 'yyt-od-pk';
  let tok = '', until = 0, gen = 0, ctl = new AbortController(), fresh = null, acct = null;
  const get = (s, k) => { try { return s.getItem(k) || ''; } catch (e) { return ''; } }, set = (s, k, v) => { try { v ? s.setItem(k, v) : s.removeItem(k); } catch (e) {} };
  const client = () => { const c = get(localStorage, K) || OD_CLIENT; return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(c) ? c : ''; };
  const back = () => location.origin + location.pathname;
  const b64 = u => btoa(String.fromCharCode.apply(null, u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const rnd = n => b64(crypto.getRandomValues(new Uint8Array(n)));
  const stale = () => Object.assign(new Error('Stopped.'), {stale:true}), mine = g => { if (g !== gen) throw stale(); };
  const again = m => Object.assign(new Error(m || 'Sign in to OneDrive again.'), {signin:true});
  function out(){ gen++; ctl.abort(); ctl = new AbortController(); fresh = null; acct = null; tok = ''; until = 0; set(sessionStorage, RT, ''); set(sessionStorage, PK, ''); }
  async function signIn(){
    out(); const g = gen, v = rnd(48), st = rnd(18), ch = b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)))); mine(g);
    set(sessionStorage, PK, JSON.stringify({v:v, st:st, at:Date.now()}));
    location.href = AUTH + 'authorize?' + new URLSearchParams({client_id:client(), response_type:'code', redirect_uri:back(), response_mode:'fragment', scope:SCOPE, state:st, code_challenge:ch, code_challenge_method:'S256', prompt:'select_account'});
  }
  async function token(body){
    const g = gen; let r, j;
    try { r = await fetch(AUTH + 'token', {method:'POST', headers:{'content-type':'application/x-www-form-urlencoded'}, body:new URLSearchParams(Object.assign({client_id:client(), scope:SCOPE}, body)), credentials:'omit', referrerPolicy:'no-referrer', signal:ctl.signal}); j = await r.json().catch(() => ({})); }
    catch (e) { mine(g); throw new Error('Couldn\'t reach Microsoft. Check your connection.'); } // still signed in: a bad connection isn't a sign-out
    mine(g);
    if (r.status >= 500 || r.status === 429) throw new Error('Microsoft is busy. Try again in a minute.');
    if (!r.ok || !j.access_token) { out(); throw again(body.grant_type === 'refresh_token' ? 'Your OneDrive sign-in ended (Microsoft ends it after a day). Sign in again.' : ''); }
    tok = j.access_token; until = Date.now() + (Math.max(60, +j.expires_in || 3600) - 60) * 1000; if (j.refresh_token) set(sessionStorage, RT, j.refresh_token);
    return tok;
  }
  // back from Microsoft's page: #code=…&state=… is taken out of the address first, then checked and traded for a token
  async function landed(){
    if (!/^#(?:.*&)?(?:code|error)=/.test(location.hash) || !get(sessionStorage, PK)) return false;
    const p = new URLSearchParams(location.hash.slice(1)); let k = {}; try { k = JSON.parse(get(sessionStorage, PK)); } catch (e) {}
    set(sessionStorage, PK, ''); try { history.replaceState(history.state, '', location.pathname); } catch (e) {}
    if (!p.get('code') || !k.st || p.get('state') !== k.st || Date.now() - k.at > 900e3) { toast(p.get('error') === 'access_denied' ? 'OneDrive wasn\'t connected.' : 'That sign-in didn\'t finish. Try again.'); return true; }
    try { await token({grant_type:'authorization_code', code:p.get('code'), redirect_uri:back(), code_verifier:k.v}); odClear(); go({name:'od'}); } catch (e) { if (!e.stale) toast(e.message); }
    return true;
  }
  // one renewal at a time: everything that needs a token waits for the same one
  async function access(){
    if (tok && Date.now() < until) return tok;
    if (fresh) return fresh;
    const r = get(sessionStorage, RT); if (!r || !client()) throw again('Sign in to OneDrive first.');
    const f = fresh = token({grant_type:'refresh_token', refresh_token:r}); const done = () => { if (fresh === f) fresh = null; }; f.then(done, done);
    return f;
  }
  async function api(path){
    if (navigator.onLine === false) throw new Error('You\'re offline. Downloaded books still open.');
    const g = gen;
    for (let i = 0; ; i++) {
      const t = await access(); mine(g);
      let r, j; try { r = await fetch(GRAPH + path, {headers:{Authorization:'Bearer ' + t}, credentials:'omit', referrerPolicy:'no-referrer', signal:ctl.signal}); if (r.ok) j = await r.json(); } catch (e) { mine(g); throw new Error('Couldn\'t reach OneDrive. Check your connection.'); }
      mine(g);
      if (r.ok) return j;
      if (r.status === 401 && !i) { if (tok === t) { tok = ''; until = 0; } continue; }
      if (r.status === 429 && !i) { await sleep(Math.min(5, +r.headers.get('retry-after') || 2) * 1000); mine(g); continue; }
      if (r.status === 404 || r.status === 410) throw Object.assign(new Error('That file isn\'t in your OneDrive anymore.'), {gone:true});
      if (r.status === 429 || r.status >= 500) throw new Error('OneDrive is busy. Try again in a minute.');
      if (r.status === 401 || r.status === 403) { out(); throw again('OneDrive isn\'t letting YumYum in anymore. The permission may have been taken away. Sign in again to allow it.'); }
      throw new Error('OneDrive couldn\'t do that. Try again.');
    }
  }
  // whose OneDrive this is: files are only ever opened from the account they were added from
  async function drive(){ if (acct) return acct; const g = gen, j = await api('/me/drive?$select=id,owner'); mine(g); const w = (j.owner && j.owner.user) || {}; return (acct = {id:String(j.id || ''), n:String(w.displayName || w.email || '')}); }
  const FILE = /\.(?:pdf|epub|mobi|azw3?|cbz|cbr|docx|txt|x?html?|jpe?g|png)$/i, SEL = '$select=id,name,size,folder,file,cTag,parentReference';
  const tidy = v => (v || []).map(x => x.folder ? {id:x.id, n:x.name, dir:true, c:x.folder.childCount} : x.file && FILE.test(x.name) ? {id:x.id, n:x.name, z:x.size, ct:x.cTag || '', in:x.parentReference && x.parentReference.name || ''} : null).filter(Boolean);
  // one page of a folder or of a search; next is the way to the page after it
  async function page(path){ const j = await api(path), nx = j['@odata.nextLink'] || ''; return {items:tidy(j.value), next:nx.indexOf(GRAPH + '/') === 0 ? nx.slice(GRAPH.length) : ''}; }
  const folder = id => page('/me/drive/' + (id ? 'items/' + encodeURIComponent(id) : 'root') + '/children?' + SEL + '&$orderby=name&$top=100');
  const search = q => page('/me/drive/root/search(q=\'' + encodeURIComponent(q.replace(/'/g, '\'\'')) + '\')?' + SEL + '&$top=100');
  const MAX = 1.5e9;
  // o: {id, d}. -> {f (File), name, size, ct}. onp(got, total); sig stops it
  async function download(o, onp, sig, check){
    const a = await drive(); if (o.d && a.id && o.d !== a.id) throw Object.assign(new Error('This book is in a different OneDrive account than the one you\'re signed in to' + (a.n ? ' (' + a.n + ')' : '') + '.'), {other:true});
    const g = gen, j = await api('/me/drive/items/' + encodeURIComponent(o.id) + '?$select=id,name,size,cTag,@microsoft.graph.downloadUrl'), u = j['@microsoft.graph.downloadUrl'], size = +j.size || 0;
    let h = ''; try { const x = new URL(u); if (x.protocol === 'https:') h = x.hostname; } catch (e) {}
    if (!/(?:^|\.)(?:1drv\.com|sharepoint\.com|microsoftpersonalcontent\.com|livefilestore\.com|onedrive\.com)$/.test(h)) throw new Error('OneDrive didn\'t give a safe address for that file.');
    if (size > MAX) throw new Error('This file is too big to open (' + mb(size) + ').');
    if (check) await check(size);
    const c = new AbortController(), stop = () => c.abort(); if (sig) { if (sig.aborted) stop(); sig.addEventListener('abort', stop); } ctl.signal.addEventListener('abort', stop);
    const halt = () => { if (sig && sig.aborted) throw Object.assign(new Error('Stopped.'), {stopped:true}); mine(g); };
    try {
      halt(); const r = await fetch(u, {credentials:'omit', referrerPolicy:'no-referrer', signal:c.signal}); if (!r.ok || !r.body) throw new Error('no'); // no token on this address
      const rd = r.body.getReader(), big = []; let part = [], n = 0, got = 0;
      for (;;) { const x = await rd.read(); halt(); if (x.done) break; got += x.value.length; n += x.value.length; if (got > Math.max(size, 1) + 1024 || got > MAX) throw new Error('size'); part.push(x.value); if (n > 8e6) { big.push(new Blob(part)); part = []; n = 0; } if (onp) onp(got, size); }
      if (part.length) big.push(new Blob(part)); if (size && got !== size) throw new Error('short');
      return {f:new File(big, j.name || o.n || 'book'), name:String(j.name || o.n || ''), size:got, ct:j.cTag || ''};
    } catch (e) { c.abort(); halt(); throw e.stopped || e.stale ? e : new Error(e.message === 'size' ? 'That download didn\'t match the file, so it was stopped.' : 'The book didn\'t download all the way. Check your connection and try again.'); }
  }
  return {client, setClient:v => { out(); set(localStorage, K, String(v || '').trim().toLowerCase()); }, back, signIn, landed, folder, search, page, drive, download, signedIn:() => !!(tok || get(sessionStorage, RT)), out, _expire:() => { until = 0; }};
})();
// browsing: every load has a number, and only the newest one may show its answer
const ODV = {path:[], items:null, next:'', err:null, q:'', pick:new Set(), n:0, more:false};
function odClear(){ ODV.n++; Object.assign(ODV, {path:[], items:null, next:'', err:null, q:'', more:false}); ODV.pick.clear(); const h = Store.settings.odhome; if (h && h.id) ODV.path = [{id:h.id, n:h.n, d:h.d}]; }
async function odLoad(more){
  const my = ++ODV.n, live = () => my === ODV.n, f = ODV.path[ODV.path.length - 1];
  if (more) ODV.more = true; else { ODV.items = null; ODV.next = ''; ODV.pick.clear(); } ODV.err = null; refresh();
  try {
    const a = await OD.drive(); if (!live()) return;
    if (f && f.d && f.d !== a.id) { ODV.path = []; if (Store.settings.odhome) toast('Your cookbook folder is in a different OneDrive account, so this starts at the top.'); return odLoad(); }
    const r = await (more ? OD.page(ODV.next) : ODV.q ? OD.search(ODV.q) : OD.folder(f && f.id)); if (!live()) return;
    const it = more ? ODV.items.concat(r.items.filter(x => !ODV.items.some(y => y.id === x.id))) : r.items; ODV.next = r.next;
    ODV.items = ODV.q ? it : it.sort((a, b) => (b.dir ? 1 : 0) - (a.dir ? 1 : 0) || YBook.natural(a.n, b.n));
  } catch (e) { if (!live() || e.stale) return; if (e.gone && f && !ODV.q) { const h = Store.settings.odhome; if (h && h.id === f.id) putSettings({odhome:null}); ODV.err = new Error('That folder isn\'t in your OneDrive anymore.'); } else ODV.err = e; }
  ODV.more = false; if (live()) refresh();
}
const odAtHome = () => { const h = Store.settings.odhome, f = ODV.path[ODV.path.length - 1]; return !!(h && f && h.id === f.id); };
V.od = () => {
  const at = ODV.path[ODV.path.length - 1], head = backBar('<div class="ph-t"><h1 class="title sm">OneDrive</h1><p class="ph-sub">Read only. YumYum can\'t change your files.</p></div>' + (OD.signedIn() ? '<button class="btn ghost sm" data-act="odout">Sign out</button>' : '')) + '<div class="wrap">';
  const pv = window.YYT_PREVIEW && location.origin + '/' !== OD_TEST && !/^(?:localhost|127\.)/.test(location.hostname);
  if (pv) return head + '<section class="panel"><h2>Open the test address</h2><p>Microsoft only signs in to an address it knows, and this preview\'s address changes with every build. The test address always has the newest 3.0 preview.</p><a class="btn primary" href="' + OD_TEST + '">Open the test address</a></section></div>';
  if (!OD.client()) return head + '<section class="panel"><h2>One-time setup</h2><p>Microsoft only lets an app browse your OneDrive after it\'s registered in Microsoft\'s portal under your own account. That gives you an Application (client) ID. It\'s a public number, not a password.</p><ol class="odsteps"><li>In Microsoft Entra, open App registrations, then New registration.</li><li>Pick “Personal Microsoft accounts only”.</li><li>Add a redirect address of the kind “Single-page application”: <code>' + esc(OD.back()) + '</code></li><li>Copy the Application (client) ID here.</li></ol><form id="odform" class="ncform"><input class="inp" id="odid" placeholder="00000000-0000-0000-0000-000000000000" aria-label="Application (client) ID" autocomplete="off" maxlength="40"><button class="btn primary" type="submit">Save</button></form><p class="hint">Until then, Choose files works, and OneDrive may show up in your phone\'s file picker if its app is installed.</p></section></div>';
  if (!OD.signedIn() || (ODV.err && ODV.err.signin)) return head + '<div class="empty"><h3>Connect OneDrive</h3><p>' + (ODV.err && ODV.err.signin ? esc(ODV.err.message) + ' ' : '') + 'You sign in on Microsoft\'s page. YumYum gets permission to read files, not to change or delete them, and never sees your password. Microsoft asks again about once a day.</p><button class="btn primary" data-act="odin">Sign in with Microsoft</button>' + (OD_CLIENT ? '' : '<button class="btn ghost" data-act="odreset">Change the client ID</button>') + '</div></div>';
  let h = head + '<form id="odq" class="searchbox" role="search">' + icon('search') + '<input id="odq-i" type="search" enterkeyhint="search" placeholder="Search your OneDrive" autocomplete="off" aria-label="Search your OneDrive" value="' + esc(ODV.q) + '"></form>'
    + (ODV.q ? '<div class="odbar"><b>Results for “' + esc(ODV.q) + '”</b><button class="btn ghost sm" data-act="odunq">Back to folders</button></div>'
      : '<nav class="odcr scroll-x" data-sx="odcr" aria-label="Folders"><button data-act="odto" data-i="-1"' + (at ? '' : ' aria-current="page"') + '>OneDrive</button>' + ODV.path.map((x, i) => '<i aria-hidden="true">/</i><button data-act="odto" data-i="' + i + '"' + (i === ODV.path.length - 1 ? ' aria-current="page"' : '') + '>' + esc(x.n) + '</button>').join('') + '</nav>'
        + (at ? '<button class="btn ghost sm" data-act="odhome" aria-pressed="' + odAtHome() + '">' + icon(odAtHome() ? 'check' : 'pin') + (odAtHome() ? 'My cookbook folder' : 'Make this my cookbook folder') + '</button>' : '')) + busyHTML();
  if (ODV.err) return h + '<div class="empty small"><h3>OneDrive didn\'t answer</h3><p>' + esc(ODV.err.message) + '</p><button class="btn ghost" data-act="odretry">Try again</button></div></div>';
  if (!ODV.items) return h + '<p class="readst" role="status"><span class="spin sm"></span>' + (ODV.q ? 'Searching…' : 'Opening…') + '</p></div>';
  const have = new Set(books().map(b => b.od && b.od.id).filter(Boolean)), f = ODV.items.filter(x => !x.dir), np = ODV.pick.size;
  return h + (ODV.items.length ? '<div class="odl">' + ODV.items.map(x => x.dir ? '<button class="odi" data-act="oddir" data-id="' + esc(x.id) + '" data-n="' + esc(x.n) + '">' + icon('folder') + '<span><b>' + esc(x.n) + '</b><small>' + plural(x.c || 0, 'item') + '</small></span>' + icon('back', 'flip') + '</button>'
      : '<button class="odi' + (ODV.pick.has(x.id) ? ' on' : '') + '" data-act="odpick" data-id="' + esc(x.id) + '" aria-pressed="' + ODV.pick.has(x.id) + '"' + (have.has(x.id) ? ' disabled' : '') + '><span class="odck">' + icon('check') + '</span><span><b>' + esc(x.n) + '</b><small>' + (have.has(x.id) ? 'In your library' : mb(x.z || 0)) + (ODV.q && x.in ? ' · ' + esc(x.in) : '') + '</small></span></button>').join('') + '</div>' : '<div class="empty small"><h3>' + (ODV.q ? 'Nothing found' : 'No books in this folder') + '</h3>' + (ODV.next ? '<p>There\'s more to look through.</p>' : '') + '</div>')
    + (ODV.next ? '<button class="btn ghost wide" data-act="odmore"' + (ODV.more ? ' disabled' : '') + '>' + (ODV.more ? '<span class="spin sm"></span>Loading…' : 'Show more') + '</button>' : '')
    + (f.length ? '<div class="odfoot"><button class="btn ghost" data-act="odall">' + (np ? 'Clear' : 'Pick all') + '</button><button class="btn primary" data-act="odadd"' + (np ? '' : ' disabled') + '>Add ' + (np ? plural(np, 'book') : 'books') + '</button></div>' : '') + '</div>';
};
// onto the shelf without downloading anything: the name and where it is. The cover, title and author come the first time it opens
const KEXT = {azw:'mobi', azw3:'mobi', htm:'html', xhtml:'html', jpg:'img', jpeg:'img', png:'img'};
async function odAdd(){
  const pick = (ODV.items || []).filter(x => ODV.pick.has(x.id)); if (!pick.length) return;
  let a; try { a = await OD.drive(); } catch (e) { if (!e.stale) { ODV.err = e; refresh(); } return; }
  const s = {}, t = Date.now(), ids = []; for (let i = 0; i < pick.length; i++) {
    const x = pick[i], h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('od:' + a.id + ':' + x.id))), id = 'o' + Array.from(h.slice(0, 10), y => y.toString(16).padStart(2, '0')).join(''), ex = (x.n.match(/\.([a-z0-9]+)$/i) || ['', ''])[1].toLowerCase();
    ids.push(id); if (!bookOf(id)) s['bk:' + id] = {t:YBook.titleFrom(x.n), a:'', k:KEXT[ex] || ex, z:x.z || 0, c:[], f:false, mg:isMag(x.n) ? 1 : 0, add:t - i, fn:x.n.slice(0, 160), od:{id:x.id, d:a.id, n:x.n.slice(0, 160), c:x.ct || ''}};
  }
  putSettings(s); ODV.pick.clear(); refresh(); toast('Added ' + plural(ids.length, 'book') + '. ' + (ids.length === 1 ? 'It opens' : 'They open') + ' from OneDrive.', {label:'See ' + (ids.length === 1 ? 'it' : 'them'), fn:() => go({name:'books', tab:true})});
}
// the book's file from OneDrive, with progress and a way to stop. What OneDrive says now is kept: a new name, or that it changed
const isStop = e => !!(e && (e.stopped || e.stale));
async function odGet(b, keep, onp){
  const ctl = new AbortController(), job = LIB.dl = {id:b.id, t:b.t, got:0, size:b.z || 0, ctl:ctl, keep:keep}; let last = 0; busyNow();
  try {
    const r = await OD.download(b.od, (g, z) => { job.got = g; job.size = z; const t = Date.now(); if (t - last > 200 || g === z) { last = t; busyNow(); if (onp) onp(job); } }, ctl.signal, async z => { if (!await roomFor(z)) throw new Error('This device doesn\'t have room for it (' + mb(z) + ').'); });
    const k = YBook.kind(r.name, await headOf(r.f)); if (!k.k) throw new Error(k.why);
    const now = bookOf(b.id); if (!now) throw Object.assign(new Error('That book was removed.'), {stopped:true});
    const ch = {}, changed = !!(b.od.c && r.ct && b.od.c !== r.ct); if (b.od.n !== r.name || b.od.c !== r.ct) { ch.od = Object.assign({}, now.od, {n:r.name.slice(0, 160), c:r.ct}); ch.fn = r.name.slice(0, 160); if (now.t === YBook.titleFrom(b.od.n)) ch.t = YBook.titleFrom(r.name); }
    if (r.size !== now.z) ch.z = r.size; if (k.k !== now.k) ch.k = k.k; if (changed) ch.n = 0; if (Object.keys(ch).length) putBook(b.id, ch);
    if (changed) toast('This book was changed in OneDrive, so your place or bookmarks may be a little off.');
    return r.f;
  } finally { if (LIB.dl === job) LIB.dl = null; busyNow(); }
}
const dlSay = j => (j.size ? pct(j.got / j.size) + '% of ' + mb(j.size) : mb(j.got));
const busyIn = () => LIB.dl ? '<span class="bkdl"><span><b>Getting ' + esc(LIB.dl.t) + '</b><small>' + dlSay(LIB.dl) + '</small><span class="bkbar"><i style="width:' + (LIB.dl.size ? pct(LIB.dl.got / LIB.dl.size) : 5) + '%"></i></span></span><button class="btn ghost sm" data-act="bkstop">Cancel</button></span>' : LIB.busy ? '<p class="readst"><span class="spin sm"></span>' + esc(LIB.busy) + '</p>' : '';
const busyHTML = () => '<div class="bkbusy" id="bkbusy" role="status">' + busyIn() + '</div>';
function busyNow(){ const e = $('#bkbusy'); if (e) e.innerHTML = busyIn(); }
// a copy on this device for reading offline (again: a newer one from OneDrive, the old copy stays until it's all here)
async function bookKeep(id, again){
  const b = bookOf(id); closeSheet(); if (!b) return; if (!b.od) { pickFiles(b.id); return; }
  if (LIB.dl) { toast('Another book is still downloading.'); return; }
  try { if (again) { const f = await odGet(b, true); await LDB.put('files', f, id); await bookLearn(id, f); refresh(); toast('You have the latest copy.'); } else { await bookFile(b, true); toast('Downloaded. It opens offline now.'); } }
  catch (e) { if (isStop(e)) toast('Download canceled.'); else if (e.signin) { ODV.err = e; toast(e.message); go({name:'od'}); } else toast(e && e.name === 'QuotaExceededError' ? 'This device is out of room.' : e.message); }
}
function libMount(r){
  if (r.name === 'books') mountBooks();
  if (r.name === 'od') { const f = $('#odform'); if (f) f.addEventListener('submit', e => { e.preventDefault(); OD.setClient($('#odid').value); if (!OD.client()) { toast('That doesn\'t look like a client ID.'); return; } refresh(); }); else if (OD.client() && OD.signedIn() && !ODV.items && !ODV.err && !ODV.wait) { ODV.wait = true; setTimeout(() => { ODV.wait = false; if (cur().name === 'od' && !ODV.items && !ODV.err && !ODV.on) { ODV.on = true; odLoad().finally(() => { ODV.on = false; }); } }, 0); }
    const q = $('#odq'); if (q) q.addEventListener('submit', e => { e.preventDefault(); const v = $('#odq-i').value.trim().slice(0, 80); $('#odq-i').blur(); if (v === ODV.q) return; ODV.q = v; odLoad(); }); }
}
Object.assign(B3_ACTS, {
  segyums: () => { if (cur().name !== 'yums') go({name:'yums'}); }, segbooks: () => go({name:'books', tab:true}),
  bkadd: () => addSheet(), bkpick: () => pickFiles(), bkcat: t => { LIB.cat = t.dataset.k; refresh(); }, bksort: t => { LIB.sort = t.dataset.k; refresh(); }, bkclear: () => { LIB.q = ''; LIB.cat = ''; refresh(); },
  bkopen: t => { closeSheet(); openBook(t.dataset.id); }, bkmenu: t => bookMenu(t.dataset.id), bkedit: t => { closeSheet(); setTimeout(() => bookEdit(t.dataset.id), 60); },
  bkfav: t => { const b = bookOf(t.dataset.id); closeSheet(); if (b) { putBook(b.id, {f:!b.f}); toast(b.f ? 'Removed from favorites' : 'Added to favorites'); } },
  bkoff: t => { closeSheet(); bookDrop(t.dataset.id).then(() => toast('Download removed. It opens from OneDrive now.')); }, bkdel: t => bookRemove(t.dataset.id),
  bkget: t => bookKeep(t.dataset.id), bknew: t => bookKeep(t.dataset.id, true), bkstop: () => { if (LIB.dl) LIB.dl.ctl.abort(); },
  odopen: () => { closeSheet(); if (cur().name === 'od') return; if (!ODV.items) odClear(); go({name:'od'}); }, odin: () => { odClear(); OD.signIn(); }, odout: () => { OD.out(); odClear(); LIB.tmp.clear(); refresh(); toast('Signed out of OneDrive on this device.'); }, odreset: () => { OD.setClient(''); odClear(); refresh(); },
  oddir: t => { ODV.q = ''; if (ODV.items && !ODV.path.some(x => x.id === t.dataset.id)) ODV.path.push({id:t.dataset.id, n:t.dataset.n}); odLoad(); }, odto: t => { ODV.path = ODV.path.slice(0, +t.dataset.i + 1); odLoad(); }, odunq: () => { ODV.q = ''; odLoad(); }, odmore: () => odLoad(true),
  odhome: async () => { const f = ODV.path[ODV.path.length - 1]; if (!f) return; if (odAtHome()) { putSettings({odhome:null}); refresh(); return; } try { const a = await OD.drive(); putSettings({odhome:{id:f.id, n:f.n.slice(0, 120), d:a.id}}); refresh(); toast('OneDrive opens here from now on.'); } catch (e) { if (!e.stale) toast(e.message); } },
  odretry: () => odLoad(), odpick: t => { const i = t.dataset.id; ODV.pick.has(i) ? ODV.pick.delete(i) : ODV.pick.add(i); refresh(); },
  odall: () => { if (ODV.pick.size) ODV.pick.clear(); else { const have = new Set(books().map(b => b.od && b.od.id)); ODV.items.filter(x => !x.dir && !have.has(x.id)).forEach(x => ODV.pick.add(x.id)); } refresh(); }, odadd: () => odAdd()
});

