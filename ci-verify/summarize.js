// Turns the downloaded artifacts of one verification run into ci-verify/results/run-N/: summary.md, every suite's log,
// the layout findings (and the screenshots of any finding). Usage: node summarize.js <artifacts dir> <out dir> <sha> <run url>
const fs = require('fs'), path = require('path');
const [DL, OUT, SHA, RUN] = process.argv.slice(2);
fs.mkdirSync(path.join(OUT, 'logs'), { recursive: true });
const read = f => { try { return fs.readFileSync(f, 'utf8'); } catch (e) { return null; } };

// what each suite gave on the frozen candidate in Claude's own run (QA report v1.1, Dec 24, 2026)
const OFFLINE = { 'backup.contract': 33, backup: 38, captions: 63, cook: 77, crafts: 40, 'discover-lanes': 41, discover: 10, 'holidays-yum': 40,
  holidays: 31, kitchen: 83, list: 17, music: 71, practice: 24, preserve: 10, 'preview-isolation': 736, print: 50, 'qa-blockers': 42, 'qa-v10': 47,
  'qa-v11': 35, reader: 50, similar: 17, supplies: 34, 'sw-preview': 63, 'sync-engine': 67, techniques: 35, timers: 17, video: 68 };
const BROWSER = { sync: 60, 'legacy-harness': 37, 'compat-matrix': 9, 'qa-blockers': 19, 'qa-v10': 23, 'qa-v11': 11, 'tw2-lost': 9, 'tw2-soak': 5,
  'batch2-compat': 13, 'app-preview': 68, 'sw-preview': 26, home: 60, foryou: 23, 'foryou-filters': 21, holidays: 18, 'holidays-hub': 12,
  'holiday-tags': 19, 'search-switch': 8, print: 28, 'print-app': 33, video: 95 };
// since run 2: ci-verify/expected.json names the candidate, the live build it's compared with, and each suite's count
// from Claude's own run on the same commit (run 1's tables above stay as they were)
const EXP = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'expected.json'), 'utf8')); } catch (e) { return null; } })();
if (EXP) { Object.keys(OFFLINE).forEach(k => delete OFFLINE[k]); Object.assign(OFFLINE, EXP.offline); Object.keys(BROWSER).forEach(k => delete BROWSER[k]); Object.assign(BROWSER, EXP.browser); }
const BASE = EXP ? EXP.baseline : '2.7.1';
const sum = o => Object.values(o).reduce((a, b) => a + b, 0), fmt = n => n.toLocaleString('en-US');
const count = log => {
  if (log == null) return { pass: 0, fail: 0, missing: true };
  const m = log.match(/^(\d+) passed, (\d+) failed/m);
  if (m) return { pass: +m[1], fail: +m[2] };
  const all = log.match(/^All (\d+) [^\n]*passed/m); // suites that print only failures and "All 108 amount tests passed"
  if (all && !/^(PASS|FAIL) /m.test(log)) return { pass: +all[1], fail: 0 };
  const own = log.match(/^[a-z][\w-]*: all (\d+) passed/m); if (own && !/^(PASS|FAIL) /m.test(log)) return { pass: +own[1], fail: 0 }; // "books: all 244 passed"
  const part = log.match(/^(\d+) of (\d+) failed/m); if (part && !/^PASS /m.test(log)) return { pass: +part[2] - +part[1], fail: +part[1] };
  return { pass: (log.match(/^PASS /gm) || []).length, fail: (log.match(/^FAIL /gm) || []).length, note: (log.match(/^NOTE /gm) || []).length, info: (log.match(/^INFO /gm) || []).length };
};
const L = [], rows = [];
let okSuites = 0, allSuites = 0, totalPass = 0, totalFail = 0;

