// Self-tests for the QA bot itself (no browser, a few seconds): the report must refuse every kind of bad or incomplete
// result, the recorder must record failures and direct taps honestly, and the secret scan must catch what it's for.
// node qa/selftest/bot.test.cjs   (run first in CI; nothing else runs if it fails)
'use strict';
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { evaluate, main } = require('../report.cjs');
const { recorder } = require('../lib/harness.cjs');
const { scanText, scanDir } = require('../lib/scan.cjs');

let n = 0, failed = 0;
const t = async (name, fn) => { n++; try { await fn(); console.log('ok   ' + name); } catch (e) { failed++; console.error('FAIL ' + name + '\n     ' + String(e.message || e).split('\n')[0]); } };
const clone = o => JSON.parse(JSON.stringify(o));

// a small, complete, passing candidate and its results
const C = '1'.repeat(40), T = '2'.repeat(40), H = '3'.repeat(64), H2 = '4'.repeat(64);
const CFG = {
  app: 'demo', appName: 'Demo', version: '9.9.9', commit: C, tree: T, indexSha256: H,
  layers: {
    simulated: { label: 'Simulated', devices: { phone: ['network', 'a', 'b'], tablet: ['network', 'a', 'b', 'rail'] }, advisoryDevices: { zoom: ['network', 'a'] }, evidence: ['results.json', 'phone-a.pdf'] },
    emulator: { label: 'Emulator', devices: { 'emu-phone': ['network', 'a', 'gem'] }, evidence: ['results.json'] },
  },
  notRunApproved: [],
  selfcheck: { version: '9.9.8', indexSha256: H2, devices: ['phone'], mustFail: ['a'] },
  reused: [{ what: 'regression', commit: C, result: 'PASS', detail: 'x' }],
  physicalOnly: ['share menu'],
};
const meta = (extra) => ({ commit: C, tree: T, indexSha256: H, version: '9.9.9', runId: '77', ...extra });
const pass = (device, id) => ({ device, id, name: id, status: 'PASS' });
function goodInput(dir) {
  const sim = { app: 'demo', layer: 'simulated', meta: meta(), tests: [...['network', 'a', 'b'].map(i => pass('phone', i)), ...['network', 'a', 'b', 'rail'].map(i => pass('tablet', i)), ...['network', 'a'].map(i => pass('zoom', i))] };
  const emu = { app: 'demo', layer: 'emulator', meta: meta(), tests: ['network', 'a', 'gem'].map(i => pass('emu-phone', i)) };
  const self = { app: 'demo', layer: 'simulated', meta: { indexSha256: H2, version: '9.9.8' }, tests: [{ device: 'phone', id: 'a', status: 'FAIL', error: 'x' }], summary: { failed: 1 } };
  return { layers: { simulated: sim, emulator: emu }, selfcheck: self, runId: '77', evidence: dir ? { simulated: dir, emulator: dir } : {} };
}
const evDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-ev-'));
['results.json', 'phone-a.pdf'].forEach(f => fs.writeFileSync(path.join(evDir, f), 'x'));
const verdictOf = (mut, cfgMut) => { const cfg = clone(CFG), inp = goodInput(evDir); if (cfgMut) cfgMut(cfg); if (mut) mut(inp); return evaluate(cfg, inp); };
const fails = (v, re) => { assert.equal(v.verdict, 'FAIL', 'expected FAIL'); assert.ok(v.problems.some(p => re.test(p.what + ' ' + p.where + ' ' + p.detail)), 'no problem matching ' + re + ': ' + JSON.stringify(v.problems)); };

