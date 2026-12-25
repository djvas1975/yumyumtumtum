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
async function startServer({ page, api, secure = true, port = 0 }) {
  let certDir = null, srv;
  const handler = (req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    if (u.pathname.startsWith('/api/')) {
      const chunks = []; req.on('data', c => chunks.push(c));
      req.on('end', () => { const a = api(u, req, Buffer.concat(chunks)) || { ok: true, items: [] }; res.writeHead(a.status || 200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(a.body || a)); });
      return;
    }
    if (u.pathname === '/' || u.pathname === '/index.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); return res.end(page); }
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

// results: one entry per test, with its layer and device; a failure keeps its screenshot; BLOCKED when a needed test failed
function recorder({ app, layer, out, meta }) {
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true }); // no stale evidence from an earlier run
  const result = { app, layer, startedAt: new Date().toISOString(), meta: meta || {}, tests: [] };
  const failed = new Set();
  async function run(dev, page, name, fn, needs = []) {
    const key = dev + '|' + name, miss = needs.filter(n => failed.has(dev + '|' + n));
    if (miss.length) { failed.add(key); result.tests.push({ device: dev, name, status: 'BLOCKED', error: 'needs: ' + miss.join(', ') }); console.error('BLOCKED', dev, name); return false; }
    const t0 = Date.now();
    try { await fn(); result.tests.push({ device: dev, name, status: 'PASS', ms: Date.now() - t0 }); console.log('PASS', dev, name); return true; }
    catch (e) {
      failed.add(key);
      const shot = (dev + '-FAIL-' + name).replace(/[^a-z0-9.-]+/gi, '-').slice(0, 70) + '.png';
      if (page) await page.screenshot({ path: path.join(out, shot), fullPage: true }).catch(() => {});
      result.tests.push({ device: dev, name, status: 'FAIL', error: String(e && e.stack || e).slice(0, 1500), screenshot: shot, ms: Date.now() - t0 });
      console.error('FAIL', dev, name, String(e).split('\n')[0]);
      return false;
    }
  }
  function finish(extra) {
    Object.assign(result, extra || {});
    const by = s => result.tests.filter(t => t.status === s).length;
    result.summary = { passed: by('PASS'), failed: by('FAIL'), blocked: by('BLOCKED'), notRun: by('NOT RUN') };
    result.finishedAt = new Date().toISOString();
    fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(result, null, 2));
    console.log(JSON.stringify(result.summary));
    return result;
  }
  return { result, run, finish, skip: (dev, name, why) => result.tests.push({ device: dev, name, status: 'NOT RUN', error: why }) };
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

module.exports = { startServer, recorder, H, assert };
