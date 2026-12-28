// The Library's plain functions (3.0 preview 3): what a file is, a small zip reader that never unpacks a whole book at
// once, page text put back into lines and paragraphs, and finding the recipes in a book's own words. No network, no
// screen; copied into the app by tools/sync_caption.py (part 59c). Tests: tests/books.test.js.
//   YBook.kind(name, head)      -> {k: 'pdf'|'epub'|'mobi'|'cbz'|'cbr'|'docx'|'txt'|'html'|'img'} or {k:'', why}
//   YBook.zip(blob)             -> {names, size(name), text(name), blob(name, type)}
//   YBook.epub(zip, parseXml)   -> {title, author, cover, spine: [{path, fixed, props}], toc: [{t, path, id, d}], fixed, rtl}
//   YBook.pageText(items)       -> a page's text in reading order (columns kept apart, blank line = a gap on the page)
//   YBook.recipes(text)         -> [{title, ingredients, steps, notes, equipment, servings, totalTime…, flags}]
// recipes() only ever returns words that are in the text it was given. What it can't find is left empty and flagged, and every
// line of a recipe's part of the page is either in the recipe or in its .left list; .outside has the lines around the recipes.
/* ---- books: files, page text and recipes in books ---- */
const YBook = (function () {
  'use strict';
  const Q = typeof YQty !== 'undefined' ? YQty : require('./qty');
  const FOODS = typeof foodsIn === 'function' ? { foodsIn: foodsIn, KIND: KIND, LABEL: LABEL } : require('./pantry');

  // ---------- what a file is ----------
  const ext = n => { const m = String(n || '').toLowerCase().match(/\.([a-z0-9]{2,5})$/); return m ? m[1] : ''; };
  const ascii = (b, i, n) => { let s = ''; for (let k = i; k < Math.min(b.length, i + n); k++) s += String.fromCharCode(b[k]); return s; };
  // the first bytes decide; the name only tells apart files that start the same way (EPUB, CBZ and DOCX are all zips)
  function kind(name, head) {
    const e = ext(name), b = head || new Uint8Array(0), s = ascii(b, 0, 8);
    const no = why => ({ k: '', why: why });
    if (!b.length) return no('This file is empty.');
    if (ascii(b, 0, 1024).indexOf('%PDF-') >= 0) return { k: 'pdf' };
    if (s.slice(0, 4) === 'PK\x03\x04') {
      if (/application\/epub\+zip/.test(ascii(b, 30, 60)) || e === 'epub') return { k: 'epub' };
      if (e === 'cbz' || e === 'zip') return { k: 'cbz' };
      if (e === 'docx') return { k: 'docx' };
      if (e === 'kfx' || e === 'kpf') return no('This is Amazon\'s newer Kindle format (KFX), which YumYum can\'t open.');
      return no('This is a zip file, but not a kind of book YumYum knows.');
    }
    if (s.slice(0, 4) === 'Rar!') return { k: 'cbr' };
    if (/^(?:BOOKMOBI|TEXtREAd)/.test(ascii(b, 60, 8))) return { k: 'mobi' };
    if (s.slice(0, 4) === 'CONT' || ascii(b, 1, 7) === 'DRMION\xee' || e === 'kfx') return no('This is a protected or newer Kindle file (KFX), which YumYum can\'t open.');
    if (ascii(b, 0, 4) === '%!PS' || e === 'ps') return no('PostScript files aren\'t supported.');
    if (ascii(b, 0, 4) === '\xD0\xCF\x11\xE0') return no('This is an older Word file (.doc). Save it as .docx or PDF and it will open.');
    if (b[0] === 0xFF && b[1] === 0xD8) return { k: 'img', type: 'image/jpeg' };
    if (ascii(b, 1, 3) === 'PNG') return { k: 'img', type: 'image/png' };
    if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return { k: 'img', type: 'image/webp' };
    if (/^7z\xBC\xAF/.test(s)) return no('7-Zip comics (.cb7) aren\'t supported. CBZ and CBR are.');
    if (e === 'acsm') return no('This is an Adobe download ticket for a protected book, not the book. YumYum doesn\'t open protected books.');
    let bin = 0; for (let i = 0; i < Math.min(b.length, 2000); i++) if (b[i] === 0 || (b[i] < 9)) bin++;
    if (bin && !(b[0] === 0xFF && b[1] === 0xFE)) return no('YumYum doesn\'t know this kind of file' + (e ? ' (.' + e + ')' : '') + '.');
    if (/^\s*(?:<!doctype html|<html|<\?xml[^>]*>\s*(?:<!doctype html|<html))/i.test(ascii(b, 0, 600).replace(/^\xEF\xBB\xBF/, '')) || /^x?html?$/.test(e)) return { k: 'html' };
    if (/^(?:txt|text|md)$/.test(e) || !e) return { k: 'txt' };
    return no('YumYum doesn\'t open .' + e + ' files.');
  }
  const NAMES = { pdf: 'PDF', epub: 'EPUB', mobi: 'Kindle (MOBI, AZW)', cbz: 'Comic (CBZ)', cbr: 'Comic (CBR)', docx: 'Word', txt: 'Text', html: 'Web page', img: 'Picture' };
  const titleFrom = n => String(n || '').replace(/^.*[\\/]/, '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_+]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160) || 'Untitled';

  // ---------- zip: reads the list at the end, then only the entries asked for ----------
  // Nothing in the file's own list is taken on trust: every entry has to be where and how big the list says, once, with the
  // right contents (CRC), and the list has to be exactly as long as the file says it is. What isn't is refused, not guessed at.
  const MAX_ENTRY = 120 * 1048576, MAX_ENTRIES = 20000, MAX_TOTAL = 4 * 1073741824, MAX_TEXT = 24 * 1048576;
  const CRCT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crcAdd = (c, u) => { for (let i = 0; i < u.length; i++) c = CRCT[(c ^ u[i]) & 255] ^ (c >>> 8); return c; };
  // reads a part through to its end; it must be exactly the size and contents the list promised
  async function readAll(stream, f) {
    const rd = stream.getReader(), out = []; let n = 0, c = 0xFFFFFFFF; const stop = m => { try { rd.cancel().catch(() => {}); } catch (e) {} throw new Error(m); };
    for (;;) { let r; try { r = await rd.read(); } catch (e) { throw new Error('This file is damaged or incomplete.'); } if (r.done) break; n += r.value.length; if (n > f.u) stop('A file inside this book is bigger than it says it is.'); c = crcAdd(c, r.value); out.push(r.value); }
    if (n !== f.u || ((c ^ 0xFFFFFFFF) >>> 0) !== f.crc) throw new Error('This file is damaged or incomplete.');
    return new Blob(out);
  }
  async function zip(blob) {
    const bad = m => new Error(m || 'This file is damaged or incomplete.');
    const from = Math.max(0, blob.size - 66000), tail = new Uint8Array(await blob.slice(from).arrayBuffer()), dv = new DataView(tail.buffer, tail.byteOffset);
    let e = -1; for (let i = tail.length - 22; i >= 0; i--) if (dv.getUint32(i, true) === 0x06054b50 && i + 22 + dv.getUint16(i + 20, true) <= tail.length) { e = i; break; }
    if (e < 0) throw bad();
    const n = dv.getUint16(e + 10, true), len = dv.getUint32(e + 12, true), off = dv.getUint32(e + 16, true);
    if (off === 0xFFFFFFFF || n === 0xFFFF) throw bad('This book is packed in a way YumYum can\'t read (zip64).');
    if (dv.getUint16(e + 4, true) || dv.getUint16(e + 6, true) || dv.getUint16(e + 8, true) !== n) throw bad('This book is only one piece of a split file.');
    if (n > MAX_ENTRIES || off + len > from + e) throw bad();
    const cd = new DataView(await blob.slice(off, off + len).arrayBuffer()), files = new Map(), seen = new Set(), all = [], td = new TextDecoder();
    let p = 0, total = 0;
    for (let i = 0; i < n; i++) {
      if (p + 46 > cd.byteLength || cd.getUint32(p, true) !== 0x02014b50) throw bad();
      const fl = cd.getUint16(p + 8, true), nl = cd.getUint16(p + 28, true), xl = cd.getUint16(p + 30, true), cl = cd.getUint16(p + 32, true);
      if (p + 46 + nl + xl + cl > cd.byteLength) throw bad();
      const name = td.decode(new Uint8Array(cd.buffer, p + 46, nl)), f = { m: cd.getUint16(p + 10, true), crc: cd.getUint32(p + 16, true), c: cd.getUint32(p + 20, true), u: cd.getUint32(p + 24, true), at: cd.getUint32(p + 42, true), enc: !!(fl & 1), nl: nl, name: name };
      if (seen.has(name)) throw bad('This file has two parts with the same name, so YumYum can\'t tell which one is real.');
      seen.add(name); all.push(f);
      if (f.m === 0 && f.c !== f.u && !f.enc) throw bad(); // stored as is, so both sizes are the same
      total += f.u; if (total > MAX_TOTAL || (f.u > 2e7 && f.u > f.c * 400)) throw bad('This file unpacks to something far bigger than a book, so it wasn\'t opened.');
      // a path that climbs out of the book is never followed (nothing is ever written to disk either)
      if (!/\/$/.test(name) && !/(?:^|\/)\.\.(?:\/|$)|^\/|\\|\0/.test(name)) files.set(name, f);
      p += 46 + nl + xl + cl;
    }
    if (p !== cd.byteLength) throw bad(); // the list has more or fewer files than it says
    // no two parts may share the same bytes (a small file that unpacks to thousands of big ones)
    all.sort((a, b) => a.at - b.at); for (let i = 0; i < all.length; i++) if (all[i].at + 30 + all[i].nl + all[i].c > (i + 1 < all.length ? all[i + 1].at : off)) throw bad();
    async function raw(name) {
      const f = files.get(name); if (!f) return null;
      if (f.enc) throw new Error('This book is locked with a password.');
      if (f.u > MAX_ENTRY) throw new Error('A file inside this book is too big to open.');
      const h = new DataView(await blob.slice(f.at, f.at + 30).arrayBuffer());
      if (h.byteLength < 30 || h.getUint32(0, true) !== 0x04034b50 || h.getUint16(8, true) !== f.m || h.getUint16(26, true) !== f.nl) throw bad();
      const s = f.at + 30 + f.nl + h.getUint16(28, true); if (td.decode(await blob.slice(f.at + 30, f.at + 30 + f.nl).arrayBuffer()) !== name || s + f.c > off) throw bad();
      if (f.m !== 0 && f.m !== 8) throw new Error('This book is packed in a way YumYum can\'t read.');
      const body = blob.slice(s, s + f.c).stream(); return readAll(f.m ? body.pipeThrough(new DecompressionStream('deflate-raw')) : body, f);
    }
    return {
      names: Array.from(files.keys()), size: n => (files.get(n) || {}).u || 0, has: n => files.has(n),
      text: async n => { if ((files.get(n) || {}).u > MAX_TEXT) throw new Error('A chapter in this book is too big to open.'); const b = await raw(n); if (!b) return ''; const u = new Uint8Array(await b.arrayBuffer()); return new TextDecoder(u[0] === 0xFF && u[1] === 0xFE ? 'utf-16le' : u[0] === 0xFE && u[1] === 0xFF ? 'utf-16be' : 'utf-8').decode(u); },
      blob: async (n, type) => { const b = await raw(n); return b && new Blob([b], { type: type || '' }); }
    };
  }
  // how big a picture is, from its first bytes, before anything unpacks it; {w: 0} when it can't be told
  function dims(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), no = { w: 0, h: 0 };
    try {
      if (v.getUint32(0) === 0x89504E47) return { w: v.getUint32(16), h: v.getUint32(20) };
      if (ascii(b, 0, 3) === 'GIF') return { w: v.getUint16(6, true), h: v.getUint16(8, true) };
      if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') { const t = ascii(b, 12, 4); if (t === 'VP8X') return { w: 1 + (v.getUint32(24, true) & 0xFFFFFF), h: 1 + (v.getUint32(26, true) >>> 8) }; if (t === 'VP8 ') return { w: v.getUint16(26, true) & 0x3FFF, h: v.getUint16(28, true) & 0x3FFF }; if (t === 'VP8L') { const x = v.getUint32(21, true); return { w: 1 + (x & 0x3FFF), h: 1 + ((x >>> 14) & 0x3FFF) }; } }
      if (v.getUint16(0) === 0xFFD8) for (let i = 2; i + 9 < b.length;) { if (b[i] !== 0xFF) { i++; continue; } const m = b[i + 1]; if (m === 0xFF) { i++; continue; } if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) return { w: v.getUint16(i + 7), h: v.getUint16(i + 5) }; if (m === 0xD8 || (m >= 0xD0 && m <= 0xD7) || m === 1) { i += 2; continue; } i += 2 + v.getUint16(i + 2); }
    } catch (e) {}
    return no;
  }
  const MAX_PIC = 8e7; // about 9,000 by 9,000: any bigger could use up a phone's memory
  async function picFits(blob) { const d = dims(new Uint8Array(await blob.slice(0, 262144).arrayBuffer())); return d.w * d.h <= MAX_PIC && d.w <= 30000 && d.h <= 30000; }
  const natural = (a, b) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' });
  const pics = names => names.filter(n => /\.(?:jpe?g|png|webp|gif|avif)$/i.test(n) && !/(?:^|\/)(?:__MACOSX|\.)/.test(n)).sort(natural);

  // ---------- EPUB: the parts list, the reading order and the contents ----------
  const unhash = h => { try { return decodeURIComponent(h); } catch (e) { return h; } };
  // "../img/a.jpg#x" next to "OPS/text/c1.xhtml" -> {path: 'OPS/img/a.jpg', id: 'x'}; null for anything outside the book
  function within(base, href) {
    const h = String(href || '').trim(); if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(h)) return null;
    const i = h.indexOf('#'), p = unhash((i < 0 ? h : h.slice(0, i)).split('?')[0]), id = i < 0 ? '' : unhash(h.slice(i + 1));
    if (!p) return { path: base, id: id };
    const out = p[0] === '/' ? [] : base.split('/').slice(0, -1);
    for (const x of p.split('/')) { if (x === '..') { if (!out.length) return null; out.pop(); } else if (x && x !== '.') out.push(x); }
    return { path: out.join('/'), id: id };
  }
  const kids = (el, name) => el ? Array.from(el.getElementsByTagName('*')).filter(x => x.localName === name) : [];
  const attr = (el, name) => { if (!el) return ''; for (const a of Array.from(el.attributes || [])) if (a.localName === name || a.name === name) return a.value; return ''; };
  async function epub(z, parse) {
    if (z.has('META-INF/encryption.xml')) {
      const enc = await z.text('META-INF/encryption.xml'), algs = Array.from(enc.matchAll(/EncryptionMethod[^>]*Algorithm\s*=\s*["']([^"']+)/g)).map(m => m[1]);
      // scrambled fonts are normal in store-bought and free books alike; anything else encrypted is a protected book
      if (z.has('META-INF/rights.xml') || algs.some(a => !/idpf\.org\/2008\/embedding|ns\.adobe\.com\/pdf\/enc#RC/.test(a))) { const e = new Error('This book is protected by the store that sold it (DRM). YumYum only opens books without it.'); e.drm = true; throw e; }
    }
    const root = kids(parse(await z.text('META-INF/container.xml')), 'rootfile')[0], opf = attr(root, 'full-path');
    if (!opf || !z.has(opf)) throw new Error('This EPUB is missing its list of parts, so it can\'t be opened.');
    const doc = parse(await z.text(opf)), items = new Map();
    kids(doc, 'item').forEach(x => { const w = within(opf, attr(x, 'href')); if (w) items.set(attr(x, 'id'), { path: w.path, type: attr(x, 'media-type'), props: attr(x, 'properties') }); });
    const meta = p => kids(doc, 'meta').filter(m => attr(m, 'property') === p).map(m => m.textContent.trim())[0] || '';
    const one = n => kids(doc, n).map(x => x.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const spineEl = kids(doc, 'spine')[0], fixed = meta('rendition:layout') === 'pre-paginated' || kids(doc, 'meta').some(m => attr(m, 'name') === 'fixed-layout' && /true/i.test(attr(m, 'content')));
    const spine = kids(spineEl, 'itemref').map(x => { const it = items.get(attr(x, 'idref')), pr = attr(x, 'properties'); return it && z.has(it.path) ? { path: it.path, type: it.type, fixed: /layout-pre-paginated/.test(pr) || (fixed && !/layout-reflowable/.test(pr)), linear: attr(x, 'linear') !== 'no' } : null; }).filter(Boolean);
    if (!spine.length) throw new Error('This EPUB has no pages in it.');
    let toc = [];
    const nav = Array.from(items.values()).find(i => /\bnav\b/.test(i.props || '')), ncx = items.get(attr(spineEl, 'toc')) || Array.from(items.values()).find(i => /ncx/.test(i.type));
    try {
      if (nav) {
        const d = parse(await z.text(nav.path)), ns = kids(d, 'nav'), n = ns.find(x => attr(x, 'type') === 'toc') || ns[0];
        toc = kids(n, 'a').map(a => { const w = within(nav.path, attr(a, 'href')); let dp = -1, q = a; while ((q = q.parentNode) && q !== n) if (q.localName === 'ol') dp++; return w && { t: a.textContent.replace(/\s+/g, ' ').trim(), path: w.path, id: w.id, d: Math.max(0, dp) }; }).filter(x => x && x.t);
      }
      if (!toc.length && ncx) toc = kids(parse(await z.text(ncx.path)), 'navPoint').map(p => { const w = within(ncx.path, attr(kids(p, 'content')[0], 'src')); let dp = 0, q = p; while ((q = q.parentNode)) if (q.localName === 'navPoint') dp++; return w && { t: (kids(p, 'text')[0] || { textContent: '' }).textContent.replace(/\s+/g, ' ').trim(), path: w.path, id: w.id, d: dp }; }).filter(x => x && x.t);
    } catch (e) { toc = []; }
    const cid = kids(doc, 'meta').filter(m => attr(m, 'name') === 'cover').map(m => attr(m, 'content'))[0];
    const cover = (Array.from(items.values()).find(i => /cover-image/.test(i.props || '')) || (cid && items.get(cid)) || {}).path || '';
    return { title: one('title')[0] || '', author: one('creator').slice(0, 3).join(', '), cover: cover && z.has(cover) ? cover : '', spine: spine, toc: toc.slice(0, 2000), fixed: fixed, rtl: attr(spineEl, 'page-progression-direction') === 'rtl', items: items };
  }

  // ---------- a PDF page's words, back in reading order ----------
  // items: {s, x, y, w, h} with y from the top. Lines are words at one height; a wide empty strip down the page splits it
  // into columns, read left to right; a bigger gap than usual between lines becomes a blank line.
  function pageText(items) {
    const it = (items || []).filter(i => i && i.s && i.s.trim() && i.h > 0).map(i => Object.assign({}, i));
    if (!it.length) return '';
    const med = a => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
    const H = med(it.map(i => i.h));
    const lines = list => {
      const rows = [];
      list.slice().sort((a, b) => a.y - b.y || a.x - b.x).forEach(i => { const r = rows.find(r => Math.abs(r.y - i.y) < Math.max(2, Math.min(r.h, i.h) * 0.5)); if (r) { r.it.push(i); r.h = Math.max(r.h, i.h); } else rows.push({ y: i.y, h: i.h, it: [i] }); });
      return rows.sort((a, b) => a.y - b.y).map(r => {
        r.it.sort((a, b) => a.x - b.x); let s = '', end = null;
        r.it.forEach(i => { if (end != null && i.x - end > i.h * 0.18 && !/\s$/.test(s) && !/^\s/.test(i.s)) s += ' '; s += i.s; end = i.x + i.w; });
        s = s.replace(/\s+/g, ' ').trim();
        // clearly bigger type than the page's own is a heading
        return { y: r.y, h: r.h, x: r.it[0].x, s: r.it.every(i => i.h > H * 1.35 || !i.s.trim()) && s.length > 3 && s.length < 90 && /[a-z]{3}/i.test(s) ? '# ' + s : s };
      }).filter(l => l.s);
    };
    // a page number on its own at the top or bottom never decides where the columns are
    const foot = it.filter(i => /^\d{1,4}$/.test(i.s.trim()) && !it.some(j => j !== i && Math.abs(j.y - i.y) < H * 1.5)), body = it.filter(i => foot.indexOf(i) < 0);
    const lo = f => Math.min.apply(null, f), hi = f => Math.max.apply(null, f), rowsIn = l => new Set(l.map(i => Math.round(i.y / H))).size;
    // the widest empty strip with at least four lines on each side. Words may cross it only above or below everything in the
    // right column (a name, "Serves 4 · 30 minutes", a footer); a line that crosses beside the right column means the strip is wrong
    const split = list => {
      if (list.length < 8) return null;
      const X0 = lo(list.map(i => i.x)), W = hi(list.map(i => i.x + i.w)) - X0; if (W < H * 20) return null;
      let best = null;
      Array.from(new Set(list.map(i => Math.round(i.x)))).forEach(sx => {
        const x = sx - 0.75; if (x < X0 + W * 0.2 || x > X0 + W * 0.8) return;
        const cross = list.filter(i => i.x < x - 0.5 && i.x + i.w > x + 0.5), side = i => i.x >= x - 0.5;
        const R0 = list.filter(side); if (rowsIn(R0) < 4) return;
        // what's above or below the columns: the rows that cross, and everything past them
        const ry = R0.map(i => i.y).sort((p, q) => p - q), mid = ry[Math.floor(ry.length / 2)];
        const up = cross.filter(i => i.y < mid).map(i => i.y), dn = cross.filter(i => i.y >= mid).map(i => i.y), aY = up.length ? hi(up) + H * 0.5 : -1e9, bY = dn.length ? lo(dn) - H * 0.5 : 1e9;
        let z = list.filter(i => i.y > aY && i.y < bY), L = z.filter(i => !side(i)), R = z.filter(side), aZ = aY;
        if (rowsIn(L) < 4 || rowsIn(R) < 4) return;
        let gap = lo(R.map(i => i.x)) - hi(L.map(i => i.x + i.w));
        // a long name over both columns that almost reaches the right one: only what stands beside the right column counts
        if (gap < H * 0.9) { aZ = lo(R.map(i => i.y)) - H * 0.6; L = L.filter(i => i.y > aZ); if (rowsIn(L) < 4) return; gap = lo(R.map(i => i.x)) - hi(L.map(i => i.x + i.w)); }
        if (gap < H * 0.9) return;
        const score = 3 * (rowsIn(L) + rowsIn(R)) + Math.min(3, gap / H); // as much of the page in the columns as fits, then the wider strip
        if (!best || score > best.score) best = { score: score, L: L, R: R, above: list.filter(i => i.y <= aZ), below: list.filter(i => i.y >= bY) };
      });
      return best;
    };
    const join = ls => { const gaps = ls.slice(1).map((l, i) => l.y - ls[i].y).filter(g => g > 0), g = gaps.length ? gaps.slice().sort((x, y) => x - y)[Math.floor((gaps.length - 1) * 0.3)] : 0; /* the usual gap inside a paragraph, not between them */ let far = g * 1.32;
      // print is exact to a hair (a scan isn't): when the gaps come in two sizes a little apart, the bigger one is between paragraphs
      const near = gaps.filter(x => x > H * 0.9 && x < H * 2.2).sort((x, y) => x - y); if (near.length > 3) { let at = 0, jump = 0; for (let i = 1; i < near.length && !at; i++) if (near[i] - near[i - 1] > near[0] * 0.075) { at = i; jump = near[i] - near[i - 1]; } const lowN = near.slice(0, at), hiN = near.slice(at); if (at && lowN[lowN.length - 1] - lowN[0] <= jump && hiN.length > 1) far = Math.min(far, (lowN[lowN.length - 1] + hiN[0]) / 2); }
      return ls.map((l, i) => (i && g && l.y - ls[i - 1].y > far ? '\n' : '') + l.s).join('\n'); };
    const c = split(body);
    // a heading left at the bottom of the left column over lines that run the whole width belongs to those lines
    if (c && c.below.length) for (let k = 0; k < 2; k++) { const y = hi(c.L.map(i => i.y)), row = c.L.filter(i => Math.abs(i.y - y) < H * 0.5), t = row.sort((a, b) => a.x - b.x).map(i => i.s).join(' ').replace(/\s+/g, ' ').trim(); if (c.L.length <= row.length || !(STEPS.test(t) || NOTES.test(t) || EQUIP.test(t) || STOPAT.test(t) || (caps(t) && t.length < 40 && !/\d/.test(t))) || c.R.some(i => i.y > y + H * 0.5)) break; c.L = c.L.filter(i => row.indexOf(i) < 0); c.below = row.concat(c.below); }
    const all = c ? [c.above, c.L, c.R, c.below] : [body];
    return all.concat([foot]).filter(a => a.length).map(a => join(lines(a))).join('\n\n');
  }

  // ---------- recipes in a book's text ----------
  const tidy = s => String(s || '').replace(/[\u00a0\u2000-\u200a\u202f]/g, ' ').replace(/[\u200b\u00ad\ufeff]/g, '').replace(/(\d)\s*\u2044\s*(\d)/g, '$1/$2').replace(/\ufb01/g, 'fi').replace(/\ufb02/g, 'fl').replace(/\ufb00/g, 'ff').replace(/\ufb03/g, 'ffi').replace(/[ \t]+/g, ' ').trim();
  const BUL = /^(?:[\u2022\u25aa\u25a0\u25a1\u2610\u25e6\u25cf\u25cb\u2023\u00b7\u2713]|[-\u2013*](?=\s))\s*/;
  const ING = /^(?:the\s+)?(?:ingredients?|ingredientes|what you(?:['\u2019]ll)? need)\s*:?$/i;
  const STEPS = /^(?:the\s+)?(?:instructions?|directions?|method|steps|preparation|to (?:make|prepare|cook)(?: (?:it|the dish))?|how to make it|procedure|preparaci[o\u00f3]n|instrucciones)\s*:?$/i;
  const NOTES = /^(?:(?:(?:cook|chef|baker|recipe|test kitchen)['\u2019]?s?|[a-z'\u2019]+(?:\s+[a-z'\u2019]+)?)\s+(?=notes?|tips?))?(?:notes?|tips?|variations?|substitutions?|make[- ]ahead|storage|to store|leftovers)\s*:?$/i;
  const NOTE_IN = /^((?:cook['\u2019]?s?\s+|chef['\u2019]?s?\s+|recipe\s+)?(?:notes?|tips?|variations?|make[- ]ahead|substitutions?|storage|to store))\s*[:.\u2014-]\s*(\S.*)$/i;
  const EQUIP = /^(?:(?:special\s+)?equipment|cookware|tools|you['\u2019]?ll also need)\s*:?$/i, EQUIP_IN = /^(?:(?:special\s+)?equipment|cookware|tools|you['\u2019]?ll also need)\s*:\s*(\S.*)$/i;
  const STOPAT = /^(?:nutrition(?:al)?(?: information| facts| info| analysis)?|per serving|calories)\b/i;
  const SERV = /^(?:(?:serves?|servings?|makes|yields?|yield|feeds|para)\b\s*:?\s*)(?:about\s+|approximately\s+)?(.{1,70})$/i;
  const SERV_IN = /\b(?:serves|servings|yields?|makes)\s*:?\s*(\d[\w\s\/\u2013-]{0,24}?)(?=\s*(?:$|[|\u00b7\u2022,;]|(?:total|prep|active|hands|cook|bak|start|ready)\w*\b))/i;
  const TIME = /\b(total|prep(?:aration)?|active|hands[- ]on|cook(?:ing)?|bak(?:e|ing)|start to finish|ready in)(?:\s+time)?\s*:?\s*((?:about\s+)?(?:\d+(?:\s*(?:[-\u2013]|to)\s*\d+)?(?:\s+\d\/\d)?|\u00bd|[\d]?[\u00bc\u00bd\u00be])\s*(?:hours?|hrs?\.?|h|minutes?|mins?\.?|m)\b(?:\s*(?:and\s+)?\d+\s*(?:minutes?|mins?\.?|m)\b)?)/gi;
  // a step's number: "3. Whisk", "3 Whisk", "Step 3: whisk"; never the end of the line above ("Bake for / 20 minutes.")
  const NUMSTEP = /^(?:(?:[Ss][Tt][Ee][Pp]\s*(\d{1,2})\s*[.):\u2014-]?|(\d{1,2})\s*[.):])\s+(?=[A-Za-z\u00c0-\u00ff"'\u201c(])|(\d{1,2})\s*[\u2014-]?\s+(?=[A-Z\u00c0-\u00dd"'\u201c(]))/;
  const SUB = /^(?:for (?:the |a |an )?[^.]{2,50}|to (?:serve|finish|garnish)|(?:the )?[a-z][^.\d]{1,40}):?$/i;
  // words a cook must not miss, and headings over them
  const WARN = /\b(?:do not|don['\u2019]?t|never|caution|warning|danger(?:ous)?|careful(?:ly)?|unsafe|raw (?:meat|chicken|poultry|pork|beef|fish|seafood|eggs?|marinade)|thorough(?:ly)?|internal temperature|botulism|allerg(?:y|ies|ic|ens?)|choking|poison(?:ous)?|scald|discard (?:any|the|all) (?:leftover|unopened|used|remaining))\b/i;
  const SAFETY = /^(?:(?:food|kitchen|cooking|canning|important)\s+)*(?:safety|warnings?|cautions?|important|danger|attention)(?:\s+(?:tips?|notes?|first|information|warnings?))?\s*[:!]?$/i;
  // a part of a dish that books often give its own small list: "Glaze", "For the sauce", "Lemon glaze"
  const PART = /^(?:(?:for|to make)\s+)?(?:the\s+)?((?:[a-z\u00e0-\u00ff'\u2019-]+\s+){0,3}(?:glaze|sauce|marinade|dressing|frosting|icing|filling|topping|crust|dough|gravy|salsa|rub|syrup|vinaigrette|batter|streusel|crumble|slaw|relish|brine|pesto|aioli|garnish|drizzle|stuffing))s?\s*:?$/i;
  // headings that often stand over things with no amount: "For garnish:", "Toppings:", "Optional:"
  const OPT = /^(?:optional(?: (?:toppings?|garnish(?:es)?|add-ins|extras))?|(?:for (?:the )?|to )?(?:toppings?|garnish(?:ing|es)?|serve|serving|decorate)|accompaniments?|add-ins|serving suggestions?)\s*:?$/i;
  const TAILHEAD = l => OPT.test(l.replace(/^# /, '')) || (/^# /.test(l) && SUB.test(l.slice(2)) && !looksStep(l.slice(2)) && !STEPS.test(l.slice(2)));
  // closing words are not something to do; they stay at the end of the last step
  const BYE = /^(?:enjoy|bon app[e\u00e9]tit|buen provecho|dig in|happy (?:cooking|baking|eating))(?:\s+(?:it|them|your \w+))?\s*[!.]*$/i;
  const NUTR = /\b\d[\d.,]*\s*(?:g|mg|mcg|kcal|cal|calories|%)(?![a-z])|\b(?:calories|protein|carbohydrates?|carbs|sodium|cholesterol|fiber|fibre|saturated|sugars?|fat|vitamin|potassium|iron|calcium)\b\s*:?\s*\d|^(?:calories|protein|(?:total |net )?carb\w*|sodium|cholesterol|(?:dietary )?fib(?:er|re)|(?:saturated |total |trans )?fat|sugars?)$/i;
  const RANGE = /\d\s*(?:to|-|\u2013|or)\s*\d/i;
  const squash = x => String(x || '').toLowerCase().replace(/^## /, '').replace(/[^\p{L}\p{N}]+/gu, '');
  const caps = l => /[A-Z]/.test(l) && l === l.toUpperCase();
  function mins(t) {
    const s = String(t).replace(/(\d)?([\u00bc\u00bd\u00be])/g, (m, a, f) => String((+a || 0) + { '\u00bc': 0.25, '\u00bd': 0.5, '\u00be': 0.75 }[f])).replace(/(\d+)\s+(\d)\/(\d)/g, (m, a, b, c) => String(+a + b / c));
    const h = s.match(/([\d.]+)(?:\s*(?:[-\u2013]|to)\s*([\d.]+))?\s*h/i), m = s.match(/(\d+)(?:\s*(?:[-\u2013]|to)\s*(\d+))?\s*m/i);
    return Math.round((h ? +(h[2] || h[1]) : 0) * 60 + (m ? +(m[2] || m[1]) : 0));
  }
  // does the line start with an amount of something? "2 cups flour", "1/2 lb pork", "2 limes"; not "2. Heat the oil", "350°F"
  // an amount a scan got wrong ("l cup", "Y2 tsp") still marks an ingredient line; it's always flagged to check
  const ODD = /^(?:[lI|O]|Y[24])\s+(?:cups?|tablespoons?|teaspoons?|tbsp|tsp|pounds?|lb|oz|ounces?|cloves?)\b/;
  // the paragraph about the dish between its name and the list. Anything in it that could be something to do (a sentence that
  // starts like a step, a number, the oven, doing something ahead) keeps it a question for the person instead
  const introLike = l => l.length > 75 && /[.!?]/.test(l) && !/[\d\u00b0\u00bc-\u00be\u2150-\u215e]|\b(?:oven|preheat\w*|degrees|overnight|ahead|before you|beforehand|in advance|make sure|be sure|you(?:['\u2019]ll)? (?:must|need)|note|tip)\b/i.test(l) && !l.split(/[.!?;:]\s+/).some(s => VERB.test(s.trim()));
  function amounty(l) {
    if (ODD.test(l)) return true;
    if (/^[\d\s\/.\u00bc-\u00be-]+(?:-\s*|\s)(?:inch|in\.|cm|mm)\b/i.test(l)) return false; // "2-inch chunks": the end of the line above
    if (l.length > 160 || NUMSTEP.test(l) && /^\d{1,2}\s*[.):]/.test(l)) return false;
    if (/^\d{1,2}\s+[A-Z][a-z]+\s/.test(l) && (/[.!]$/.test(l) || l.length > 60) && (VERB.test(l.replace(/^\d+\s+/, '')) || l.split(' ').length > 5)) return false; // "1 Heat the oven to 425.": a step with its number set big
    const p = Q.parse(l);
    return p.kind !== 'none' && p.kind !== 'heading' && p.kind !== 'fuzzy' && !!(p.parts && p.parts.length && p.parts[0].start < 3) && !/^\d+\s*(?:minutes?|hours?|degrees|\u00b0|days?|recipes?|pages?|calories|servings?)/i.test(l) && l.split(' ').length > 1;
  }
  const VERB = /^(?:add|arrange|assemble|bake|beat|blend|boil|braise|bring|broil|brown|brush|chill|chop|coat|combine|cook|cool|cover|cream|cut|deglaze|dice|discard|dissolve|divide|drain|dredge|drizzle|drop|dust|fill|flip|fold|fry|garnish|grate|grease|grill|heat|in a|in the|knead|ladle|layer|let|line|lower|make|marinate|mash|meanwhile|melt|mix|once|open|pat|peel|place|poach|pour|preheat|prepare|press|pur[e\u00e9]e|put|reduce|refrigerate|remove|repeat|return|rinse|roast|roll|rub|saut[e\u00e9]|scrape|sear|season|serve|set|shape|shred|sift|simmer|slice|soak|spoon|spread|sprinkle|steam|stir|strain|taste|toss|transfer|turn|uncover|using|warm|wash|when|whisk|while|wipe|with|working|wrap)\b/i;
  const looksStep = l => (VERB.test(l) && l.split(' ').length > 3) || (l.length > 75 && /[.;]/.test(l)) || (NUMSTEP.test(l) && /^\d{1,2}\s*[.):]/.test(l));

  function recipes(text, o) {
    o = o || {}; // o.flow: an e-book, where a new line is always the book's own, never the page being too narrow
    const N = new Map(), L = tidy2(text, N), out = []; // N: lines that are only a number
    // 1. where ingredient lists are: a heading, or two lines with amounts close together
    const blocks = [];
    for (let i = 0; i < L.length; i++) {
      if (blocks.length && i <= blocks[blocks.length - 1].b) continue;
      let a = -1, head = false;
      if (ING.test(L[i])) { a = i + 1; head = true; while (a < L.length && !L[a]) a++; if (a >= L.length || (!amounty(L[a]) && looksStep(L[a]))) continue; } // "Ingredients" talk in a chapter
      else if (amounty(L[i])) { let k = i + 1, n = 0; while (k < L.length && k <= i + 4) { if (L[k] && amounty(L[k])) { n++; break; } k++; } if (n) a = i; }
      if (a < 0) continue;
      // 2. the list runs until steps start
      let b = a, blank = 0, last = a, tail = false;
      for (; b < L.length; b++) {
        const l = L[b];
        if (!l) { if (!N.has(b)) blank++; continue; }
        if (STEPS.test(l) || STOPAT.test(l) || (b > a && ING.test(l)) || NOTES.test(l) || EQUIP.test(l) || EQUIP_IN.test(l)) break;
        if (looksStep(l) && !amounty(l)) break;
        // "For garnish", "To serve", "Toppings": what follows needs no amounts to belong to the list
        if (TAILHEAD(l) && b > a && L.slice(b + 1).some(x => x)) { const nx = L.slice(b + 1).find(x => x); if (!looksStep(nx) && !STEPS.test(nx) && !STOPAT.test(nx) && !/^# /.test(nx) && nx.length < 60) { tail = true; blank = 0; continue; } }
        if (tail && !amounty(l) && ((VERB.test(l) && /[.!]$/.test(l)) || /^# /.test(l) || BYE.test(l))) break;
        if (blank && !amounty(l) && !head && !tail && !L.slice(b + 1, b + 4).some(amounty)) break;
        blank = 0; last = b;
      }
      // with no "Ingredients" over it, a list can start with its own small heading ("For the shrimp")
      if (!head) { let k = a - 1; while (k >= 0 && !L[k]) k--; const t = k >= 0 ? L[k].replace(/^# /, '') : ''; if (/^for (?:the |a |an )?[a-z' -]{3,30}:?$/i.test(t) && k > (blocks.length ? blocks[blocks.length - 1].b : -1)) a = k; }
      const amts = L.slice(a, last + 1).filter(amounty).length;
      if (amts >= 2 || (head && amts >= 1)) blocks.push({ a: a, b: last, from: head ? i : a });
    }
    // a part of the dish above with its own list ("GLAZE", or "Lemon glaze" when the dish mentions its glaze) belongs to it
    if (!o.split) for (let n = 1; n < blocks.length; n++) {
      let lead = n - 1; while (blocks[lead].part) lead--;
      let k = blocks[n].from - 1, at = -1, name = '';
      for (let c = 0; k > blocks[n - 1].b && c < 3; k--) { const l = L[k].replace(/^# /, ''); if (!l) continue; c++; if (SERV.test(l) && /\d/.test(l)) break; if (PART.test(l)) { at = k; name = l.replace(/\s*:$/, ''); break; } if (!ING.test(l) && !STEPS.test(l)) break; }
      if (at < 0) continue;
      const own = L.slice(blocks[lead].from, at), lt = titleOf(L, blocks[lead].from, 0).t, word = name.toLowerCase().replace(/s$/, '').split(' ').pop();
      // another dish's heading in between means this list isn't the first dish's
      if (own.some(l => /^# /.test(l) && !PART.test(l.slice(2)) && !SUB.test(l.slice(2)) && !NOTES.test(l.slice(2)) && !SAFETY.test(l.slice(2)))) continue;
      const bare = /^(?:for|to make|the)\b/i.test(name) || !/\s/.test(name), said = own.some(l => l.toLowerCase().indexOf(word) >= 0), its = own.some(l => new RegExp('\\b(?:the|its|prepared|reserved|remaining)\\s+(?:[a-z-]+\\s+)?' + word, 'i').test(l));
      if (bare ? said || !PART.test(lt) : its && !PART.test(lt)) blocks[n].part = { at: at, name: name };
      else if (said && !PART.test(lt)) blocks[lead].near = name; // could be either: said, not guessed
    }
    const lead = blocks.filter(b => !b.part); let prevEnd = 0;
    lead.forEach((bk, n) => {
      const next = lead[n + 1] || null, parts = blocks.filter(b => b.part && b.a > bk.a && (!next || b.a < next.a));
      const r = { title: '', ingredients: [], steps: [], notes: [], equipment: [], servings: 0, yieldText: '', times: [], totalTime: 0, prepTime: 0, cookTime: 0, left: [], flags: [] };
      let head = titleOf(L, bk.from, prevEnd); const over = head.at >= 0 && !/^# /.test(L[head.at]) ? above(L, head, prevEnd, bk.from) : null, sub = over ? head.t : ''; if (over) head = over; r.title = head.t;
      const lastB = parts.length ? parts[parts.length - 1].b : bk.b, nextTitle = next ? titleOf(L, next.from, lastB + 1).at : -1, end = next ? (nextTitle > lastB ? nextTitle : next.from) : L.length;
      const top = Math.max(prevEnd, head.at >= 0 ? head.at : bk.from - 12), before = L.slice(top, bk.from), main = parts.length ? parts[0].part.at : end;
      const serv = l => { if (l && l.length < 110 && !r.yieldText && !SERV.test(l)) { TIME.lastIndex = 0; const q = TIME.test(l) && l.match(SERV_IN); if (q) { r.yieldText = q[0].trim(); if (!/^(?:makes|yield)/i.test(q[0])) r.servings = parseInt(q[1], 10) || 0; return; } } const m = l && l.length < 90 && l.match(SERV); if (m && !r.yieldText && /\d/.test(l)) { r.yieldText = l.replace(/\s*[|\u00b7\u2022,;]?\s*\b(?:total|prep\w*|active|hands|cook\w*|bak\w+|start|ready|time)\b.*$/i, '').trim(); const s = l.match(/^(?:serves?|servings?|feeds|para)\D{0,12}(\d{1,3})/i) || m[1].match(/^(\d{1,3})(?:\s*(?:to|-|\u2013)\s*\d+)?\s+servings?\b/i); if (s) r.servings = +s[1]; } };
      before.concat(L.slice(lastB + 1, end), L.slice(bk.b + 1, main)).forEach(l => { serv(l);
        let t; TIME.lastIndex = 0; if (l && l.length < 160) while ((t = TIME.exec(l))) { const v = mins(t[2]), k = /^(?:total|start|ready)/i.test(t[1]) ? 'totalTime' : /^(?:prep|active|hands)/i.test(t[1]) ? 'prepTime' : !looksStep(l) ? 'cookTime' : ''; if (v && k && !r[k]) { r[k] = v; r.times.push(t[0].trim()); } } });
      // a warning above the list goes with the recipe; it's never left behind
      before.forEach((l, i) => { if (i && l && WARN.test(l) && !looksTitle(l, r)) r.notes.push(l.replace(/^# /, '').replace(BUL, '')); });
      const early = r.notes.length;
      r.ingredients = listOf(L.slice(bk.a, bk.b + 1), r); if (sub) r.ingredients.unshift('## ' + sub);
      let stop = bk.b + 1 + stepsOf(L.slice(bk.b + 1, main), r, o);
      parts.forEach((q, i) => {
        r.ingredients.push('## ' + q.part.name); r.ingredients = r.ingredients.concat(listOf(L.slice(q.a, q.b + 1), r));
        const at = r.steps.length; stop = q.b + 1 + stepsOf(L.slice(q.b + 1, i + 1 < parts.length ? parts[i + 1].part.at : end), r, o); if (r.steps.length > at) r.steps.splice(at, 0, '## ' + q.part.name);
      });
      const after = L.slice(stop, end).filter(Boolean);
      flagsFor(r, L.slice(top, stop).join('\n'), o);
      r.left = missed(L, N, top, stop, r, bk.a);
      if (early) r.flags.unshift({ k: 'warn', t: 'The book has a warning before the ingredients. It\'s in the notes: ' + r.notes.slice(0, early).map(x => '"' + x.slice(0, 90) + '"').join(', ') });
      if (parts.length) r.flags.push({ k: 'part', t: parts.map(q => '"' + q.part.name + '"').join(' and ') + ' was kept with this recipe because it looks like a part of it.' });
      if (bk.near) r.flags.push({ k: 'near', t: '"' + bk.near + '" comes next on the page as its own recipe, and this one mentions it. Check whether you need both.' });
      if (RANGE.test(r.yieldText)) r.flags.push({ k: 'range', t: 'The book says "' + r.yieldText + '". YumYum counts from ' + (r.servings || 'the first number') + ' when you change servings.' });
      const tr = r.times.filter(x => RANGE.test(x)); if (tr.length) r.flags.push({ k: 'range', t: 'The book gives a range of time: "' + tr.join('", "') + '". The longer time is used, and the book\'s words are kept.' });
      if (r.left.length) r.flags.push({ k: 'left', t: r.left.length === 1 ? 'One line on the page didn\'t fit anywhere. Choose where it goes.' : r.left.length + ' lines on the page didn\'t fit anywhere. Choose where they go.' });
      if (after.length) r.flags.push({ k: 'after', t: 'The page goes on after this recipe: "' + after[0].replace(/^# /, '').slice(0, 60) + '"' + (after.length > 1 ? ' and ' + (after.length - 1) + ' more lines' : '') + '.' });
      r._from = top; r._to = stop; prevEnd = end; out.push(r);
    });
    // what's on the page outside every recipe, so nothing disappears without a word
    const res = out.map(r => { const c = Object.assign({}, r); delete c._from; delete c._to; return c; });
    res.outside = L.map((l, i) => l || (N.get(i) || {}).t || '').filter((l, i) => l && !out.some(r => i >= r._from && i < r._to)).map(l => l.replace(/^# /, ''));
    res.parts = blocks.some(b => b.part);
    return res;
  }
  const looksTitle = (l, r) => r.title && r.title.indexOf(l.replace(/^# /, '').replace(/\s*[:.]$/, '')) >= 0;
  // every line of the recipe's part of the page is in the recipe, or it's in this list
  function missed(L, N, a, b, r, list0) {
    let used = '|' + [r.title, r.yieldText].concat(r.times, r.ingredients, r.steps, r.notes, r.equipment).map(squash).join('|') + '|';
    const list = [], out = [], whyOf = (l, i) => WARN.test(l) ? 'warn' : amounty(l) ? 'amount' : i < list0 && introLike(l) ? 'intro' : VERB.test(l) || looksStep(l) ? 'step' : 'text';
    const heads = l => ING.test(l) || STEPS.test(l) || NOTES.test(l) || EQUIP.test(l) || /^(?:and|or)$/i.test(l);
    for (let i = a; i < b; i++) { const l = (L[i] || '').replace(/^# /, ''); if (l && !heads(l)) list.push({ i: i, t: l }); else if (!l && N.has(i)) out.push({ i: i, t: N.get(i).t, why: N.get(i).edge ? 'page' : 'num' }); }
    const take = q => { const k = q ? used.indexOf(q) : -1; if (k < 0) return false; used = used.slice(0, k) + '~' + used.slice(k + q.length); return true; };
    list.slice().sort((x, y) => y.t.length - x.t.length).forEach(x => {
      const l = x.t.replace(BUL, ''), tries = [l, l.replace(NUMSTEP, '')], m = l.match(NOTE_IN) || l.match(EQUIP_IN); if (m) tries.push(m[m.length - 1]);
      if (tries.some(t => take(squash(t)))) return;
      // "Serves 6 · Prep time: 20 minutes": the serving line and the times are kept apart
      let q = squash(l); [r.yieldText].concat(r.times).map(squash).filter(Boolean).sort((p, z) => z.length - p.length).forEach(p => { q = q.replace(p, ''); });
      if (!q && squash(l)) return;
      out.push({ i: x.i, t: l, why: whyOf(l, x.i) });
    });
    // a paragraph that didn't fit on one line of the page is one thing to look at, not several
    out.sort((x, y) => x.i - y.i);
    for (let k = 1; k < out.length; k++) { const x = out[k - 1], y = out[k]; if (x.why === 'page' || y.why === 'page' || x.why === 'num' || y.why === 'num') continue; if (/^[a-z(]/.test(y.t) && !/[.!?:]$/.test(x.t) && !L.slice((x.e || x.i) + 1, y.i).some(l => l)) { const t = (/[a-z]-$/.test(x.t) ? x.t.slice(0, -1) : x.t + ' ') + y.t; out.splice(k - 1, 2, { i: x.i, e: y.i, t: t, why: whyOf(t, x.i) }); k--; } }
    const rank = { warn: 0, amount: 1, num: 1, step: 2, text: 3, intro: 4, page: 5 };
    return out.sort((x, y) => rank[x.why] - rank[y.why] || x.i - y.i).map(x => ({ t: x.t, why: x.why }));
  }
  function tidy2(text, N) {
    const pages = String(text || '').replace(/\r/g, '').split('\f').map(p => p.split('\n').map(tidy)), out = [];
    pages.forEach(raw => {
      const full = raw.map((l, i) => l ? i : -1).filter(i => i >= 0), edge = i => i === full[0] || i === full[full.length - 1];
      raw.forEach((l, i) => {
        const h = l.replace(/^# /, ''); if (h !== l && (ING.test(h) || STEPS.test(h) || NOTES.test(h) || EQUIP.test(h) || STOPAT.test(h) || SERV.test(h))) l = h;
        // a number on its own: the page's number at the top or bottom, or something a person has to look at
        let num = null; if (/^(?:[\d\s\/.\u00bc-\u00be\u2150-\u215e]{1,7}|page \d+)$/i.test(l) && /[\d\u00bc-\u00be\u2150-\u215e]/.test(l)) { num = { t: l, edge: edge(i) && /^(?:\d{1,4}|page \d+)$/i.test(l) }; l = ''; }
        if (l || num || (out.length && out[out.length - 1])) { if (num) N.set(out.length, num); out.push(l); }
      });
    });
    return out;
  }
  // the recipe's name: the nearest short line above that isn't a serving line, a time or part of the introduction. Lines that
  // are clearly a heading (all capitals, or marked by the book as one with "# ") come first
  function titleOf(L, from, floor) {
    let pick = null;
    for (let i = from - 1, seen = 0; i >= floor && seen < 40; i--) {
      const l = L[i]; if (!l) continue; seen++;
      if (/^# /.test(l) && !SAFETY.test(l.slice(2))) { if (SUB.test(l.slice(2)) && /^(?:for|to) /i.test(l.slice(2))) continue; let k = i, t = l.slice(2); while (k - 1 >= floor && /^# /.test(L[k - 1]) && t.length < 70) t = L[--k].slice(2) + ' ' + t; pick = { t: t, at: k, h: 1 }; break; }
      if (WARN.test(l) || SAFETY.test(l)) continue;
      if (l.length > 90 || /[.;,!]$/.test(l) || SERV.test(l) || ING.test(l) || STEPS.test(l) || NOTES.test(l) || EQUIP.test(l) || EQUIP_IN.test(l) || STOPAT.test(l) || amounty(l) || looksStep(l) || !/[a-z]{3}/i.test(l) || /^[a-z]/.test(l)) continue;
      TIME.lastIndex = 0; if (TIME.test(l)) continue;
      const alone = !L[i - 1] || i === floor || /^# /.test(L[i - 1] || ''), after = !L[i + 1] || /^[A-Z\d]/.test(L[i + 1]) || amounty(L[i + 1]);
      if (caps(l) && after) { pick = { t: l, at: i }; if (L[i - 1] && caps(L[i - 1]) && L[i - 1].length < 50 && !SERV.test(L[i - 1])) pick = { t: L[i - 1] + ' ' + l, at: i - 1 }; break; }
      if (!pick && alone && after && l.split(' ').length <= 12) pick = { t: l, at: i };
    }
    if (!pick) return { t: '', at: -1 };
    return { t: pick.t.replace(/\s*[:.]$/, ''), at: pick.at };
  }
  // "Snack Cake / Makes one 8-inch cake / CAKE / 1/2 cup butter": the big heading is the dish and the small one is its first
  // part, when the serving line or the times come between them, or the small one is a part's name
  function above(L, head, floor, from) {
    let mid = false; const said = l => { TIME.lastIndex = 0; return l && ((SERV.test(l) && /\d/.test(l)) || SERV_IN.test(l) || TIME.test(l)); };
    for (let i = head.at + 1; i < from; i++) if (said(L[i])) return null;
    for (let i = head.at - 1, n = 0; i >= floor && n < 12; i--) { const l = L[i]; if (!l) continue; n++; if (/^# /.test(l)) { const t = titleOf(L, i + 1, floor), w = head.t.toLowerCase(); return t.at >= 0 && (mid || PART.test(head.t) || t.t.toLowerCase().split(/[\s-]+/).indexOf(w) >= 0) ? t : null; } if (said(l)) mid = true; }
    return null;
  }
  function listOf(lines, r) {
    const out = [], wide = Math.max.apply(null, lines.map(x => x.length)); // a line that wraps is about as long as the longest
    lines.forEach((l0, i) => {
      let l = l0.replace(/^# /, '').replace(BUL, '').trim(); if (!l) return;
      const am = amounty(l), prev = out[out.length - 1];
      if (SERV.test(l) && /\d/.test(l) && !am) { if (!r.yieldText) r.yieldText = l; return; } // a second one is reported, not dropped
      // the end of the line above, when the page was too narrow for it
      if (prev && !am && !/^## /.test(prev) && lines[i - 1] && !BUL.test(l0) && (/^(?:\(|(?:and|or|plus|with|for|cut|to)\b)/.test(l) || (/^[a-z]/.test(l) && lines[i - 1].length > Math.max(24, wide * 0.6)) || /(?:,|\bor|\band|\bof|\bfor|\bwith|\bplus|\bthe|\binto|\bin|-)$/i.test(prev))) { out[out.length - 1] = (/[a-z]-$/.test(prev) ? prev.slice(0, -1) : prev + ' ') + l; return; }
      const nextAm = lines.slice(i + 1).find(x => x), next = nextAm && nextAm.replace(BUL, ''), sub = !am && SUB.test(l) && next && (amounty(next) || (!/:$/.test(next) && (OPT.test(l) || (/:$/.test(l) && (/^(?:for|to)\b/i.test(l) || PART.test(l))) || (/^# /.test(l0) && !looksStep(next))))) && (/:$/.test(l) || /^(?:for|to)\b/i.test(l) || caps(l) || PART.test(l) || /^# /.test(l0) || OPT.test(l));
      out.push(sub ? '## ' + l.replace(/:$/, '') : l);
    });
    return out;
  }
  function stepsOf(lines, r, o) {
    const wide = Math.max.apply(null, lines.map(x => x.length).concat([1])), full = lines.filter(x => x);
    // nearly every line ends a sentence: these are whole steps, one to a line, not a paragraph that wrapped
    if (!o.flow && full.length > 2 && full.filter(x => /[.!?][)"'\u201d]?$/.test(x)).length >= full.length * 0.7) o = Object.assign({}, o, { flow: true });
    let mode = 'steps', numbered = lines.some(l => /^(?:step\s*)?1\s*[.):]?\s+[A-Z]/i.test(l) && NUMSTEP.test(l)), cur = '', lastBlank = true, used = lines.length;
    const flush = () => { if (!cur) return; const t = cur.trim(); cur = ''; if (!t) return; if (mode === 'steps' && BYE.test(t.replace(NUMSTEP, ''))) { const k = r.steps.length - 1; if (k >= 0 && !/^## /.test(r.steps[k])) r.steps[k] += ' ' + t.replace(NUMSTEP, ''); else r.notes.push(t); return; } (mode === 'notes' || mode === 'nutri' ? r.notes : mode === 'equip' ? r.equipment : r.steps).push(t); };
    for (let i = 0; i < lines.length; i++) {
      let l = lines[i];
      if (!l) { if (!numbered || mode !== 'steps' || /[.!?)"\u201d]$/.test(cur)) flush(); lastBlank = true; continue; }
      let m, hd = false;
      // a line that stops well short of the others, at the end of a sentence, is the end of its paragraph
      if (mode === 'steps' && cur && /[.!?][)"'\u201d]?$/.test(cur) && lines[i - 1] && (o.flow || (!numbered && lines[i - 1].length < wide * 0.72)) && /^[A-Z\u00c0-\u00dd"\u201c]/.test(l)) flush();
      if (/^# /.test(l)) {
        l = l.slice(2);
        // a heading after the directions that isn't a part of this recipe ("For the glaze", "Notes", "Finish the soup") is the
        // next recipe or section: this one ends there, so the next one's words never become its steps
        if (cur || r.steps.length) if (!(STOPAT.test(l) || STEPS.test(l) || NOTES.test(l) || EQUIP.test(l) || EQUIP_IN.test(l) || NOTE_IN.test(l) || SAFETY.test(l) || WARN.test(l) || NUMSTEP.test(l) || VERB.test(l) || /^(?:for|to|the)\b/i.test(l) || /:$/.test(l))) { flush(); used = i; break; }
        hd = l.length < 60;
      }
      if (STOPAT.test(l)) { flush(); mode = 'nutri'; cur = l; flush(); lastBlank = false; continue; }
      if (SAFETY.test(l)) { flush(); mode = 'steps'; r.steps.push('## ' + l.replace(/[:!]$/, '')); lastBlank = true; continue; }
      if (STEPS.test(l)) { flush(); mode = 'steps'; continue; }
      if (NOTES.test(l)) { flush(); mode = 'notes'; if (/\s/.test(l) && !/^(?:cook|chef|baker|recipe)/i.test(l)) { cur = l; flush(); } continue; }
      if (EQUIP.test(l)) { flush(); mode = 'equip'; continue; }
      if ((m = l.match(EQUIP_IN))) { flush(); m[1].split(/\s*[;,]\s*/).forEach(x => { if (x) r.equipment.push(x.replace(/\.$/, '')); }); continue; }
      if ((m = l.match(NOTE_IN))) { flush(); mode = 'notes'; cur = m[2]; continue; }
      TIME.lastIndex = 0;
      if (l.length < 70 && ((SERV.test(l) && /\d/.test(l)) || (TIME.test(l) && !looksStep(l)))) { flush(); continue; }
      if (mode === 'nutri') { if (NUTR.test(l) && !VERB.test(l)) { const k = r.notes.length - 1; if (!o.flow && !lastBlank && k >= 0 && /^[a-z(\d]/.test(l) && !/[.!]$/.test(r.notes[k]) && lines[i - 1] && lines[i - 1].length > wide * 0.6) { r.notes[k] += ' ' + l; continue; } cur = l; flush(); lastBlank = false; continue; } mode = 'steps'; }
      const num = NUMSTEP.exec(l);
      // a short line of its own between two sentences, over a new step: "Make the filling"
      if (mode === 'steps' && !num && l.length < Math.min(45, wide * 0.6) && /^[A-Z\u00c0-\u00dd]/.test(l) && !/[.!?,;]$/.test(l) && !/\d/.test(l) && (!cur || /[.!?][)"'\u201d]?$/.test(cur)) && (numbered ? NUMSTEP.test(lines.slice(i + 1).find(x => x) || '') : VERB.test(lines[i + 1] || '') && /^[A-Z]/.test(lines[i + 1] || ''))) { flush(); r.steps.push('## ' + l.replace(/:$/, '')); lastBlank = false; continue; }
      if (mode === 'steps' && num && (numbered || /^\d{1,2}\s*[.):]/.test(l))) { flush(); numbered = true; cur = l.slice(num[0].length); }
      else if (mode === 'equip' || BUL.test(l)) { flush(); cur = l.replace(BUL, ''); }
      else if (mode === 'steps' && (lastBlank || hd) && (hd || l.length < 50) && !/[.!?]$/.test(l) && (hd || caps(l) || /:$/.test(l)) && lines.slice(i + 1).some(x => x)) { flush(); r.steps.push('## ' + l.replace(/:$/, '')); }
      else cur = cur ? (/[a-z]-$/.test(cur) ? cur.slice(0, -1) + l : cur + ' ' + l) : l;
      lastBlank = false;
    }
    flush();
    while (r.steps.length && /^## /.test(r.steps[r.steps.length - 1])) r.steps.pop();
    return used; // how far this recipe goes
  }
  // what a person should look at before cooking from it
  function flagsFor(r, all, o) {
    const f = (k, t) => r.flags.push({ k: k, t: t }), ing = r.ingredients.filter(x => !/^## /.test(x)), st = r.steps.filter(x => !/^## /.test(x));
    if (!r.title) f('title', 'No recipe name was found. Add one.');
    if (!st.length) f('steps', 'No directions were found on what you picked. They may be on the next page.');
    else if (!/[.!?)"\u201d]$/.test(st[st.length - 1])) f('cut', 'The last step stops mid-sentence. It may go on on the next page.');
    const odd = ing.filter(x => ODD.test(x) || /\d[lIO]\b|\bY[24]\b|\ufffd|\?\s*(?:cup|tsp|tbsp|teaspoon|tablespoon)|^(?:cups?|tablespoons?|teaspoons?|tbsp|tsp|pounds?|ounces?|lb|oz)\b/.test(x));
    if (odd.length) f('odd', 'Check the amount on ' + (odd.length === 1 ? 'this line' : 'these lines') + ': ' + odd.slice(0, 3).map(x => '"' + x.slice(0, 50) + '"').join(', '));
    const no = ing.filter(x => !amounty(x) && odd.indexOf(x) < 0 && !/[\d\u00bc-\u00be\u2150-\u215e]|\b(?:few|little|some|juice|rind|zest|to taste|as needed|for (?:serving|garnish|frying|greasing|dusting|the pan)|salt|pepper|cooking spray|oil|optional|garnish|water|pinch|dash|handful)\b/i.test(x));
    if (no.length) f('amount', 'No amount in the book for: ' + no.slice(0, 4).map(x => '"' + x.slice(0, 40) + '"').join(', ') + (no.length > 4 ? ' and ' + (no.length - 4) + ' more' : ''));
    const ref = all.match(/\b(?:see|on|from|recipe,?)\s+(?:page|p\.)\s*(\d{1,4})\b|\((?:page|p\.)\s*(\d{1,4})\)/i);
    if (ref) f('ref', 'It points to another page (page ' + (ref[1] || ref[2]) + ').');
    const have = new Set([].concat.apply([], ing.map(x => FOODS.foodsIn(x)))), said = new Set([].concat.apply([], st.map(x => FOODS.foodsIn(x))));
    const miss = Array.from(said).filter(id => !have.has(id) && FOODS.KIND[id] !== 's' && ['water', 'salt', 'pepper', 'oil'].indexOf(id) < 0 && !Array.from(have).some(h => h.indexOf(id) >= 0 || id.indexOf(h) >= 0));
    if (st.length && miss.length) f('food', 'The directions mention ' + miss.slice(0, 4).map(id => String(FOODS.LABEL[id] || id).toLowerCase()).join(', ') + ', which ' + (miss.length === 1 ? 'isn\'t' : 'aren\'t') + ' in the ingredients found.');
    if (o.ocr) f('ocr', 'These words were read from a picture of the page, so check the numbers against the original.');
  }
  return { kind, NAMES, titleFrom, zip, dims, picFits, pics, natural, epub, within, pageText, recipes, amounty, tidy };
})();
/* ---- end books ---- */

if (typeof module !== 'undefined') module.exports = YBook;
