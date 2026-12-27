// Makes small zip files for tests, right or wrong on purpose. parts: [{name, data, z (pack it), u, c, crc, at, lname, flags}]
// o: {count, extra (bytes after the list), cut}
const zlib = require('zlib');
function makeZip(parts, o = {}) {
  const L = [], C = []; let off = 0;
  for (const p of parts) {
    const raw = Buffer.from(p.data || ''), body = p.z ? zlib.deflateRawSync(raw) : raw, nm = Buffer.from(p.name), ln = Buffer.from(p.lname || p.name), crc = p.crc != null ? p.crc : zlib.crc32(raw) >>> 0, u = p.u != null ? p.u : raw.length, c = p.c != null ? p.c : body.length;
    const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(20, 4); l.writeUInt16LE(p.flags || 0, 6); l.writeUInt16LE(p.z ? 8 : 0, 8); l.writeUInt32LE(crc, 14); l.writeUInt32LE(c, 18); l.writeUInt32LE(u, 22); l.writeUInt16LE(ln.length, 26);
    const h = Buffer.alloc(46); h.writeUInt32LE(0x02014b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(20, 6); h.writeUInt16LE(p.flags || 0, 8); h.writeUInt16LE(p.z ? 8 : 0, 10); h.writeUInt32LE(crc, 16); h.writeUInt32LE(c, 20); h.writeUInt32LE(u, 24); h.writeUInt16LE(nm.length, 28); h.writeUInt32LE(p.at != null ? p.at : off, 42);
    C.push(h, nm); if (p.at == null) { L.push(l, ln, body); off += 30 + ln.length + body.length; }
  }
  const cd = Buffer.concat(C.concat(o.extra ? [Buffer.alloc(o.extra)] : [])), e = Buffer.alloc(22), n = o.count != null ? o.count : parts.length;
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(n, 8); e.writeUInt16LE(n, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat(L.concat([cd, e]));
}
// an EPUB with these chapters (whole XHTML files) and any other parts
function makeEpub(chapters, o = {}) {
  const more = o.parts || [], items = chapters.map((c, i) => '<item id="c' + i + '" href="c' + i + '.xhtml" media-type="application/xhtml+xml"/>').concat(more.map((m, i) => '<item id="m' + i + '" href="' + m.name + '" media-type="' + m.type + '"/>')).join('');
  return makeZip([{ name: 'mimetype', data: 'application/epub+zip' }, { name: 'META-INF/container.xml', data: '<container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OPS/b.opf"/></rootfiles></container>' },
    { name: 'OPS/b.opf', z: 1, data: '<package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>' + (o.title || 'Test') + '</dc:title></metadata><manifest>' + items + '</manifest><spine>' + chapters.map((c, i) => '<itemref idref="c' + i + '"/>').join('') + '</spine></package>' }]
    .concat(chapters.map((c, i) => ({ name: 'OPS/c' + i + '.xhtml', z: 1, data: c })), more.map(m => ({ name: 'OPS/' + m.name, z: 1, data: m.data })), o.raw || []));
}
module.exports = { makeZip, makeEpub };