// offline
const integ = read(path.join(DL, 'offline', 'integrity.txt')) || '(missing)';
const exits = {}; (read(path.join(DL, 'offline', 'exit.txt')) || '').trim().split('\n').filter(Boolean).forEach(l => { const [n, e] = l.split(' '); exits[n] = +e; });
let offPass = 0, offFail = 0, offOk = 0;
const offRows = Object.keys(Object.assign({}, OFFLINE, exits)).sort().map(n => {
  const log = read(path.join(DL, 'offline', n + '.log')); if (log != null) fs.writeFileSync(path.join(OUT, 'logs', 'offline-' + n + '.log'), log);
  const c = count(log), want = OFFLINE[n], good = exits[n] === 0 && !c.fail && !c.missing && (want == null || c.pass === want);
  offPass += c.pass; offFail += c.fail; if (good) offOk++;
  return '| ' + n + ' | ' + (c.missing ? 'missing' : c.pass + (c.fail ? ' / **' + c.fail + ' failed**' : '')) + ' | ' + (want == null ? 'new' : want) + ' | ' + (exits[n] == null ? '?' : exits[n]) + ' | ' + (good ? 'pass' : '**CHECK**') + ' |';
});

// browser and layout
let env = '';
const brRows = Object.keys(BROWSER).concat(['layout-new', 'layout-prev']).map(n => {
  const dir = path.join(DL, 'b-' + n), log = read(path.join(dir, 'log.txt')), ex = (read(path.join(dir, 'exit.txt')) || '').trim().split(' ');
  if (log != null) fs.writeFileSync(path.join(OUT, 'logs', n + '.log'), log);
  if (!env) env = read(path.join(dir, 'env.txt')) || '';
  const wt = (read(path.join(dir, 'worktree-after.txt')) || '').trim();
  const c = count(log), want = BROWSER[n], code = ex[1] === undefined ? '?' : ex[1], secs = ex[2] || '?';
  let good;
  if (n === 'layout-prev') good = code === '0';
  else good = code === '0' && !c.fail && !c.missing && (want == null || c.pass === want);
  if (!/^layout/.test(n)) { allSuites++; if (good) okSuites++; totalPass += c.pass; totalFail += c.fail; }
  const extra = [c.info ? c.info + ' INFO' : '', c.note ? c.note + ' notes' : '', wt ? 'files changed: ' + wt.replace(/\n/g, ', ') : ''].filter(Boolean).join('; ');
  const status = n === 'layout-prev' ? 'baseline only' : n === 'layout-new' ? (good ? 'no findings' : 'findings, see below') : good ? 'pass' : '**CHECK**';
  return '| ' + n + ' | ' + (c.missing ? 'missing' : c.pass + (c.fail ? ' / ' + (/^layout/.test(n) ? '' : '**') + c.fail + (n === 'layout-new' ? ' with findings' : ' failed**') : '') + (c.note ? ' / ' + c.note + ' with findings' : '')) + ' | ' + (want == null ? (n === 'layout-prev' ? BASE + ', for comparison' : 'new check') : want) + ' | ' + code + ' | ' + secs + ' s | ' + status + (extra ? ' (' + extra.replace(/\d+ notes;? ?/, '') + ')' : '') + ' |';
});

