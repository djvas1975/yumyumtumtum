// How full each page of a PDF is: the lowest printed row on each page, as a share of the page height (pdftoppm, 40 dpi
// grayscale). Used by the print tests to check that pages aren't left mostly empty.
const { execFileSync } = require('child_process'); const fs = require('fs');
module.exports = function fill(pdf) {
  const dir = fs.mkdtempSync(require('path').join(require('os').tmpdir(), 'yyt-pf-')); execFileSync('pdftoppm', ['-gray', '-r', '40', pdf, dir + '/p']);
  return fs.readdirSync(dir).sort().map(f => {
    const b = fs.readFileSync(dir + '/' + f); let i = 0, parts = [];
    while (parts.length < 4) { let s = ''; while (b[i] !== 10 && b[i] !== 32) s += String.fromCharCode(b[i++]); i++; if (s && s[0] !== '#') parts.push(s); }
    const W = +parts[1], H = +parts[2], d = b.slice(i); let low = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[y * W + x] < 200) { low = y; break; }
    return +(low / H).toFixed(2);
  });
};
