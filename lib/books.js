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
  const ASIDE = '\u2063'; // (it can't be seen) before directions taken from beside a recipe, when only their place on the page says they're its own
  const SIDE = '\u21bb ', WIDE = '\t'; // words printed sideways; a wide gap inside one line (two columns that may not have been told apart)
  function pageText(items) {
    let it = (items || []).filter(i => i && i.s && i.s.trim() && i.h > 0).map(i => Object.assign({}, i));
    // words printed up the side of a page (a magazine's border) aren't part of its text
    // (kept on lines of their own marked SIDE, so a warning set that way is asked about and nothing is dropped)
    const turned = it.filter(i => i.r); let sides = ''; if (turned.length && turned.length < it.length / 2) { it = it.filter(i => !i.r); const cols = []; turned.forEach(i => { const c = cols.find(c => Math.abs(c[0].x - i.x) < i.h * 0.6 || Math.abs(c[0].y - i.y) < i.h * 0.6); if (c) c.push(i); else cols.push([i]); }); sides = cols.map(c => '\n\n' + SIDE + c.map(i => i.s.trim()).join(' ').replace(/\s+/g, ' ')).join(''); }
    { const g = it.map(i => i.h).sort((a, b) => a - b)[Math.floor(it.length / 2)] || 0; const rest = it.filter(i => !(/^[a-z\u2022]$/.test(i.s.trim()) && i.h > g * 2.5)); if (rest.length) it = rest; } // a big ornament that's a letter in a font of ornaments
    if (!it.length) return sides.trim();
    const med = a => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
    const H = med(it.map(i => i.h));
    // type a little bigger than the page's own is a heading too, when only a few words on the page are set in it
    const chars = l => l.reduce((n, i) => n + i.s.trim().length, 0), some = it.filter(i => i.h > H * 1.18), bigger = some.length && chars(some) < chars(it) * 0.12 && chars(it) > 400 ? 1.18 : 1.35;
    const lines = list => {
      const rows = [];
      list.slice().sort((a, b) => a.y - b.y || a.x - b.x).forEach(i => { const r = rows.find(r => Math.abs(r.y - i.y) < Math.max(2, Math.min(r.h, i.h) * 0.5)); if (r) { r.it.push(i); r.h = Math.max(r.h, i.h); } else rows.push({ y: i.y, h: i.h, it: [i] }); });
      // "1/2" set in small raised and lowered figures: they belong to the line they touch, not to lines of their own
      rows.slice().forEach(r => { if (!r.it.every(i => /^[\d\s\/\u2044]{1,3}$/.test(i.s))) return; const n = rows.filter(q => q !== r && r.h < q.h * 0.85 && Math.abs(q.y - r.y) < q.h * 0.75 && r.it.every(i => q.it.some(j => Math.abs(j.x - (i.x + i.w)) < q.h * 0.5 || Math.abs(j.x + j.w - i.x) < q.h * 0.5 || r.it.length > 1))).sort((p, q) => Math.abs(p.y - r.y) - Math.abs(q.y - r.y))[0]; if (n) { n.it = n.it.concat(r.it); rows.splice(rows.indexOf(r), 1); } });
      return rows.sort((a, b) => a.y - b.y).map(r => {
        r.it.sort((a, b) => a.x - b.x); let s = '', end = null;
        // "1" with a smaller or raised "1/2" right after it is one and a half: the page shows it, though its letters say "11/2"
        let pv = null; r.it.forEach(i => { if (end != null && (i.x - end > i.h * 0.18 || (/\d$/.test(s) && /^\d{1,2}\s*(?:[\/\u2044]|$)/.test(i.s) && (i.h < pv.h * 0.85 || pv.y - i.y > pv.h * 0.12))) && !/\s$/.test(s) && !/^\s/.test(i.s)) s += i.x - end > H * 3 ? WIDE : ' '; s += i.s; end = i.x + i.w; pv = i; });
        s = s.replace(/[^\S\t]+/g, ' ').replace(/ ?\t ?/g, WIDE).trim();
        // clearly bigger type than the page's own is a heading
        return { y: r.y, h: r.h, x: r.it[0].x, e: end, s: r.it.every(i => i.h > H * bigger || !i.s.trim()) && s.length > 3 && s.length < 90 && /[a-z]{3}/i.test(s) ? '# ' + s : s };
      }).filter(l => l.s);
    };
    // a page number on its own at the top or bottom never decides where the columns are
    const foot = it.filter(i => /^\d{1,4}$/.test(i.s.trim()) && !it.some(j => j !== i && Math.abs(j.y - i.y) < H * 1.5)), row1 = y => it.filter(i => Math.abs(i.y - y) < H * 0.6);
    [Math.max.apply(null, it.map(i => i.y)), Math.min.apply(null, it.map(i => i.y))].forEach((y, k) => { for (let n = 0; n < 2; n++) { const r = row1(y); if (!r.length) break; const t = r.slice().sort((a, b) => a.x - b.x).map(i => i.s).join(' ').replace(/\s+/g, ' ').trim(), rest = it.filter(i => r.indexOf(i) < 0), d = rest.length ? Math.min.apply(null, rest.map(i => Math.abs(i.y - y))) : 0; if ((/^\d{1,4}\s+\D{3,60}$|^\D{3,60}\s\d{1,4}$/.test(t) && (d > H * 1.8 || /\bwww\.|\.com\b/i.test(t)) && !amounty(tidy(t)) && !SERV.test(t)) || (t.length < 3 && d < H * 3 && !k)) r.forEach(i => { if (foot.indexOf(i) < 0) foot.push(i); }); else break; const left = rest.map(i => i.y); if (!left.length) break; y = k ? Math.min.apply(null, left) : Math.max.apply(null, left); } });
    const body = it.filter(i => foot.indexOf(i) < 0);
    const lo = f => Math.min.apply(null, f), hi = f => Math.max.apply(null, f), rowsIn = l => new Set(l.map(i => Math.round(i.y / H))).size;
    // the widest empty strip with at least four lines on each side. Words may cross it only above or below everything in the
    // right column (a name, "Serves 4 · 30 minutes", a footer); a line that crosses beside the right column means the strip is wrong
    // the directions beside their list, however short: the left part ends with the "Directions" heading or with step 2, and the
    // right part starts with step 1 or step 3. That says more than how many lines there are
    const stepNo = t => { const m = t.match(/^(\d{1,2})\s*[.)]\s+(?=[A-Z])/); return m ? +m[1] : 0; };
    const cue = (L, R) => { const l = lines(L).map(x => x.s.replace(/^# /, '')), r = lines(R).map(x => x.s.replace(/^# /, '')), n = stepNo(r[0] || ''); if (!l.length || !r.length) return false; if (!n) return l.some(x => STEPS.test(x)) && l.some(amounty) && !r.some(x => amounty(x) || ING.test(x)) && (VERB.test(r[0]) || instr(r[0])) && /[.!?]$/.test(r[r.length - 1]); const had = l.map(stepNo).filter(Boolean), last = had[had.length - 1] || 0; return n === last + 1 && r.map(stepNo).filter(Boolean).every((v, k) => v === n + k) && (last > 0 || STEPS.test(l[l.length - 1]) || l.some(amounty)); };
    // a note beside a recipe can look just like the end of its directions. It's read as part of the recipe, and said, when it's short, when
    // it starts again at 1 though the recipe has steps already, or when it names nothing that's in the list. Under a "Directions" heading with nothing else under it, it's the recipe's own
    const beside = (L, R) => { const l = lines(L).map(x => x.s.replace(/^# /, '')), r = lines(R).map(x => x.s.replace(/^# /, '')), at = l.findIndex(x => STEPS.test(x)); if (!r.length || !l.some(amounty) || r.some(x => amounty(x) || ING.test(x)) || /^[a-z(]/.test(r[0]) || !(stepNo(r[0]) || VERB.test(r[0]) || instr(r[0])) || (at >= 0 && at === l.length - 1)) return false; const has = new Set([].concat.apply([], l.filter(amounty).map(x => FOODS.foodsIn(x)))); return r.length < 4 || (at >= 0 && stepNo(r[0]) === 1) || !r.some(x => FOODS.foodsIn(x).some(f => has.has(f))); };
    const split = list => {
      if (list.length < 5) return null;
      const X0 = lo(list.map(i => i.x)), W = hi(list.map(i => i.x + i.w)) - X0; if (W < H * 20) return null;
      let best = null;
      Array.from(new Set(list.map(i => Math.round(i.x)))).forEach(sx => {
        const x = sx - 0.75, wideOf = x > X0 + W * 0.8; if (x < X0 + W * 0.2 || x > X0 + W * 0.92) return;
        const cross = list.filter(i => i.x < x - 0.5 && i.x + i.w > x + 0.5), side = i => i.x >= x - 0.5;
        const R0 = list.filter(side); if (!R0.length) return;
        // what's above or below the columns: the rows that cross, and everything past them
        // (the stretch between two rows that cross with the most lines on both sides; the rest of the page is looked at on its own)
        const cy = Array.from(new Set(cross.map(i => i.y))).sort((p, q) => p - q), edge = [-1e9].concat(cy, [1e9]); let aY = -1e9, bY = 1e9, most = -1;
        for (let k = 0; k + 1 < edge.length; k++) { const t = edge[k] + H * 0.5, u = edge[k + 1] - H * 0.5; if (u <= t) continue; const z = list.filter(i => i.y > t && i.y < u), n = Math.min(rowsIn(z.filter(side)), rowsIn(z.filter(i => !side(i)))); if (n > most) { most = n; aY = k ? t : -1e9; bY = k + 2 < edge.length ? u : 1e9; } }
        let z = list.filter(i => i.y > aY && i.y < bY), L = z.filter(i => !side(i)), R = z.filter(side), aZ = aY;
        // a right column of only a line or two (the end of the directions) counts when it stands well clear, far enough over, beside a
        // longer left column, and isn't the other half of the lines it stands beside ("Serves 6 ... 45 minutes", "Fat ... 12 g")
        const sure = rowsIn(L) >= 3 && cue(L, R), few = rowsIn(R) < 4; if (!sure && (list.length < 8 || wideOf || rowsIn(L) < 4)) return;
        if (few && !sure) { const t = lines(R).map(l => l.s), one = t.join(' '); if (rowsIn(L) < 6 || lo(R.map(i => i.y)) < lo(L.map(i => i.y)) - H * 0.7 || lo(R.map(i => i.x)) < X0 + W * 0.4 || lo(R.map(i => i.x)) - hi(L.map(i => i.x + i.w)) < H * 1.5 || one.length < 12 || !/[a-z]{3}/.test(one) || t.some(x => /^[^a-z]*$/i.test(x) || (SERV.test(x) && /\d/.test(x)) || BARE.test(x) || amounty(tidy(x)) || (TIME.lastIndex = 0, TIME.test(x) && x.length < 40))) return; }
        let gap = lo(R.map(i => i.x)) - hi(L.map(i => i.x + i.w));
        // a narrower strip is enough when nearly every line of the right column starts at exactly the same place
        const starts = {}; R.forEach(i => { const k = Math.round(i.y / 3); if (starts[k] == null || i.x < starts[k]) starts[k] = i.x; }); const sv = Object.keys(starts).map(k => starts[k]), sharp = sv.length >= 5 && sv.filter(v => Math.abs(v - lo(sv)) < 1.5).length >= sv.length * 0.6, min = H * (sharp ? 0.45 : 0.9);
        // a long name over both columns that almost reaches the right one: only what stands beside the right column counts
        if (gap < min) { aZ = lo(R.map(i => i.y)) - H * 0.6; L = L.filter(i => i.y > aZ); if (rowsIn(L) < (sure ? 2 : 4)) return; gap = lo(R.map(i => i.x)) - hi(L.map(i => i.x + i.w)); }
        if (gap < min) return;
        const score = 3 * (rowsIn(L) + rowsIn(R)) + Math.min(3, gap / H) + (sure ? 1.5 : 0); // as much of the page in the columns as fits, then the wider strip
        if (!best || score > best.score) best = { score: score, aside: beside(L, R), L: L, R: R, above: list.filter(i => i.y <= aZ), below: list.filter(i => i.y >= bY) };
      });
      if (best && best.aside) { const y = lo(best.R.map(i => i.y)), f = best.R.filter(i => i.y - y < H * 0.5).sort((p, q) => p.x - q.x)[0]; best.R = best.R.map(i => i === f ? Object.assign({}, i, { s: ASIDE + i.s }) : i); }
      return best;
    };
    const join = ls => { const gaps = ls.slice(1).map((l, i) => l.y - ls[i].y).filter(g => g > 0), g = gaps.length ? gaps.slice().sort((x, y) => x - y)[Math.floor((gaps.length - 1) * 0.3)] : 0; /* the usual gap inside a paragraph, not between them */ let far = g * 1.32;
      // print is exact to a hair (a scan isn't): when the gaps come in two sizes a little apart, the bigger one is between paragraphs
      const near = gaps.filter(x => x > H * 0.9 && x < H * 2.2).sort((x, y) => x - y); if (near.length > 3) { let at = 0, jump = 0; for (let i = 1; i < near.length && !at; i++) if (near[i] - near[i - 1] > near[0] * 0.075) { at = i; jump = near[i] - near[i - 1]; } const lowN = near.slice(0, at), hiN = near.slice(at); if (at && lowN[lowN.length - 1] - lowN[0] <= jump && hiN.length > 1) far = Math.min(far, (lowN[lowN.length - 1] + hiN[0]) / 2); }
      // a paragraph set a little looser than the rest of the page: the same gap again and again, between lines that don't end
      const G = i => i > 0 && i < ls.length ? ls[i].y - ls[i - 1].y : 0, same = (p, q) => p > 0 && q > 0 && Math.abs(p - q) < Math.max(0.4, p * 0.03), open1 = l => l && !/[.!?:]["\u201d)]?$/.test(l.s) && l.s.length > 40;
      const loose = i => G(i) < H * 2 && ls[i - 1].s.length > 40 && !/^# /.test(ls[i].s) && !amounty(tidy(ls[i - 1].s)) && ((same(G(i), G(i + 1)) && (open1(ls[i - 1]) || open1(ls[i]))) || (same(G(i), G(i - 1)) && open1(ls[i - 1])) || (/^[a-z]/.test(ls[i].s) && open1(ls[i - 1])));
      // the next line's first word would have fit on this one, and this one ends a sentence: the book started a new paragraph
      const own = ls.filter(l => !/^# /.test(l.s)), wide = own.length ? hi(own.map(l => l.e)) : 0, ended = i => { const p = ls[i - 1], l = ls[i], w = (l.e - l.x) * ((l.s.split(' ')[0] || '').length + 1) / Math.max(1, l.s.length); return ls.length > 2 && /[.!?:]["\u201d)]?$/.test(p.s) && /^["\u201c]?[A-Z\u00c0-\u00dd\d]/.test(l.s) && !amounty(tidy(p.s)) && !amounty(tidy(l.s)) && l.x < p.x + H * 3 && wide - p.e > w + H * 0.6; };
      const runs = i => G(i) < H * 1.7 && /^[a-z]/.test(ls[i].s) && ls[i - 1].s.length > 25 && !/[.!?:]$/.test(ls[i - 1].s) && !/^# /.test(ls[i - 1].s) && !amounty(tidy(ls[i - 1].s));
      return ls.map((l, i) => (i && g && l.y - ls[i - 1].y > far && !loose(i) && !runs(i) || i && ended(i) ? '\n' : '') + l.s).join('\n'); };
    // recipes in boxes one over the other: a name in bigger type with nothing beside it, well clear of both columns above it, starts
    // a new box, and each box is read on its own (or the steps of one would run into the next)
    const boxes = list => {
      // a name a little bigger than the rest, or in capitals, counts here when "Ingredients" is the next thing under it
      const next = y => { const d = list.filter(i => i.y > y + H * 0.6); if (!d.length) return ''; const v = lo(d.map(i => i.y)); return d.filter(i => i.y - v < H * 0.5).sort((p, q) => p.x - q.x)[0].s.trim(); }, named = i => i.h > H * bigger || ((i.h > H * 1.08 || (caps(i.s) && i.h > H * 0.95)) && /[a-z]{3}/i.test(i.s) && !ING.test(i.s.trim()) && !STEPS.test(i.s.trim()) && ING.test(next(i.y)));
      const cut = []; Array.from(new Set(list.filter(named).map(i => Math.round(i.y)))).sort((p, q) => p - q).forEach(y => {
        const row = list.filter(i => Math.abs(i.y - y) < H * 0.6), rest = list.filter(i => row.indexOf(i) < 0), up = rest.filter(i => i.y < y), dn = rest.filter(i => i.y > y); if (!up.length || !dn.length || !row.every(i => named(i) || !i.s.trim())) return;
        const R0 = Math.min.apply(null, row.map(i => i.x)), R1 = Math.max.apply(null, row.map(i => i.x + i.w)), beside = rest.filter(i => i.x > R1 || i.x + i.w < R0);
        const a = y - hi(up.map(i => i.y)), b = lo(dn.map(i => i.y)) - y, bs = beside.filter(i => i.y < y), bd = beside.filter(i => i.y > y); const nm = row.slice().sort((p, q) => p.x - q.x).map(i => i.s).join(' ').trim(); if (a < H * 3 || b > H * 6 || ING.test(nm) || STEPS.test(nm) || NOTES.test(nm) || SUB.test(nm) && /^(?:for|to) /i.test(nm) || beside.some(i => Math.abs(i.y - y) < H * 1.4)) return;
        if (bs.length && bd.length && lo(bd.map(i => i.y)) - hi(bs.map(i => i.y)) < H * 4) return; cut.push(y - H * 1.3); });
      if (!cut.length) return [list]; const e = [-1e9].concat(cut, [1e9]); return e.slice(1).map((v, k) => list.filter(i => i.y > e[k] && i.y <= v)).filter(l => l.length);
    };
    const bx = boxes(body), c = bx.length > 1 ? null : split(body);
    // a heading left at the bottom of the left column over lines that run the whole width belongs to those lines
    if (c && c.below.length) for (let k = 0; k < 2; k++) { const y = hi(c.L.map(i => i.y)), row = c.L.filter(i => Math.abs(i.y - y) < H * 0.5), t = row.sort((a, b) => a.x - b.x).map(i => i.s).join(' ').replace(/\s+/g, ' ').trim(); if (c.L.length <= row.length || !(STEPS.test(t) || NOTES.test(t) || EQUIP.test(t) || STOPAT.test(t) || (caps(t) && t.length < 40 && !/\d/.test(t))) || c.R.some(i => i.y > y + H * 0.5)) break; c.L = c.L.filter(i => row.indexOf(i) < 0); c.below = row.concat(c.below); }
    // what's above, below and inside the columns can have columns of its own: two recipes on a page, a blurb beside a recipe
    const inside = (list, d) => { if (!list.length) return []; const k = d < 5 ? split(list) : null; return k ? inside(k.above, d + 1).concat(inside(k.L, d + 1), inside(k.R, d + 1), inside(k.below, d + 1)) : pairs(list); };
    // a short ingredient list set in two columns: rows with a wide gap at one place and an amount on both sides of it
    const pairs = list => {
      const rows = []; list.slice().sort((p, q) => p.y - q.y || p.x - q.x).forEach(i => { const r = rows[rows.length - 1]; if (r && Math.abs(r.y - i.y) < Math.max(2, i.h * 0.5)) r.it.push(i); else rows.push({ y: i.y, it: [i] }); });
      const say = l => l.map(i => i.s).join(' ').replace(/\s+/g, ' ').trim();
      rows.forEach(r => { r.it.sort((p, q) => p.x - q.x); let end = null; r.it.forEach((i, k) => { if (end != null && !r.x && i.x - end > H * 0.9) { const R = r.it.slice(k), L = r.it.slice(0, k); if (amounty(tidy(say(R))) && !/[.!?]$/.test(say(L))) { r.x = i.x; r.L = L; r.R = R; } } end = Math.max(end || 0, i.x + i.w); }); });
      const out = []; let k = 0, plain = [];
      while (k < rows.length) {
        if (!rows[k].x) { plain = plain.concat(rows[k].it); k++; continue; }
        // the strip between the two lists has to stay empty from row to row (they may be centered, so rows don't start together)
        const endOf = l => Math.max.apply(null, l.map(i => i.x + i.w)); let e = k + 1, lx = endOf(rows[k].L), rx = rows[k].x;
        while (e < rows.length && rows[e].y - rows[e - 1].y < H * 2.2) { const r = rows[e]; let l2 = lx, r2 = rx; if (r.it.length > 1 || r.x) { const cut = r.it.findIndex((i, q) => q && i.x - endOf(r.it.slice(0, q)) > H * 0.9); if (cut > 0) { l2 = Math.max(lx, endOf(r.it.slice(0, cut))); r2 = Math.min(rx, r.it[cut].x); } else if (endOf(r.it) < rx - H * 0.9) l2 = Math.max(lx, endOf(r.it)); else if (r.it[0].x > lx + H * 0.9) r2 = Math.min(rx, r.it[0].x); else break; } else if (endOf(r.it) < rx - H * 0.9) l2 = Math.max(lx, endOf(r.it)); else if (r.it[0].x > lx + H * 0.9) r2 = Math.min(rx, r.it[0].x); else break; if (r2 - l2 < H * 0.9) break; lx = l2; rx = r2; e++; }
        const g = rows.slice(k, e), both = g.filter(r => r.x); if (both.length < 2 || !both.some(r => amounty(tidy(say(r.L))))) { plain = plain.concat(rows[k].it); k++; continue; }
        if (plain.length) out.push(plain); plain = []; const X = (lx + rx) / 2; out.push([].concat.apply([], g.map(r => r.it.filter(i => i.x < X))), [].concat.apply([], g.map(r => r.it.filter(i => i.x >= X)))); k = e;
      }
      if (plain.length) out.push(plain); return out;
    };
    const all = c ? inside(c.above, 1).concat(inside(c.L, 1), inside(c.R, 1), inside(c.below, 1)) : bx.length > 1 ? [].concat.apply([], bx.map(b => inside(b, 1))) : pairs(body);
    // a sentence that runs from the bottom of one column to the top of the next is still one sentence
    return all.concat([foot]).filter(a => a.length).map(a => join(lines(a))).reduce((t, x) => t + (t ? /[a-z,\-]$/.test(t) && /^[a-z(]/.test(x) && t.split('\n').pop().length > 25 ? '\n' : '\n\n' : '') + x, '') + sides;
  }

  // a page's running header and its number, known by the pages around it: the same words at the same edge, a number that counts
  // up. near = [{d: -2..2, t}] (d = how many pages away). Returns {t, off: [{t, line, why, by}]}: off is the record of what was
  // set aside (which line of the page it was, whether it's a number or a heading, and which pages near it say so). It's shown to
  // the person with the recipe. Anything that could be food, a measure, a temperature, something to do or a warning always
  // stays, and so does a number that fewer than two other pages bear out: those are asked about.
  function furniture(text, near) {
    const edges = t => { const l = String(t || '').split('\n').map((x, i) => ({ i: i, t: x.replace(/^# /, '').trim() })).filter(x => x.t && x.t.indexOf(SIDE.trim()) !== 0); return l.slice(0, 2).concat(l.slice(Math.max(2, l.length - 2))).map(x => Object.assign(x, { end: x.i === (l[0] || {}).i || x.i === (l[l.length - 1] || {}).i })); };
    // "4 egg yolks" here and "2 egg yolks" two pages back is not a page number: anything that could be food, a measure or a serving line stays
    const food = x => FOODS.foodsIn(x).length > 0 || /^(?:serves|makes|yields?|servings)\b/i.test(x.trim()) || /\b(?:servings?|portions?|people|persons|dozen|cups?|tablespoons?|teaspoons?|tbsp|tsp|ounces?|oz|pounds?|lbs?|grams?|g|ml|minutes?|mins?|hours?|cloves?|cans?|packages?|jars?|slices?|pieces?|large|medium|small|inch|degrees?|oven|temperature|internal)\b|[\u00b0]/i.test(x);
    // words about keeping, handling or serving food safely, however short the line: "REFRIGERATION REQUIRED", "CONTAINS NUTS"
    const care = x => /\b(?:refrigerat\w*|requir\w*|perishable|keep|stor(?:e|ed|age)|freez\w*|frozen|thaw\w*|chill\w*|contains?|allergens?|gloves|wash\w*|safe\w*|hazard\w*|risk|raw|undercooked|(?:fully|well|pre)[- ]?cooked|discard\w*|expir\w*|use by|important|attention|notice|flammable|supervis\w*|do not|must|(?:no|without) (?:added|substitut\w*|salt|sugar)|overnight|rest(?:ing)?|only|hot|sharp|careful\w*|caution|(?:for|not for) (?:adults|children|infants)|[a-z]+[- ]free|pressure|dough|batter|starter|foil|parchment|sprinkles|spice (?:mix|rub))\b/i.test(x) || PART.test(x);
    const matters = x => food(x) || care(x) || WARN.test(x) || instr(x) || /[.!?;,]["\u201d)]?$/.test(x) || ING.test(x) || STEPS.test(x) || NOTES.test(x) || EQUIP.test(x) || SERV.test(x) || STOPAT.test(x) || SAFETY.test(x) || /^source\b/i.test(x);
    const num = x => (x.match(/^(?:page\s+)?(\d{1,4})$/i) || [])[1], key = x => x.toLowerCase().replace(/[^\p{L}]+/gu, ''), N = (near || []).map(n => ({ d: n.d, e: edges(n.t) })), L = String(text || '').split('\n'), off = [];
    const gone = (i, t, why, by) => { off.push({ t: t, line: i, why: why, by: by }); L[i] = ''; };
    // the line next to a number asks for one ("Heat the oven to / 350"): then it's never a page number
    const wants = i => { const p = L.slice(0, i).reverse().find(x => x.trim()) || '', nx = L.slice(i + 1).find(x => x.trim()) || ''; return /\b(?:to|at|for|about|until|reach(?:es)?|of|or|and|with|than|over|under|add|is|between|oven)$/i.test(p.trim()) || /^(?:\u00b0|degrees|[fc]\b|minutes|cups?|grams?|g\b|ml|oz|pounds?)/i.test(nx.trim()); };
    edges(text).forEach(x => {
      const v = num(x.t), by = f => N.filter(n => n.e.some(f(n))).map(n => n.d);
      if (v) { const w = by(n => y => y.end && +num(y.t) === +v + n.d); if (x.end && w.length >= (wants(x.i) ? 3 : 2)) gone(x.i, x.t, 'number', w); return; }
      // the book's own name in capitals, word for word on two other pages ("THE 20-MINUTE KITCHEN"), even with a number in it
      // (the time in it aside, it goes by the same rules as every other line: a food, a measure, a warning or something to do stays,
      // unless the line itself says it's a book's or a chapter's name: "CHICKEN RECIPES")
      if (x.end && caps(x.t) && x.t.length > 5 && !amounty(x.t)) { const t = x.t.replace(/\b\d+(?:-MINUTES?| MINUTE)\b/g, ' ').replace(/\b(?:RECIPES|COOKBOOK|COOKERY|MAGAZINE)\b/g, '~'), named = t.indexOf('~') >= 0 && !care(t) && !WARN.test(t) && !instr(x.t) && !SERV.test(t); if (named || !matters(t.trim() || x.t)) { const c = by(n => y => y.end && y.t === x.t); if (c.length >= 2) { gone(x.i, x.t, 'heading', c); return; } } }
      // "80 A Kitchen Book", "quick breads 29", or the same words with no number
      const w = x.t.replace(/^\d{1,4}\s+|\s+\d{1,4}$/g, ''), a = (x.t.match(/^(\d{1,4})\s|\s(\d{1,4})$/) || []).filter(Boolean)[1];
      if (key(w).length < 4 || w.length >= 70 || matters(w) || (/\d/.test(w) && !/^chapter\b/i.test(w))) return;
      const h = by(n => y => key(y.t) === key(w) && (!a || !/\d/.test(y.t) || /^chapter\b/i.test(w) || y.t.indexOf(String(+a + n.d)) >= 0)); if (h.length >= (/^chapter\b/i.test(w) ? 1 : 2)) gone(x.i, x.t, 'heading', h);
    });
    // "92 Main Courses" can also end up between two columns; the same words with the next number on two other pages settle it
    const pair = x => { const q = x.trim().match(/^(\d{1,4})\s+(\D{3,60})$|^(\D{3,60})\s+(\d{1,4})$/); return q && { v: +(q[1] || q[4]), w: q[2] || q[3] }; };
    L.forEach((x, i) => { const m = pair(x); if (!m || key(m.w).length < 4 || matters(m.w)) return; const h = (near || []).filter(n => String(n.t || '').split('\n').some(y => { const q = pair(y); return q && q.v === m.v + n.d && key(q.w) === key(m.w); })).map(n => n.d); if (h.length >= 2) gone(i, x.trim(), 'heading', h); });
    return { t: L.join('\n'), off: off };
  }

  // ---------- recipes in a book's text ----------
  const tidy = s => String(s || '').replace(/[\u00a0\u2000-\u200a\u202f]/g, ' ').replace(/[\u200b\u00ad\ufeff\u2063]/g, '').replace(/(\d)\s*\u2044\s*(\d)/g, '$1/$2').replace(/\ufb01/g, 'fi').replace(/\ufb02/g, 'fl').replace(/\ufb00/g, 'ff').replace(/\ufb03/g, 'ffi').replace(/[ \t]+/g, ' ').trim();
  const BUL = /^(?:[\u2022\u25aa\u25a0\u25a1\u2610\u25e6\u25cf\u25cb\u2023\u00b7\u2713]|[-\u2013*](?=\s))\s*/;
  const ING = /^(?:the\s+)?(?:ingredients?|ingredientes|what you(?:['\u2019]ll)? need)\s*:?$/i;
  const STEPS = /^(?:the\s+)?(?:instructions?|directions?|method|steps|preparation|to (?:make|prepare|cook)(?: (?:it|the dish))?|how to make it|procedure|preparaci[o\u00f3]n|instrucciones)\s*:?$/i;
  const NOTES = /^(?:(?:(?:cook|chef|baker|recipe|test kitchen)['\u2019]?s?|[a-z'\u2019]+(?:\s+[a-z'\u2019]+)?)\s+(?=notes?|tips?))?(?:notes?|tips?|variations?|substitutions?|make[- ]ahead|storage|to store|leftovers)\s*:?$/i;
  const NOTE_IN = /^((?:cook['\u2019]?s?\s+|chef['\u2019]?s?\s+|recipe\s+)?(?:notes?|tips?|variations?|make[- ]ahead|substitutions?|storage|to store))\s*[:.\u2014-]\s*(\S.*)$/i;
  const EQUIP = /^(?:(?:special\s+)?equipment|cookware|tools|you['\u2019]?ll also need)\s*:?$/i, EQUIP_IN = /^(?:(?:special\s+)?equipment|cookware|tools|you['\u2019]?ll also need)\s*:\s*(\S.*)$/i;
  const STOPAT = /^(?:nutrition(?:al)?(?: information| facts| info| analysis)?|per serving|calories)\b/i;
  const SERV = /^(?:(?:serves?|servings?|makes|yields?|yield|feeds|para)\b\s*:?\s*)(?:about\s+|approximately\s+)?(.{1,70})$/i;
  const SERV_IN = /\b(?:serves|servings|yields?|makes)\s*:?\s*(\d[\w\s\/\u2013-]{0,24}?)(?=\s*(?:$|[|\u00b7\u2022,;]|(?:total|prep|active|hands|cook|bak|start|ready)\w*\b))/i;
  const TIME = /\b(total|prep(?:aration)?|active|hands[- ]on|cook(?:ing)?|bak(?:e|ing)|start to finish|ready in)(?:\s+time)?\s*:?\s*((?:about\s+)?(?:\d+(?:\s*(?:[-\u2013]|to)\s*\d+)?(?:\s+\d\/\d)?|\u00bd|[\d]?[\u00bc\u00bd\u00be])\s*(?:hours?|hrs?\.?|h|minutes?|mins?\.?|m)\b(?:\s*(?:and\s+)?\d+\s*(?:minutes?|mins?\.?|m)\b)?)(?:\s*(?:\+|plus)\s*(?:\d+(?:\s*\d\/\d|\s*[-\u2013]\s*\d+)?\s*(?:hours?|hrs?|minutes?|mins?)\.?|overnight)(?:\s+(?:marinating|standing|soaking|chilling|cooling|resting|freezing|rising)(?:\s+time)?)?)?/gi;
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
  // "11/2 cups" printed with nothing to show whether it's 11/2 or 1 1/2: kept as printed, and asked about
  const RUNON = /(?:^|[\s(+])\d{1,2}(?:1\/[2348]|2\/3|3\/[48])(?=[\s)\u2013-]|$)/;
  // for telling whether two lines are the same: spaces and punctuation don't count, but the ones inside a number do
  // (1.5 isn't 15, 1 1/2 isn't 11/2, 2-3 isn't 23, -18 isn't 18)
  const squash = x => String(x || '').toLowerCase().replace(/^## /, '').replace(/(^|[\s(])[-\u2212](?=\d)/g, '$1\u0001').replace(/(\d)\s*([.,\/\u2044:\u2013-])\s*(?=\d)/g, (m, a, c) => a + ({ '.': '\u0002', ',': '\u0003', '/': '\u0004', '\u2044': '\u0004', ':': '\u0005' }[c] || '\u0006')).replace(/(\d)\s+(?=\d)/g, '$1\u0007').replace(/[^\p{L}\p{N}\u0001-\u0007]+/gu, '');
  const caps = l => /[A-Z]/.test(l) && l === l.toUpperCase();
  function mins(t) {
    const s = String(t).replace(/(\d)?([\u00bc\u00bd\u00be])/g, (m, a, f) => String((+a || 0) + { '\u00bc': 0.25, '\u00bd': 0.5, '\u00be': 0.75 }[f])).replace(/(\d+)\s+(\d)\/(\d)/g, (m, a, b, c) => String(+a + b / c));
    const h = s.match(/([\d.]+)(?:\s*(?:[-\u2013]|to)\s*([\d.]+))?\s*h/i), m = s.match(/(\d+)(?:\s*(?:[-\u2013]|to)\s*(\d+))?\s*m/i);
    return Math.round((h ? +(h[2] || h[1]) : 0) * 60 + (m ? +(m[2] || m[1]) : 0));
  }
  // does the line start with an amount of something? "2 cups flour", "1/2 lb pork", "2 limes"; not "2. Heat the oil", "350°F"
  // an amount a scan got wrong ("l cup", "Y2 tsp") still marks an ingredient line; it's always flagged to check
  const ODD = /^(?:[lI|O]|Y[24])\s+(?:cups?|tablespoons?|teaspoons?|tbsp|tsp|pounds?|lb|oz|ounces?|cloves?)\b/;
  // something to do or a warning, even when it's short and names a food: "Toss with salt", "Stir well", "Keep chicken cold",
  // "Do not reuse raw marinade". Never an ingredient. TWOWAY are words that also start a food's name ("Brown sugar", "Cream cheese")
  const DO = /^(?:reserve|refreeze|freeze|defrost|scrub|dry (?:the|well|with|off)|measure|pound|soften|store(?!-)|handle|avoid|wear|check|test|watch|hold|allow|pulse|process|grind|fluff|score|truss|frost|punch|skim|reheat|start|wait|eat|save|season(?!ing|al|ed)|marinate|discard|refrigerate|always|never|only|note|please|remember|stop|follow|read|clean|tent|butterfly|debone|blanch|smooth|scald|sterilize|sanitize|label|double|adjust|plate|flatten|knock|proof|bring|get|put|give|go|be|see|use|not|contains|unsafe|safe|mince|whip(?! from)|smoke|pop|dress|crumble|stack|grind|(?:flour|salt|butter|oil|pepper) (?:the )?(?:chicken|fish|meat|pork|beef|steaks?|pan|dish|skillet|griddle))\b(?!ed|ing)/i;
  const TWOWAY = /^(?:cream(?: of\b| cheese| puffs?| soda| crackers?)|brown (?:sugar|rice|mustard|eggs?|lentils?|bread|gravy)|(?:cold|hot|boiling) (?:water|milk|broth|stock|coffee)$|cool whip|toast points|garnish(?:es)?:|dip mix|batter\b|roll mix|season(?:ed|ing|al)|chop suey|steam(?:ed)|grill(?:ed)|line caught|coat(?:ed|ing)|(?:sprinkle|splash|drizzle|squeeze|dash|pinch|drop|dusting|spread|scoop) of\b|(?:rub|drop|slice|grate|shred)(?:ped|d|ded|ed)\b)/i;
  // a food's name that starts like a step ("Cream of mushroom soup"), with nothing in it that says what to do with it
  const foodName = l => TWOWAY.test(l) && !/[.!?;]$/.test(l) && !/\b(?:in|into|until|over|on|then|with the)\b/i.test(l);
  // two words that are a food and something to do in equal measure: "Warm water", "Brown onions", "Roast chicken". Nothing in the
  // words can settle it, so with no amount and nothing after them ("for the dough") a person is asked, in the list and in the directions
  const either = l => /^(?:warm|cool|brown|roast|cream|toast|stew)\s+[\p{L}'\u2019-]+(?:\s+[\p{L}'\u2019-]+)?$/iu.test(l) && !TWOWAY.test(l) && !PART.test(l) && !titled(l) && !/\b(?:the|your|it|them|well|gently|slightly|completely|and)\b/i.test(l);
  const TOIT = /^(?:salt|pepper|oil|butter|flour|water|sugar|zest|juice|pit|core|stem|seed|egg|sauce|ice|top|scale|bone|skin|shell|husk|fillet|glaze|crumb|bread|dress)\s+(?:the|your|both|each|all|them|it|well|lightly|generously|again)\b|^(?:top|fill|dress|stuff|ice|glaze|bread) with\b|,? then [a-z]+/i;
  const HOW = /\b(?:well|gently|thoroughly|cold|hot|dry|clean|aside|again|separately|immediately|overnight|slowly|carefully|constantly|frequently|occasionally|until\b.*|before (?:serving|using|cooking)|after (?:handling|use|cooking))$/i;
  const MUST = /\b(?:must|should|do not|don['\u2019]?t|never|cannot|can['\u2019]?t|be sure|make sure)\b/i;
  function instr(l0) {
    const l = String(l0 || '').replace(BUL, '').trim(); if (!l || /^# /.test(l0) || /^[(\d]/.test(l) || /:$/.test(l) || amounty(l)) return false;
    if (WARN.test(l) || MUST.test(l) || /^[A-Z].*,? then [a-z]+/.test(l) || either(l)) return true;
    if (PART.test(l) && !DO.test(l) && (!VERB.test(l) || TWOWAY.test(l) || /^(?:cream|roast|brown|warm|cool|toast|garnish|dip|batter|grill|to make)\b/i.test(l))) return false;
    if (OPT.test(l) || STEPS.test(l) || ING.test(l) || NOTES.test(l) || EQUIP.test(l) || EQUIP_IN.test(l) || STOPAT.test(l) || (SERV.test(l) && (/\d/.test(l) || !/^serve\b/i.test(l))) || BYE.test(l) || TWOWAY.test(l)) return false;
    if (timeLine(l) || ROW.test(l)) return false; const v = VERB.test(l) && !/^[a-z]+-/i.test(l);
    if (/^(?:in the|in a|on the|on a|with|when|while|after|once|if using|at this|begin)\b/i.test(l) && l.split(' ').length < 4) return false;
    return (v && !titled(l)) || DO.test(l) || TOIT.test(l) || (v && HOW.test(l)) || (/^[A-Z]/.test(l) && HOW.test(l) && l.split(' ').length > 2 && !/,/.test(l));
  }
  // the paragraph about the dish between its name and the list. Anything in it that could be something to do (a sentence that
  // starts like a step, a number, the oven, doing something ahead) keeps it a question for the person instead
  // words that make a sentence something a cook has to do or know first, however it's put: "should rest", "is soaked overnight",
  // "at room temperature", "if the dough is sticky", "until it doubles"
  const NEEDED = new RegExp("\\b(?:must|should|shall|needs?(?: to)?|ha(?:s|ve) to|required?|requires|necessary|essential|important|crucial|allow(?:ed)?|let|until|unless|overnight|ahead|beforehand|in advance|make sure|be sure|you['\u2019]?ll need|before (?:you|it|they|continuing|starting|beginning|cooking|baking|using|adding|making|mixing|serving|cutting|slicing|shaping|proceeding|the)|first|the (?:night|day) before|at least|room temperature|if (?:the|your|it|you|using)|doubles?|(?:is|are|be|been|gets?|being)\\s+(?:\\w+ly\\s+)?(?:soaked|chilled|marinated|thawed|defrosted|rested|softened|drained|rinsed|salted|peeled|trimmed|refrigerated|frozen|washed|proofed|kneaded|preheated|heated|boiled|blanched|sealed|sterilized|pressed|dried|strained|sifted|melted|cooled))\\b", 'i');
  const introLike = l => l.length > 75 && /[.!?]/.test(l) && !/[\d\u00b0\u00bc-\u00be\u2150-\u215e]|\b(?:oven|preheat\w*|degrees|note|tip)\b/i.test(l) && !NEEDED.test(l) && !l.split(/[.!?;:]\s+/).some(s => VERB.test(s.trim()));
  const BARE = /^[\d.,]+\s*(?:g|mg|mcg|kcal|kj|cal|calories|%|m|h|min|mins|minutes|hr|hrs|hours?)\.?$/i;
  function amounty(l) {
    if (BARE.test(l)) return false; // "46.2 g", "880 kcal": a number from a table
    if (ODD.test(l)) return true;
    if (/^(?:one|two|three|four|five|six|seven|eight|nine|ten)-[A-Z]/i.test(l) && titled(l)) return false; // "Two-Corn Chowder Bowls"
    if (/^[\d\s\/.\u00bc-\u00be-]+(?:-\s*|\s)(?:inch|in\.|cm|mm)\b/i.test(l) && !/^\d+\s+\d+(?:\s?\d\/\d)?[- ]inch\s\S/i.test(l)) return false; // "2-inch chunks": the end of the line above
    if (l.length > 160 || NUMSTEP.test(l) && /^\d{1,2}\s*[.):]/.test(l)) return false;
    if (/^\d{1,2}\s+[A-Z][a-z]+,?\s/.test(l) && (/[.!]$/.test(l) || l.length > 60) && (VERB.test(l.replace(/^\d+\s+/, '')) || l.split(' ').length > 5)) return false; // "1 Heat the oven to 425.": a step with its number set big
    const p = Q.parse(l);
    return p.kind !== 'none' && p.kind !== 'heading' && p.kind !== 'fuzzy' && !!(p.parts && p.parts.length && p.parts[0].start < 3) && !/^\d+\s*(?:minutes?|hours?|degrees|\u00b0|days?|recipes?(?! [A-Z])|pages?|calories|servings?)/i.test(l) && l.split(' ').length > 1;
  }
  const VERB = /^(?:add|arrange|assemble|bake|beat|blend|boil|braise|bring|broil|brown|brush|chill|chop|coat|combine|cook|cool|cover|cream|cut|deglaze|dice|discard|dissolve|divide|drain|dredge|drizzle|drop|dust|fill|flip|fold|fry|garnish|grate|grease|grill|heat|in a|in the|knead|ladle|layer|let|line|lower|make|marinate|mash|meanwhile|melt|mix|once|open|pat|peel|place|poach|pour|preheat|prepare|press|pur[e\u00e9]e|put|reduce|refrigerate|remove|repeat|return|rinse|roast|roll|rub|saut[e\u00e9]|scrape|sear|season|serve|set|shape|shred|sift|simmer|slice|soak|spoon|spread|sprinkle|steam|stir|strain|taste|toss|transfer|turn|uncover|using|warm|wash|when|whisk|while|wipe|with|working|wrap|leave|thread|char|on the|swirl|scoop|dip|dot|after|crush|skewer|stuff|to make|begin|on a|separate|to serve|trim|insert|use a|invert|increase|thaw|halve|finely chop|finish|tie|thoroughly|keep|squeeze|steep|before serving|caramelize|if using|toast|lift|gradually|crack|use the|shake|carefully|continue|gently|rest|baste|clean|tear|loosen|at this|scatter)\b/i;
  // "Brown Rice Bowls with Corn": a name, though it starts with something to do
  const titled = l => { const w = l.replace(/[^\p{L}\s'\u2019-]/gu, ' ').split(/\s+/).filter(Boolean), big = w.filter(x => x.length > 3 && !/^(?:with|from|over|into|your|style|and|for)$/.test(x)); return w.length > 2 && w.length < 13 && l.length < 80 && !/[.!?;,:]$/.test(l) && !/\d/.test(l) && big.length > 1 && w.slice(1).some(x => /^[A-Z]/.test(x) && x.length > 3) && big.every(x => /^[A-Z\u00c0-\u00dd]/.test(x)); };
  // sentences about a dish that start like a step but aren't something to do: "When you want a light meal…", "Serve it with…"
  const SOFT = /^(?:serve|when|while|once|with|using|working|in the|in a|on the|on a|after|make this|make it|to make|to serve|use it|finish|repeat|return|warm|cool|cream|season|spread|set|brown|toast|rest|open|let your|let the)\b/i;
  const looksStep = l => !foodName(l) && (VERB.test(l) && l.split(' ').length > 3 && !titled(l)) || (l.length > 75 && /[.;]/.test(l)) || (NUMSTEP.test(l) && /^\d{1,2}\s*[.):]/.test(l)) || (/^\d{1,2}\s+[A-Z]/.test(l) && /[.!]$/.test(l) && VERB.test(l.replace(/^\d+\s+/, '')) && l.split(' ').length > 4);

  // "Fresh coriander leaves", "Salt", "Lime wedges (optional)", "Vegetable oil, for deep frying": a food with no amount
  const SEASON = /^(?:(?:kosher|sea|table|coarse|fine|freshly|ground|cracked|black|white|and|salt|pepper|water|oil|butter|sugar)\b[\s,-]*)+$/i;
  const FOR = /(?:,|\s)\s*(?:for (?:the )?(?:[a-z]+[- ])?(?:frying|serving|garnish(?:ing)?|dusting|greasing|brushing|boiling|sprinkling|drizzling|topping|dipping|rolling|grilling|coating|pans?|bowl)|to (?:serve|garnish|taste|finish)|as (?:needed|desired)|if desired|optional|\(optional\))\)?\s*$/i;
  function foody(l, prev) {
    if (/^# /.test(l) || l.length > 95 || BUL.test(l) || NUMSTEP.test(l) && !amounty(l) || /[.!?;:]$/.test(l) || /\b(?:see|page)\b.*\d/i.test(l) && !FOR.test(l) || caps(l) && !SEASON.test(l) || SERV.test(l) || PART.test(l) || ING.test(l) || STEPS.test(l) || NOTES.test(l) || EQUIP.test(l) || STOPAT.test(l) || SAFETY.test(l) || OPT.test(l) || BYE.test(l) || instr(l)) return false;
    TIME.lastIndex = 0; if (TIME.test(l)) return false;
    if (SEASON.test(l) || FOR.test(l) || /\(optional\)/i.test(l)) return true;
    if (/^(?:a\s+)?(?:few|some|handful|pinch|dash|sprigs?)\b/i.test(l) || /\b(?:skewers|toothpicks)\b/i.test(l) && l.length < 60) return true;
    return !(VERB.test(l) && l.split(' ').length > 3 && !titled(l) && !foodName(l)) && (l.split(' ').length > 1 || !!prev && SEASON.test(prev)) && !/^(?:for|to|the|make)\b/i.test(l) && FOODS.foodsIn(l).length > 0;
  }
  // the list's last lines often have no amounts. They're part of it when only lines like that stand between it and the first step
  const opened = x => (x.match(/\(/g) || []).length > (x.match(/\)/g) || []).length;
  // "Cooking time: 30 mins", "Prep 10 minutes \u00b7 Cook 20 minutes"; not "Bake 20 minutes." and not a sentence with a time in it
  function timeLine(l) {
    TIME.lastIndex = 0; const m = TIME.exec(l); TIME.lastIndex = 0; if (!m || m.index > 0 || looksStep(l)) return false;
    return /^(?:cook|bake)\s+(?:about\s+)?\d/i.test(l) ? !/[.!;]$/.test(l) && l.length < 24 && /[|\u00b7\u2022]/.test(l) : !/[.;]\s+[A-Za-z]/.test(l);
  }
  // the end of the line above, set on a line of its own: "…seeded and / sliced", "(about / 1 lb/500 g), shredded"
  let NARROW = false; // reading a printed page, where lines end because the column does
  const MEAS = /^[\d\s\/.\u00bc-\u00be\u2150-\u215e\u2013-]+\s*(?:cups?|tablespoons?|teaspoons?|tbsp|tsp|ounces?|oz|pounds?|lbs?|g|ml|cloves?|cans?|packages?)\.?$/i; // an amount whose food is on the next line
  const goesOn = (l, prev) => !!prev && !(instr(l) && (WARN.test(l) || MUST.test(l) || /^[A-Z]/.test(l)) && !opened(prev) && !/^(?:and|or|plus|with)\b/.test(l) && !(MEAS.test(prev) && either(l))) && (MEAS.test(prev) && !amounty(l) && l.length < 60 && !looksStep(l) && !/^# |:$/.test(l) || NARROW && /^[a-z]/.test(l) && !amounty(l) && !SEASON.test(l) && !/[.;:!?]$/.test(prev) && !/^## /.test(prev) && prev.length > 12 && !looksStep(l) && (!FOODS.foodsIn(l).length || /(?:[,(-]|\b(?:and|or|of|for|with|plus|the|dried|fresh|ground|minced|large|small|medium|thinly|finely|chopped|sliced|canned|frozen|cooked|cold|warm|hot|white|black|red|green|yellow|low|sodium|fat|free))$/i.test(prev)) || goesOn1(l, prev));
  const goesOn1 = (l, prev) => !/^(?:# |[A-Z].*[.!?]$)/.test(l) && ((opened(prev) && /^[^(]*\)/.test(l)) || (/^[a-z(+)]/.test(l) && !amounty(l) && (/(?:,|\b(?:and|or|of|for|with|plus|the|into|in|to|cut|finely|chopped|sliced)|-)$/i.test(prev) || /^(?:\(|\)|(?:and|or|plus|with|for|cut|to)\b)/.test(l) || (amounty(prev) && !FOODS.foodsIn(prev).length))));
  function runsOn(L, b, prev) {
    for (let i = b, n = 0; i < L.length && n < 14; i++) { const l = L[i]; if (!l) continue; n++; if (amounty(l) || foody(l, prev) || goesOn(l, prev)) { prev = l; continue; } if (i > b && l.length < 40 && !/[.!?;,]$/.test(l) && /^[A-Z]/.test(l) && !looksStep(l) && amounty(L.slice(i + 1).find(x => x) || '')) return true; TIME.lastIndex = 0; if (i > b && l.length < 90 && (SERV.test(l) && /\d/.test(l) || TIME.test(l))) continue; return n > 1 && (STEPS.test(l) || instr(l) || (looksStep(l) && !/^# /.test(l)) || NUMSTEP.test(l) || (SUB.test(l.replace(/^# /, '')) && (PART.test(l.replace(/^# /, '')) || OPT.test(l.replace(/^# /, ''))))); }
    return false;
  }

  function recipes(text, o) {
    o = o || {}; // o.flow: an e-book, where a new line is always the book's own, never the page being too narrow
    // words printed up the side of a page are looked at on their own; a wide gap in a line is remembered
    const sides = [], gaps = [], near = []; text = String(text || '').split('\n').map(l => { if (l.indexOf(ASIDE) >= 0) near.push(tidy(l).replace(/^# /, '')); if (l.indexOf(SIDE.trim()) === 0) { sides.push(tidy(l.slice(1))); return ''; } if (l.indexOf(WIDE) > 0) { const q = l.split(WIDE).map(tidy).filter(Boolean); if (q.length > 1 && q.slice(1).some(x => /^\d{1,2}\s*[.)]\s+[A-Z]/.test(x) || (looksStep(x) && !amounty(x)) || (amounty(x) && amounty(q[0])))) gaps.push(tidy(l.replace(/\t/g, ' '))); } return l; }).join('\n');
    NARROW = !o.flow; const N = new Map(), L = tidy2(text, N), out = []; // N: lines that are only a number
    // a page of the book's index ("basil, 120, 221") has no recipes on it, though it's full of foods and numbers
    { const f = L.filter(Boolean); if (f.length > 14 && f.filter(l => /[a-z\])*=-],?\s*\d{1,3}(?:\s*(?:,|[-\u2013])\s*\d{1,3})*,?$|^[\d,\s\u2013-]+$/i.test(l) && !amounty(l)).length > f.length * 0.35) { const none = []; none.outside = f; none.parts = false; return none; } } // N: lines that are only a number
    // 1. where ingredient lists are: a heading, or two lines with amounts close together
    const blocks = [];
    // a line of a paragraph that happens to start with a number ("12-inch pans are easier to find now.") doesn't start a list
    const midway = i => { const p = L[i - 1]; return !o.flow && !!p && p.length > 30 && !/[.!?:]["\u201d)]?$/.test(p) && !/^[^a-z]*$/.test(p) && (p.length > 60 || /[.;]\s/.test(p) || /[a-z]-$|\b(?:the|and|or|for|until|to|a|in|into|with|at|of)$/.test(p) || looksStep(p)) && !amounty(p) && !/^# /.test(p); };
    for (let i = 0; i < L.length; i++) {
      if (blocks.length && i <= blocks[blocks.length - 1].b) continue;
      let a = -1, head = false;
      if (ING.test(L[i])) { a = i + 1; head = true; while (a < L.length && !L[a]) a++; if (a >= L.length || (!amounty(L[a]) && looksStep(L[a]))) continue; } // "Ingredients" talk in a chapter
      else if (amounty(L[i]) && !midway(i)) { let k = i + 1, n = 0; while (k < L.length && k <= i + 4) { if (/^# /.test(L[k])) break; if (L[k] && amounty(L[k])) { n++; break; } k++; } if (n) a = i; }
      if (a < 0) continue;
      // 2. the list runs until steps start
      let b = a, blank = 0, last = a, tail = false; const ask = new Set();
      for (; b < L.length; b++) {
        const l = L[b];
        if (!l) { if (!N.has(b)) blank++; continue; }
        if (STEPS.test(l) || STOPAT.test(l) || (b > a && ING.test(l)) || NOTES.test(l) || EQUIP.test(l) || EQUIP_IN.test(l)) break;
        // "1 Grease pan" with "2 Stir the ..." under it: step numbers, not amounts
        if (b > a && /^1 [A-Z]/.test(l) && (VERB.test(l.slice(2)) || instr(l.slice(2))) && /^2 [A-Z]/.test(L.slice(b + 1).find(x => x) || '') && (x => VERB.test(x) || instr(x))(L.slice(b + 1).find(x => x).slice(2))) break;
        // something to do in the middle of the list, or a short one right under it with no full stop, is never an ingredient. It's asked
        // about, unless it's plainly the start of the first step, broken where the column ended ("Preheat oven to / 350")
        if (b > a && instr(l) && !((/^[a-z]/.test(l) || MEAS.test(L[last])) && goesOn(l, L[last]))) {
          const nx = L[b + 1] || '', on = (nx && /^[a-z(\d\u00b0]/.test(nx) && !amounty(nx)) || /(?:,|-|\b(?:to|the|a|an|and|or|of|in|into|with|for|at|until|over|on|from|about|reserving|adding|using|\d+))$/i.test(l), more = (() => { for (let k = b + 1; k < L.length; k++) { const x = L[k]; if (!x) return false; if (amounty(x)) return true; if (!instr(x) || looksStep(x)) return false; } return false; })();
          const words = l.split(' ').length, whole1 = /[.!?]["\u201d)]?$/.test(l); if (!on && l.length < 60 && words < 8 && (more || !whole1)) { ask.add(b); last = b; blank = 0; continue; }
          break;
        }
        if (b > a && !amounty(l) && (goesOn(l, L[last]) || runsOn(L, b, L[last]))) { blank = 0; last = b; continue; }
        if (looksStep(l) && !amounty(l)) break;
        // "For garnish", "To serve", "Toppings": what follows needs no amounts to belong to the list
        if (TAILHEAD(l) && b > a && L.slice(b + 1).some(x => x)) { const nx = L.slice(b + 1).find(x => x); if (!looksStep(nx) && !STEPS.test(nx) && !STOPAT.test(nx) && !/^# /.test(nx) && nx.length < 60) { tail = true; blank = 0; continue; } }
        if (tail && !amounty(l) && ((VERB.test(l) && /[.!]$/.test(l)) || /^# /.test(l) || BYE.test(l))) break;
        if (blank && !amounty(l) && !head && !tail && !L.slice(b + 1, b + 4).some(amounty)) break;
        blank = 0; last = b;
      }
      // with no "Ingredients" over it, a list can start with its own small heading ("For the shrimp")
      if (!head) { let k = a - 1; while (k >= 0 && !L[k]) k--; const t = k >= 0 ? L[k].replace(/^# /, '') : ''; if (/^for (?:the |a |an )?[a-z' -]{3,30}:?$/i.test(t) && k > (blocks.length ? blocks[blocks.length - 1].b : -1)) a = k; }
      if (!head) for (let k = a - 1, g = blocks.length ? blocks[blocks.length - 1].b : -1; k > g; k--) { const l = L[k]; if (!l) continue; if (l.length < 60 && !/^# /.test(l) && !caps(l) && (SEASON.test(l) || FOR.test(l)) && foody(l)) a = k; else break; }
      const amts = L.slice(a, last + 1).filter(amounty).length;
      if (amts >= 2 || (head && amts >= 1)) blocks.push({ a: a, b: last, from: head ? i : a, ask: ask });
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
    // a paragraph over a list that the page broke into lines is one paragraph again
    if (!o.flow) blocks.forEach((bk, n) => { for (let i = n ? Math.max(blocks[n - 1].b + 1, (x => x < 0 ? bk.from : x + 1)(titleOf(L, bk.from, blocks[n - 1].b + 1).at)) : 0; i < bk.from - 1; i++) { const l = L[i], m = L[i + 1], plain = x => x && !/^# /.test(x) && !caps(x) && !SERV.test(x) && !STEPS.test(x) && !NOTES.test(x) && !BUL.test(x) && !NUMSTEP.test(x); if (plain(l) && plain(m) && l.length > 45 && (i + 1 < bk.from - 1 || !L[i + 2] || !amounty(m)) && (!/[.!?]["\u201d)]?$/.test(l) || l.length > 60)) { L[i + 1] = (/[a-z]-$/.test(l) ? l.slice(0, -1) : l + ' ') + m; L[i] = ''; } } });
    const lead = blocks.filter(b => !b.part); let prevEnd = 0;
    lead.forEach((bk, n) => {
      const next = lead[n + 1] || null, parts = blocks.filter(b => b.part && b.a > bk.a && (!next || b.a < next.a));
      const r = { title: '', ingredients: [], steps: [], notes: [], equipment: [], servings: 0, yieldText: '', times: [], totalTime: 0, prepTime: 0, cookTime: 0, left: [], flags: [] };
      let head = titleOf(L, bk.from, prevEnd); const over = head.at >= 0 ? above(L, head, prevEnd, bk.from) : null, sub = over ? head.t : ''; if (over) head = over; r.title = head.t;
      const lastB = parts.length ? parts[parts.length - 1].b : bk.b, nextTitle = next ? titleOf(L, next.from, lastB + 1).at : -1, end = next ? (nextTitle > lastB ? nextTitle : next.from) : L.length;
      const top = Math.max(prevEnd, head.at >= 0 ? head.at : bk.from - 12), before = L.slice(top, bk.from), main = parts.length ? parts[0].part.at : end;
      const serv = l => { const q0 = l && !r.yieldText && l.match(/^(\d{1,3})(?:\s*(?:to|-|\u2013)\s*\d{1,3})?\s+(?:servings?|portions?)\.?$/i); if (q0) { r.yieldText = l; r.servings = +q0[1]; return; } if (l && l.length < 110 && !r.yieldText && !SERV.test(l)) { TIME.lastIndex = 0; const q = TIME.test(l) && l.match(SERV_IN); if (q) { r.yieldText = q[0].trim(); if (!/^(?:makes|yield)/i.test(q[0])) r.servings = parseInt(q[1], 10) || 0; return; } } const m = l && l.length < 90 && l.match(SERV); if (m && !r.yieldText && /\d/.test(l)) { r.yieldText = l.replace(/\s*[|\u00b7\u2022,;]?\s*\b(?:total|prep\w*|active|hands|cook\w*|bak\w+|start|ready|time)\b.*$/i, '').trim(); const s = l.match(/^(?:serves?|servings?|feeds|para)\D{0,12}(\d{1,3})/i) || m[1].match(/^(\d{1,3})(?:\s*(?:to|-|\u2013)\s*\d+)?\s+servings?\b/i); if (s) r.servings = +s[1]; } };
      before.concat(L.slice(lastB + 1, end), L.slice(bk.b + 1, main)).forEach(l => { serv(l);
        let t; TIME.lastIndex = 0; if (l && l.length < 160) while ((t = TIME.exec(l))) { const v = mins(t[2]), k = /^(?:total|start|ready)/i.test(t[1]) ? 'totalTime' : /^(?:prep|active|hands)/i.test(t[1]) ? 'prepTime' : !looksStep(l) ? 'cookTime' : ''; if (v && k && !r[k]) { r[k] = v; r.times.push(t[0].trim()); } } });
      // a warning above the list goes with the recipe; it's never left behind
      before.forEach((l, i) => { if (i && l && WARN.test(l) && !looksTitle(l, r)) r.notes.push(l.replace(/^# /, '').replace(BUL, '')); });
      const early = r.notes.length;
      before.concat(L.slice(bk.b + 1, Math.min(end, bk.b + 8))).forEach(l => { if (l && l.length < 90 && r.notes.indexOf(l) < 0 && /^(?:source|recipe (?:from|by|courtesy of)|adapted from|oven|(?:chill|stand|marinat\w*|roast|grill|broil|freez\w*|cool)(?: time)?)\s*:\s*\S/i.test(l)) r.notes.push(l); });
      const list = q => L.slice(q.a, q.b + 1).map((x, i) => q.ask.has(q.a + i) ? '' : x), asks = new Set([].concat.apply([], [bk].concat(parts).map(q => Array.from(q.ask))));
      r.ingredients = listOf(list(bk), r); if (sub) r.ingredients.unshift('## ' + sub);
      let stop = bk.b + 1 + stepsOf(L.slice(bk.b + 1, main), r, o, asks, bk.b + 1);
      parts.forEach((q, i) => {
        r.ingredients.push('## ' + q.part.name); r.ingredients = r.ingredients.concat(listOf(list(q), r));
        const at = r.steps.length; stop = q.b + 1 + stepsOf(L.slice(q.b + 1, i + 1 < parts.length ? parts[i + 1].part.at : end), r, o, asks, q.b + 1); if (r.steps.length > at) r.steps.splice(at, 0, '## ' + q.part.name);
      });
      const after = L.slice(stop, end).filter(Boolean);
      // the book's words about the dish, over its list: kept in the notes and said, once there are directions besides them
      const talk = r.steps.length ? before.filter((l, i) => i && l && l.length > 75 && /[.!?]/.test(l) && !WARN.test(l) && !/^# /.test(l) && !looksTitle(l, r) && !introLike(l) && !amounty(l) && !NUMSTEP.test(l) && !l.split(/[.!?;:]\s+/).some(x => VERB.test(x.trim()) && !SOFT.test(x.trim())) && !/[\u00b0]|\b(?:oven|preheat\w*|degrees)\b|\b(?:at|for|to|in) (?:about )?\d/i.test(l) && !NEEDED.test(l)) : [];
      talk.forEach(l => r.notes.push(l)); if (talk.length) r.flags.push({ k: 'before', t: 'The book says something before the ingredients. It\'s in the notes: "' + talk[0].slice(0, 90) + '…"' });
      flagsFor(r, L.slice(top, stop).join('\n'), o);
      // the steps' own numbers don't run 1, 2, 3, or a line runs across what look like two columns: the page may have been read in the wrong order
      const own = L.slice(top, stop).map(l => { const m = (l || '').match(/^(?:step\s*)?(\d{1,2})\s*[.):]\s+(?=[A-Z"\u201c])/i); return m && !amounty(l) ? +m[1] : 0; }).filter(Boolean), odd = own.length > 1 && own.some((v, k) => k && v !== own[k - 1] + 1 && !(v === 1 && parts.length)), across = gaps.filter(g => { const q = squash(g); return r.ingredients.concat(r.steps, [r.title]).some(x => squash(x).indexOf(q) >= 0) || L.slice(top, stop).some(l => squash(l) === q); });
      if (odd || (own.length && own[0] > 1)) r.flags.unshift({ k: 'order', t: 'The step numbers on the page run ' + own.slice(0, 8).join(', ') + ', so directions may be missing, or from another recipe or column. Look at the page, and use Part of this page if they\'re mixed up.' });
      // the same heading twice on one line, or a second amount in the middle of an ingredient: two recipes side by side, read straight across
      if (!across.length) L.slice(top, stop).forEach(l => { const d = (l || '').replace(/^# /, '').match(/^(\S.*?)\s*:?\s+\1\s*:?$/i); if ((d && (ING.test(d[1]) || STEPS.test(d[1]))) || (l && r.ingredients.indexOf(l) >= 0 && /[a-z)]{3,}\s+(?:\d+(?:[\s\/.]\d+)*|[\u00bc-\u00be])\s+(?:cups?|tablespoons?|teaspoons?|tbsp|tsp|pounds?|lbs?|ounces?|oz)\b/i.test(l) && !/[(,;]|\b(?:plus|and|or|about|to|with|minus|from|of)\s+(?:\d|[\u00bc-\u00be])|\beach$/i.test(l.slice(3)))) across.push(l); });
      near.filter(n => L.slice(top, stop).some(l => l && l.replace(/^# /, '').indexOf(n) === 0)).forEach(n => r.flags.unshift({ k: 'aside', t: 'Some directions are printed beside this recipe, not under it: "' + n.slice(0, 70) + '". Check on the page that they belong to it.' }));
      if (across.length) r.flags.unshift({ k: 'order', t: 'YumYum couldn\'t tell whether this line is one line or two columns: "' + across[0].slice(0, 90) + '". Look at the page, and use Part of this page to pick just the recipe.' });
      r.left = missed(L, N, top, stop, r, bk.a, asks).concat(sides.filter(l => WARN.test(l) || instr(l) || /[.!?]$/.test(l)).map(l => ({ t: l, why: 'side' })));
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
    sides.filter(l => !out.length || !(WARN.test(l) || instr(l) || /[.!?]$/.test(l))).forEach(l => res.outside.push(l));
    res.parts = blocks.some(b => b.part);
    return res;
  }
  // the pages YumYum added by itself, in words. It stays on the recipe until a person has checked it
  function joinedFlag(r, pages) {
    if (!r || !pages || !pages.length) return; const l = pages.map(p => p + 1).sort((a, b) => a - b), say = (l.length > 1 ? 'pages ' : 'page ') + l.join(' and '); r.flags = r.flags.filter(f => f.k !== 'pages');
    r.flags.unshift({ k: 'pages', t: 'This recipe looks like it runs over, so YumYum added ' + say + ' by itself. Check that everything from ' + say + ' belongs to this recipe.' });
  }
  // a recipe that starts on the page before or ends on the page after. page(i) -> that page's text ('' past the ends).
  // -> {from, to, text, found: the recipes that are on page s (or s to e), maybe: [{page, side, line}]}
  // A page is added only when the book itself shows it goes on: the next step's number, a sentence cut in the middle, or a
  // "Directions" heading for a recipe that has none. When it only could go on, it's left out and named in maybe, for a person to say
  async function whole(page, s, e, o) {
    const own = [], get = async (a, b) => { let t = ''; for (let i = a; i <= b; i++) t += (i > a ? '\f' : '') + await page(i); return t; };
    for (let i = s; i <= e; i++) own.push(squash(await page(i)));
    const has = r => { const l = r.ingredients.concat(r.steps).map(squash).filter(x => x.length > 5); return l.filter(x => own.some(t => t.indexOf(x) >= 0 || (x.length > 60 && (t.indexOf(x.slice(0, 40)) >= 0 || t.indexOf(x.slice(-40)) >= 0)))).length >= Math.min(2, l.length); };
    const mine = r => has(r) || r.steps.map(squash).some(x => x.length > 5 && own.some(t => t.indexOf(x) >= 0));
    const read = async (a, b, any) => { const t = await get(a, b), f = recipes(t, o), k = f.filter(any ? mine : has); k.outside = f.outside; k.parts = f.parts; return { from: a, to: b, text: t, found: k }; };
    const lines = async i => i < 0 ? [] : tidy2((await page(i)).split('\n').filter(l => l.indexOf(SIDE.trim()) !== 0).join('\n'), new Map()).filter(Boolean);
    const num = l => amounty(l) ? 0 : +((l.match(/^(?:step\s*)?(\d{1,2})\s*[.):]?\s+(?=[A-Z"\u201c])/i) || [])[1] || 0), lastNo = l => { const n = l.map(num).filter(Boolean); return n[n.length - 1] || 0; };
    const is = (r, k) => !!r && r.flags.some(x => x.k === k), len = r => r ? r.steps.join('').length : 0, maybe = [];
    // how the page after a goes on from it: 'sure', 'maybe' or ''
    const goes = async (a, r) => {
      const n = await lines(a + 1), p = await lines(a), l = n[0] || ''; if (is(r, 'steps') && PART.test(l.replace(/^# |[*=~]+/g, '').trim())) return 'said'; if (!l || /^# /.test(l) && !STEPS.test(l.slice(2)) || ING.test(l) || (caps(l) && !STEPS.test(l))) return '';
      const k = num(l), end = p[p.length - 1] || ''; if (k > 1) return lastNo(p) === k - 1 ? 'sure' : ''; if (k === 1 || STEPS.test(l.replace(/^# /, ''))) return !r || is(r, 'steps') ? 'sure' : '';
      if (/^[a-z(]/.test(l) && !/[.!?:]["\u201d)]?$/.test(end)) return 'sure';
      // the list ends the page with nothing said about how to make it, or the last step stops in the middle: what's next on the page
      // after is brought in, and that's said, to be checked
      if (is(r, 'cut') || (is(r, 'steps') && (amounty(l) || foody(l, end) || looksStep(l) || instr(l) || SUB.test(l)))) return 'said'; if (amounty(l)) return '';
      return looksStep(l) || instr(l) || is(r, 'steps') ? 'maybe' : '';
    };
    let c = await read(s, e); const first = (await lines(s))[0] || '', joined = [];
    // backward: nothing here but the rest of a recipe, or a list with no name over it
    if (s > 0 && (!c.found.length || !c.found[0].title || num(first) > 1)) for (let k = 1; k <= 2 && s - k >= 0; k++) {
      const link = await goes(s - k, null), b = link || c.found.length ? await read(s - k, e, !c.found.length) : null, y = b && b.found[0];
      const named = y && y.title && c.found.length && !c.found[0].title && b.found.length >= c.found.length && y.ingredients.length >= c.found[0].ingredients.length;
      if (named || (y && y.title && link === 'sure' && !c.found.length)) { c = b; for (let q = s - k; q < s; q++) joined.push(q); break; }
      if (y && link && y.title) { maybe.push({ page: s - k, side: 'before', line: y.title }); break; }
      if (link !== 'sure') break; // the page before is itself in the middle of something: look one more back
    }
    for (let k = 1; k <= 2 && c.found.length; k++) {
      const x = c.found[c.found.length - 1], link = await goes(c.to, x); if (!link) break;
      const b = await read(c.from, c.to + 1, !c.found.some(has)), y = b.found[b.found.length - 1]; if (!y || b.found.length !== c.found.length || y.title !== x.title || len(y) <= len(x) || is(y, 'steps')) break;
      if (link === 'maybe') { maybe.push({ page: c.to + 1, side: 'after', line: ((await lines(c.to + 1))[0] || '').replace(/^# /, '').slice(0, 90) }); break; }
      c = b; joined.push(c.to);
    }
    // the next number or a sentence that runs on makes it likely, never certain, that a page belongs: it's always said, and has to be checked
    c.joined = joined; if (joined.length) { const at = joined[0] < s ? 0 : c.found.length - 1; joinedFlag(c.found[at], joined); if (joined[0] < s && joined[joined.length - 1] > e && c.found.length > 1) joinedFlag(c.found[c.found.length - 1], joined); }
    c.maybe = maybe; return c;
  }
  // the words inside boxes a person drew, box by box in the order they were drawn. A word belongs to the first box it's in: where boxes
  // overlap it's read once. It's known by its own place in the page's list, not by what it says, so a line the book really prints twice
  // stays twice. items(p) -> that page's words, always in the same order. -> {t, twice: how many were in more than one box}
  async function inBoxes(boxes, items) {
    const used = new Set(), pages = new Map(), out = []; let twice = 0;
    for (const b of boxes || []) {
      if (!pages.has(b.p)) pages.set(b.p, await items(b.p));
      const mine = pages.get(b.p).filter((i, k) => { const x = i.x + i.w / 2, y = i.y - i.h / 3; if (!(x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h)) return false; const id = b.p + ':' + k; if (used.has(id)) { if (i.s.trim()) twice++; return false; } used.add(id); return true; });
      if (mine.length) out.push(pageText(mine));
    }
    return { t: out.join('\n\n'), twice: twice };
  }
  const looksTitle = (l, r) => r.title && r.title.indexOf(l.replace(/^# /, '').replace(/\s*[:.]$/, '')) >= 0;
  // every line of the recipe's part of the page is in the recipe, or it's in this list
  function missed(L, N, a, b, r, list0, asks) {
    let used = '|' + [r.title, r.yieldText].concat(r.times, r.ingredients, r.steps, r.notes, r.equipment).map(squash).join('|') + '|';
    const list = [], out = [], whyOf = (l, i) => WARN.test(l) ? 'warn' : amounty(l) ? 'amount' : i < list0 && introLike(l) ? 'intro' : VERB.test(l) || looksStep(l) || instr(l) || (i < list0 && NEEDED.test(l) && /[.!?]$/.test(l)) ? 'step' : 'text';
    const heads = l => ING.test(l) || STEPS.test(l) || NOTES.test(l) || EQUIP.test(l) || /^(?:and|or)$/i.test(l);
    for (let i = a; i < b; i++) { const l = (L[i] || '').replace(/^# /, ''); if (l && asks && asks.has(i)) out.push({ i: i, t: l.replace(BUL, ''), why: WARN.test(l) ? 'warn' : either(l) || foodName(l) ? 'either' : 'step', a: 1 }); else if (l && !heads(l)) list.push({ i: i, t: l }); else if (!l && N.has(i)) out.push({ i: i, t: N.get(i).t, why: /^page \d+$/i.test(N.get(i).t) && N.get(i).edge ? 'page' : N.get(i).edge ? 'edge' : 'num' }); }
    // "1 cup milk" isn't found inside "11 cups milk", nor "5 cups" inside "1.5 cups"
    const take = q => { if (!q) return false; let k = -1; do k = used.indexOf(q, k + 1); while (k >= 0 && ((/^[\d\u0001-\u0007]/.test(q) && /[\d\u0001-\u0007]/.test(used[k - 1] || '')) || (/\d$/.test(q) && /[\d\u0002-\u0007]/.test(used[k + q.length] || '')))); if (k < 0) return false; used = used.slice(0, k) + '~' + used.slice(k + q.length); return true; };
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
    for (let k = 1; k < out.length; k++) { const x = out[k - 1], y = out[k]; if (/^(?:page|num|edge)$/.test(x.why) || /^(?:page|num|edge)$/.test(y.why) || x.a || y.a) continue; if (/^[a-z(]/.test(y.t) && !/[.!?:]$/.test(x.t) && !L.slice((x.e || x.i) + 1, y.i).some(l => l)) { const t = (/[a-z]-$/.test(x.t) ? x.t.slice(0, -1) : x.t + ' ') + y.t; out.splice(k - 1, 2, { i: x.i, e: y.i, t: t, why: whyOf(t, x.i) }); k--; } }
    const rank = { warn: 0, amount: 1, num: 1, step: 2, either: 2, edge: 3, text: 3, intro: 4, page: 5 };
    return out.sort((x, y) => rank[x.why] - rank[y.why] || x.i - y.i).map(x => ({ t: x.t, why: x.why }));
  }
  // tables and rows that books set in pieces: "Fat / 46.2 g", "Start to Finish: 30 minutes \u2022 Oven: 400\u00b0F \u2022 Makes: 8 servings", "=== SOUP ==="
  const ROW = /^(?:calories|(?:total |saturated |trans )?fat|(?:total |net )?carb\w*|(?:dietary )?fib(?:er|re)|protein|cholesterol|sodium|sugars?|potassium|energy|prep(?:aration)?(?: time)?|cook(?:ing)?(?: time)?|bak(?:e|ing) time|total(?: time)?|ready in)\s*:?$/i;
  const META = /^(?:start to finish|makes|serves|servings|yields?|(?:prep|cook|bak|total|chill|stand|roast|grill|broil|oven|ready|marinat|cool|freez)\w*(?: time| in)?)\b\s*:?/i;
  function rows(ls) {
    const out = [];
    for (let i = 0; i < ls.length; i++) {
      let l = ls[i]; if (!l) { out.push(l); continue; }
      const eq = l.match(/^[=*~]{2,}\s*(\S.{0,60}?)\s*[=*~]{2,}$/); if (eq) { out.push(eq[1].replace(/:?$/, ':')); continue; }
      const pv = out.map(x => x).filter(Boolean).pop() || ''; TIME.lastIndex = 0; if (/^\+\s*(?:\d|overnight)/i.test(l) && l.length < 50 && pv.length < 60 && TIME.test(pv)) { while (!out[out.length - 1]) out.pop(); out[out.length - 1] += ' ' + l; continue; }
      if (ROW.test(l)) { let k = i + 1; while (k < ls.length && !ls[k] && k < i + 3) k++; if (ls[k] && BARE.test(ls[k])) { out.push(l.replace(/\s*:$/, '') + ' ' + ls[k]); i = k; continue; } }
      const seg = l.length < 220 ? l.split(/\s*[\u2022|\u00b7]\s*/).filter(Boolean) : []; if (seg.length > 1 && seg.filter(x => META.test(x)).length >= 2) { seg.forEach(x => out.push(x)); continue; }
      out.push(l);
    }
    return out;
  }
  function tidy2(text, N) {
    const pages = String(text || '').replace(/\r/g, '').split('\f').map(p => rows(p.split('\n').map(tidy))), out = [];
    pages.forEach(raw => {
      const full = raw.map((l, i) => l ? i : -1).filter(i => i >= 0), edge = i => i === full[0] || i === full[full.length - 1];
      // a sentence that goes on over the page: no gap between the pages
      if (full.length && /^[a-z(]/.test(raw[full[0]])) { let k = out.length - 1; while (k >= 0 && !out[k] && !N.has(k)) k--; if (k >= 0 && out[k] && /[a-z,\u2019'-]$|\b[A-Z][a-z]+$|\d$/.test(out[k]) && !/^# /.test(out[k])) { out.length = k + 1; raw = raw.slice(full[0]); const d = full[0]; full.forEach((x, i) => { full[i] = x - d; }); } }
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
      if (WARN.test(l) || SAFETY.test(l) || /^for (?:the |a |an )[^.]{2,40}:$/i.test(l)) continue;
      if (l.length > 90 || /[.;,!]$/.test(l) || SERV.test(l) || ING.test(l) || STEPS.test(l) || NOTES.test(l) || EQUIP.test(l) || EQUIP_IN.test(l) || STOPAT.test(l) || amounty(l) || looksStep(l) || !/[a-z]{3}/i.test(l) || /^[a-z]/.test(l)) continue;
      TIME.lastIndex = 0; if (TIME.test(l)) continue;
      const alone = !L[i - 1] || i === floor || /^# /.test(L[i - 1] || ''), after = !L[i + 1] || /^[A-Z\d]/.test(L[i + 1]) || amounty(L[i + 1]);
      if (caps(l) && after) { pick = { t: l, at: i }; for (let k = i - 1; k >= floor && k > i - 4 && L[k] && caps(L[k].replace(/^# /, '')) && L[k].length < 50 && !SERV.test(L[k]) && !amounty(L[k]); k--) pick = { t: L[k].replace(/^# /, '') + ' ' + pick.t, at: k }; break; }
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
      if (prev && !/^## /.test(prev) && !BUL.test(l0) && goesOn(l, prev)) { out[out.length - 1] = (/[a-z]-$/.test(prev) ? prev.slice(0, -1) : prev + ' ') + l; return; }
      // the end of the line above, when the page was too narrow for it
      if (prev && !am && !/^## /.test(prev) && lines[i - 1] && !BUL.test(l0) && (/^(?:\(|(?:and|or|plus|with|for|cut|to)\b)/.test(l) || (/^[a-z]/.test(l) && lines[i - 1].length > Math.max(24, wide * 0.6) && !(/\)$/.test(prev) && !/^\(/.test(l) && FOODS.foodsIn(l).length)) || /(?:,|\bor|\band|\bof|\bfor|\bwith|\bplus|\bthe|\binto|\bin|-)$/i.test(prev))) { out[out.length - 1] = (/[a-z]-$/.test(prev) ? prev.slice(0, -1) : prev + ' ') + l; return; }
      const nextAm = lines.slice(i + 1).find(x => x), next = nextAm && nextAm.replace(BUL, ''), sub = !am && SUB.test(l) && next && (amounty(next) || (!/:$/.test(next) && (OPT.test(l) || (/:$/.test(l) && (/^(?:for|to)\b/i.test(l) || PART.test(l))) || (/^# /.test(l0) && !looksStep(next))))) && (/:$/.test(l) || /^(?:for|to)\b/i.test(l) || caps(l) || PART.test(l) || /^# /.test(l0) || OPT.test(l));
      out.push(sub || (!am && out.length && nextAm && amounty(next) && l.split(' ').length < 5 && /^[A-Z]/.test(l) && !FOR.test(l) && (/^(?:soup|broth|stock|rice|salad|noodles|meatballs|dumplings|paste|dip|coating|base)$/i.test(l) || /(?:^|\s)(?:seasonings?|dipping sauce|soy dip|spice (?:paste|mix|rub)|curry paste|batter|marinade|sauce|dressing|filling|topping|mixture|coating)$/i.test(l))) ? '## ' + l.replace(/:$/, '') : l);
    });
    return out;
  }
  function stepsOf(lines, r, o, asks, from) {
    const wide = Math.max.apply(null, lines.map(x => x.length).concat([1])), full = lines.filter(x => x), whole = full.filter(x => !STEPS.test(x) && !(x.split(' ').length < 4 && !/[.!?]$/.test(x) && (VERB.test(x) || DO.test(x)))); // (a two-word step has no full stop)
    // nearly every line ends a sentence: these are whole steps, one to a line, not a paragraph that wrapped
    if (!o.flow && full.length > 2 && (full.filter(x => /[.!?][)"'\u201d]?$/.test(x)).length >= full.length * 0.7 || (whole.length > 2 && whole.every(x => /[.!?][)"'\u201d]?$/.test(x))))) o = Object.assign({}, o, { flow: true });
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
      if (/^[\u2014\u2013]\s?[A-Z][A-Z .,'\u2019-]{5,60}$/.test(l)) { flush(); r.notes.push(l); lastBlank = true; continue; } // who sent the recipe in
      if (/^(?:continues|continued)(?: on next page)?$/i.test(l)) { continue; }
      TIME.lastIndex = 0;
      if (l.length < 70 && ((SERV.test(l) && /\d/.test(l) && !instr(l)) || /^\d{1,3}(?:\s*(?:to|-|\u2013)\s*\d{1,3})?\s+(?:servings?|portions?)\.?$/i.test(l) || timeLine(l)) && (!cur || /[.!?:)"\u201d]$/.test(cur))) { flush(); continue; }
      if (mode === 'nutri') { if (NUTR.test(l) && !VERB.test(l)) { const k = r.notes.length - 1; if (!o.flow && !lastBlank && k >= 0 && /^[a-z(\d]/.test(l) && !/[.!]$/.test(r.notes[k]) && lines[i - 1] && lines[i - 1].length > wide * 0.6) { r.notes[k] += ' ' + l; continue; } cur = l; flush(); lastBlank = false; continue; } mode = 'steps'; }
      const num = NUMSTEP.exec(l);
      // a short line of its own that starts with something to do is a step, not a heading: "Roll dough", "Chill". One that could just as
      // well be a food ("Warm water") is asked about, and so is one with no number between numbered steps. "Make the filling" is a heading
      if (mode === 'steps' && !num && asks && /^[A-Z\u00c0-\u00dd]/.test(l) && l.length < 45 && l.split(' ').length < 5 && !/[.!?,;:\d]/.test(l) && !BUL.test(l) && !/(?:,|-|\b(?:to|the|a|an|and|or|of|in|into|with|for|at|until|over|on|from|about))$/i.test(cur) && !/(?:-|\b(?:to|the|a|an|and|or|of|in|into|with|for|at|until|over|on|from|about))$/i.test(l)) {
        // ("Fresh basil" on its own between two sentences is a food or a heading: nothing says which)
        const nx = lines.slice(i + 1).find(x => x) || '', both = either(l) || (VERB.test(l) && foodName(l)) || (!hd && !caps(l) && (!lastBlank || i === 0 || lines[i - 1]) && !PART.test(l) && !/^(?:for|to|the|make|prepare|assemble|finish)\b/i.test(l) && !VERB.test(l) && !DO.test(l) && FOODS.foodsIn(l).length > 0 && (!cur || /[.!?][)"'\u201d]?$/.test(cur)));
        if (both && !(lines[i + 1] && /^[a-z(]/.test(lines[i + 1]))) { flush(); asks.add(from + i); lastBlank = false; continue; }
        if (!hd && !caps(l) && !/^[a-z(\d\u00b0]/.test(nx.replace(NUMSTEP, 'X')) && (VERB.test(l) || DO.test(l)) && !titled(l) && !/^(?:for|to)\b/i.test(l)) { flush(); const v = l.split(' ')[0].toLowerCase(), said = lines.slice(i + 1, i + 9).some(x => x.replace(NUMSTEP, '').split(' ')[0].toLowerCase() === v && x.length > l.length); // "Bake it" over "Bake for 9 minutes" names what's under it
          if (/^(?:make|prepare|assemble|finish)$/.test(v) || (said && / /.test(l))) r.steps.push('## ' + l); else if (numbered) asks.add(from + i); else r.steps.push(l); lastBlank = false; continue; }
      }
      // a short line of its own between two sentences, over a new step: "For the filling"
      if (mode === 'steps' && !num && l.length < Math.min(45, wide * 0.6) && /^[A-Z\u00c0-\u00dd]/.test(l) && !/[.!?,;]$/.test(l) && !/\d/.test(l) && (!cur || /[.!?][)"'\u201d]?$/.test(cur)) && (numbered ? NUMSTEP.test(lines.slice(i + 1).find(x => x) || '') : (x => VERB.test(x) && /^[A-Z]/.test(x) && looksStep(x))(lines.slice(i + 1).find(x => x) || ''))) { flush(); r.steps.push('## ' + l.replace(/:$/, '')); lastBlank = false; continue; }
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
    const run = ing.filter(x => RUNON.test(x)); if (run.length) f('odd', 'Printed as ' + run.slice(0, 3).map(x => '"' + x.slice(0, 50) + '"').join(', ') + '. Books often mean one and a half (1 1/2) there. YumYum kept it as printed, so fix it if that\'s what the page shows.');
    const no = ing.filter(x => !amounty(x) && odd.indexOf(x) < 0 && !/[\d\u00bc-\u00be\u2150-\u215e]|\b(?:few|little|some|juice|rind|zest|to taste|as needed|for (?:serving|garnish|frying|greasing|dusting|the pan)|salt|pepper|cooking spray|oil|optional|garnish|water|pinch|dash|handful)\b/i.test(x));
    if (no.length) f('amount', 'No amount in the book for: ' + no.slice(0, 4).map(x => '"' + x.slice(0, 40) + '"').join(', ') + (no.length > 4 ? ' and ' + (no.length - 4) + ' more' : ''));
    const ref = all.match(/\b(?:see|on|from|recipe,?)\s+(?:page|p\.)\s*(\d{1,4})\b|\((?:page|p\.)\s*(\d{1,4})\)/i);
    if (ref) f('ref', 'It points to another page (page ' + (ref[1] || ref[2]) + ').');
    const have = new Set([].concat.apply([], ing.map(x => FOODS.foodsIn(x)))), said = new Set([].concat.apply([], st.map(x => FOODS.foodsIn(x))));
    const miss = Array.from(said).filter(id => !have.has(id) && FOODS.KIND[id] !== 's' && ['water', 'salt', 'pepper', 'oil'].indexOf(id) < 0 && !Array.from(have).some(h => h.indexOf(id) >= 0 || id.indexOf(h) >= 0));
    if (st.length && miss.length) f('food', 'The directions mention ' + miss.slice(0, 4).map(id => String(FOODS.LABEL[id] || id).toLowerCase()).join(', ') + ', which ' + (miss.length === 1 ? 'isn\'t' : 'aren\'t') + ' in the ingredients found.');
    if (o.ocr) f('ocr', 'These words were read from a picture of the page, so check the numbers against the original.');
  }
  return { kind, NAMES, titleFrom, zip, dims, picFits, pics, natural, epub, within, pageText, furniture, recipes, whole, joinedFlag, inBoxes, amounty, tidy, squash, instr };
})();
/* ---- end books ---- */

if (typeof module !== 'undefined') module.exports = YBook;
