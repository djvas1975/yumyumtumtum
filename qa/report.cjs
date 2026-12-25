// One release-readiness report from every layer's results, plus results reused from earlier verified runs.
// node qa/report.cjs <candidate.json> <out.md> <results.json>...
// Each layer is reported on its own; a layer that didn't run says so; nothing physical is ever counted as passed.
'use strict';
const fs = require('node:fs');
const [cfgFile, outFile, ...files] = process.argv.slice(2);
const cfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
const layers = files.filter(f => fs.existsSync(f)).map(f => JSON.parse(fs.readFileSync(f, 'utf8')));
const NAME = { simulated: 'Simulated (desktop Chromium, phone and tablet sizes)', emulator: 'Android emulator (Chrome for Android)' };
let md = '# ' + cfg.app + ' ' + cfg.version + ': automated release-readiness report\n\n';
md += 'Candidate `' + cfg.commit + '` (tree `' + cfg.tree + '`), page SHA-256 `' + cfg.indexSha256 + '`. Generated ' + new Date().toISOString() + '.\n\n';
const rows = [];
let allGreen = true;
for (const want of ['simulated', 'emulator']) {
  const L = layers.find(l => l.layer === want);
  if (!L) { rows.push('| ' + NAME[want] + ' | did not run | |'); allGreen = false; continue; }
  const s = L.summary || {};
  const ok = !s.failed && !s.blocked && s.passed > 0;
  if (!ok) allGreen = false;
  rows.push('| ' + NAME[want] + ' | ' + (ok ? 'PASS' : 'NOT PASSED') + ' | ' + s.passed + ' passed, ' + s.failed + ' failed, ' + s.blocked + ' blocked, ' + s.notRun + ' not run |');
}
md += '## Summary\n\n| Layer | Result | Checks |\n|---|---|---|\n';
if (cfg.reused) cfg.reused.forEach(r => { md += '| ' + r.what + ' (reused, not rerun) | ' + r.result + ' | ' + r.detail + ' |\n'; });
md += rows.join('\n') + '\n| Physical Samsung | not tested by the bot | see the list below |\n\n';
md += allGreen ? '**Automated layers: all checks passed.**\n\n' : '**Automated layers: not all passed. See the failures below; nothing here is a release recommendation.**\n\n';
for (const L of layers) {
  md += '## ' + (NAME[L.layer] || L.layer) + '\n\n';
  Object.entries(L.meta || {}).forEach(([k, v]) => { md += '- ' + k + ': ' + v + '\n'; });
  if (L.notes && L.notes.length) md += '\n**Notes to look at** (not failures, but worth a human or ChatGPT look):\n' + L.notes.map(n => '- ' + n).join('\n') + '\n';
  md += '\n| Device | Check | Result |\n|---|---|---|\n';
  L.tests.forEach(t => { md += '| ' + t.device + ' | ' + t.name + ' | ' + t.status + (t.status !== 'PASS' && t.error ? ': ' + String(t.error).split('\n')[0].replace(/\|/g, '/').slice(0, 160) : '') + (t.screenshot ? ' (' + t.screenshot + ')' : '') + ' |\n'; });
  md += '\n';
}
md += '## Physical Samsung only (not tested by the bot)\n\n' + (cfg.physicalOnly || []).map(x => '- ' + x).join('\n') + '\n';
fs.writeFileSync(outFile, md);
console.log(allGreen ? 'all automated layers passed' : 'not all automated layers passed');
process.exitCode = allGreen ? 0 : 1;
