// QA bot harness (shared by every app and every layer). Started by ChatGPT as YumYum QA bot v1.0; generalized by Claude
// (v1.1, Dec 25, 2026). No app code here, no network beyond loopback, no secrets.
//
// Layers (always reported, never mixed up):
//   simulated  desktop Chromium with phone/tablet sizes and touch. Fast and exact, but not Android.
//   emulator   Chrome for Android on an Android emulator (AVD) on GitHub's machines: real Android Chrome, real
//              Android print screen and rotation, no Samsung parts and no installed app.
//   physical   Dave's own Samsung phone or tablet. Only what the other two can't reach (see the app's physical list).
'use strict';
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), https = require('node:https');
const crypto = require('node:crypto'), assert = require('node:assert/strict'), { execFileSync } = require('node:child_process');

// a loopback server for the app's own page and pretend API answers. https uses a throwaway self-signed certificate.
// root: the candidate's folder, for the files the Library's reader loads (vendor/) and the made-up test books (/qa-books/)
async function startServer({ page, api, secure = true, port = 0, root = '', books = {} }) {
  let certDir = null, srv;
  const handler = (req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    if (u.pathname.startsWith('/api/')) {
      const chunks = []; req.on('data', c => chunks.push(c));
      req.on('end', () => { const a = api(u, req, Buffer.concat(chunks)) || { ok: true, items: [] }; res.writeHead(a.status || 200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(a.body || a)); });
      return;
    }
    if (u.pathname === '/' || u.pathname === '/index.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(page); }
    const mk = u.pathname.startsWith('/qa-books/') && books[u.pathname.slice(10)]; if (mk) { res.writeHead(200, { 'Content-Type': 'application/octet-stream' }); return res.end(mk); }
    const m = root && u.pathname.match(/^\/(vendor|qa-books)\/([\w@.\/-]+)$/);
    if (m && !m[2].includes('..')) {
      const f = path.join(root, m[1] === 'vendor' ? 'vendor' : 'tests/fixtures/books', m[2]), t = { mjs: 'text/javascript', js: 'text/javascript', wasm: 'application/wasm' }[f.split('.').pop()] || 'application/octet-stream';
      if (fs.existsSync(f) && fs.statSync(f).isFile()) { res.writeHead(200, { 'Content-Type': t }); return res.end(fs.readFileSync(f)); }
    }
    res.writeHead(404); res.end();
  };
  if (secure) {
    certDir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'qa-cert-'));
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', path.join(certDir, 'key.pem'), '-out', path.join(certDir, 'cert.pem'), '-subj', '/CN=127.0.0.1', '-days', '1'], { stdio: 'ignore' });
    srv = https.createServer({ key: fs.readFileSync(path.join(certDir, 'key.pem')), cert: fs.readFileSync(path.join(certDir, 'cert.pem')) }, handler);
  } else srv = http.createServer(handler);
  await new Promise(r => srv.listen(port, '127.0.0.1', r));
  const url = (secure ? 'https' : 'http') + '://' + (secure ? '127.0.0.1' : 'localhost') + ':' + srv.address().port + '/';
  return { url, port: srv.address().port, close: () => { srv.close(); if (certDir) fs.rmSync(certDir, { recursive: true, force: true }); } };
}

// The identity every results file carries, so the report can refuse results from another commit, page or run.
// Env: CANDIDATE_SHA (commit), CANDIDATE_TREE, EXPECT_VERSION, QA_RUN_ID (the GitHub run; 'local' otherwise).
function identity(indexSha256, version) {
  return { commit: process.env.CANDIDATE_SHA || 'local', tree: process.env.CANDIDATE_TREE || 'local', indexSha256, version, runId: process.env.QA_RUN_ID || 'local' };
}

