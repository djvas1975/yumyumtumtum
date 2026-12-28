// Simulated layer: the YumYum checklist in desktop Chromium at phone and tablet sizes, light and dark.
// node qa/run-sim.cjs <candidate folder with index.html> <evidence folder>
// Env: EXPECTED_INDEX_SHA256 (checked when set), EXPECT_VERSION (default 2.9.3), CANDIDATE_SHA, CANDIDATE_TREE, QA_RUN_ID
// (the identity the report checks), QA_REQUIRE_HOSTS_BLOCK=1 (CI: stop unless the live hosts resolve to this machine).
'use strict';
const fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const { startServer, recorder, identity, H, assert } = require('./lib/harness.cjs');
const { MADE, checklist, makeApi } = require('./yumyum/checklist.cjs');

const root = path.resolve(process.argv[2] || 'candidate'), out = path.resolve(process.argv[3] || 'qa-evidence/sim');
const page = fs.readFileSync(path.join(root, 'index.html')), sha = H.sha256(page);
if (process.env.EXPECTED_INDEX_SHA256) assert.equal(sha, process.env.EXPECTED_INDEX_SHA256, 'candidate index.html hash');
const version = process.env.EXPECT_VERSION || '2.9.3';
// [device, CSS width, CSS height, theme, device pixel ratio]. phone-zoom-130 is the same 390 px phone at 130% zoom
// (Chrome's page zoom or Samsung's Screen zoom): every CSS pixel is 1.3 times bigger, so the page gets 300 CSS px.
const STATES = [['phone-light', 390, 844, 'light', 2], ['phone-dark', 390, 844, 'dark', 2], ['phone-zoom-130', 300, 649, 'light', 2.6], ['tablet', 800, 1280, 'light', 2]];
const ONLY = process.env.QA_DEVICES ? process.env.QA_DEVICES.split(',') : null;

(async () => {
  const rec = recorder({ app: 'yumyum', layer: 'simulated', out, meta: { ...identity(sha, version), browser: 'desktop Chromium (Playwright) with phone/tablet emulation: not Android, not Samsung', input: 'taps are simulated pointer input at the element\'s position, not a finger' } });
  const { api, st } = makeApi();
  const srv = await startServer({ page, api, secure: true, root , books: MADE });
  const refused = new Set();
  let browser;
  try {
    // fail closed on this machine too: in CI the live app, its API and Gemini must resolve to this machine
    if (process.env.QA_REQUIRE_HOSTS_BLOCK) {
      const dns = require('node:dns').promises;
      for (const h of ['yumyumtumtum.vercel.app', 'djvas1975.github.io', 'generativelanguage.googleapis.com']) {
        const all = await dns.lookup(h, { all: true }).catch(e => [{ address: 'error ' + e.code }]);
        assert.ok(all.length && all.every(a => a.address === '127.0.0.1' || a.address === '::1'), h + ' is not blocked on this machine (resolves to ' + all.map(a => a.address).join(', ') + ')');
      }
      rec.result.meta.hostsBlocked = 'the live app, its API and Gemini resolve only to this machine (127.0.0.1 / ::1)';
    }
    browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
    rec.result.meta.chromium = browser.version();
    for (const [dev, w, h, scheme, dpr] of STATES) {
      if (ONLY && !ONLY.includes(dev)) continue;
      const c = await browser.newContext({ viewport: { width: w, height: h }, screen: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: dpr, colorScheme: scheme, locale: 'en-US', serviceWorkers: 'block', ignoreHTTPSErrors: true,
        userAgent: 'Mozilla/5.0 (Linux; Android 16; QA) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' });
      // anything not on the loopback server is refused, so nothing can reach Vercel or Gemini even if preview isolation broke
      await c.route('**/*', r => { const u = r.request().url(); if (u.startsWith(srv.url)) return r.continue(); try { refused.add(new URL(u).host || u.slice(0, 40)); } catch (e) { refused.add(u.slice(0, 40)); } return r.abort('blockedbyclient'); });
      await c.addInitScript(() => { window.print = () => {}; });
      // QA_WIDE_FONT=1 forces a wide font (DejaVu Sans), like GitHub's machines and Android's bigger text settings
      if (process.env.QA_WIDE_FONT) await c.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '*{font-family:"DejaVu Sans",sans-serif !important}'; document.head.appendChild(s); }); });
      const p = await c.newPage();
      // QA_CPU_THROTTLE=4 slows the CPU like a slower machine or phone (used to shake out timing problems in the bot)
      if (+process.env.QA_CPU_THROTTLE > 1) { const cdp = await c.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.env.QA_CPU_THROTTLE }); }
      try {
        const dbgOff = !!process.env.QA_DEBUG_GEMOFF; // debugging only: the emulator's offline Gemini check, here
        const ctx = { page: p, dev, run: rec.run, mark: rec.mark, out, w, h, url: srv.url, version, st, gemini: dev === 'phone-light' && !dbgOff, geminiOffline: dbgOff,
          only: process.env.QA_TESTS ? process.env.QA_TESTS.split(',') : null, before: dbgOff ? async id => { if (id === 'gemoff') await c.setOffline(true); } : null,
          print: async (pg, d, layout) => { await pg.pdf({ path: path.join(out, d + '-' + layout + '.pdf'), preferCSSPageSize: true, printBackground: false }); await pg.keyboard.press('Escape').catch(() => {}); },
          turn: async (pg, look) => { await pg.setViewportSize({ width: h, height: w }); await pg.waitForTimeout(500); await look(); await pg.setViewportSize({ width: w, height: h }); await pg.waitForTimeout(500); },
          rotate: w >= 768 ? async (pg, look) => { await pg.setViewportSize({ width: h, height: w }); await look(); await pg.setViewportSize({ width: w, height: h }); } : null };
        await checklist(ctx);
        if (ctx.notes) rec.result.notes = (rec.result.notes || []).concat(ctx.notes);
      } finally { await c.close(); }
    }
  } catch (e) { rec.result.tests.push({ device: 'runner', id: 'setup', name: 'setup', status: 'FAIL', error: String(e && e.stack || e).slice(0, 1500) }); }
  finally {
    if (browser) await browser.close();
    srv.close();
    rec.result.meta.outsideRequestsRefused = [...refused].sort().join(', ') || 'none attempted';
    rec.finish({ geminiCalls: st.gemCalls });
    // results are written: test failures are the report's to judge (some devices are advisory), so the runner succeeds
    process.exitCode = 0;
  }
})();
