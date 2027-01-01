/* ---------- the reader (3.0 preview 3): opens a book as it was made, and turns a page into a recipe ---------- */
// Nothing in a book ever runs. A book's pages are cleaned (DOMPurify: no scripts, forms, frames, plugins or event handlers),
// every address that isn't a part of the book itself is taken out, and what's left is shown in a frame that isn't allowed to
// run scripts (sandbox) or load anything from outside (Content-Security-Policy). PDFs are drawn by pdf.js, which never runs a
// PDF's own scripts here. The libraries are in vendor/ on YumYum's own address and load only when a book needs them.
const LIBV = 'vendor/r1/';
const vurl = p => new URL(LIBV + p, document.baseURI).href;
const VLOAD = new Map();
function vscript(p, name){ if (!VLOAD.has(p)) VLOAD.set(p, new Promise((res, rej) => { const s = document.createElement('script'); s.src = vurl(p); s.onload = () => res(window[name]); s.onerror = () => { VLOAD.delete(p); s.remove(); rej(new Error('The reader didn\'t load. Connect to the internet once and try again.')); }; document.head.appendChild(s); })); return VLOAD.get(p); }
function vmodule(p){ if (!VLOAD.has(p)) VLOAD.set(p, import(vurl(p)).catch(() => { VLOAD.delete(p); throw new Error('The reader didn\'t load. Connect to the internet once and try again.'); })); return VLOAD.get(p); }
const inflateAll = async (u8, kind) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream(kind || 'deflate'))).arrayBuffer());

