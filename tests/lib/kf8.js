// A small unprotected AZW3 (KF8, MOBI version 8) for tests: chapters as separate skeletons with one fragment each, the way
// Amazon's own files are laid out (PalmDB, record 0 with the version 8 header, text records, SKEL, FRAG and CNCX, FDST).
// chapters: XHTML body text. o: {title, author, enc: 1 or 2 = marked as protected}
function makeAzw3(chapters, o = {}) {
  const U = s => Buffer.from(s, 'utf8'), be = (n, w) => { const b = Buffer.alloc(w); b.writeUIntBE(n, 0, w); return b; };
  const vint = n => { const a = [n & 127 | 128]; n = Math.floor(n / 128); while (n) { a.unshift(n & 127); n = Math.floor(n / 128); } return Buffer.from(a); };
  const text = [], skel = [], frag = [], cn = []; let at = 0, cnAt = 0;
  chapters.forEach((c, i) => { const s = U('<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>x</title></head><body aid="' + i + '"></body></html>'), f = U(c), ins = s.indexOf('</body>'), sel = U("P-//*[@aid='" + i + "']"); text.push(s, f);
    skel.push([('SKEL' + String(i).padStart(10, '0')), Buffer.concat([be(0b1010, 1), vint(1), vint(1), vint(at), vint(s.length), vint(at), vint(s.length)])]);
    cn.push(vint(sel.length), sel); frag.push([String(at + ins).padStart(10, '0'), Buffer.concat([be(15, 1), vint(cnAt), vint(i), vint(i), vint(0), vint(f.length)])]); cnAt += vint(sel.length).length + sel.length; at += s.length + f.length; });
  const indx = (n, idxt, cncx) => { const h = Buffer.alloc(192); h.write('INDX'); h.writeUInt32BE(192, 4); h.writeUInt32BE(idxt, 20); h.writeUInt32BE(n, 24); h.writeUInt32BE(65001, 28); h.writeUInt32BE(cncx, 52); return h; };
  const index = (ents, tags, cncx) => { const tx = Buffer.concat([U('TAGX'), be(12 + tags.length * 4, 4), be(1, 4), Buffer.from(tags.flat())]), offs = []; let p = 192; const body = ents.map(([n, d]) => { offs.push(p); const b = Buffer.concat([be(n.length, 1), U(n), d]); p += b.length; return b; }); return [Buffer.concat([indx(1, 0, cncx ? 1 : 0), tx]), Buffer.concat([indx(ents.length, p, 0)].concat(body, [U('IDXT')], offs.map(x => be(x, 2))))].concat(cncx ? [cncx] : []); };
  // tag, values each, bit mask, end. SKEL: 1 = number of fragments, 6 = place and length (written twice, as Amazon does)
  const S = index(skel, [[1, 1, 3, 0], [6, 2, 12, 0], [0, 0, 0, 1]]), F = index(frag, [[2, 1, 1, 0], [3, 1, 2, 0], [4, 1, 4, 0], [6, 2, 8, 0], [0, 0, 0, 1]], Buffer.concat(cn));
  skel.length = 0;
  const all = Buffer.concat(text), recs = []; for (let i = 0; i < all.length; i += 4096) recs.push(all.slice(i, i + 4096)); const nT = recs.length, sk = nT + 1, fr = sk + S.length, fd = fr + F.length;
  const fdst = Buffer.concat([U('FDST'), be(12, 4), be(1, 4), be(0, 4), be(all.length, 4)]), au = U(o.author || 'Test Author'), ti = U(o.title || 'Test'), ex = Buffer.concat([be(100, 4), be(8 + au.length, 4), au]), pad = Buffer.alloc((4 - (12 + ex.length) % 4) % 4), exth = Buffer.concat([U('EXTH'), be(12 + ex.length, 4), be(1, 4), ex, pad]);
  const h = Buffer.alloc(16 + 264, 0); h.writeUInt16BE(1, 0); h.writeUInt32BE(all.length, 4); h.writeUInt16BE(nT, 8); h.writeUInt16BE(4096, 10); h.writeUInt16BE(o.enc || 0, 12); h.write('MOBI', 16); h.writeUInt32BE(264, 20); h.writeUInt32BE(2, 24); h.writeUInt32BE(65001, 28); h.writeUInt32BE(77, 32); h.writeUInt32BE(8, 36);
  h.writeUInt32BE(280 + exth.length, 84); h.writeUInt32BE(ti.length, 88); h.writeUInt32BE(9, 92); h.writeUInt32BE(8, 104); h.writeUInt32BE(fd + 1, 108); h.writeUInt32BE(0x50, 128); for (const x of [244, 256, 260]) h.writeUInt32BE(0xFFFFFFFF, x); h.writeUInt32BE(fd, 192); h.writeUInt32BE(1, 196); h.writeUInt32BE(fr, 248); h.writeUInt32BE(sk, 252);
  const R = [Buffer.concat([h, exth, ti, Buffer.alloc(4)])].concat(recs, S, F, [fdst, Buffer.from([0xE9, 0x8E, 0x0D, 0x0A])]), pdb = Buffer.alloc(78); pdb.write('Test_Book'); pdb.write('BOOKMOBI', 60); pdb.writeUInt16BE(R.length, 76); let p = 78 + R.length * 8 + 2; const list = R.map((r, i) => { const e = Buffer.alloc(8); e.writeUInt32BE(p, 0); e.writeUInt32BE(i * 2, 4); p += r.length; return e; });
  return Buffer.concat([pdb].concat(list, [Buffer.alloc(2)], R));
}
module.exports = { makeAzw3 };