// results: one entry per test (stable id, readable name, device); a failure keeps its screenshot; BLOCKED when a needed
// test failed. mark() adds facts to the test that is running, e.g. {direct: 'Gemini switch'} when a tap had to be
// dispatched straight to the element: such a test proves the app's function, not that a finger's tap reaches it.
function recorder({ app, layer, out, meta }) {
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true }); // no stale evidence from an earlier run
  const result = { app, layer, startedAt: new Date().toISOString(), meta: meta || {}, tests: [] };
  const failed = new Set();
  let cur = null;
  const mark = m => { if (!cur) return; for (const [k, v] of Object.entries(m)) (cur[k] = cur[k] || []).push(v); };
  const entry = (dev, id, name, status, more, cur) => { // cur: the test's own marks (books run a few at a time)
    const e = { device: dev, id, name, status, ...more };
    if (cur && cur.direct) { e.input = 'direct'; e.directTaps = cur.direct; }
    result.tests.push(e); return e;
  };
  async function run(dev, page, id, name, fn, needs = []) {
    const miss = needs.filter(n => failed.has(dev + '|' + n));
    if (miss.length) { failed.add(dev + '|' + id); entry(dev, id, name, 'BLOCKED', { error: 'needs: ' + miss.join(', ') }); console.error('BLOCKED', dev, id); return false; }
    const t0 = Date.now(), mine = cur = {};
    try { await fn(); entry(dev, id, name, 'PASS', { ms: Date.now() - t0 }, mine); console.log('PASS', dev, id, mine.direct ? '(functional: direct tap)' : ''); return true; }
    catch (e) {
      failed.add(dev + '|' + id);
      const shot = (dev + '-FAIL-' + id).replace(/[^a-z0-9.-]+/gi, '-').slice(0, 70) + '.png';
      let kept = false;
      if (page) kept = await page.screenshot({ path: path.join(out, shot), fullPage: true }).then(() => true, () => false);
      entry(dev, id, name, 'FAIL', { error: String(e && e.stack || e).slice(0, 1500), screenshot: kept ? shot : null, ms: Date.now() - t0 }, mine);
      console.error('FAIL', dev, id, String(e).split('\n')[0]);
      return false;
    } finally { if (cur === mine) cur = null; }
  }
  function finish(extra) {
    Object.assign(result, extra || {});
    const by = s => result.tests.filter(t => t.status === s).length;
    result.summary = { passed: by('PASS'), failed: by('FAIL'), blocked: by('BLOCKED'), notRun: by('NOT RUN'), directTaps: result.tests.filter(t => t.input === 'direct').length };
    result.finishedAt = new Date().toISOString();
    fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(result, null, 2));
    console.log(JSON.stringify(result.summary));
    return result;
  }
  return { result, run, mark, finish, skip: (dev, id, name, why) => result.tests.push({ device: dev, id, name, status: 'NOT RUN', error: why }) };
}

// Probes that must be refused from inside the page before any test runs (fail closed): a harmless public address, a
// public address by number (no name lookup needed), the
// live app's public manifest (a static file) and Gemini's host with no key. Only 'refused' counts as isolated: a probe
// that reached its host, or timed out (it may have been sent), fails the check. The backup API is never probed.
const NET_PROBES = ['https://example.com/', 'https://1.1.1.1/', 'https://djvas1975.github.io/yumyumtumtum/manifest.webmanifest', 'https://generativelanguage.googleapis.com/'];
async function netProbe(p) {
  return p.evaluate(async urls => {
    const r = {};
    for (const u of urls) {
      const c = new AbortController(), t = setTimeout(() => c.abort(), 8000);
      try { await fetch(u, { mode: 'no-cors', cache: 'no-store', signal: c.signal }); r[u] = 'reached'; }
      catch (e) { r[u] = c.signal.aborted ? 'timed out' : 'refused'; }
      clearTimeout(t);
    }
    return r;
  }, NET_PROBES);
}

// page helpers that wait for the page instead of reading it too early
const H = {
  async text(p, sel, ms = 8000, re = null) {
    const t0 = Date.now(); let last = '';
    for (;;) {
      try { last = await p.locator(sel).first().innerText({ timeout: 2000 }); } catch (e) { last = String(e); }
      if (!re || re.test(last)) return last;
      if (Date.now() - t0 > ms) return last;
      await p.waitForTimeout(150);
    }
  },
  async match(p, sel, re, ms = 8000) { const t = await H.text(p, sel, ms, re); assert.match(t, re); },
  // compared with the screen's own width: a mobile browser widens its layout to fit what sticks out, so innerWidth alone
  // would hide the problem
  async noOverflow(p) {
    const o = await p.evaluate(() => { const sw = Math.min(screen.width || innerWidth, Math.round((window.visualViewport && visualViewport.width * visualViewport.scale) || innerWidth)); return { page: document.documentElement.scrollWidth, layout: innerWidth, screen: sw }; });
    assert.ok(o.page <= o.screen + 1 && o.layout <= o.screen + 1, 'the page is wider than the screen: ' + JSON.stringify(o));
  },
  // a screenshot never fails a test: full page where the browser can, else the screen
  async shot(p, file, full = true) { try { await p.screenshot({ path: file, fullPage: full }); } catch (e) { await p.screenshot({ path: file }).catch(() => {}); } },
  sha256: buf => crypto.createHash('sha256').update(buf).digest('hex'),
};

module.exports = { startServer, recorder, identity, netProbe, NET_PROBES, H, assert };
