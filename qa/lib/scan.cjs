// Refuse to publish a results folder that holds anything secret or personal. Run before results are committed to the
// public repo: node qa/lib/scan.cjs <dir>  (exit 1 and a list of files when something is found).
// Text files are read whole; PNG screenshots are checked by their text chunks (their pixels can't be read for words
// here, which is why the bot uses synthetic data only); PDFs by their readable bytes. PDFs aren't committed anyway.
'use strict';
const fs = require('node:fs'), path = require('node:path');

// what must never appear: recovery codes, API keys and tokens, Blob tokens, private keys, and email addresses other
// than GitHub's noreply ones
const PATTERNS = [
  ['YumYum recovery code', /\bYUM-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}\b/],
  ['Artistry recovery code', /\bART-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}\b/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{30,}\b/],
  ['GitHub token', /\b(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})\b/],
  ['Vercel Blob token', /\bvercel_blob_rw_[A-Za-z0-9_]{10,}/],
  ['Anthropic or OpenAI key', /\bsk-(ant-)?[A-Za-z0-9_-]{30,}\b/],
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['recovery-code header with a value', /x-backup-key["']?\s*[:=]\s*["']?[A-Z]{3}-/i],
  ['email address', /\b[A-Za-z0-9._%+-]+@(?!users\.noreply\.github\.com\b)[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/],
];
const TEXT = /\.(md|json|txt|log|html|csv|js|cjs)$/i;

// a PNG's own text chunks (tEXt, iTXt, zTXt), not its pixel data: random image bytes can look like an email address
function pngText(buf) {
  const out = [];
  if (buf.length < 8 || buf.readUInt32BE(0) !== 0x89504e47) return '';
  for (let i = 8; i + 8 <= buf.length;) {
    const len = buf.readUInt32BE(i), type = buf.toString('latin1', i + 4, i + 8);
    if (i + 12 + len > buf.length) break;
    const data = buf.subarray(i + 8, i + 8 + len);
    if (type === 'tEXt' || type === 'iTXt') out.push(data.toString('latin1').replace(/\0/g, ' '));
    if (type === 'zTXt') { try { const k = data.indexOf(0); out.push(data.toString('latin1', 0, k) + ' ' + require('node:zlib').inflateSync(data.subarray(k + 2)).toString('latin1')); } catch (e) {} }
    i += 12 + len;
  }
  return out.join('\n');
}
function scanText(s) { return PATTERNS.filter(([, re]) => re.test(s)).map(([n]) => n); }
function scanDir(dir) {
  const found = [];
  const walk = d => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { walk(p); continue; }
      let s = '';
      if (TEXT.test(e.name)) s = fs.readFileSync(p, 'utf8');
      else if (/\.png$/i.test(e.name)) s = pngText(fs.readFileSync(p));
      else if (/\.pdf$/i.test(e.name)) s = fs.readFileSync(p).toString('latin1').replace(/[^\x20-\x7e\n]+/g, ' ');
      else continue;
      const hits = scanText(s);
      if (hits.length) found.push({ file: path.relative(dir, p), hits });
    }
  };
  walk(dir);
  return found;
}
module.exports = { scanText, scanDir, pngText, PATTERNS };
if (require.main === module) {
  const dir = process.argv[2];
  if (!dir || !fs.existsSync(dir)) { console.error('scan: no folder ' + dir); process.exit(2); }
  const f = scanDir(dir);
  if (f.length) { console.error('Secret or personal data found; nothing will be published:\n' + f.map(x => '  ' + x.file + ': ' + x.hits.join(', ')).join('\n')); process.exit(1); }
  console.log('scan: nothing secret or personal in ' + dir);
}
