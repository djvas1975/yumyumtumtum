// One release-readiness verdict from every layer's results. Strict on purpose: an overall PASS needs every check below.
//
//   node qa/report.cjs --candidate qa/candidate.json --out <dir>
//        --layer simulated=<results.json> --layer emulator=<results.json>
//        [--evidence simulated=<dir> --evidence emulator=<dir>] [--selfcheck <results.json>] [--widths <widths.json>]
//        [--run-id <GitHub run id>] [--run-url <url>]
//
// Writes <dir>/REPORT.md (people), <dir>/verdict.json (machines, for ChatGPT and the workflow) and <dir>/BUGS.md (one
// entry per problem, with where to look). Exit code 0 only on PASS. A problem in the report generator itself also fails.
//
// PASS needs all of these (each failure is listed as a problem):
//   - the candidate file is complete (40-hex commit and tree, 64-hex page hash, version, layers)
//   - every required layer has a results file that parses, from this app and layer
//   - each results file names the candidate's commit, tree, page hash and version (and this run, when --run-id is given)
//   - every required device ran, every required test id is there exactly once per device, and each one PASSed
//   - NOT RUN only where the candidate file lists that exact layer/device/test with a reason and who approved it
//   - no FAIL, BLOCKED or unknown status anywhere (advisory devices are listed, but don't decide the verdict)
//   - the network check passed on every required device (it runs first and everything else needs it)
//   - every required evidence file exists and isn't empty (when --evidence is given for that layer)
//   - the self-check (the previous candidate) is the expected build and fails the checks it must fail
//   - reused results name the same commit
// Tests whose taps had to be dispatched straight to the element count as functional checks only: they are listed, and
// the report never says those taps were verified.
'use strict';
const fs = require('node:fs'), path = require('node:path');

const STATUSES = new Set(['PASS', 'FAIL', 'BLOCKED', 'NOT RUN']);
const HEX = (n) => new RegExp('^[0-9a-f]{' + n + '}$');