// layout findings, and the screenshots that go with them
const lf = f => { try { return JSON.parse(read(f)); } catch (e) { return null; } };
const LN = lf(path.join(DL, 'b-layout-new', 'layout', 'findings.json')), LP = lf(path.join(DL, 'b-layout-prev', 'layout', 'findings.json'));
// the same control on every ingredient row counts as one kind (which rows are on screen depends on the scroll)
const kindOf = q => q.replace(/ \d+x\d+.*$/, '').replace(/^Swaps for .*/, 'Swaps for an ingredient');
const keyOf = (x, p) => x.size + ' ' + x.screen.replace(/^\d+-/, '') + ' ' + p.replace(/ \d+x\d+.*$/, '');
const prevKeys = new Set(), prevAny = new Set(); if (LP) LP.findings.forEach(x => (x.problems || []).forEach(p => p.split(/: |, /).forEach(q => { prevKeys.add(x.size + ' ' + x.screen.replace(/^\d+-/, '') + ' ' + q.replace(/ \d+x\d+.*$/, '')); prevAny.add(x.size + ' ' + kindOf(q)); })));
const findRows = [];
if (LN) {
  fs.writeFileSync(path.join(OUT, 'layout-findings-new.json'), JSON.stringify(LN, null, 1));
  if (LP) fs.writeFileSync(path.join(OUT, 'layout-findings-' + BASE + '.json'), JSON.stringify(LP, null, 1));
  LN.findings.forEach(x => {
    (x.problems || []).forEach(p => {
      const items = p.replace(/^[^:]*: /, '').split(', ');
      const here = q => prevKeys.has(x.size + ' ' + x.screen.replace(/^\d+-/, '') + ' ' + q.replace(/ \d+x\d+.*$/, ''));
      // a new screen can show a control the baseline also has elsewhere at that size (the same Swap button, say): since run 2
      const anywhere = q => EXP && prevAny.has(x.size + ' ' + kindOf(q));
      const before = items.filter(q => here(q) || anywhere(q)).length, moved = items.some(q => !here(q) && anywhere(q));
      findRows.push('| ' + x.size + ' | ' + x.screen + ' | ' + p.replace(/\|/g, '/') + ' | ' + (LP ? (before === items.length ? 'yes, all' : before ? before + ' of ' + items.length : 'no') + (before && moved ? ' (some on another screen)' : '') : '?') + ' |');
    });
  });
}

L.push('# YumYum: independent browser verification on GitHub Actions', '');
L.push('- **Commit checked:** `' + SHA + '` (read-only; nothing built, committed or deployed from it)');
L.push('- **Run:** ' + RUN);
L.push('- **Machines:** GitHub-hosted, a fresh one per suite. ' + env.trim().split('\n').join('; '));
L.push('- **Network:** the live app, the live API and Gemini were blocked in /etc/hosts on every machine, so no test could reach Dave\'s data.', '');
L.push('## Result', '');
L.push('- Offline: ' + offOk + ' of ' + offRows.length + ' suites as expected, ' + offPass + ' checks passed, ' + offFail + ' failed (expected ' + (EXP ? fmt(sum(OFFLINE)) : '1,839') + ' passed).');
L.push('- Browser: ' + okSuites + ' of ' + allSuites + ' suites as expected, ' + totalPass + ' checks passed, ' + totalFail + ' failed (expected ' + (EXP ? Object.keys(BROWSER).length + ' of ' + Object.keys(BROWSER).length + ', ' + fmt(sum(BROWSER)) : '21 of 21, 597') + ' passed).');
L.push('- Layout pass findings on the candidate: ' + (LN ? LN.fails + ' of ' + LN.checks + ' looks' : 'missing') + (LP ? '; on ' + BASE + ' (for comparison): ' + LP.fails + ' of ' + LP.checks : '') + '.', '');
L.push('## Integrity', '', '```', integ.trim(), '```', '');
L.push('## Offline suites', '', '| Suite | Passed | Expected | Exit | Status |', '|---|---|---|---|---|'); L.push.apply(L, offRows); L.push('');
L.push('## Browser suites', '', '| Suite | Passed | Expected | Exit | Time | Status |', '|---|---|---|---|---|---|'); L.push.apply(L, brRows); L.push('');
L.push('## Layout findings on the candidate', '', 'Each look checks: nothing wider than the screen, nothing behind the bottom bar or under the side rail, tap areas of 44 px or more (a widened tap area counts), no page or console errors. "Also in ' + BASE + '" compares with the same look on the live build.', '');
if (findRows.length) { L.push('| Size | Screen | Finding | Also in ' + BASE + ' |', '|---|---|---|---|'); L.push.apply(L, findRows); } else L.push(LN ? 'None.' : '(the layout pass gave no results)');
L.push('', 'Contact sheets of every look (each size, light and dark) are in `sheets/`, every log in `logs/`.');
fs.writeFileSync(path.join(OUT, 'summary.md'), L.join('\n') + '\n');
