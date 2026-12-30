// The smallest PDF that has words at exact places: pages = [[{s, x, y (from the top), h, r (printed sideways)}]], 612 x 792 points
module.exports.makePdf = function (pages, heavy) { // heavy: that many bytes of picture-like data kept with every page, for a file the size of a real cookbook
  const o = [null, '<</Type/Catalog/Pages 2 0 R>>', '', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>'], kids = [], esc = s => s.replace(/[\\()]/g, '\\$&');
  pages.forEach(l => { const c = l.map(t => 'BT /F1 ' + t.h + ' Tf ' + (t.r ? '0 1 -1 0' : '1 0 0 1') + ' ' + t.x + ' ' + (792 - t.y) + ' Tm (' + esc(t.s) + ') Tj ET').join('\n'); o.push('<</Length ' + c.length + '>>\nstream\n' + c + '\nendstream'); o.push('<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Resources<</Font<</F1 3 0 R>>>>/Contents ' + (o.length - 1) + ' 0 R>>'); kids.push(o.length - 1 + ' 0 R'); });
  const junk = heavy ? require('crypto').randomBytes(heavy).toString('latin1') : ''; if (heavy) pages.forEach(() => o.push('<</Length ' + heavy + '>>\nstream\n' + junk + '\nendstream'));
  o[2] = '<</Type/Pages/Count ' + kids.length + '/Kids[' + kids.join(' ') + ']>>'; let s = '%PDF-1.4\n'; const at = [];
  for (let i = 1; i < o.length; i++) { at[i] = s.length; s += i + ' 0 obj\n' + o[i] + '\nendobj\n'; } const x = s.length;
  s += 'xref\n0 ' + o.length + '\n0000000000 65535 f \n' + at.slice(1).map(a => String(a).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<</Size ' + o.length + '/Root 1 0 R>>\nstartxref\n' + x + '\n%%EOF'; return Buffer.from(s, 'latin1');
};