function evaluate(cfg, input) {
  const problems = [], advisories = [], notes = [], functionalOnly = [];
  const P = (what, where, detail) => problems.push({ what, where: where || '', detail: detail || '' });

  // the candidate file itself
  if (!cfg || typeof cfg !== 'object') { P('candidate file missing or not JSON'); return finish(); }
  if (!HEX(40).test(cfg.commit || '')) P('candidate commit is not a 40-character hash', 'candidate.json', String(cfg.commit));
  if (!HEX(40).test(cfg.tree || '')) P('candidate tree is not a 40-character hash', 'candidate.json', String(cfg.tree));
  if (!HEX(64).test(cfg.indexSha256 || '')) P('candidate page hash is not a 64-character SHA-256', 'candidate.json', String(cfg.indexSha256));
  if (!cfg.version) P('candidate version missing', 'candidate.json');
  const layersCfg = cfg.layers || {};
  if (!Object.keys(layersCfg).length) P('candidate file lists no layers to check', 'candidate.json');
  const approvals = (cfg.notRunApproved || []);
  approvals.forEach((a, i) => { if (!a.layer || !a.device || !a.id || !a.reason || !a.approvedBy || /pending|todo|tbd/i.test(a.approvedBy)) P('a NOT RUN exception is incomplete or not approved', 'candidate.json notRunApproved[' + i + ']', JSON.stringify(a)); });
  const approved = (layer, dev, id) => approvals.find(a => a.layer === layer && a.device === dev && a.id === id && a.reason && a.approvedBy && !/pending|todo|tbd/i.test(a.approvedBy));
  const usedApprovals = new Set();

  const layerOut = {};
  for (const [layer, spec] of Object.entries(layersCfg)) {
    const L = input.layers && input.layers[layer];
    const lo = layerOut[layer] = { label: spec.label || layer, ran: !!L, summary: null, devices: {}, meta: L && L.meta || {}, notes: (L && L.notes) || [], recipes: L && L.recipes || null };
    if (!L) { P('no results for this layer', layer, input.layerErrors && input.layerErrors[layer] || 'results file missing'); continue; }
    if (L.app !== cfg.app) P('results are for another app', layer, String(L.app));
    if (L.layer !== layer) P('results are for another layer', layer, String(L.layer));
    const m = L.meta || {};
    for (const [k, want] of [['commit', cfg.commit], ['tree', cfg.tree], ['indexSha256', cfg.indexSha256], ['version', cfg.version]])
      if (m[k] !== want) P('results name a different ' + (k === 'indexSha256' ? 'page hash' : k), layer, 'results: ' + m[k] + ', candidate: ' + want);
    if (input.runId && String(m.runId) !== String(input.runId)) P('results come from another run', layer, 'results: ' + m.runId + ', this run: ' + input.runId);
    const tests = Array.isArray(L.tests) ? L.tests : [];
    if (!tests.length) P('results list no tests', layer);
    const seen = new Map();
    for (const t of tests) {
      if (!STATUSES.has(t.status)) P('unknown test status', layer + '/' + t.device + '/' + t.id, String(t.status));
      const k = t.device + '|' + t.id;
      if (seen.has(k)) P('the same test is listed twice', layer + '/' + t.device + '/' + t.id); else seen.set(k, t);
      if (t.status === 'PASS' && t.input === 'direct') functionalOnly.push({ layer, device: t.device, id: t.id, taps: t.directTaps || [] });
    }
    const req = spec.devices || {}, adv = spec.advisoryDevices || {};
    if (!Object.keys(req).length) P('candidate file lists no required devices', layer);
    // setup failures (a runner that couldn't start) are always problems
    tests.filter(t => !req[t.device] && !adv[t.device] && t.status !== 'PASS' && t.status !== 'NOT RUN').forEach(t => P('the runner reported a failure outside the device tests', layer + '/' + t.device + '/' + t.id, firstLine(t.error)));
    for (const [dev, ids] of Object.entries({ ...req, ...adv })) {
      const isAdv = !req[dev];
      const dOut = lo.devices[dev] = { advisory: isAdv, tests: [] };
      const mine = tests.filter(t => t.device === dev);
      const flag = (what, where, detail) => isAdv ? advisories.push({ what, where, detail: detail || '' }) : P(what, where, detail);
      if (!mine.length) { flag('device did not run', layer + '/' + dev); continue; }
      for (const id of ids) {
        const t = seen.get(dev + '|' + id);
        if (!t) { flag('required test missing', layer + '/' + dev + '/' + id); continue; }
        dOut.tests.push(t);
        if (t.status === 'PASS') continue;
        if (t.status === 'NOT RUN') {
          const a = approved(layer, dev, id);
          if (a) { usedApprovals.add(a); notes.push('NOT RUN, approved by ' + a.approvedBy + ': ' + layer + '/' + dev + '/' + id + ' (' + a.reason + ')'); }
          else flag('NOT RUN without an approved exception', layer + '/' + dev + '/' + id, firstLine(t.error));
          continue;
        }
        flag(t.status === 'FAIL' ? 'test failed' : 'test blocked by an earlier failure', layer + '/' + dev + '/' + id, firstLine(t.error) + (t.screenshot ? ' (screenshot ' + t.screenshot + ')' : ''));
      }
      // tests run that the candidate file doesn't know about must still pass
      mine.filter(t => !ids.includes(t.id) && t.status !== 'PASS').forEach(t => flag('an extra test did not pass', layer + '/' + dev + '/' + t.id, firstLine(t.error)));
    }
    // evidence files
    const evDir = input.evidence && input.evidence[layer];
    if (evDir) for (const f of spec.evidence || []) {
      const p = path.join(evDir, f);
      let ok = false; try { ok = fs.statSync(p).size > 0; } catch (e) {}
      if (!ok) P('evidence file missing or empty', layer + '/' + f);
    }
    else if ((spec.evidence || []).length) P('evidence folder not given, so evidence was not checked', layer);
    const count = list => { const by = s => list.filter(t => t.status === s).length; return { passed: by('PASS'), failed: by('FAIL'), blocked: by('BLOCKED'), notRun: by('NOT RUN'), functionalOnly: list.filter(t => t.status === 'PASS' && t.input === 'direct').length }; };
    lo.summary = count(tests.filter(t => !adv[t.device]));
    lo.advisorySummary = Object.keys(adv).length ? count(tests.filter(t => adv[t.device])) : null;
  }
  approvals.filter(a => !usedApprovals.has(a)).forEach(a => notes.push('approved NOT RUN exception not needed this run: ' + a.layer + '/' + a.device + '/' + a.id));

  // self-check: the previous candidate must fail the checks that prove the new fixes
  const sc = cfg.selfcheck;
  if (sc) {
    const S = input.selfcheck;
    if (!S) P('self-check results missing', 'selfcheck', input.selfcheckError || '');
    else {
      if ((S.meta || {}).indexSha256 !== sc.indexSha256) P('self-check ran on the wrong build', 'selfcheck', 'page hash ' + (S.meta || {}).indexSha256 + ', expected ' + sc.indexSha256);
      if ((S.meta || {}).version !== sc.version) P('self-check ran with the wrong version', 'selfcheck', String((S.meta || {}).version));
      for (const dev of sc.devices || []) for (const id of sc.mustFail || []) {
        const t = (S.tests || []).find(x => x.device === dev && x.id === id);
        if (!t || t.status !== 'FAIL') P('self-check did not catch the previous build', 'selfcheck/' + dev + '/' + id, t ? 'status ' + t.status : 'not run');
      }
    }
  }
  // the book tester must catch the build Dave found the problems in
  const bc = cfg.bookcheck;
  if (bc) {
    const S = input.bookcheck;
    if (!S) P('book self-check results missing', 'bookcheck');
    else { if ((S.meta || {}).version !== bc.version || (S.meta || {}).commit !== bc.commit) P('book self-check ran on the wrong build', 'bookcheck', (S.meta || {}).version + ' ' + (S.meta || {}).commit);
      for (const dev of bc.books || []) for (const id of bc.mustFail || []) { const t = (S.tests || []).find(x => x.device === dev && x.id === id); if (!t || t.status !== 'FAIL') P('the book tester did not catch the build with known problems', 'bookcheck/' + dev + '/' + id, t ? 'status ' + t.status : 'not run'); } }
  }
  // reused results must be for the same commit
  for (const r of cfg.reused || []) if (r.commit !== cfg.commit) P('reused results are for another commit', 'reused: ' + r.what, String(r.commit));
  if (!(cfg.physicalOnly || []).length) notes.push('the candidate file lists no physical-only checks');
  return finish();

  function finish() {
    return { verdict: problems.length ? 'FAIL' : 'PASS', problems, advisories, notes, functionalOnly, layers: layerOut };
  }
}
const firstLine = e => String(e || '').replace(/\x1b\[[0-9;]*m/g, '').split('\n')[0].slice(0, 220);
const cell = s => String(s == null ? '' : s).replace(/\|/g, '/').replace(/\n/g, ' ');

function render(cfg, v, input) {
  const name = cfg.appName || cfg.app;
  let md = '# ' + name + ' ' + cfg.version + ': automated release-readiness report\n\n';
  md += 'Candidate `' + cfg.commit + '` (tree `' + cfg.tree + '`), page SHA-256 `' + cfg.indexSha256 + '`.';
  if (input.runUrl) md += ' Run: ' + input.runUrl + ' (full screenshots and PDFs are this run\'s artifacts, kept 30 days).';
  md += ' Generated ' + new Date().toISOString() + '.\n\n';
  md += '## Verdict: ' + (v.verdict === 'PASS' ? '**PASS** (automated layers)' : '**FAIL**') + '\n\n';
  if (v.verdict === 'PASS') md += 'Every required device ran every required check on the right build, with network isolation verified first and evidence present. This is not a physical-device result: see the last section.\n\n';
  else md += v.problems.length + ' problem' + (v.problems.length === 1 ? '' : 's') + ' (also in BUGS.md):\n\n' + v.problems.map(p => '- **' + p.what + '** · ' + p.where + (p.detail ? ' · ' + p.detail : '')).join('\n') + '\n\n';
  if (v.functionalOnly.length) md += '**Functional checks only** (a tap was refused, so the click was dispatched straight to the element; the app\'s behaviour was checked, a finger\'s tap was not):\n' + v.functionalOnly.map(f => '- ' + f.layer + '/' + f.device + '/' + f.id + ': ' + f.taps.join(', ')).join('\n') + '\n\n';
  md += 'All taps in both layers are simulated input (desktop: pointer events at the element\'s position; emulator: input sent through Chrome\'s DevTools protocol, except the boxes and keyboard checks, whose touches go through Android\'s own input), not a real touchscreen.\n\n';
  if (v.advisories.length) md += '**Advisory findings** (devices that don\'t decide this candidate\'s verdict; see why below):\n' + v.advisories.map(p => '- ' + p.what + ' · ' + p.where + (p.detail ? ' · ' + p.detail : '')).join('\n') + '\n\n' + (cfg.advisoryWhy ? '_Why advisory:_ ' + cfg.advisoryWhy + '\n\n' : '');
  if (v.notes.length) md += v.notes.map(n => '- ' + n).join('\n') + '\n\n';
  md += '## Summary\n\n| Layer | Result | Checks |\n|---|---|---|\n';
  (cfg.reused || []).forEach(r => { md += '| ' + cell(r.what) + ' (reused, not rerun) | ' + cell(r.result) + ' | ' + cell(r.detail) + ' |\n'; });
  for (const [layer, lo] of Object.entries(v.layers)) {
    const s = lo.summary;
    const bad = v.problems.some(p => p.where.startsWith(layer));
    const fmt = x => x.passed + ' passed (' + x.functionalOnly + ' functional only), ' + x.failed + ' failed, ' + x.blocked + ' blocked, ' + x.notRun + ' not run';
    md += '| ' + cell(lo.label) + ' | ' + (!lo.ran ? 'did not run' : bad ? 'NOT PASSED' : 'PASS') + ' | ' + (s ? 'required: ' + fmt(s) + (lo.advisorySummary ? '; advisory: ' + fmt(lo.advisorySummary) : '') : '') + ' |\n';
  }
  if (cfg.selfcheck) md += '| Self-check on ' + cfg.selfcheck.version + ' (must fail) | ' + (v.problems.some(p => p.where.startsWith('selfcheck')) ? 'NOT PASSED' : 'PASS') + ' | ' + (input.selfcheck ? JSON.stringify(input.selfcheck.summary) : 'no results') + ' |\n';
  if (cfg.bookcheck) md += '| Book tester on ' + cfg.bookcheck.version + ' (must fail) | ' + (v.problems.some(p => p.where.startsWith('bookcheck')) ? 'NOT PASSED' : 'PASS') + ' | ' + (input.bookcheck ? JSON.stringify(input.bookcheck.summary) : 'no results') + ' |\n';
  md += '| Physical Samsung | not tested by the bot | see the last section |\n\n';
  if (input.widths) md += widthsTable(input.widths, cfg);
  for (const [layer, lo] of Object.entries(v.layers)) {
    if (!lo.ran) continue;
    md += '## ' + lo.label + '\n\n';
    for (const [k, val] of Object.entries(lo.meta)) md += '- ' + k + ': ' + cell(val) + '\n';
    if (lo.recipes) md += '\n**' + lo.recipes.converted + ' recipes converted: ' + lo.recipes.right + ' right with no questions, ' + lo.recipes.asked + ' where YumYum asked about a line, ' + lo.recipes.wrong + ' wrong.**\n';
    if (lo.notes.length) md += '\n**Notes** (not failures):\n' + lo.notes.map(n => '- ' + cell(n)).join('\n') + '\n';
    md += '\n| Device | Test | Result |\n|---|---|---|\n';
    for (const [dev, d] of Object.entries(lo.devices)) for (const t of d.tests) md += '| ' + dev + (d.advisory ? ' (advisory)' : '') + ' | ' + t.id + ': ' + cell(t.name) + ' | ' + t.status + (t.status === 'PASS' && t.input === 'direct' ? ' (functional only)' : '') + (t.status !== 'PASS' && t.error ? ': ' + cell(firstLine(t.error)).slice(0, 160) : '') + ' |\n';
    md += '\n';
  }
  md += '## Physical Samsung only (not tested by the bot)\n\n' + (cfg.physicalOnly || []).map(x => '- ' + x).join('\n') + '\n';
  return md;
}

function widthsTable(w, cfg) {
  let md = '## Narrow screens (130% zoom): candidate vs the live ' + ((cfg.baseline || {}).version || 'baseline') + '\n\n';
  md += 'Page width in CSS pixels on each screen, measured without the preview-only tools (real app) and with them (preview). Wider than the screen means sideways scrolling.\n\n| Screen width | Screen | Candidate real | Candidate preview | Baseline real | Same as baseline? |\n|---|---|---|---|---|---|\n';
  for (const r of w.rows || []) md += '| ' + r.width + ' | ' + r.screen + ' | ' + r.cand.real + (r.cand.real > r.width ? ' ⚠' : '') + ' | ' + r.cand.full + ' | ' + (r.base ? r.base.real + (r.base.real > r.width ? ' ⚠' : '') : 'n/a') + ' | ' + (r.base ? (r.cand.real <= r.width ? 'fits' : r.base.real >= r.cand.real ? 'yes, pre-existing' : 'NO, worse than baseline') : '') + ' |\n';
  if (w.sticking && w.sticking.length) md += '\nSticking out on the candidate: ' + w.sticking.map(cell).join('; ') + '\n';
  return md + '\n';
}

function bugs(cfg, v, input) {
  const all = [...v.problems.map(p => ({ ...p, kind: 'problem' })), ...v.advisories.map(p => ({ ...p, kind: 'advisory' })), ...v.functionalOnly.map(f => ({ what: 'tap refused, checked functionally only', where: f.layer + '/' + f.device + '/' + f.id, detail: f.taps.join(', '), kind: 'functional-only' }))];
  if (!all.length) return '# Bug reports\n\nNone. Verdict ' + v.verdict + '.\n';
  let md = '# Bug reports (' + (cfg.appName || cfg.app) + ' ' + cfg.version + ')\n\nGenerated by the QA bot. Synthetic data only. Evidence: the run\'s artifacts' + (input.runUrl ? ' at ' + input.runUrl : '') + '.\n\n';
  all.forEach((b, i) => {
    const [layer, dev] = b.where.split('/');
    md += '## BUG-' + (input.runId || 'local') + '-' + String(i + 1).padStart(2, '0') + ' [' + b.kind + '] ' + b.what + '\n\n- Where: ' + b.where + '\n';
    if (b.detail) md += '- Detail: ' + cell(b.detail) + '\n';
    if (layer === 'simulated' && dev) md += '- Reproduce: `QA_DEVICES=' + dev + ' node qa/run-sim.cjs <candidate folder> qa-evidence/simulated`\n';
    if (layer === 'books' && dev) md += '- Reproduce: `QA_BOOKS=' + dev + ' node qa/run-books.cjs <candidate folder> qa-evidence/books` (every recipe\'s result: recipes.json)\n';
    if (layer === 'emulator') md += '- Reproduce: the emulator job in .github/workflows/qa-bot.yml (run-android.cjs)\n';
    md += '\n';
  });
  return md;
}

function readJson(f) { return JSON.parse(fs.readFileSync(f, 'utf8')); }

function main(argv) {
  const a = { layers: {}, evidence: {} };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i], val = argv[i + 1];
    if (k === '--layer' || k === '--evidence') { const [n, p] = String(val).split('='); a[k === '--layer' ? 'layers' : 'evidence'][n] = p; i++; }
    else if (k.startsWith('--')) { a[k.slice(2).replace(/-(.)/g, (m, c) => c.toUpperCase())] = val; i++; }
  }
  if (!a.candidate || !a.out) throw new Error('usage: --candidate <file> --out <dir> --layer name=<results.json> ...');
  const cfg = readJson(a.candidate);
  const input = { layers: {}, layerErrors: {}, evidence: a.evidence, runId: a.runId, runUrl: a.runUrl };
  for (const [n, f] of Object.entries(a.layers)) { try { input.layers[n] = readJson(f); } catch (e) { input.layerErrors[n] = (e.code === 'ENOENT' ? 'no file at ' : 'unreadable: ') + f; } }
  if (a.bookcheck) { try { input.bookcheck = readJson(a.bookcheck); } catch (e) {} }
  if (a.selfcheck) { try { input.selfcheck = readJson(a.selfcheck); } catch (e) { input.selfcheckError = 'no readable file at ' + a.selfcheck; } }
  if (a.widths) { try { input.widths = readJson(a.widths); } catch (e) { input.widths = null; } }
  const v = evaluate(cfg, input);
  fs.mkdirSync(a.out, { recursive: true });
  fs.writeFileSync(path.join(a.out, 'REPORT.md'), render(cfg, v, input));
  fs.writeFileSync(path.join(a.out, 'BUGS.md'), bugs(cfg, v, input));
  fs.writeFileSync(path.join(a.out, 'verdict.json'), JSON.stringify({ app: cfg.app, version: cfg.version, commit: cfg.commit, tree: cfg.tree, indexSha256: cfg.indexSha256, runId: a.runId || 'local', runUrl: a.runUrl || null, verdict: v.verdict, problems: v.problems, advisories: v.advisories, functionalOnly: v.functionalOnly, notes: v.notes, summary: Object.fromEntries(Object.entries(v.layers).map(([k, l]) => [k, { required: l.summary, advisory: l.advisorySummary }])) }, null, 2));
  console.log('verdict: ' + v.verdict + (v.problems.length ? ' (' + v.problems.length + ' problems)' : '') + (v.advisories.length ? ', ' + v.advisories.length + ' advisory' : ''));
  return v.verdict === 'PASS' ? 0 : 1;
}

module.exports = { evaluate, render, bugs, main };
if (require.main === module) {
  try { process.exitCode = main(process.argv.slice(2)); }
  catch (e) { console.error('report generator failed: ' + (e && e.stack || e)); process.exitCode = 2; }
}
