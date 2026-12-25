// Simulated layer: the YumYum checklist in desktop Chromium at phone and tablet sizes, light and dark.
// node qa/run-sim.cjs <candidate folder with index.html> <evidence folder>
// Env: EXPECTED_INDEX_SHA256 (checked when set), EXPECT_VERSION (default 2.9.3), CANDIDATE_SHA (for the report).
'use strict';
const fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const { startServer, recorder, H, assert } = require('./lib/harness.cjs');
const { checklist, makeApi } = require('./yumyum/checklist.cjs');

const root = path.resolve(process.argv[2] || 'candidate'), out = path.resolve(process.argv[3] || 'qa-evidence/sim');
const page = fs.readFileSync(path.join(root, 'index.html')), sha = H.sha256(page);
if (process.env.EXPECTED_INDEX_SHA256) assert.equal(sha, process.env.EXPECTED_INDEX_SHA256, 'candidate index.html hash');
const version = process.env.EXPECT_VERSION || '2.9.3';
const STATES = [['phone-light', 390, 844, 'light'], ['phone-dark', 390, 844, 'dark'], ['tablet', 800, 1280, 'light']];

(async () => {
  const rec = recorder({ app: 'yumyum', layer: 'simulated', out, meta: { indexSha256: sha, commit: process.env.CANDIDATE_SHA || 'local', version, browser: 'desktop Chromium (Playwright) with phone/tablet emulation: not Android, not Samsung' } });
  const { api, st } = makeApi();
  const srv = await startServer({ page, api, secure: true });
  let browser;
  try {
    browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
    rec.result.meta.chromium = browser.version();
    for (const [dev, w, h, scheme] of STATES) {
      const c = await browser.newContext({ viewport: { width: w, height: h }, screen: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, colorScheme: scheme, locale: 'en-US', serviceWorkers: 'block', ignoreHTTPSErrors: true,
        userAgent: 'Mozilla/5.0 (Linux; Android 16; QA) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' });
      // anything not on the loopback server is refused, so nothing can reach Vercel or Gemini even if preview isolation broke
      await c.route('**/*', r => r.request().url().startsWith(srv.url) ? r.continue() : r.abort());
      await c.addInitScript(() => { window.print = () => {}; });
      // QA_WIDE_FONT=1 forces a wide font (DejaVu Sans), like GitHub's machines and Android's bigger text settings
      if (process.env.QA_WIDE_FONT) await c.addInitScript(() => { document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '*{font-family:"DejaVu Sans",sans-serif !important}'; document.head.appendChild(s); }); });
      const p = await c.newPage();
      // QA_CPU_THROTTLE=4 slows the CPU like a slower machine or phone (used to shake out timing problems in the bot)
      if (+process.env.QA_CPU_THROTTLE > 1) { const cdp = await c.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.env.QA_CPU_THROTTLE }); }
      try {
        const ctx = { page: p, dev, run: rec.run, out, w, h, url: srv.url, version, st, gemini: dev === 'phone-light',
          print: async (pg, d, layout) => { await pg.pdf({ path: path.join(out, d + '-' + layout + '.pdf'), preferCSSPageSize: true, printBackground: false }); await pg.keyboard.press('Escape').catch(() => {}); },
          rotate: w >= 768 ? async (pg, look) => { await pg.setViewportSize({ width: h, height: w }); await look(); await pg.setViewportSize({ width: w, height: h }); } : null };
        await checklist(ctx);
        if (ctx.notes) rec.result.notes = (rec.result.notes || []).concat(ctx.notes);
      } finally { await c.close(); }
    }
  } catch (e) { rec.result.tests.push({ device: 'runner', name: 'launch', status: 'FAIL', error: String(e) }); }
  finally {
    if (browser) await browser.close();
    srv.close();
    const r = rec.finish({ geminiCalls: st.gemCalls });
    process.exitCode = r.summary.failed || r.summary.blocked ? 1 : 0;
  }
})();