/* cleaning a book's page */
const parseXml = t => new DOMParser().parseFromString(String(t).replace(/^\ufeff/, '').replace(/<!DOCTYPE[^>[]*(?:\[[\s\S]*?\])?[^>]*>/i, ''), 'application/xml');
function parsePageDoc(t, xhtml){
  if (xhtml) { // XHTML with a slip in it falls back to the forgiving parser
    const named = {nbsp:160, copy:169, reg:174, deg:176, frac12:189, frac14:188, frac34:190, times:215, eacute:233, egrave:232, ntilde:241, ndash:8211, mdash:8212, lsquo:8216, rsquo:8217, ldquo:8220, rdquo:8221, bull:8226, hellip:8230, trade:8482};
    const d = new DOMParser().parseFromString(String(t).replace(/^\ufeff/, '').replace(/<!DOCTYPE[^>[]*(?:\[[\s\S]*?\])?[^>]*>/i, '').replace(/&([a-z]+\d*);/gi, (m, n) => named[n] ? '&#' + named[n] + ';' : m), 'application/xhtml+xml');
    if (!d.getElementsByTagName('parsererror').length && d.body) return d;
  }
  return new DOMParser().parseFromString(t, 'text/html');
}
async function cleanHTML(html, uri){
  const P = await vscript('purify.min.js', 'DOMPurify');
  return P.sanitize(html, {USE_PROFILES:{html:true, svg:true, svgFilters:false, mathMl:true}, FORBID_TAGS:['style', 'link', 'form', 'input', 'button', 'textarea', 'select', 'option', 'audio', 'video', 'source', 'track', 'use', 'animate', 'animateTransform', 'animateMotion', 'set', 'foreignObject', 'base', 'meta', 'title', 'object', 'embed', 'iframe', 'canvas', 'dialog', 'template', 'slot', 'noscript', 'marquee', 'portal', 'fencedframe'],
    FORBID_ATTR:['srcset', 'ping', 'action', 'formaction', 'background', 'poster', 'autofocus', 'tabindex', 'contenteditable', 'popover', 'popovertarget', 'is', 'slot', 'part', 'nonce', 'target'], ALLOW_DATA_ATTR:false, ADD_ATTR:['data-bk'], ADD_URI_SAFE_ATTR:['data-bk'], ALLOWED_URI_REGEXP:/^(?:blob:|data:image\/(?:png|jpe?g|gif|webp|avif);)/i, ALLOW_UNKNOWN_PROTOCOLS:false});
}
// a stylesheet with every address in it either a part of the book (made a blob) or gone
async function cleanCSS(css, res){
  // "u\72l(…)" is "url(…)" written another way: plain letters and brackets are put back first, so nothing hides
  let s = String(css || '').slice(0, 3e6).replace(/\\([0-9a-f]{1,6})[ \t\r\n\f]?/gi, (m, h) => { const c = parseInt(h, 16); return /[A-Za-z():@\/.-]/.test(String.fromCharCode(c)) && c < 128 ? String.fromCharCode(c) : m; }).replace(/\\([g-zG-Z(])/g, '$1').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@import[^;]+;?/gi, '').replace(/@(?:namespace|charset)[^;]+;?/gi, '').replace(/expression\s*\(|javascript\s*:|-moz-binding|behavior\s*:/gi, 'x').replace(/<\/?style/gi, '').replace(/image-set\s*\(/gi, 'x(').replace(/(?<!blob:)(?:(?:https?|ftps?|wss?|file):)?\/\/[^\s"'()]+/gi, '');
  const urls = Array.from(s.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"'\s]*))\s*\)/gi)), map = new Map();
  for (const m of urls) { const u = m[1] || m[2] || m[3] || ''; if (!map.has(u)) map.set(u, (res && await res(u)) || ''); }
  s = s.replace(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"'\s]*))\s*\)/gi, (m, a, b, c) => { const u = map.get(a || b || c || ''); return u ? 'url("' + u + '")' : 'none'; });
  return s.replace(/position\s*:\s*fixed/gi, 'position:absolute');
}
// a page's document -> {html, css}; res(href) gives the blob address of a part of the book, link(href) where a link goes in it
async function safePage(doc, res, link, flow){
  const body = doc.body || doc.documentElement; let css = '';
  for (const el of Array.from(doc.querySelectorAll('link,style'))) { if (el.localName === 'style') css += '\n' + await cleanCSS(el.textContent, res); else if (/stylesheet/i.test(el.getAttribute('rel') || '') && !/alternate/i.test(el.getAttribute('rel') || '')) css += '\n' + ((res && await res(el.getAttribute('href'), 'css')) || ''); }
  // a cover is often one picture inside a drawing (<svg><image/></svg>), whose size a phone can get wrong: show the picture itself
  if (flow) for (const g of Array.from(body.querySelectorAll('svg'))) { const im = g.querySelectorAll('image'); if (im.length !== 1 || g.querySelector('path,text,rect,circle,ellipse,line,polygon,polyline,use,foreignObject,svg')) continue; const v = im[0].getAttribute('href') || im[0].getAttribute('xlink:href') || im[0].getAttributeNS('http://www.w3.org/1999/xlink', 'href'); if (!v) continue; const x = doc.createElementNS('http://www.w3.org/1999/xhtml', 'img'); x.setAttribute('src', v); x.setAttribute('alt', ''); g.replaceWith(x); }
  for (const el of Array.from(body.querySelectorAll('img,image'))) {
    const a = el.localName === 'img' ? 'src' : el.getAttribute('href') != null ? 'href' : 'xlink:href', v = el.getAttribute(a) || el.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || '';
    const u = /^(?:data:image\/|blob:)/i.test(v) ? v : (res && await res(v)) || '';
    if (el.localName === 'img') { if (u) el.setAttribute('src', u); else el.removeAttribute('src'); } else { el.removeAttributeNS('http://www.w3.org/1999/xlink', 'href'); el.removeAttribute('xlink:href'); if (u) el.setAttribute('href', u); }
  }
  // a link keeps no address at all (even "#" could take the frame to another page): where it goes is a note for YumYum
  for (const el of Array.from(body.querySelectorAll('a,area'))) { const h = el.getAttribute('href') || el.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || ''; ['href', 'xlink:href', 'target', 'data-bk'].forEach(x => el.removeAttribute(x)); el.removeAttributeNS('http://www.w3.org/1999/xlink', 'href'); if (!h) continue; const t = link && link(h); if (t) el.setAttribute('data-bk', JSON.stringify(t)); else if (/^https?:\/\//i.test(h)) el.setAttribute('data-bk', JSON.stringify({ext:h.slice(0, 1000)})); }
  for (const el of Array.from(body.querySelectorAll('[style]'))) el.setAttribute('style', await cleanCSS(el.getAttribute('style'), null));
  const cls = body.getAttribute('class') || '', id = body.getAttribute('id') || '';
  return {html:await cleanHTML(body.innerHTML), css:css, cls:cls.replace(/[^\w\s-]/g, ''), id:id.replace(/[^\w-]/g, '')};
}
// the words of a page, a block to a line, headings marked "# ", so recipes() can read it
function blockText(root){
  const out = []; let cur = '';
  const BLOCK = /^(?:p|div|li|h[1-6]|section|article|header|footer|blockquote|tr|table|ul|ol|dl|dt|dd|figure|figcaption|aside|pre|hr|body|main|nav)$/, flush = () => { const t = cur.replace(/\s+/g, ' ').trim(); cur = ''; if (t) out.push(t); };
  const walk = (n, pre) => {
    if (n.nodeType === 3) { cur += n.nodeValue; return; }
    if (n.nodeType !== 1) return; const t = n.localName;
    if (/^(?:script|style|template|svg|rt)$/.test(t)) return;
    if (t === 'br') { flush(); return; }
    const bl = BLOCK.test(t); if (bl) flush();
    if (/^h[1-6]$/.test(t)) { Array.from(n.childNodes).forEach(c => walk(c)); const h = cur.replace(/\s+/g, ' ').trim(); cur = ''; if (h) out.push('', '# ' + h); return; }
    if (t === 'li') { const ol = n.parentNode && n.parentNode.localName === 'ol'; cur = ol ? (Array.from(n.parentNode.children).indexOf(n) + 1) + '. ' : '\u2022 '; }
    if (t === 'sup' && /^\s*\d+\s*$/.test(n.textContent) && n.nextSibling && /^\s*[\/\u2044]/.test(n.nextSibling.textContent || '')) cur += ' ';
    Array.from(n.childNodes).forEach(c => walk(c)); if (t === 'td' || t === 'th') cur += ' ';
    if (bl) { flush(); if (t === 'p' || t === 'ul' || t === 'ol' || t === 'table') out.push(''); }
  };
  walk(root); flush(); return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/* ---------- one engine per kind of book. pages: {mode:'pages', n, size(i), draw(i, scale), text(i)}; flow: {mode:'flow', n, page(s)} ---------- */
async function openEngine(k, file){
  if (k === 'pdf') return openPdf(file);
  if (k === 'epub') return openEpub(file);
  if (k === 'mobi') return openMobi(file);
  if (k === 'cbz' || k === 'cbr') return openComic(k, file);
  if (k === 'img') return picsBook(file.pics ? file.pics.map(p => async () => p) : [async () => file], {});
  // never cut short: a file too big to open whole is refused, and says so
  const top = k === 'html' ? 3e7 : k === 'docx' ? 1.2e8 : 8e7; if (file.size > top) throw new Error('This file is too big to open (' + mb(file.size) + '). The most for ' + (k === 'html' ? 'a web page' : k === 'docx' ? 'a Word file' : 'a text file') + ' is ' + mb(top) + '.');
  if (k === 'docx') await YBook.zip(file); // checks the file is whole and safe to unpack
  const buf = k === 'docx' ? await file.arrayBuffer() : null, u8 = buf ? null : new Uint8Array(await file.arrayBuffer());
  let html = '';
  if (k === 'docx') { const M = await vscript('mammoth.browser.min.js', 'mammoth'); try { html = (await M.convertToHtml({arrayBuffer:buf}, {externalFileAccess:false})).value; } catch (e) { throw new Error('This Word file couldn\'t be read. It may be damaged or locked with a password.'); } }
  else {
    let t = new TextDecoder(u8[0] === 0xFF && u8[1] === 0xFE ? 'utf-16le' : u8[0] === 0xFE && u8[1] === 0xFF ? 'utf-16be' : 'utf-8').decode(u8); if (/\ufffd/.test(t)) t = new TextDecoder('windows-1252').decode(u8);
    if (k !== 'html') return textBook(t);
    html = t;
  }
  return htmlBook(html);
}
// plain text, a part at a time (about 60,000 letters), every line of it
function textBook(t){
  const parts = []; let cur = [], len = 0; t.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n').split(/\n[ \t]*\n/).forEach(p => { for (let i = 0; i < p.length || !i; i += 60000) { const x = p.slice(i, i + 60000); if (len && len + x.length > 60000) { parts.push(cur); cur = []; len = 0; } if (x.trim()) { cur.push(x); len += x.length; } } }); if (cur.length) parts.push(cur);
  if (!parts.length) throw new Error('There\'s nothing to read in this file.');
  return {mode:'flow', n:parts.length, title:'', author:'', toc:[], page:async s => ({html:parts[s].map(p => '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>').join(''), css:'', cls:''}), cover:async () => null, close(){}};
}
async function htmlBook(html){
  const doc = new DOMParser().parseFromString(html, 'text/html'), title = (doc.querySelector('title') || {textContent:''}).textContent.trim(), pg = await safePage(doc, null, null);
  // cut at main headings, and long stretches every 60,000 characters, so a long file opens a part at a time
  const box = document.implementation.createHTMLDocument('').body; box.innerHTML = pg.html;
  let top = box; while (top.children.length === 1 && /^(?:div|main|article|section)$/.test(top.children[0].localName) && top.children[0].children.length > 1) top = top.children[0];
  const parts = [], toc = []; let buf = '', len = 0;
  const cut = () => { if (buf.trim()) parts.push(buf); buf = ''; len = 0; };
  Array.from(top.childNodes).forEach(n => { const h = /^h[12]$/.test(n.localName || ''), s = n.outerHTML || esc(n.nodeValue || ''); if (h && (len > 400 || !parts.length)) cut(); if (h) toc.push({t:n.textContent.trim().slice(0, 120), s:parts.length, d:+n.localName[1] - 1}); if (len > 60000) cut(); buf += s; len += (n.textContent || '').length; }); cut();
  if (!parts.length) throw new Error('There\'s nothing to read in this file.');
  return {mode:'flow', n:parts.length, title:title, author:'', toc:toc.filter(t => t.t), page:async s => ({html:parts[s], css:pg.css, cls:pg.cls}), cover:async () => null, close(){}};
}
async function openEpub(file){
  const z = await YBook.zip(file), B = await YBook.epub(z, parseXml), urls = new Map(), css = new Map(), types = new Map(); B.items.forEach(i => types.set(i.path, i.type));
  const part = async p => { if (!urls.has(p)) { const ty = types.get(p) || ''; const b = /^(?:image\/(?!svg)|font\/|application\/(?:x-font|vnd\.ms-opentype|font))/.test(ty) || /\.(?:jpe?g|png|gif|webp|ttf|otf|woff2?)$/i.test(p) ? await z.blob(p, ty) : null; const big = b && !/^font|^application/.test(ty) && !await YBook.picFits(b); urls.set(p, b && !big ? URL.createObjectURL(b) : ''); } return urls.get(p); };
  const resFor = base => async (h, want) => { const w = YBook.within(base, h); if (!w || !z.has(w.path)) return ''; if (want === 'css') { if (!css.has(w.path)) css.set(w.path, cleanCSS(await z.text(w.path), resFor(w.path))); return css.get(w.path); } return part(w.path); };
  const at = p => B.spine.findIndex(s => s.path === p);
  const page = async s => {
    const it = B.spine[s];
    if (/^image\//.test(it.type) && !/svg/.test(it.type)) return {html:'<p><img src="' + await part(it.path) + '" alt=""></p>', css:'', cls:''};
    const d = parsePageDoc(await z.text(it.path), true), vp = (d.querySelector('meta[name="viewport"]') || {getAttribute:() => ''}).getAttribute('content') || '', vm = vp.match(/width\s*=\s*(\d+)[\s\S]*height\s*=\s*(\d+)/);
    const r = await safePage(d, resFor(it.path), h => { const w = YBook.within(it.path, h); const i = w ? at(w.path) : -1; return i >= 0 ? {s:i, id:w.id} : null; }, !it.fixed);
    r.fixed = it.fixed ? {w:vm ? +vm[1] : 1000, h:vm ? +vm[2] : 1400} : null; return r;
  };
  const cover = async () => { if (B.cover) return z.blob(B.cover, types.get(B.cover)); const d = parsePageDoc(await z.text(B.spine[0].path), true), i = d.querySelector('img,image'), w = i && YBook.within(B.spine[0].path, i.getAttribute('src') || i.getAttribute('href') || i.getAttribute('xlink:href')); return w && z.has(w.path) ? z.blob(w.path, types.get(w.path)) : null; };
  const close = () => urls.forEach(u => { if (u) URL.revokeObjectURL(u); });
  const toc = B.toc.map(t => ({t:t.t, s:at(t.path), id:t.id, d:t.d})).filter(t => t.s >= 0);
  if (B.spine.every(s => s.fixed)) { // pages laid out like the printed book: shown whole, one or two at a time
    const cache = new Map(), pg = i => { if (!cache.has(i)) cache.set(i, page(i)); return cache.get(i); };
    return {mode:'pages', n:B.spine.length, rtl:B.rtl, title:B.title, author:B.author, toc:toc.map(t => ({t:t.t, s:t.s, d:t.d})), cover:cover, close:close,
      size:async i => (await pg(i)).fixed, text:async i => { const b = document.implementation.createHTMLDocument('').body; b.innerHTML = (await pg(i)).html; return blockText(b); },
      draw:async (i, sc) => { const p = await pg(i), f = safeFrame(); f.style.cssText = 'width:' + p.fixed.w + 'px;height:' + p.fixed.h + 'px;transform:scale(' + sc + ');transform-origin:0 0'; f.onload = () => stayPut(f); f.srcdoc = frameDoc(p, 'html,body{margin:0;overflow:hidden}'); return f; }};
  }
  return {mode:'flow', n:B.spine.length, rtl:B.rtl, title:B.title, author:B.author, toc:toc, page:page, cover:cover, close:close};
}
async function openMobi(file){
  // record 0 says whether it's encrypted (two bytes at offset 12); a protected book stops here
  const h = new DataView(await file.slice(0, 90).arrayBuffer()), r0 = h.getUint32(78), enc = new DataView(await file.slice(r0, r0 + 16).arrayBuffer()).getUint16(12);
  if (enc) throw Object.assign(new Error('This book is protected by the store that sold it (DRM). YumYum only opens books without it.'), {drm:true});
  const M = await vmodule('mobi.js'); let bk; try { bk = await new M.MOBI({unzlib:inflateAll}).open(file); } catch (e) { throw new Error('This Kindle file couldn\'t be read. It may be damaged.'); }
  const secs = bk.sections.filter(s => s.linear !== 'no'), md = bk.metadata || {}, idx = s => secs.indexOf(bk.sections[s]);
  const place = async h => { if (!/^(?:filepos|kindle):/i.test(h || '')) return null; try { let r = null; try { r = await bk.resolveHref(h); } catch (e) { const m = h.match(/^kindle:pos:fid:(\w+)/i); if (m && bk.getIndexByFID) r = {index:bk.getIndexByFID(parseInt(m[1], 32))}; } const i = r ? idx(r.index) : -1; return i >= 0 ? {s:i, id:/^filepos:/.test(h) ? 'filepos' + h.slice(8) : ''} : null; } catch (e) { return null; } };
  const page = async s => {
    const u = await secs[s].load(), t = await (await fetch(u)).text();
    const own = async h => /^blob:/i.test(h) ? h : '', css = async (x, want) => want === 'css' ? (/^blob:/i.test(x) ? cleanCSS(await (await fetch(x)).text(), own) : '') : own(x);
    const d = new DOMParser().parseFromString(t, 'text/html');
    d.querySelectorAll('[filepos]').forEach(a => { a.setAttribute('href', 'filepos:' + a.getAttribute('filepos')); });
    // AZW3 finds a link's place by reading the book, so the links are looked up first
    const to = new Map(); for (const a of Array.from(d.querySelectorAll('a[href]')).slice(0, 3000)) { const h = a.getAttribute('href'); if (to.has(h)) continue; to.set(h, await place(h)); }
    return safePage(d, css, h => to.get(h) || null, true);
  };
  const toc = []; const add = async (l, d) => { for (const x of l || []) { if (toc.length > 1500) return; const w = await place(x.href); if (w && (x.label || '').trim()) toc.push({t:x.label.trim(), s:w.s, id:w.id, d:d}); await add(x.subitems, d + 1); } };
  try { await add(bk.toc, 0); } catch (e) {}
  const au = md.author; return {mode:'flow', n:secs.length, title:typeof md.title === 'string' ? md.title : '', author:Array.isArray(au) ? au.map(x => x && x.name || x).join(', ') : au || '', toc:toc, page:page, cover:async () => bk.getCover ? bk.getCover() : null, close(){ try { if (bk.destroy) bk.destroy(); } catch (e) {} }};
}
async function openComic(k, file){
  if (k === 'cbz') { const z = await YBook.zip(file), n = YBook.pics(z.names); if (!n.length) throw new Error('There are no pictures in this file.'); return picsBook(n.map(x => () => z.blob(x, /png$/i.test(x) ? 'image/png' : /webp$/i.test(x) ? 'image/webp' : 'image/jpeg')), {}); }
  const {Archive} = await vmodule('rar/libarchive.js'); Archive.init({workerUrl:vurl('rar/worker-bundle.js')});
  let ar; const soon = pr => Promise.race([pr, new Promise((r, x) => setTimeout(() => x(new Error('slow')), 60000))]);
  try { ar = await soon(Archive.open(file)); if (await soon(ar.hasEncryptedData())) throw Object.assign(new Error('This comic is locked with a password.'), {own:true}); } catch (e) { if (ar) ar.close(); throw e && e.own ? e : new Error('This CBR file couldn\'t be read. It may be damaged.'); }
  const no = m => { ar.close(); throw new Error(m); }; let raw = null; try { raw = Array.from(await soon(ar.client.listFiles())); if (raw.some(x => !x.path)) throw new Error('damaged'); raw = raw.filter(x => x.type === 'FILE'); } catch (e) { no('This CBR file couldn\'t be read. It may be damaged.'); }
  // checked on the plain list first: the library's own tree would keep only the last of two files with one name
  const names = raw.map(x => String(x.path)), sum = raw.reduce((a, x) => a + (+x.size || 0), 0); if (names.some(x => /(?:^|\/)(?:__proto__|constructor|prototype)(?:\/|$)/.test(x))) no('This CBR file isn\'t safe to open.');
  if (raw.length > 20000 || sum > 4e9 || (sum > 5e7 && sum > file.size * 200)) no('This file unpacks to something far bigger than a book, so it wasn\'t opened.');
  if (new Set(names).size !== names.length) no('This file has two parts with the same name, so YumYum can\'t tell which one is real.');
  const all = await ar.getFilesArray(), by = new Map(all.map(x => [(x.path || '') + x.file.name, x.file])), n = YBook.pics(Array.from(by.keys())); if (!n.length) { ar.close(); throw new Error('There are no pictures in this file.'); }
  return picsBook(n.map(x => () => by.get(x).extract()), {close:() => ar.close()});
}
function picsBook(get, o){
  const cache = new Map();
  const pic = i => { if (!cache.has(i)) cache.set(i, (async () => { const b = await get[i](); if (b.size > 1.2e8 || !await YBook.picFits(b)) throw new Error('This picture is too big to open.'); let w = 0, h = 0; try { const m = await createImageBitmap(b); w = m.width; h = m.height; m.close(); } catch (e) { throw new Error('One of the pictures couldn\'t be opened.'); } return {b:b, w:w, h:h, u:URL.createObjectURL(b)}; })()); if (cache.size > 12) { const k = Array.from(cache.keys()).find(x => Math.abs(x - i) > 5); if (k != null) { cache.get(k).then(p => URL.revokeObjectURL(p.u)).catch(() => {}); cache.delete(k); } } return cache.get(i); };
  return {mode:'pages', pics:true, n:get.length, title:'', author:'', toc:[], size:async i => { const p = await pic(i); return {w:p.w, h:p.h}; }, text:async () => '', bitmap:async i => (await pic(i)).b, cover:async () => (await pic(0)).b,
    draw:async (i, sc) => { const p = await pic(i), im = new Image(); im.src = p.u; im.alt = 'Page ' + (i + 1); im.style.cssText = 'width:' + p.w * sc + 'px;height:' + p.h * sc + 'px;display:block'; im.draggable = false; return im; }, close(){ cache.forEach(c => c.then(p => URL.revokeObjectURL(p.u)).catch(() => {})); if (o.close) o.close(); }};
}
async function openPdf(file){
  const L = await vmodule('pdf/pdf.min.mjs'); L.GlobalWorkerOptions.workerSrc = vurl('pdf/pdf.worker.min.mjs');
  // read a piece at a time from the file, so a big magazine doesn't fill the phone's memory
  class Src extends L.PDFDataRangeTransport { requestDataRange(a, b) { file.slice(a, b).arrayBuffer().then(x => this.onDataRange(a, new Uint8Array(x))); } }
  const task = L.getDocument({range:new Src(file.size, null), length:file.size, disableAutoFetch:true, disableStream:true, isEvalSupported:false, enableXfa:false, maxImageSize:1.2e8, standardFontDataUrl:vurl('pdf/fonts/'), wasmUrl:vurl('pdf/wasm/'), verbosity:0});
  let locked = false; task.onPassword = () => { locked = true; task.destroy(); };
  let d; try { d = await task.promise; } catch (e) { throw new Error(locked || /password/i.test((e && e.name) || '') ? 'This PDF is locked with a password. YumYum can\'t open locked files.' : 'This PDF is damaged or incomplete.'); }
  let info = {}; try { info = (await d.getMetadata()).info || {}; } catch (e) {}
  const pg = i => d.getPage(i + 1), box = async i => (await pg(i)).getViewport({scale:1});
  const canvasOf = async (i, sc) => { const p = await pg(i), v0 = p.getViewport({scale:sc}), v = v0.width * v0.height > 2.4e7 || v0.width > 12000 || v0.height > 12000 ? p.getViewport({scale:sc * Math.min(Math.sqrt(2.4e7 / (v0.width * v0.height)), 12000 / v0.width, 12000 / v0.height)}) : v0, c = document.createElement('canvas'); c.width = Math.floor(v.width); c.height = Math.floor(v.height); await p.render({canvas:c, canvasContext:c.getContext('2d', {alpha:false}), viewport:v, annotationMode:0}).promise; return c; };
  let toc = null;
  return {mode:'pages', pdf:true, n:d.numPages, title:/[a-z]{3}/i.test(info.Title || '') && !/^(?:untitled|microsoft word|.*\.(?:indd|docx?|qxd|pdf))/i.test(info.Title) ? String(info.Title).trim() : '', author:String(info.Author || '').trim(),
    size:async i => { const v = await box(i); return {w:v.width, h:v.height}; }, canvas:canvasOf, cover:async () => { const v = await box(0); return canvasOf(0, 360 / v.width); },
    toc:async () => { if (toc) return toc; toc = []; const walk = async (l, dp) => { for (const x of l || []) { if (toc.length > 1500) return; let i = -1; try { const ds = typeof x.dest === 'string' ? await d.getDestination(x.dest) : x.dest; if (ds && ds[0] != null) i = typeof ds[0] === 'object' ? await d.getPageIndex(ds[0]) : ds[0]; } catch (e) {} if (i >= 0) toc.push({t:x.title, s:i, d:dp}); await walk(x.items, dp + 1); } }; try { await walk(await d.getOutline(), 0); } catch (e) {} return toc; },
    items:async i => { const p = await pg(i), v = p.getViewport({scale:1}), t = await p.getTextContent(); return t.items.filter(x => x.str).map(x => { const m = L.Util.transform(v.transform, x.transform), h = Math.hypot(m[2], m[3]); return {s:x.str, x:m[4], y:m[5], w:x.width, h:h, r:Math.abs(m[1]) > Math.abs(m[0]) * 0.3}; }); }, text:async function(i){ return YBook.pageText(await this.items(i)); },
    // the biggest picture on the page that isn't the whole page
    photo:async i => {
      const p = await pg(i), ops = await p.getOperatorList(), O = L.OPS, v = p.getViewport({scale:1}), st = []; let m = [1, 0, 0, 1, 0, 0], best = null;
      ops.fnArray.forEach((f, j) => { const a = ops.argsArray[j];
        if (f === O.save) st.push(m); else if (f === O.restore) m = st.pop() || [1, 0, 0, 1, 0, 0]; else if (f === O.transform) m = L.Util.transform(m, a); else if (f === O.paintFormXObjectBegin) { st.push(m); if (a[0]) m = L.Util.transform(m, a[0]); } else if (f === O.paintFormXObjectEnd) m = st.pop() || m;
        else if (f === O.paintImageXObject || f === O.paintInlineImageXObject) { const t = L.Util.transform(v.transform, m), xs = [t[4], t[4] + t[0], t[4] + t[2], t[4] + t[0] + t[2]], ys = [t[5], t[5] + t[1], t[5] + t[3], t[5] + t[1] + t[3]], b = {x:Math.max(0, Math.min.apply(null, xs)), y:Math.max(0, Math.min.apply(null, ys))}; b.w = Math.min(v.width, Math.max.apply(null, xs)) - b.x; b.h = Math.min(v.height, Math.max.apply(null, ys)) - b.y; const s = b.w * b.h / (v.width * v.height); if (s > 0.04 && s < 0.85 && b.w > 60 && b.h > 60 && (!best || s > best.a)) best = Object.assign(b, {a:s}); } });
      if (!best) return null;
      const sc = Math.min(3, 1200 / best.w), c = await canvasOf(i, sc), o = document.createElement('canvas'); o.width = Math.round(best.w * sc); o.height = Math.round(best.h * sc); o.getContext('2d').drawImage(c, best.x * sc, best.y * sc, o.width, o.height, 0, 0, o.width, o.height); return new Promise(r => o.toBlob(r, 'image/jpeg', 0.88));
    },
    draw:async (i, sc) => {
      const w = document.createElement('div'), v = (await pg(i)).getViewport({scale:sc}), dpr = Math.min(window.devicePixelRatio || 1, Math.sqrt(1.4e7 / (v.width * v.height)));
      const c = await canvasOf(i, sc * dpr); c.style.cssText = 'width:100%;height:100%;display:block'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Page ' + (i + 1)); w.style.cssText = 'position:relative;width:' + v.width + 'px;height:' + v.height + 'px;--total-scale-factor:' + sc + ';--scale-round-x:1px;--scale-round-y:1px'; w.appendChild(c);
      try { const t = document.createElement('div'); t.className = 'textLayer'; w.appendChild(t); await new L.TextLayer({textContentSource:await (await pg(i)).getTextContent(), container:t, viewport:v}).render(); } catch (e) {}
      return w;
    }, close(){ task.destroy().catch(() => {}); }};
}

/* ---------- the reading screen ---------- */
let RD = null; // {id, meta, b (engine), s, f, z, bars, from (recipe id), wake…}
const RP_KEY = 'yyt-reader-v1';
const readerPrefs = () => Object.assign({size:100, theme:'original', two:'auto'}, readLS(RP_KEY) || {});
function safeFrame(){ const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-same-origin'); f.setAttribute('referrerpolicy', 'no-referrer'); f.setAttribute('tabindex', '-1'); f.title = 'Book page'; return f; }
// a book's frame shows its one page and never goes anywhere: if it ever loads something else, it's taken away
function stayPut(f){ f.onload = () => { f.remove(); if (RD && RD.b) readerDraw(); }; }
const frameDoc = (p, css) => '<!DOCTYPE html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src blob: data:; style-src \'unsafe-inline\'; font-src blob: data:; form-action \'none\'; base-uri \'none\'"><style>' + String(p.css || '').replace(/<\//g, '<\\/') + '</style><style>' + css + '</style></head><body class="' + esc(p.cls || '') + '"' + (p.id ? ' id="' + esc(p.id) + '"' : '') + '>' + p.html + '</body></html>';
V.read = () => '<div class="wrap" aria-hidden="true"></div>';
function readerEl(){ let e = $('#reader'); if (!e) { e = document.createElement('div'); e.id = 'reader'; e.hidden = true; document.body.appendChild(e); } return e; }
function openBook(id, at){ // at: {s, f, find} where to open; from: the recipe it was opened from
  const b = bookOf(id); if (!b) { toast('That book isn\'t on your shelf anymore.'); return; }
  go({name:'read', id:id, at:at || null, from:at && at.from || ''});
}
function readRoute(r){
  const e = readerEl();
  if (r.name !== 'read') { if (RD) readerClose(); return; }
  if (RD && RD.id === r.id) return;
  if (RD) readerClose();
  const meta = bookOf(r.id), p = bookPos(r.id) || {s:0, f:0}, at = r.at || p; r.at = null;
  RD = {id:r.id, meta:meta || {t:'Book'}, b:null, s:at.s || 0, f:at.f || 0, find:at.find || '', z:1, bars:true, from:r.from || '', gen:0, moved:false};
  e.hidden = false; document.documentElement.classList.add('locked');
  e.innerHTML = '<div class="rd-main" id="rd-main"><p class="rd-msg" role="status"><span class="spin sm"></span>Opening ' + esc(RD.meta.t) + '…</p></div>' + readerBars(); readerWake();
  readerOpen(RD, meta);
}
async function readerOpen(R, meta){
  try {
    if (!meta) throw new Error('That book isn\'t on your shelf anymore.');
    const f = await bookFile(meta, false, j => { const m = $('#rd-main .rd-msg'); if (RD === R && m) m.innerHTML = '<span class="spin sm"></span><b>Getting ' + esc(j.t) + ' from OneDrive</b><span>' + dlSay(j) + '</span><button class="btn ghost" data-act="back">Cancel</button>'; }); if (RD !== R) return;
    meta = R.meta = bookOf(meta.id) || meta;
    const b = await openEngine(meta.k, f); if (RD !== R) { b.close(); return; }
    R.b = b; R.s = Math.max(0, Math.min(b.n - 1, R.s)); if (typeof b.toc === 'function') b.toc().then(t => { b.toc = t; }); const fresh = !meta.n; putBook(R.id, Object.assign({open:Date.now()}, meta.n ? {} : {n:b.n}));
    readerDraw(); if (fresh && meta.od) bookLearn(R.id, null, b);
  } catch (e) {
    if (RD !== R || isStop(e)) return;
    $('#rd-main').innerHTML = '<div class="rd-msg err"><h2>' + (e.signin ? 'Sign in to OneDrive' : e.other ? 'It\'s in another OneDrive' : e.gone ? 'It\'s not in OneDrive anymore' : e.pick ? 'The file isn\'t on this device' : 'This book didn\'t open') + '</h2><p>' + esc(e.pick ? 'Your place and bookmarks are here, but the book\'s file is on your other device. Add the same file here to read it.' : e.message) + '</p>' + (e.pick ? '<button class="btn primary" data-act="rdpick">Choose the file</button>' : e.signin || e.other ? '<button class="btn primary" data-act="rdod">OneDrive</button>' : '') + '<button class="btn ghost" data-act="back">Back</button></div>'; $('#reader').classList.add('rd-err');
  }
}
function readerClose(){ const R = RD; if (!R) return; if (LIB.dl && LIB.dl.id === R.id && !LIB.dl.keep) LIB.dl.ctl.abort(); readerSave(); RD = null; if (R.wake) { try { R.wake.release(); } catch (e) {} } if (R.b) { try { R.b.close(); } catch (e) {} } LIB.tmp.clear(); const e = readerEl(); e.hidden = true; e.innerHTML = ''; e.className = ''; if ($('#sheet').hidden) document.documentElement.classList.remove('locked'); }
const readerAt = R => R.b ? (R.b.mode === 'pages' ? (R.b.n > 1 ? R.s / (R.b.n - 1) : 1) : (R.s + R.f) / R.b.n) : 0;
function readerSave(){ const R = RD; if (!R || !R.b || !R.moved) return; R.moved = false; const last = R.b.mode === 'pages' ? R.s + (R.spread || 1) >= R.b.n : R.s === R.b.n - 1 && (R.pages || 1) - (R.pg || 0) <= 1; putSettings({['bp:' + R.id]:{s:R.s, f:+R.f.toFixed(4), p:last ? 1 : +readerAt(R).toFixed(4), at:Date.now()}}); }
document.addEventListener('visibilitychange', () => { if (document.hidden) readerSave(); else if (RD) readerWake(); });
async function readerWake(){ try { if (RD && !RD.wake && 'wakeLock' in navigator) { const w = await navigator.wakeLock.request('screen'); if (!RD) { w.release(); return; } RD.wake = w; w.addEventListener('release', () => { if (RD) RD.wake = null; }); } } catch (e) {} }
const marksHere = R => bookMarks(R.id).filter(m => m.s === R.s && (R.b.mode === 'pages' || Math.abs(m.f - R.f) < 0.5 / (R.pages || 1)));
const recipesOf = (id, s) => list().filter(r => r.book && r.book.id === id && (s == null || (s >= r.book.s && s <= (r.book.e == null ? r.book.s : r.book.e))));
function placeLabel(R){ const b = R.b; if (!b) return ''; if (b.mode === 'pages') return 'Page ' + (R.s + 1) + (R.spread === 2 && R.s + 1 < b.n ? '–' + (R.s + 2) : '') + ' of ' + b.n; const c = chapterOf(b, R.s); return (c ? c + ' · ' : '') + pct(readerAt(R)) + '%'; }
function chapterOf(b, s){ const t = (Array.isArray(b.toc) ? b.toc : []).filter(x => x.s <= s); return t.length ? t.reduce((a, x) => x.s >= a.s ? (x.s === a.s ? a : x) : a).t : ''; }
function readerBars(){
  const R = RD, b = R.b, mk = b && marksHere(R).length, rs = b ? recipesOf(R.id, R.s) : [], back = R.from && Store.recipes.get(R.from);
  return '<header class="rd-top"><button class="hbtn" data-act="back" aria-label="Close the book">' + icon('back') + '</button><b class="rd-t">' + esc(R.meta.t) + '</b>'
    + (b ? '<button class="hbtn" data-act="rdsearch" aria-label="Search in this book">' + icon('search') + '</button><button class="hbtn' + (mk ? ' on' : '') + '" data-act="rdmark" aria-pressed="' + !!mk + '" aria-label="' + (mk ? 'Remove the bookmark' : 'Bookmark this place') + '">' + icon('bookmark') + '</button><button class="hbtn" data-act="rdmenu" aria-label="Contents and settings">' + icon('sliders') + '</button>' : '') + '</header>'
    + (b ? '<footer class="rd-bot">' + (back || rs.length ? '<div class="rd-rs">' + (back ? [back] : rs.slice(0, 3)).map(r => '<button class="chip on" data-act="rdrecipe" data-id="' + esc(r.id) + '">' + icon('chef') + 'YumYum version: ' + esc(r.title) + '</button>').join('') + '</div>' : '')
      + '<div class="rd-nav"><button class="hbtn" data-act="rdprev" aria-label="Previous page">' + icon('back') + '</button><div class="rd-pl"><input type="range" id="rd-range" min="0" max="' + (b.mode === 'pages' ? b.n - 1 : 1000) + '" step="1" value="' + (b.mode === 'pages' ? R.s : Math.round(readerAt(R) * 1000)) + '" aria-label="Place in the book" aria-valuetext="' + esc(placeLabel(R)) + '"><small>' + esc(placeLabel(R)) + '</small></div><button class="hbtn" data-act="rdnext" aria-label="Next page">' + icon('back', 'flip') + '</button></div>'
      + '<button class="btn primary wide" data-act="rdconvert">' + icon('chef') + (readerSelection() ? 'Convert the selected text' : 'Convert to YumYum recipe') + '</button></footer>' : '');
}
function readerBarsNow(){ const e = $('#reader'); if (!RD || !e) return; $$('.rd-top,.rd-bot', e).forEach(x => x.remove()); e.insertAdjacentHTML('beforeend', readerBars()); e.classList.toggle('nobars', !RD.bars); const g = $('#rd-range'); if (g) { g.addEventListener('input', () => { const s = $('.rd-pl small'); if (s && RD.b.mode === 'pages') s.textContent = 'Page ' + (+g.value + 1) + ' of ' + RD.b.n; }); g.addEventListener('change', () => { if (RD.b.mode === 'pages') readerGo(+g.value, 0); else { const x = Math.min(0.99999, +g.value / 1000) * RD.b.n; readerGo(Math.floor(x), x % 1); } }); } }
function readerGo(s, f, o){ const R = RD; if (!R || !R.b) return; R.s = Math.max(0, Math.min(R.b.n - 1, s)); R.f = f || 0; R.goid = o && o.id || ''; R.find = o && o.find || ''; R.moved = true; readerDraw(); }
function readerStep(d){
  const R = RD; if (!R || !R.b) return;
  if (R.b.mode === 'pages') { const st = R.spread || 1, s = R.s + d * st; if (s < 0 && R.s === 0 || s >= R.b.n) return; readerGo(Math.max(0, s), 0); return; }
  const g = (R.pg || 0) + d; if (g >= 0 && g < (R.pages || 1)) { R.moved = true; flowTo(R, g); readerBarsNow(); return; }
  if (g < 0 && R.s > 0) readerGo(R.s - 1, 0.9999); else if (g >= 0 && R.s < R.b.n - 1) readerGo(R.s + 1, 0);
}
async function readerDraw(){
  const R = RD, gen = ++R.gen, m = $('#rd-main');
  try { if (R.b.mode === 'pages') await drawPages(R, gen, m); else await drawFlow(R, gen, m); if (RD === R && gen === R.gen) readerBarsNow(); }
  catch (e) { if (RD === R && gen === R.gen) { m.innerHTML = '<div class="rd-msg err"><h2>This page didn\'t open</h2><p>' + esc((e && e.message) || '') + '</p></div>'; readerBarsNow(); } }
}
async function drawPages(R, gen, m){
  const b = R.b, W = m.clientWidth, H = m.clientHeight, two = readerPrefs().two; let a = await b.size(R.s);
  // side by side when the screen is wide enough for two readable pages (the cover stands alone)
  const can = b.n > 1 && W > H * 1.05 && a.w <= a.h && (two === 'on' || (two === 'auto' && W >= 900));
  if (can && R.s > 0 && R.s % 2 === 0) { R.s--; a = await b.size(R.s); }
  R.spread = can && R.s > 0 ? 2 : 1; const n = R.spread === 2 && R.s + 1 < b.n ? 2 : 1, c = n === 2 ? await b.size(R.s + 1) : null;
  const fit = Math.min(W / (a.w + (c ? c.w * a.h / c.h : 0)), H / a.h), sc = fit * R.z; R.fit = fit;
  const els = [await b.draw(R.s, sc)]; if (c) els.push(await b.draw(R.s + 1, sc * a.h / c.h));
  if (RD !== R || gen !== R.gen) return;
  const old = $('.rd-scroll', m), keep = old && R.zc; const box = document.createElement('div'); box.className = 'rd-scroll' + (R.z > 1 ? ' zoomed' : '');
  const sp = document.createElement('div'); sp.className = 'rd-spread'; if (b.rtl) els.reverse(); els.forEach((x, i) => { const h = document.createElement('div'), o = i ? c : a, k = i ? sc * a.h / c.h : sc; h.className = 'rd-page'; h.style.cssText = 'width:' + o.w * k + 'px;height:' + o.h * k + 'px'; h.appendChild(x); sp.appendChild(h); }); box.appendChild(sp); m.replaceChildren(box);
  if (keep) { box.scrollLeft = R.zc.x * box.scrollWidth - R.zc.px; box.scrollTop = R.zc.y * box.scrollHeight - R.zc.py; } R.zc = null;
  gestures(box, box); if (R.find) { const l = $$('.textLayer span', box).find(x => x.textContent.toLowerCase().indexOf(R.find.toLowerCase().slice(0, 24)) >= 0); if (l) l.classList.add('hit'); R.find = ''; }
  b.size(Math.min(b.n - 1, R.s + n)).catch(() => {});
}
function flowCSS(R, W, H){
  const p = readerPrefs(), two = W >= 900 && W > H && p.two !== 'off' ? 2 : 1, m = Math.max(18, Math.min(56, Math.round(W * 0.05))), t = {light:['#fff', '#1c1815', '#8a3a12'], sepia:['#f5ead6', '#3b2c1c', '#8a3a12'], dark:['#0f0c0a', '#eadccb', '#ff9a72']}[p.theme]; R.two = two;
  return 'html{font-size:' + p.size + '%!important;height:' + H + 'px;overflow:hidden!important;-webkit-text-size-adjust:none;overscroll-behavior:none' + (t ? ';background:' + t[0] + '!important' : ';background:#fff') + '}'
    + 'body{box-sizing:border-box!important;margin:0!important;max-width:none!important;width:' + W + 'px!important;height:' + H + 'px!important;padding:' + Math.round(m * 0.8) + 'px ' + m + 'px!important;column-width:' + (W / two - 2 * m) + 'px!important;column-gap:' + 2 * m + 'px!important;column-fill:auto!important;overflow:visible!important;overflow-wrap:break-word;line-height:1.5' + (p.size !== 100 ? ';font-size:1rem' : '') + '}'
    + 'img,svg{max-width:100%!important;max-height:' + (H - 2 * m) + 'px!important;object-fit:contain;break-inside:avoid}img{height:auto}table{max-width:100%}pre{white-space:pre-wrap}h1,h2,h3,h4{break-after:avoid}a{color:inherit}a[data-bk]{text-decoration:underline;cursor:pointer}::highlight(yy){background:#ffd54a;color:#000}'
    + (t ? 'body,body *{color:' + t[1] + '!important;background-color:transparent!important;border-color:currentColor}a[data-bk]{color:' + t[2] + '!important}' : '');
}
async function drawFlow(R, gen, m){
  const p = await R.b.page(R.s); if (RD !== R || gen !== R.gen) return;
  const W = m.clientWidth, H = m.clientHeight, f = safeFrame(); f.className = 'rd-flow'; f.style.cssText = 'width:' + W + 'px;height:' + H + 'px;visibility:hidden';
  const done = new Promise(r => { f.onload = r; }); f.srcdoc = frameDoc(p, flowCSS(R, W, H)); $$('.rd-flow', m).forEach(x => { x.dataset.old = '1'; }); m.appendChild(f); await done; stayPut(f);
  const d = f.contentDocument; try { await Promise.race([Promise.all([d.fonts.ready].concat(Array.from(d.images).map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })))), new Promise(r => setTimeout(r, 2500))]); } catch (e) {}
  if (RD !== R || gen !== R.gen) { f.remove(); return; }
  Array.from(m.children).forEach(x => { if (x !== f) x.remove(); });
  R.frame = f; R.W = W; R.pages = Math.max(1, Math.round((d.documentElement.scrollWidth + 2) / W + 0.2));
  let g = Math.min(R.pages - 1, Math.floor(R.f * R.pages + 1e-6)), el = null;
  if (R.goid) { try { el = d.getElementById(R.goid) || d.getElementsByName(R.goid)[0]; } catch (e) {} if (el) g = pageOfRect(R, d, el.getBoundingClientRect()); R.goid = ''; }
  if (R.find) { const r = findRange(d, R.find); if (r) { g = pageOfRect(R, d, r.getBoundingClientRect()); try { const w = f.contentWindow; w.CSS.highlights.set('yy', new w.Highlight(r)); } catch (e) {} } R.find = ''; }
  flowTo(R, g); f.style.visibility = ''; gestures(d, f);
  d.addEventListener('selectionchange', () => { clearTimeout(R.selT); R.selT = setTimeout(() => { if (RD === R) { const on = !!readerSelection(); if (on !== R.sel) { R.sel = on; if (on) R.bars = true; readerBarsNow(); } } }, 250); });
}
const pageOfRect = (R, d, r) => Math.max(0, Math.min(R.pages - 1, Math.floor((r.left + d.documentElement.scrollLeft + 2) / R.W)));
function flowTo(R, g){ R.pg = Math.max(0, Math.min(R.pages - 1, g)); R.f = R.pg / R.pages; const d = R.frame && R.frame.contentDocument; if (d) d.documentElement.scrollLeft = R.pg * R.W; }
function findRange(d, q){
  const w = d.createTreeWalker(d.body, 4), nodes = []; let s = '', n; while ((n = w.nextNode())) { nodes.push([s.length, n]); s += n.nodeValue; }
  const re = new RegExp(q.trim().split(/\s+/).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+'), 'i'), m = re.exec(s); if (!m) return null;
  const at = i => { let k = nodes.length - 1; while (k > 0 && nodes[k][0] > i) k--; return [nodes[k][1], Math.min(nodes[k][1].nodeValue.length, i - nodes[k][0])]; }, a = at(m.index), b = at(m.index + m[0].length - 1), r = d.createRange(); r.setStart(a[0], a[1]); r.setEnd(b[0], Math.min(b[0].nodeValue.length, b[1] + 1)); return r;
}
function readerSelection(){ const R = RD; if (!R || !R.b) return ''; try { const s = R.frame && R.b.mode === 'flow' ? R.frame.contentDocument.getSelection() : getSelection(); if (!s || s.isCollapsed) return ''; if (R.b.mode === 'pages' && !(s.anchorNode && $('#rd-main').contains(s.anchorNode))) return ''; return String(s).trim().length > 2 ? s : ''; } catch (e) { return ''; } }
// tap the sides to turn, the middle to hide the bars; swipe to turn; pinch or double-tap to zoom a page
function gestures(on, el){
  const R = RD; let t0 = null, pin = null, lastTap = 0, tapT = 0;
  const wide = () => $('#rd-main').clientWidth, dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
  on.addEventListener('touchstart', e => { if (e.touches.length === 2 && R.b.mode === 'pages') { pin = {d:dist(e.touches), z:R.z, x:(e.touches[0].clientX + e.touches[1].clientX) / 2, y:(e.touches[0].clientY + e.touches[1].clientY) / 2}; t0 = null; } else if (e.touches.length === 1) t0 = {x:e.touches[0].clientX, y:e.touches[0].clientY, at:Date.now()}; }, {passive:true});
  on.addEventListener('touchmove', e => { if (pin && e.touches.length === 2) { e.preventDefault(); pin.k = Math.max(1, Math.min(6, pin.z * dist(e.touches) / pin.d)) / pin.z; const s = $('.rd-spread', el); if (s) { const b = el.getBoundingClientRect(); s.style.transformOrigin = (pin.x - b.left + el.scrollLeft) + 'px ' + (pin.y - b.top + el.scrollTop) + 'px'; s.style.transform = 'scale(' + pin.k + ')'; } } }, {passive:false});
  on.addEventListener('touchend', e => {
    if (pin) { if (e.touches.length === 0) { const k = pin.k || 1, z = Math.max(1, Math.min(6, pin.z * k)); if (Math.abs(z - R.z) > 0.03) zoomTo(z, pin.x, pin.y); else { const s = $('.rd-spread', el); if (s) s.style.transform = ''; } pin = null; t0 = null; } return; }
    if (!t0 || !e.changedTouches.length) return; const c = e.changedTouches[0], dx = c.clientX - t0.x, dy = c.clientY - t0.y, q = Date.now() - t0.at; t0 = null;
    if (R.z <= 1.01 && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.6 && q < 900 && !readerSelection()) { R.swiped = Date.now(); readerStep((dx < 0 ? 1 : -1) * (R.b.rtl ? -1 : 1)); }
  }, {passive:true});
  on.addEventListener('click', e => {
    e.preventDefault(); if (RD !== R || Date.now() - (R.swiped || 0) < 350) return; const a = e.target.closest && e.target.closest('a[data-bk]');
    if (a) { let t = null; try { t = JSON.parse(a.getAttribute('data-bk')); } catch (x) {} if (t && t.ext) leaveTo(t.ext); else if (t) readerGo(t.s, 0, {id:t.id}); return; }
    if (readerSelection()) return;
    const x = e.clientX + (el.tagName === 'IFRAME' ? 0 : -$('#rd-main').getBoundingClientRect().left), w = wide(), y = e.clientY, two = Date.now() - lastTap < 300; lastTap = Date.now();
    clearTimeout(tapT); if (two && R.b.mode === 'pages') { zoomTo(R.z > 1.01 ? 1 : 2.4, e.clientX, y); lastTap = 0; return; }
    const act = () => { if (RD !== R) return; if (R.z <= 1.01 && x < w * 0.22) readerStep(R.b.rtl ? 1 : -1); else if (R.z <= 1.01 && x > w * 0.78) readerStep(R.b.rtl ? -1 : 1); else { R.bars = !R.bars; readerBarsNow(); } };
    if (R.b.mode === 'pages') tapT = setTimeout(act, 300); else act();
  });
  on.addEventListener('keydown', readerKey); on.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('a,img')) e.preventDefault(); });
}
function zoomTo(z, px, py){ const R = RD, el = $('.rd-scroll'); if (!R || !el) return; const b = el.getBoundingClientRect(); px = (px == null ? b.width / 2 : px - b.left); py = (py == null ? b.height / 2 : py - b.top); R.zc = {x:(el.scrollLeft + px) / el.scrollWidth, y:(el.scrollTop + py) / el.scrollHeight, px:px, py:py}; R.z = Math.max(1, Math.min(6, z)); readerDraw(); }
function readerKey(e){ if (!RD || !$('#sheet').hidden || /^(?:INPUT|TEXTAREA)$/.test((e.target || {}).tagName || '')) return; if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') { e.preventDefault(); readerStep(RD.b && RD.b.rtl ? -1 : 1); } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); readerStep(RD.b && RD.b.rtl ? 1 : -1); } else if (e.key === 'Escape') { e.preventDefault(); back(); } }
document.addEventListener('keydown', readerKey);
let rdRz = 0; window.addEventListener('resize', () => { if (!RD || !RD.b) return; const z = ROOM.w + 'x' + ROOM.h; if (ROOM.kb || z === RD.size) return; RD.size = z; clearTimeout(rdRz); rdRz = setTimeout(() => { if (RD && RD.b) { readerDraw(); if (CV && CV.how === 'part') partDraw().catch(() => {}); } }, 200); });
async function leaveTo(u){ let h = ''; try { h = new URL(u).hostname; } catch (e) { return; } if (await confirmBox({title:'Open a web page?', msg:'This link in the book goes to ' + h + '.', ok:'Open it', danger:false})) window.open(u, '_blank', 'noopener,noreferrer'); }

/* contents, bookmarks, look, search */
function readerMenu(tab){
  const R = RD, b = R.b, p = readerPrefs(), t = tab || 'toc', toc = Array.isArray(b.toc) ? b.toc : [], mk = bookMarks(R.id), here = chapterOf(b, R.s);
  const seg = '<div class="seg2" role="tablist">' + [['toc', 'Contents'], ['marks', 'Bookmarks'], ['look', 'Look']].map(x => '<button role="tab" aria-selected="' + (t === x[0]) + '"' + (t === x[0] ? ' class="on"' : '') + ' data-act="rdtab" data-k="' + x[0] + '">' + x[1] + '</button>').join('') + '</div>';
  const chip = (k, v, l) => '<button class="chip' + (p[k] === v ? ' on' : '') + '" data-act="rdlook" data-k="' + k + '" data-v="' + v + '" aria-pressed="' + (p[k] === v) + '">' + l + '</button>';
  const body = t === 'toc' ? (toc.length ? '<div class="rdl">' + toc.map(x => '<button data-act="rdgo" data-s="' + x.s + '" data-id="' + esc(x.id || '') + '" style="padding-left:' + (4 + Math.min(4, x.d || 0) * 18) + 'px"' + (x.t === here ? ' class="on" aria-current="true"' : '') + '><span>' + esc(x.t) + '</span>' + (b.mode === 'pages' ? '<small>' + (x.s + 1) + '</small>' : '') + '</button>').join('') + '</div>' : '<p class="hint">This book doesn\'t have a table of contents. Use the slider at the bottom or search.</p>')
    : t === 'marks' ? (mk.length ? '<div class="rdl">' + mk.map(m => '<div class="rdm"><button data-act="rdgo" data-s="' + m.s + '" data-f="' + m.f + '"><span>' + esc(m.l) + '</span></button><button class="iconbtn" data-act="rdunmark" data-id="' + esc(m.id) + '" aria-label="Remove bookmark ' + esc(m.l) + '">' + icon('x') + '</button></div>').join('') + '</div>' : '<p class="hint">No bookmarks yet. Tap the bookmark at the top of a page to keep it here.</p>')
    : (b.mode === 'flow' ? '<p class="gsub">Text size</p><div class="rdsz"><button class="btn ghost" data-act="rdsize" data-d="-10" aria-label="Smaller text">A−</button><b>' + p.size + '%</b><button class="btn ghost" data-act="rdsize" data-d="10" aria-label="Bigger text">A+</button></div><p class="gsub">Colors</p><div class="wrapchips">' + chip('theme', 'original', 'As the book') + chip('theme', 'light', 'Light') + chip('theme', 'sepia', 'Sepia') + chip('theme', 'dark', 'Dark') + '</div>' : '<p class="gsub">Zoom</p><div class="rdsz"><button class="btn ghost" data-act="rdzoom" data-d="-1" aria-label="Zoom out">−</button><b>' + Math.round(R.z * 100) + '%</b><button class="btn ghost" data-act="rdzoom" data-d="1" aria-label="Zoom in">+</button></div>')
      + '<p class="gsub">Two pages side by side</p><div class="wrapchips">' + chip('two', 'auto', 'When there\'s room') + chip('two', 'off', 'One page') + (b.mode === 'pages' ? chip('two', 'on', 'Always sideways') : '') + '</div><p class="hint">The screen stays on while a book is open.</p>';
  return sheetHead(R.meta.t) + '<div class="sh-body">' + seg + '<div class="rdtabp">' + body + '</div></div>';
}
function readerRedraw(tab){ const s = $('#sheet .sheet'); if (s) s.innerHTML = readerMenu(tab); }
// a page's words without its running header and page number, which only the pages around it can tell apart from the recipe
async function pageWords(R, s){
  if (!R.b.pdf) return sectionText(R, s); const C = R.pt || (R.pt = new Map()), get = async i => { if (i < 0 || i >= R.b.n) return ''; if (!C.has(i)) { if (C.size > 60) C.clear(); C.set(i, await R.b.text(i)); } return C.get(i); };
  const t = await get(s), near = []; for (const d of [-2, -1, 1, 2]) { let x = ''; try { x = await get(s + d); } catch (e) {} if (x) near.push({d:d, t:x}); }
  const f = YBook.furniture(t, near); if (f.off.length) { // what was set aside, with where it is on the page, is kept to be shown with the recipe
    let it = []; try { it = await R.b.items(s); } catch (e) {} (R.off || (R.off = new Map())).set(s, f.off.map(o => { const w = o.t.split(' ').pop(), k = it.filter(i => i.s.indexOf(w) >= 0).sort((a, b) => Math.abs(a.s.length - o.t.length) - Math.abs(b.s.length - o.t.length))[0] || {}; return {p:s, t:o.t, why:o.why, line:o.line, by:o.by, x:Math.round(k.x || 0), y:Math.round(k.y || 0)}; })); }
  return f.t;
}
const offOf = c => { const o = []; if (c.R.off && c.how !== 'sel' && c.how !== 'part' && !c.ocr) for (let i = c.s; i <= c.e; i++) o.push.apply(o, c.R.off.get(i) || []); return o; };
async function sectionText(R, s){ if (R.b.mode === 'pages') return R.b.text(s); const p = await R.b.page(s), b = document.implementation.createHTMLDocument('').body; b.innerHTML = p.html; return blockText(b); }
async function readerSearch(q){
  const R = RD, box = $('#rdq-r'), my = (R.sq = (R.sq || 0) + 1), out = [], lc = q.toLowerCase(); if (!box) return;
  let words = 0;
  for (let i = 0; i < R.b.n && out.length < 100; i++) {
    let t = ''; try { t = (await sectionText(R, i)).replace(/^# /gm, '').replace(/\s+/g, ' '); } catch (e) {} if (RD !== R || my !== R.sq || !box.isConnected) return; words += t.length;
    const lt = t.toLowerCase(); let k = -1, n = 0; while ((k = lt.indexOf(lc, k + 1)) >= 0 && n++ < 5 && out.length < 100) out.push({s:i, a:t.slice(Math.max(0, k - 40), k), m:t.slice(k, k + q.length), z:t.slice(k + q.length, k + q.length + 60)});
    if (i % 8 === 7 || i === R.b.n - 1) { box.innerHTML = rdHits(R, out, q) + (i < R.b.n - 1 ? '<p class="readst"><span class="spin sm"></span>Searched ' + pct((i + 1) / R.b.n) + '%</p>' : out.length ? '' : '<div class="empty small"><h3>Nothing found</h3><p>' + (words < R.b.n * 5 ? 'This book\'s pages are pictures, so there are no words to search.' : 'Try another word.') + '</p></div>'); await sleep(0); }
  }
}
const rdHits = (R, l, q) => '<div class="rdl">' + l.map(x => '<button data-act="rdgo" data-s="' + x.s + '" data-find="' + esc(q) + '"><span>' + esc(x.a) + '<mark>' + esc(x.m) + '</mark>' + esc(x.z) + '</span><small>' + esc(R.b.mode === 'pages' ? 'p. ' + (x.s + 1) : chapterOf(R.b, x.s).slice(0, 24)) + '</small></button>').join('') + '</div>';

/* ---------- Convert to YumYum recipe ---------- */
// Reads the words on the pages picked, on this phone. It only uses words that are in the book; anything missing is left
// empty and said, and the form opens for checking before anything is saved. A scanned page can be read on this phone too
// (tesseract, no internet needed after the first time), or, only when tapped, by Gemini: that page's picture alone is sent.
let CV = null; // {R, id, s, e, text, sel, ocr, found, busy, err}
function convertSheet(){
  const R = RD, sel = readerSelection(), txt = sel ? selText(sel) : ''; if (!R || !R.b) return;
  const pages = R.b.mode === 'pages', two = pages && R.spread === 2 && R.s + 1 < R.b.n ? 1 : 0;
  CV = {R:R, id:R.id, s:R.s, e:R.s + two, sel:txt, how:txt ? 'sel' : 'here', found:null, busy:false, ocr:false};
  openSheet(convertHTML(), {label:'Convert to YumYum recipe', onClose:() => { if (CV) CV.dead = true; CV = null; }}); convertRead();
}
function selText(s){ try { const b = document.implementation.createHTMLDocument('').body; for (let i = 0; i < s.rangeCount; i++) b.appendChild(b.ownerDocument.importNode(s.getRangeAt(i).cloneContents(), true)); return RD.b.mode === 'pages' ? String(s) : blockText(b); } catch (e) { return String(s); } }
function convertHTML(){
  const c = CV, b = c.R.b, pages = b.mode === 'pages', ch = (k, l) => '<button class="chip' + (c.how === k ? ' on' : '') + '" data-act="cvhow" data-k="' + k + '" aria-pressed="' + (c.how === k) + '">' + l + '</button>';
  let h = sheetHead('Convert to YumYum recipe') + '<div class="sh-body"><div class="wrapchips">' + (c.sel ? ch('sel', 'Selected text') : '') + ch('here', pages ? (c.how === 'here' && c.e > c.s ? 'These pages' : 'This page') : 'This chapter') + ch('range', pages ? 'More pages' : 'More chapters') + (b.pdf ? ch('part', 'Part of this page') : '') + '</div>';
  if (c.how === 'part') h += partHTML(c);
  if (c.how === 'range') { const name = i => pages ? 'Page ' + (i + 1) : (i + 1) + '. ' + (chapterOf(b, i) || 'Part').slice(0, 40), from = Math.max(0, c.R.s - 15), to = Math.min(b.n, c.R.s + 16), sel = (id, v) => '<select class="inp" id="' + id + '">' + Array.from({length:to - from}, (x, i) => from + i).map(i => '<option value="' + i + '"' + (i === v ? ' selected' : '') + '>' + esc(name(i)) + '</option>').join('') + '</select>'; h += '<div class="two"><div class="field"><label class="lbl" for="cv-a">From</label>' + sel('cv-a', c.s) + '</div><div class="field"><label class="lbl" for="cv-b">To</label>' + sel('cv-b', c.e) + '</div></div>'; }
  if (c.busy) h += '<p class="readst" role="status"><span class="spin sm"></span>' + esc(c.busy) + '</p>';
  else if (c.found && c.found.length) h += (c.more ? '<p class="hint">' + esc(c.more) + '</p>' : '') + '<p class="gsub">' + (c.found.length === 1 ? 'Found one recipe' : 'Found ' + c.found.length + ' recipes. Pick one') + '</p>' + c.found.map((r, i) => '<button class="uwopen" data-act="cvuse" data-i="' + i + '">' + icon('chef') + '<span><b>' + esc(r.title || 'Recipe with no name found') + '</b><small>' + plural(countItems(r.ingredients), 'ingredient') + ' · ' + plural(countItems(r.steps), 'step') + (r.flags.length ? ' · ' + plural(r.flags.length, 'thing') + ' to check' : '') + '</small></span>' + icon('back', 'flip') + '</button>').join('') + '<p class="hint">Read on this device. You check it before it\'s saved.</p>' + maybeHTML(c)
    + (c.found.parts || c.split ? '<button class="btn ghost wide" data-act="cvsplit">' + (c.split ? 'Keep the parts together (like a cake and its glaze)' : 'These are separate recipes, split them') + '</button>' : '')
    + (c.found.outside && c.found.outside.length ? '<details class="cvout"><summary>' + plural(c.found.outside.length, 'line') + ' on the page ' + (c.found.outside.length === 1 ? 'isn\'t' : 'aren\'t') + ' part of a recipe</summary><pre>' + esc(c.found.outside.join('\n')) + '</pre></details>' : '') + offHTML(offOf(c));
  else if (c.found && !(c.how === 'part' && !(c.boxes || []).length)) h += '<div class="empty small"><h3>' + (c.noText ? (pages ? 'No words on ' + (c.e > c.s ? 'these pages' : 'this page') : 'Only a picture here') : 'No recipe found here') + '</h3><p>' + esc(c.err || (c.noText ? (pages ? 'It\'s a picture of a page. YumYum can read the picture.' : 'This part of the book has no words, like a cover. Close this, turn to a page with a recipe, and tap Convert again. If the recipe itself is a picture, take a screenshot and use Fill in from a screenshot.') : 'YumYum looks for a list of ingredients with amounts. Try more pages, or select just the recipe\'s text.')) + '</p></div>' + maybeHTML(c);
  if (!c.busy && c.found && pages && c.how !== 'sel' && c.how !== 'part' && (c.noText || !c.found.length)) h += '<button class="btn primary wide" data-act="cvocr">Read the picture on this device</button><p class="hint">English only for now. The first time downloads about 7 MB. Nothing is sent anywhere.</p>'
    + (canRead() && c.e - c.s < 4 ? '<button class="btn ghost wide" data-act="cvgem">Ask Gemini to read ' + (c.e > c.s ? 'these pages' : 'this page') + '</button><p class="hint">Sends ' + (c.e > c.s ? 'only these ' + (c.e - c.s + 1) + ' pages\' pictures' : 'only this page\'s picture') + ' to Google, never the book. On the free plan Google may use it to improve its products.</p>' : '');
  return h + '</div>';
}
function convertNow(){ const s = $('#sheet .sheet'); if (!s || !CV) return; s.innerHTML = convertHTML(); if (CV.how === 'part') partDraw().catch(() => {}); const a = $('#cv-a'), b = $('#cv-b'); if (a) { const f = () => { let x = +a.value, y = +b.value; if (y < x) { if (CV.s !== x) y = x; else x = y; } CV.s = x; CV.e = Math.min(y, x + 11); convertRead(); }; a.addEventListener('change', f); b.addEventListener('change', f); } }
// a page before or after that might belong to this recipe. It's only added when the person says so
const maybeHTML = c => (c.maybe || []).map(m => '<div class="cvmaybe"><p>' + (m.side === 'after' ? 'Page ' + (m.page + 1) + ' starts with \u201c' + esc(m.line.replace(/[.!]$/, '')) + '\u201d. If that\'s part of this recipe, add the page.' : 'The recipe on page ' + (m.page + 1) + ', \u201c' + esc(m.line) + '\u201d, may go on here.') + '</p><button class="btn ghost" data-act="cvadd" data-p="' + m.page + '">Add page ' + (m.page + 1) + '</button></div>').join('');
// what was set aside as the page's own header or number, so nothing goes missing without a word
const offHTML = l => l.length ? '<details class="cvout cvoff"><summary>Set aside: ' + (l.length === 1 ? 'a page header or number' : l.length + ' page headers or numbers') + '</summary><pre>' + esc(l.map(x => 'Page ' + (x.p + 1) + ': ' + x.t).join('\n')) + '</pre></details>' : '';
/* Part of this page: the person draws a box around the recipe, or one around the ingredients and another around the directions.
   Only the words inside the boxes are read, in the order the boxes were drawn, so the page's own layout can't mix them up. */
function partHTML(c){ const n = (c.boxes || []).length, p = c.pp == null ? c.R.s : c.pp; return '<p class="hint" id="cvph">Drag a box around the recipe. If the directions are somewhere else, draw a second box around them. They\'re read in the order you draw them.</p><div class="cvpn"><button class="iconbtn" data-act="cvpp" data-d="-1" aria-label="Page before"' + (p <= 0 ? ' disabled' : '') + '>' + icon('back') + '</button><b>Page ' + (p + 1) + '</b><button class="iconbtn" data-act="cvpp" data-d="1" aria-label="Page after"' + (p >= c.R.b.n - 1 ? ' disabled' : '') + '>' + icon('back', 'flip') + '</button>' + (n ? '<button class="btn ghost" data-act="cvunbox">Remove box ' + n + '</button>' : '') + '</div><div class="cvpic" id="cvpic" aria-describedby="cvph"></div>'; }
async function partDraw(){
  const c = CV, e = $('#cvpic'); if (!c || !e || c.how !== 'part') return; const p = c.pp == null ? c.R.s : c.pp, z = await c.R.b.size(p), H = Math.max(260, Math.round(innerHeight * 0.52)), W = Math.min(e.clientWidth || 320, H * z.w / z.h);
  if (!c.pcv || c.pcv.p !== p) { const cv = await c.R.b.canvas(p, W * Math.min(2, window.devicePixelRatio || 1) / z.w); c.pcv = {p:p, cv:cv}; } if (CV !== c || !e.isConnected || (c.pp == null ? c.R.s : c.pp) !== p) return;
  const k = W / z.w, w = document.createElement('div'); w.className = 'cvpg'; w.style.cssText = 'width:' + W + 'px;height:' + z.h * k + 'px'; c.pcv.cv.style.cssText = 'width:100%;height:100%;display:block'; w.appendChild(c.pcv.cv);
  const put = (b, n) => { const d = document.createElement('div'); d.className = 'cvbox'; d.style.cssText = 'left:' + b.x * k + 'px;top:' + b.y * k + 'px;width:' + b.w * k + 'px;height:' + b.h * k + 'px'; d.innerHTML = '<span>' + n + '</span>'; w.appendChild(d); return d; };
  (c.boxes || []).forEach((b, i) => { if (b.p === p) put(b, i + 1); }); e.replaceChildren(w); let t0 = null, el = null;
  const at = ev => { const r = w.getBoundingClientRect(); return {x:Math.max(0, Math.min(z.w, (ev.clientX - r.left) / k)), y:Math.max(0, Math.min(z.h, (ev.clientY - r.top) / k))}; }, box = (a, b) => ({p:p, x:Math.min(a.x, b.x), y:Math.min(a.y, b.y), w:Math.abs(a.x - b.x), h:Math.abs(a.y - b.y)});
  w.addEventListener('pointerdown', ev => { ev.preventDefault(); if (ev.isPrimary === false) { t0 = null; if (el) el.remove(); el = null; return; } // a second finger isn't a box
    t0 = at(ev); try { w.setPointerCapture(ev.pointerId); } catch (x) {} });
  w.addEventListener('pointermove', ev => { if (!t0 || ev.isPrimary === false) return; if (el) el.remove(); el = put(box(t0, at(ev)), (c.boxes || []).length + 1); });
  const up = ev => { if (!t0) return; const b = box(t0, at(ev)); t0 = null; if (el) el.remove(); el = null; if (ev.type === 'pointercancel' || b.w * k < 24 || b.h * k < 14) return; (c.boxes || (c.boxes = [])).push(b); convertRead(); }; w.addEventListener('pointerup', up); w.addEventListener('pointercancel', up);
}
// boxes may overlap: a word inside two of them is read once, with the first one drawn (YBook.inBoxes)
const partText = async c => (await YBook.inBoxes(c.boxes, p => c.R.b.items(p))).t;
async function convertRead(){
  const c = CV, my = (c.gen = (c.gen || 0) + 1), live = () => CV === c && c.gen === my; if (c.how === 'part' && !(c.boxes || []).length) c.found = null; c.busy = c.how === 'part' && !(c.boxes || []).length ? '' : 'Reading…'; c.err = ''; c.ocr = false; c.maybe = []; convertNow();
  try {
    let t = ''; if (c.how === 'sel') t = c.sel; else if (c.how === 'part') { t = await partText(c); if (!live()) return; if (!(c.boxes || []).length) return; c.s = Math.min.apply(null, c.boxes.map(b => b.p)); c.e = Math.max.apply(null, c.boxes.map(b => b.p)); } else for (let i = c.s; i <= c.e; i++) { t += (t ? '\f' : '') + await pageWords(c.R, i); if (!live()) return; }
    const o = {split:c.split, flow:c.R.b.mode === 'flow'}; c.more = '';
    if (c.how === 'here' && c.R.b.pdf) { // a recipe that starts on the page before, or ends on the next
      const s = c.R.s, e = s + (c.R.spread === 2 && s + 1 < c.R.b.n ? 1 : 0), w = await YBook.whole(async i => { if (i < 0 || i >= c.R.b.n) return ''; try { return await pageWords(c.R, i); } catch (x) { if (i >= s && i <= e) throw x; return ''; } }, s, e, o); if (!live()) return;
      c.s = w.from; c.e = w.to; c.text = w.text; c.noText = w.text.replace(/\s/g, '').length < 25; c.found = w.found; c.maybe = w.maybe || []; c.auto = w.joined || []; if (w.from < s || w.to > e) c.more = 'This recipe runs over, so YumYum read pages ' + (w.from + 1) + ' to ' + (w.to + 1) + '. Check that they\'re all this recipe.';
    } else { c.text = t; c.noText = t.replace(/\s/g, '').length < 25; c.found = YBook.recipes(t, o);
      // pages YumYum had added by itself stay marked when the person adds one more next to them
      const auto = c.how === 'range' ? (c.auto || []).filter(p => p >= c.s && p <= c.e) : []; if (auto.length && c.found.length) { const f = auto.filter(p => p < c.R.s), a = auto.filter(p => p > c.R.s); if (c.found.length === 1) YBook.joinedFlag(c.found[0], auto); else { YBook.joinedFlag(c.found[0], f); YBook.joinedFlag(c.found[c.found.length - 1], a); } } }
  } catch (e) { if (!live()) return; c.found = []; c.err = c.R.b.pdf && !(e instanceof TypeError) ? 'The file is damaged on this page, so its words can\'t be read. Another copy of the book may work.' : (e && e.message) || 'That didn\'t work.'; }
  if (live()) { c.busy = ''; convertNow(); }
}
async function pageCanvas(b, i, wide){ const z = await b.size(i); if (b.canvas) return b.canvas(i, Math.min(5, wide / z.w)); if (!b.bitmap) return null; const m = await createImageBitmap(await b.bitmap(i)), s = Math.min(3, wide / m.width), c = document.createElement('canvas'); c.width = Math.round(m.width * s); c.height = Math.round(m.height * s); c.getContext('2d').drawImage(m, 0, 0, c.width, c.height); return c; }
let OCRW = null;
async function convertOcr(){
  const c = CV; if (!c) return; const my = (c.gen = (c.gen || 0) + 1), live = () => CV === c && c.gen === my; c.busy = 'Getting the reader ready…'; convertNow();
  try {
    if (!OCRW) { const T = await vscript('ocr/tesseract.min.js', 'Tesseract'); OCRW = T.createWorker('eng', 1, {workerPath:vurl('ocr/worker.min.js'), corePath:vurl('ocr/tesseract-core-simd-lstm.wasm.js'), langPath:vurl('ocr').replace(/\/$/, ''), gzip:true, workerBlobURL:false, cacheMethod:'none'}).catch(e => { OCRW = null; throw new Error('The page reader didn\'t load. Connect to the internet once and try again.'); }); }
    const w = await OCRW; let t = '';
    for (let i = c.s; i <= c.e; i++) { if (!live()) return; c.busy = 'Reading page ' + (i + 1) + '… this can take a minute'; convertNow(); const cv = await pageCanvas(c.R.b, i, 1900); if (!cv) throw new Error('These pages can\'t be read as pictures.'); const r = await w.recognize(cv, {}, {text:true, blocks:true}), H = [];
      ((r.data && r.data.blocks) || []).forEach(b => b.paragraphs.forEach(p => p.lines.forEach(l => { const x = l.bbox; if (l.text.trim()) H.push({s:l.text.replace(/\n/g, ' '), x:x.x0, y:x.y1, w:x.x1 - x.x0, h:Math.max(8, x.y1 - x.y0)}); })));
      t += (t ? '\f' : '') + (H.length ? YBook.pageText(H) : r.data.text || ''); }
    if (!live()) return; c.text = t; c.ocr = true; c.noText = t.replace(/\s/g, '').length < 25; c.found = YBook.recipes(t, {ocr:true, split:c.split}); c.err = c.found.length ? '' : 'YumYum read the page but couldn\'t find a recipe in it.';
  } catch (e) { if (!live()) return; c.found = []; c.err = (e && e.message) || 'That didn\'t work.'; }
  c.busy = ''; convertNow();
}
// where a recipe is, in words that help find it again: its chapter, or how far in it is when the book's own contents only say "Start"
const bookPlace = (b, s) => { const t = chapterOf(b, s), own = (Array.isArray(b.toc) ? b.toc : []).some(x => x.s === s && x.t === t); return t && (own || b.toc.length > 3) && !/^(?:start|begin(?:ning)?|cover|title(?: page)?|copyright|(?:table of )?contents|start reading|front matter|unknown|untitled)$/i.test(t.trim()) ? t : 'about ' + Math.max(1, Math.round((s + 0.5) / b.n * 100)) + '% into the book'; };
const bookRef = (c, r) => { const b = c.R.b, m = bookOf(c.id) || c.R.meta, pages = b.mode === 'pages', x = {id:c.id, t:m.t, a:m.a || '', fn:m.fn || '', s:c.s, e:c.e}; if (pages) x.l = c.e > c.s ? 'pages ' + (c.s + 1) + '–' + (c.e + 1) : 'page ' + (c.s + 1); else { x.l = bookPlace(b, c.s).slice(0, 120); x.f = +c.R.f.toFixed(4); if (r && r.title) x.q = r.title.slice(0, 80); } return x; };
async function convertUse(i){
  const c = CV, r = c && c.found && c.found[i]; if (!r) return;
  // narrow the place to the page the recipe starts on, and find its picture when it's the only recipe there
  let ref = bookRef(c, r), photo = null; const b = c.R.b, one = c.found.length === 1;
  try {
    if (b.mode === 'pages' && c.e > c.s && c.how !== 'sel' && r.title && !c.ocr) for (let k = c.s; k <= c.e; k++) if ((await b.text(k)).replace(/\s+/g, ' ').indexOf(r.title.split(' ').slice(0, 3).join(' ')) >= 0) { ref = bookRef(Object.assign({}, c, {s:k}), r); break; }
    if (one && b.photo) for (let k = ref.s; k <= ref.e && !photo; k++) photo = await b.photo(k);
    else if (one && b.mode === 'flow' && c.s === c.e && c.s === c.R.s && c.R.frame) { const im = Array.from(c.R.frame.contentDocument.images).filter(x => x.naturalWidth >= 240 && x.naturalHeight >= 180).sort((x, y) => y.naturalWidth * y.naturalHeight - x.naturalWidth * x.naturalHeight)[0]; if (im) photo = await (await fetch(im.src)).blob(); }
  } catch (e) { photo = null; }
  if (CV !== c) return; const text = c.text; const off = offOf(c); closeSheet(); setTimeout(() => bookForm(r, ref, text, photo, off), 320);
}
function bookForm(r, ref, text, photo, off){
  openEditor(null, {resume:true}); F.titleAuto = true; if ((r.times || []).length && r.times.some(x => /\d\s*(?:to|-|\u2013)\s*\d/.test(x))) ref.tm = r.times.join(', ').slice(0, 200);
  F.book = {ref:ref, flags:r.flags.filter(x => x.k !== 'left').map(x => x.t), left:(r.left || []).map(x => ({t:x.t, w:x.why, to:x.why === 'page' ? 'skip' : x.why === 'intro' ? 'notes' : ''})), ok:false, off:off || [], text:String(text || '').replace(/\f/g, '\n').replace(/\t/g, '   ').slice(0, 40000)};
  fillFormFromImport({title:titleCaseBook(r.title), kind:'recipe', totalTime:r.totalTime || (r.prepTime && r.cookTime ? r.prepTime + r.cookTime : 0), servings:r.servings, ingredients:r.ingredients, steps:r.steps, notes:(r.left || []).filter(x => x.why === 'intro').map(x => x.t).concat(r.notes), equipment:r.equipment, meals:[]});
  Object.assign(F.book, {prepTime:r.prepTime, cookTime:r.cookTime, yieldText:r.yieldText}); bookFormCard(); if (photo) handlePhoto(new File([photo], 'book.jpg', {type:photo.type || 'image/jpeg'}));
}
const titleCaseBook = t => /[a-z]/.test(t || '') ? t || '' : String(t || '').toLowerCase().replace(/(^|[\s(\-"\u201c])([a-z\u00e0-\u00ff])/g, (m, a, b) => a + b.toUpperCase()).replace(/ (And|Or|The|Of|With|In|On|For|To|A|An|De|La|Con|Y)(?= )/g, m => m.toLowerCase());
const BK_PUT = [['steps', 'Directions'], ['ing', 'Ingredients'], ['notes', 'Notes'], ['skip', 'Leave out']], BK_BOX = {steps:'#f-steps', ing:'#f-ing', notes:'#f-srcnotes'};
const BK_WHY = {either:'Could be a food or something to do', warn:'Looks like a warning', amount:'Has an amount', num:'A number on its own', step:'Looks like a step', page:'The page number', edge:'A number at the edge of the page. It may be the page number', side:'Printed up the side of the page', intro:'About the dish. YumYum put it in the notes', text:''};
function bookFormCard(){
  const box = $('#f-det'), k = F && F.book; if (!box || !k) return; const b = k.ref, left = k.left || [], open = left.filter(x => !x.to).length, fl = k.flags || [];
  let e = $('#f-book'); if (!e) { e = document.createElement('div'); e.id = 'f-book'; const f = $('#edform'); f.insertBefore(e, f.firstChild); }
  $('#edform').classList.toggle('frombook', !F.url);
  e.innerHTML = '<div class="bkfrom"><b>' + icon('yums') + 'From ' + esc(b.t) + '</b><span>' + esc([b.a, b.l].filter(Boolean).join(' · ')) + '</span>'
    + '<button type="button" class="btn ghost" data-act="bkcmp">' + icon('yums') + 'Compare with the book</button>'
    + (left.length ? '<p class="gsub">' + (open ? plural(open, 'line') + ' to place' : 'Every line has a place') + '</p><p class="hint">' + (left.length === 1 ? 'This line is' : 'These lines are') + ' in the book, but ' + (open ? 'YumYum couldn\'t tell where ' + (left.length === 1 ? 'it goes' : 'they go') : 'not in the list or the directions. Change where ' + (left.length === 1 ? 'it goes' : 'they go') + ' if YumYum got it wrong') + '.</p>' + left.map((x, i) => '<div class="bkl' + (x.to ? '' : ' open') + '"><p>' + esc(x.t) + '</p>' + (BK_WHY[x.w] ? '<small>' + BK_WHY[x.w] + '</small>' : '') + '<div class="wrapchips" role="group" aria-label="Where it goes">' + BK_PUT.map(p => '<button type="button" class="chip' + (x.to === p[0] ? ' on' : '') + '" data-act="bkput" data-i="' + i + '" data-k="' + p[0] + '" aria-pressed="' + (x.to === p[0]) + '">' + p[1] + '</button>').join('') + '</div></div>').join('') + (open > 1 ? '<button type="button" class="linkbtn" data-act="bkputall">Put the rest in the notes</button>' : '') : '')
    + (fl.length ? '<p class="gsub">Check before you save</p><ul>' + fl.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul><label class="bkok"><input type="checkbox" id="f-bkok"' + (k.ok ? ' checked' : '') + '><span>I checked ' + (fl.length === 1 ? 'this' : 'these') + ' against the book</span></label>' : '')
    + offHTML(k.off || []) + '</div>';
  const c = $('#f-bkok'); if (c) c.addEventListener('change', () => { k.ok = c.checked; });
}
function bookPut(i, to){
  const x = F.book.left[i]; if (!x || x.to === to) return;
  const was = BK_BOX[x.to] && $(BK_BOX[x.to]), at = BK_BOX[to] && $(BK_BOX[to]);
  if (was) { const l = was.value.split('\n'), k = l.lastIndexOf(x.t); if (k >= 0) { l.splice(k, 1); was.value = l.join('\n'); } }
  if (at) at.value = (at.value.trim() ? at.value.replace(/\s+$/, '') + '\n' : '') + x.t;
  x.to = to;
}
// a book recipe isn't saved while something on it is still open
function bookFormStop(){
  const k = F.book, open = (k.left || []).filter(x => !x.to).length; let el = null, say = '';
  if (open) { el = $('.bkl.open'); say = open === 1 ? 'One line from the book still needs a place.' : open + ' lines from the book still need a place.'; }
  else if ((k.flags || []).length && !k.ok) { el = $('.bkok'); say = 'Check the list against the book, then tick the box.'; }
  if (!say) { if ((k.flags || []).length || (k.left || []).length) k.ref.ok = 1; return false; }
  if (el) { el.scrollIntoView({block:'center'}); const f = $('button,input', el); if (f) f.focus({preventScroll:true}); } toast(say); return true;
}
/* the page and the recipe next to each other (one above the other on a phone held upright) */
async function compareOpen(){
  const k = F && F.book; if (!k) return; compareClose();
  const e = document.createElement('div'); e.id = 'cmp'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); e.setAttribute('aria-label', 'Compare with the book');
  const v = s => $(s).value.split('\n').map(x => x.trim()).filter(Boolean), sq = YBook.squash, open = new Set((k.left || []).filter(x => x.to === '' || x.to === 'skip').map(x => sq(x.t)));
  const ul = l => l.map(x => /^## /.test(x) ? '<h4>' + esc(x.slice(3)) + '</h4>' : '<p>' + esc(x) + '</p>').join(''), sec = (t, l) => l.length ? '<h3>' + t + '</h3>' + ul(l) : '';
  const words = k.text ? k.text.split('\n').map(l => { const t = l.replace(/^# /, ''); return !t.trim() ? '' : '<p' + (open.has(sq(t)) || open.has(sq(t.replace(/^[^\p{L}\p{N}]+/u, ''))) ? ' class="miss"' : '') + '>' + esc(t) + '</p>'; }).join('') : '';
  const pages = RD && RD.id === k.ref.id && RD.b && RD.b.mode === 'pages';
  e.innerHTML = '<header class="cmp-h"><b>Compare</b>' + (pages && words ? '<div class="seg2" role="group" aria-label="Show the book as">' + [['pic', 'Page'], ['txt', 'Words']].map(x => '<button data-act="cmpv" data-k="' + x[0] + '" aria-pressed="' + (x[0] === 'pic') + '"' + (x[0] === 'pic' ? ' class="on"' : '') + '>' + x[1] + '</button>').join('') + '</div>' : '') + '<button class="iconbtn" data-act="cmpclose" aria-label="Close">' + icon('x') + '</button></header>'
    + '<div class="cmp-b"><section aria-label="The book" tabindex="0"><small>The book</small>' + (pages ? '<div class="cmp-p" id="cmp-p"></div>' : '') + '<div class="cmp-t"' + (pages && words ? ' hidden' : '') + '>' + (words || '<p>Open the book to see the page.</p>') + '</div></section>'
    + '<section aria-label="The recipe" tabindex="0"><small>Your recipe</small><h2>' + esc($('#f-title').value) + '</h2>' + (k.yieldText || k.ref.tm ? '<p>' + esc([k.yieldText, k.ref.tm].filter(Boolean).join(' · ')) + '</p>' : '') + sec('Ingredients', v('#f-ing')) + sec('Directions', v('#f-steps')) + sec('Notes', v('#f-srcnotes')) + sec('Cookware', v('#f-equip')) + ((k.off || []).length ? '<h3>Set aside as the page\'s header or number</h3>' + k.off.map(x => '<p>Page ' + (x.p + 1) + ': ' + esc(x.t) + '</p>').join('') : '') + (open.size ? '<h3>Not in the recipe</h3>' + (k.left || []).filter(x => x.to === '' || x.to === 'skip').map(x => '<p class="miss">' + esc(x.t) + '</p>').join('') : '') + '</section></div>';
  document.body.appendChild(e); navSync(); const x = $('[data-act="cmpclose"]', e); x.focus();
  if (pages) { const p = $('#cmp-p', e), R = RD; for (let i = k.ref.s; i <= Math.min(k.ref.e, k.ref.s + 5); i++) { try { const z = await R.b.size(i), W = p.clientWidth || 360, n = await R.b.draw(i, W / z.w); if (!e.isConnected) return; const w = document.createElement('div'); w.className = 'cmp-pg'; w.style.height = Math.round(z.h * W / z.w) + 'px'; w.appendChild(n); p.appendChild(w); } catch (er) {} } }
}
function compareClose(){ const e = $('#cmp'); if (!e) return false; e.remove(); navSync(); return true; }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#cmp')) { e.preventDefault(); e.stopImmediatePropagation(); compareClose(); } }, true);
async function convertGemini(){
  const c = CV; if (!c) return; const b = c.R.b, files = [], ref = bookRef(c, null); c.busy = 'Getting the page ready…'; convertNow();
  try { for (let i = c.s; i <= c.e; i++) { const cv = await pageCanvas(b, i, 1080); if (!cv) throw new Error('This page can\'t be sent as a picture.'); files.push(new File([await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.82))], 'page-' + (i + 1) + '.jpg', {type:'image/jpeg'})); } }
  catch (e) { c.busy = ''; c.err = e.message; convertNow(); return; }
  if (CV !== c) return; closeSheet(); setTimeout(() => { openEditor(null, {resume:true}); F.book = {ref:ref, flags:['Gemini read this from a picture of the page. Compare every amount, time and temperature with the book.'], left:[], ok:false, text:''}; bookFormCard(); vfStart({images:files}); }, 320);
}
// on a recipe that came from a book
function bookLineHTML(r){
  const b = r.book; if (!b) return ''; const have = bookOf(b.id);
  return '<div class="bkline">' + icon('yums') + '<span>From <b>' + esc(b.t) + '</b>' + (b.a ? ' by ' + esc(b.a) : '') + ', ' + esc(b.l || '') + (b.tm ? '<br>The book says: ' + esc(b.tm) : '') + '</span></div>' + (have ? '<div class="seg2 bkseg" role="group" aria-label="Which version"><button class="on" aria-pressed="true">YumYum version</button><button aria-pressed="false" data-act="bkorig" data-id="' + esc(r.id) + '">Original page</button></div>' : '<p class="hint">That book isn\'t on your shelf now, so the original page can\'t be opened.</p>');
}
Object.assign(B3_ACTS, {
  rdprev: () => readerStep(-1), rdnext: () => readerStep(1), rdpick: () => pickFiles(RD && RD.id), rdod: () => go({name:'od'}),
  rdmenu: () => openSheet(readerMenu('toc'), {label:'Contents and settings'}), rdtab: t => readerRedraw(t.dataset.k),
  rdgo: t => { const d = t.dataset; closeSheet(); readerGo(+d.s, +d.f || 0, {id:d.id, find:d.find}); },
  rdmark: () => { const R = RD, m = marksHere(R); if (m.length) { putSettings(Object.fromEntries(m.map(x => ['bm:' + R.id + ':' + x.id, {gone:Date.now()}]))); toast('Bookmark removed'); } else { putSettings({['bm:' + R.id + ':' + uid()]:{s:R.s, f:+R.f.toFixed(4), l:placeLabel(R).slice(0, 90), at:Date.now()}}); toast('Bookmarked'); } readerBarsNow(); },
  rdunmark: t => { putSettings({['bm:' + RD.id + ':' + t.dataset.id]:{gone:Date.now()}}); readerRedraw('marks'); readerBarsNow(); },
  rdlook: t => { const p = readerPrefs(); p[t.dataset.k] = t.dataset.v; writeLS(RP_KEY, p); readerRedraw('look'); readerDraw(); },
  rdsize: t => { const p = readerPrefs(); p.size = Math.max(70, Math.min(260, p.size + +t.dataset.d)); writeLS(RP_KEY, p); readerRedraw('look'); readerDraw(); },
  rdzoom: t => { zoomTo(RD.z * (+t.dataset.d > 0 ? 1.4 : 1 / 1.4)); readerRedraw('look'); },
  rdsearch: () => { openSheet(sheetHead('Search in this book') + '<div class="sh-body"><form id="rdq" class="searchbox">' + icon('search') + '<input id="rdq-i" type="search" enterkeyhint="search" placeholder="A word or a dish" autocomplete="off" aria-label="Search in this book"></form><div id="rdq-r"></div></div>', {label:'Search in this book', full:true, onClose:() => { if (RD) RD.sq = (RD.sq || 0) + 1; }}); $('#rdq').addEventListener('submit', e => { e.preventDefault(); const q = $('#rdq-i').value.trim(); $('#rdq-i').blur(); if (q.length > 1) readerSearch(q); }); setTimeout(() => { const i = $('#rdq-i'); if (i) i.focus(); }, 300); },
  rdrecipe: t => { const R = RD; if (stack.length > 1 && stack[stack.length - 2].name === 'recipe' && stack[stack.length - 2].id === t.dataset.id) back(); else go({name:'recipe', id:t.dataset.id}); },
  rdconvert: () => convertSheet(), cvhow: t => { const c = CV; if (!c) return; c.how = t.dataset.k; if (c.how === 'here') { c.s = c.R.s; c.e = c.R.s + (c.R.spread === 2 && c.R.s + 1 < c.R.b.n ? 1 : 0); } else if (c.how === 'part') { c.s = c.e = c.pp == null ? c.R.s : c.pp; } else if (c.how === 'range' && c.e === c.s) c.e = Math.min(c.R.b.n - 1, c.s + 1); convertRead(); },
  cvadd: t => { const c = CV, p = +t.dataset.p; if (!c) return; c.how = 'range'; c.s = Math.min(c.s, p); c.e = Math.max(c.e, p); convertRead(); },
  cvpp: t => { const c = CV; if (!c) return; c.pp = Math.max(0, Math.min(c.R.b.n - 1, (c.pp == null ? c.R.s : c.pp) + +t.dataset.d)); convertNow(); }, cvunbox: () => { const c = CV; if (!c || !c.boxes) return; c.boxes.pop(); convertRead(); },
  cvsplit: () => { const c = CV; if (!c) return; c.split = !c.split; if (c.text != null) { c.found = YBook.recipes(c.text, {ocr:c.ocr, split:c.split, flow:c.R.b.mode === 'flow' && !c.ocr}); convertNow(); } },
  bkput: t => { bookPut(+t.dataset.i, t.dataset.k); bookFormCard(); }, bkputall: () => { F.book.left.forEach((x, i) => { if (!x.to) bookPut(i, 'notes'); }); bookFormCard(); }, bkcmp: () => compareOpen(), cmpclose: () => compareClose(),
  cmpv: t => { const e = $('#cmp'), p = t.dataset.k === 'pic'; $('.cmp-t', e).hidden = p; $('.cmp-p', e).hidden = !p; $$('[data-act="cmpv"]', e).forEach(b => { const on = b === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); },
  cvuse: t => convertUse(+t.dataset.i), cvocr: () => convertOcr(), cvgem: () => convertGemini(),
  bkorig: t => { const r = Store.recipes.get(t.dataset.id); if (r && r.book) openBook(r.book.id, {s:r.book.s, f:r.book.f || 0, find:r.book.q || '', from:r.id}); }
});