(async () => {
  await t('complete, matching results pass', () => { const v = verdictOf(); assert.equal(v.verdict, 'PASS', JSON.stringify(v.problems)); });

  // identity
  await t('wrong commit fails', () => fails(verdictOf(i => { i.layers.emulator.meta.commit = 'f'.repeat(40); }), /different commit/));
  await t('wrong tree fails', () => fails(verdictOf(i => { i.layers.simulated.meta.tree = 'f'.repeat(40); }), /different tree/));
  await t('wrong page hash fails', () => fails(verdictOf(i => { i.layers.simulated.meta.indexSha256 = 'f'.repeat(64); }), /different page hash/));
  await t('wrong version fails', () => fails(verdictOf(i => { i.layers.emulator.meta.version = '9.9.8'; }), /different version/));
  await t('results from another run fail', () => fails(verdictOf(i => { i.layers.simulated.meta.runId = '76'; }), /another run/));
  await t('results for another app fail', () => fails(verdictOf(i => { i.layers.simulated.app = 'other'; }), /another app/));
  await t('a malformed candidate file fails', () => fails(verdictOf(null, c => { c.commit = 'abc'; }), /40-character/));
  await t('reused results for another commit fail', () => fails(verdictOf(null, c => { c.reused[0].commit = 'e'.repeat(40); }), /reused results/));

  // coverage
  await t('a missing layer fails', () => fails(verdictOf(i => { delete i.layers.emulator; }), /no results for this layer/));
  await t('a missing device fails', () => fails(verdictOf(i => { i.layers.simulated.tests = i.layers.simulated.tests.filter(x => x.device !== 'tablet'); }), /device did not run.*tablet/));
  await t('a missing test id fails', () => fails(verdictOf(i => { i.layers.simulated.tests = i.layers.simulated.tests.filter(x => !(x.device === 'tablet' && x.id === 'rail')); }), /required test missing.*rail/));
  await t('a test listed twice fails', () => fails(verdictOf(i => { i.layers.emulator.tests.push(pass('emu-phone', 'a')); }), /listed twice/));
  await t('no tests at all fails', () => fails(verdictOf(i => { i.layers.emulator.tests = []; }), /no tests/));
  await t('an unknown status fails', () => fails(verdictOf(i => { i.layers.emulator.tests[1].status = 'SKIPPED'; }), /unknown test status/));
  await t('a missing network check fails', () => fails(verdictOf(i => { i.layers.simulated.tests = i.layers.simulated.tests.filter(x => !(x.device === 'phone' && x.id === 'network')); }), /required test missing.*network/));

  // failures and NOT RUN
  await t('an intentionally failing test fails the verdict', () => fails(verdictOf(i => { Object.assign(i.layers.simulated.tests[1], { status: 'FAIL', error: 'planted failure' }); }), /test failed.*planted/));
  await t('a blocked test fails the verdict', () => fails(verdictOf(i => { Object.assign(i.layers.emulator.tests[2], { status: 'BLOCKED', error: 'needs: a' }); }), /blocked/));
  await t('a setup failure outside the devices fails', () => fails(verdictOf(i => { i.layers.emulator.tests.push({ device: 'emulator', id: 'setup', status: 'FAIL', error: 'no device' }); }), /outside the device tests/));
  await t('NOT RUN without approval fails', () => fails(verdictOf(i => { Object.assign(i.layers.emulator.tests[2], { status: 'NOT RUN', error: 'needs https' }); }), /NOT RUN without an approved exception/));
  await t('NOT RUN with an approval passes, and is reported', () => { const v = verdictOf(i => { Object.assign(i.layers.emulator.tests[2], { status: 'NOT RUN', error: 'needs https' }); }, c => { c.notRunApproved = [{ layer: 'emulator', device: 'emu-phone', id: 'gem', reason: 'needs https', approvedBy: 'ChatGPT, Dec 25' }]; }); assert.equal(v.verdict, 'PASS', JSON.stringify(v.problems)); assert.ok(v.notes.some(x => /approved by ChatGPT/.test(x))); });
  await t('an approval marked pending is not an approval', () => fails(verdictOf(i => { Object.assign(i.layers.emulator.tests[2], { status: 'NOT RUN' }); }, c => { c.notRunApproved = [{ layer: 'emulator', device: 'emu-phone', id: 'gem', reason: 'x', approvedBy: 'pending ChatGPT' }]; }), /not approved/));
  await t('an approval for another test does not cover this one', () => fails(verdictOf(i => { Object.assign(i.layers.emulator.tests[2], { status: 'NOT RUN' }); }, c => { c.notRunApproved = [{ layer: 'emulator', device: 'emu-phone', id: 'a', reason: 'x', approvedBy: 'ChatGPT' }]; }), /NOT RUN without/));
  await t('excessive NOT RUN (all tests) fails', () => fails(verdictOf(i => { i.layers.emulator.tests.forEach(x => { x.status = 'NOT RUN'; }); }), /NOT RUN without/));

  // advisory devices
  await t('an advisory device failing is listed but does not fail the verdict', () => { const v = verdictOf(i => { Object.assign(i.layers.simulated.tests.find(x => x.device === 'zoom' && x.id === 'a'), { status: 'FAIL', error: 'too wide' }); }); assert.equal(v.verdict, 'PASS'); assert.ok(v.advisories.some(a => /zoom\/a/.test(a.where))); });
  await t('a required device can not be made advisory by its results', () => fails(verdictOf(i => { const x = i.layers.simulated.tests.find(y => y.device === 'phone' && y.id === 'b'); x.status = 'FAIL'; x.advisory = true; }), /test failed/));

  // direct taps
  await t('a direct tap is a functional check only, never a verified tap', () => { const v = verdictOf(i => { Object.assign(i.layers.simulated.tests[1], { input: 'direct', directTaps: ['tab "me"'] }); }); assert.equal(v.verdict, 'PASS'); assert.equal(v.functionalOnly.length, 1); const md = require('../report.cjs').render(CFG, v, goodInput(evDir)); assert.match(md, /Functional checks only/); assert.match(md, /not a real touchscreen/); });

  // evidence and self-check
  await t('a missing evidence file fails', () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-ev-')); fs.writeFileSync(path.join(d, 'results.json'), 'x'); fails(verdictOf(i => { i.evidence = { simulated: d, emulator: d }; }), /evidence file missing.*phone-a\.pdf/); });
  await t('an empty evidence file fails', () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-ev-')); fs.writeFileSync(path.join(d, 'results.json'), 'x'); fs.writeFileSync(path.join(d, 'phone-a.pdf'), ''); fails(verdictOf(i => { i.evidence = { simulated: d, emulator: d }; }), /missing or empty/); });
  await t('evidence not checked at all fails', () => fails(verdictOf(i => { i.evidence = {}; }), /evidence folder not given/));
  await t('a missing self-check fails', () => fails(verdictOf(i => { delete i.selfcheck; }), /self-check results missing/));
  await t('a self-check that catches nothing fails', () => fails(verdictOf(i => { i.selfcheck.tests[0].status = 'PASS'; }), /did not catch/));
  await t('a self-check on the wrong build fails', () => fails(verdictOf(i => { i.selfcheck.meta.indexSha256 = H; }), /wrong build/));

  // the command line: files written, exit codes, unreadable input
  await t('command line: PASS exits 0 and writes REPORT.md, BUGS.md, verdict.json', () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-cli-')), inp = goodInput(evDir);
    fs.writeFileSync(path.join(d, 'c.json'), JSON.stringify(CFG)); fs.writeFileSync(path.join(d, 's.json'), JSON.stringify(inp.layers.simulated)); fs.writeFileSync(path.join(d, 'e.json'), JSON.stringify(inp.layers.emulator)); fs.writeFileSync(path.join(d, 'x.json'), JSON.stringify(inp.selfcheck));
    const code = main(['--candidate', path.join(d, 'c.json'), '--out', path.join(d, 'out'), '--layer', 'simulated=' + path.join(d, 's.json'), '--layer', 'emulator=' + path.join(d, 'e.json'), '--evidence', 'simulated=' + evDir, '--evidence', 'emulator=' + evDir, '--selfcheck', path.join(d, 'x.json'), '--run-id', '77']);
    assert.equal(code, 0); for (const f of ['REPORT.md', 'BUGS.md', 'verdict.json']) assert.ok(fs.statSync(path.join(d, 'out', f)).size > 0, f);
    assert.equal(JSON.parse(fs.readFileSync(path.join(d, 'out', 'verdict.json'))).verdict, 'PASS');
  });
  await t('command line: a results file that is missing exits 1', () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-cli-')); fs.writeFileSync(path.join(d, 'c.json'), JSON.stringify(CFG));
    const code = main(['--candidate', path.join(d, 'c.json'), '--out', path.join(d, 'out'), '--layer', 'simulated=' + path.join(d, 'nope.json'), '--layer', 'emulator=' + path.join(d, 'nope2.json')]);
    assert.equal(code, 1); assert.match(fs.readFileSync(path.join(d, 'out', 'BUGS.md'), 'utf8'), /no results for this layer/);
  });
  await t('command line: a broken results file exits 1, not a crash that passes', () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-cli-')); fs.writeFileSync(path.join(d, 'c.json'), JSON.stringify(CFG)); fs.writeFileSync(path.join(d, 's.json'), '{not json');
    assert.equal(main(['--candidate', path.join(d, 'c.json'), '--out', path.join(d, 'out'), '--layer', 'simulated=' + path.join(d, 's.json')]), 1);
  });
  await t('command line: the generator itself failing exits non-zero', () => {
    let code = 0; try { execFileSync(process.execPath, [path.join(__dirname, '..', 'report.cjs'), '--candidate', '/nonexistent.json', '--out', os.tmpdir()], { stdio: 'pipe' }); } catch (e) { code = e.status; }
    assert.equal(code, 2);
  });

  // the recorder
  await t('recorder: a failing test is FAIL, what needs it is BLOCKED, a direct tap is marked', async () => {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-rec-')), rec = recorder({ app: 'demo', layer: 'simulated', out });
    await rec.run('phone', null, 'network', 'net', async () => {});
    await rec.run('phone', null, 'a', 'a', async () => { rec.mark({ direct: 'tab' }); });
    await rec.run('phone', null, 'b', 'b', async () => { throw new Error('planted'); });
    await rec.run('phone', null, 'c', 'c', async () => {}, ['b']);
    const r = rec.finish();
    assert.deepEqual(r.tests.map(x => x.id + ':' + x.status), ['network:PASS', 'a:PASS', 'b:FAIL', 'c:BLOCKED']);
    assert.equal(r.tests[1].input, 'direct'); assert.equal(r.tests[0].input, undefined);
    assert.deepEqual(r.summary, { passed: 2, failed: 1, blocked: 1, notRun: 0, directTaps: 1 });
    assert.ok(fs.existsSync(path.join(out, 'results.json')));
  });

  // the secret scan
  const fake = (p) => p.join('');
  await t('scan: catches a recovery code, keys, tokens and emails', () => {
    for (const s of [fake(['YUM-', 'AB12-CD34-EF56-GH78']), fake(['ART-', 'AB12-CD34-EF56-GH78']), fake(['AIza', 'SyA1234567890abcdefghijklmnopqrstuv']), fake(['ghp_', 'a'.repeat(36)]), fake(['vercel_blob_rw_', 'abcdefghijkl']), fake(['dave', '@example.org'])])
      assert.ok(scanText(s).length, 'missed ' + s.slice(0, 8));
  });
  await t('scan: no false alarm on GitHub noreply addresses or normal results', () => { assert.deepEqual(scanText('djvas1975@users.noreply.github.com PASS 2 cups flour (250 g)'), []); });
  await t('scan: finds a planted code inside a folder', () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-scan-')); fs.writeFileSync(path.join(d, 'REPORT.md'), 'ok ' + fake(['YUM-', 'ZZ99-YY88-XX77-WW66'])); assert.equal(scanDir(d).length, 1); });

  await t('scan: reads a PNG\'s text chunks, not its pixel bytes', () => {
    const zlib = require('node:zlib'), crc = b => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } c = 0xffffffff; for (const x of b) c = t[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (type, data) => { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type, 'latin1'), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(1, 0); ihdr.writeUInt32BE(1, 4); ihdr[8] = 8; ihdr[9] = 0;
    const png = extra => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), ...extra, chunk('IDAT', zlib.deflateSync(Buffer.concat([Buffer.from([0]), Buffer.from('ab@cd.ef', 'latin1')]))), chunk('IEND', Buffer.alloc(0))]);
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-scan-'));
    fs.writeFileSync(path.join(d, 'clean.png'), png([]));
    assert.equal(scanDir(d).length, 0, 'pixel bytes counted as text');
    fs.writeFileSync(path.join(d, 'bad.png'), png([chunk('tEXt', Buffer.from('Comment\0' + fake(['someone', '@example.org']), 'latin1'))]));
    assert.equal(scanDir(d).length, 1, 'a text chunk with an email was missed');
  });

  // the Android finger: it finds where the page is from two taps, whatever the bar, zoom or rotation, and refuses a bad answer
  await t('Android finger: measured from two taps, upright and sideways, at any zoom', async () => {
    const { adbFinger } = require('../yumyum/boxes.cjs');
    for (const [wide, k, ax, ay] of [[false, 2.625, 0, 213], [false, 3.4125, 0, 240], [true, 2.625, 136, 150]]) {
      const glass = [], cmds = [], page = { evaluate: async f => /innerWidth/.test(String(f)) ? wide : /return|=> window\.__qaGlass$/.test(String(f)) ? glass : undefined, waitForFunction: async () => {}, waitForTimeout: async () => {} };
      const f = adbFinger(page, c => { cmds.push(c); const m = c.match(/^input tap (\d+) (\d+)$/); if (m) glass.push([(m[1] - ax) / k, (m[2] - ay) / k]); return c === 'wm size' ? 'Physical size: 1080x2400' : ''; });
      await f.calibrate(); const m = f.map(); assert.ok(Math.abs(m.k - k) < 0.01 && Math.abs(m.ax - ax) < 1 && Math.abs(m.ay - ay) < 1, JSON.stringify(m));
      await f.drag({ x: 10, y: 20 }, { x: 100, y: 200 }); const w = cmds.pop().split(' '); assert.equal(w.slice(0, 2).concat(w[6]).join(' '), 'input swipe 700'); [ax + 10 * k, ay + 20 * k, ax + 100 * k, ay + 200 * k].forEach((v, i) => assert.ok(Math.abs(+w[i + 2] - v) <= 1.5, 'within a pixel or so'));
      await f.drag({ x: 10, y: 20 }, { x: 100, y: 200 }, 'cancel'); assert.match(cmds.pop(), /^input motionevent DOWN .*MOVE .*CANCEL \d+ \d+$/);
    }
    const bad = adbFinger({ evaluate: async f => /innerWidth/.test(String(f)) ? false : [[10, 10], [11, 400]], waitForFunction: async () => {}, waitForTimeout: async () => {} }, () => 'Physical size: 1080x2400'); await assert.rejects(bad.calibrate(), /isn't where the taps say/);
  });

  // the keyboard check only counts a keyboard Android says is up, and its touches are measured above it
  await t('on-screen keyboard: Android\'s own word for it, and taps measured above it', async () => {
    const { imeUp, RECIPES } = require('../yumyum/keyboard.cjs'), { adbFinger } = require('../yumyum/boxes.cjs');
    assert.deepEqual(['mInputShown=true', 'mImeWindowVis=3', 'mInputShown=false mImeWindowVis=0', 'mImeWindowVis=1', ''].map(imeUp), [true, true, false, false, false]); assert.ok(Object.values(RECIPES).every(r => r.ing.length === 3 && r.steps.length === 3 && !/['%]/.test(JSON.stringify(r))));
    const taps = [], glass = [], page = { evaluate: async f => /innerWidth/.test(String(f)) ? false : /=> window\.__qaGlass$/.test(String(f)) ? glass : undefined, waitForFunction: async () => {}, waitForTimeout: async () => {} }, f = adbFinger(page, c => { assert.doesNotMatch(c, /uiautomator/); const m = c.match(/^input tap (\d+) (\d+)$/); if (m) { taps.push(+m[2]); glass.push([m[1] / 2.625, (m[2] - 213) / 2.625]); } return 'Physical size: 1080x2400'; });
    await f.calibrate({ at: [0.24, 0.36], card: false }); assert.ok(taps.length === 2 && Math.max(...taps) < 2400 * 0.4, taps.join());
  });

  // the candidate file in the repo is itself well formed
  await t('qa/candidate.json is complete', () => {
    const c = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'candidate.json'), 'utf8'));
    const v = evaluate(c, { layers: {}, evidence: {} });
    const own = v.problems.filter(p => /candidate\.json/.test(p.where));
    assert.deepEqual(own, []);
    for (const [l, s] of Object.entries(c.layers)) for (const ids of Object.values(s.devices)) assert.equal(ids[0], 'network', l + ': the network check must come first');
  });

  console.log('\n' + (n - failed) + ' of ' + n + ' bot self-tests passed');
  process.exitCode = failed ? 1 : 0;
})();
