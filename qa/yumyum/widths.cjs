// Narrow-screen width probe: the candidate and the live baseline side by side at 130%-zoom widths, so a narrow-screen
// finding is shown as new or pre-existing with evidence (not a pass or fail on its own).
// node qa/yumyum/widths.cjs <candidate index.html> <baseline index.html> <out widths.json>
// Measures the page width on Home, Me and a recipe page, with the preview-only tools hidden for a moment ("real", what the
// installed app has) and shown ("full", what a preview shows). Synthetic recipe, loopback only, every outside request refused.
'use strict';
const fs = require('node:fs');
const { chromium } = require('playwright');
const { startServer } = require('../lib/harness.cjs');
const { makeApi, COOKIES } = require('./checklist.cjs');

const WIDTHS = [300, 320, 360];
async function measure(file, width, withSticking) {
  const { api } = makeApi();
  const srv = await startServer({ page: fs.readFileSync(file), api, secure: true });
  const b = await chromium.launch();
  const rows = [];
  try {
    const c = await b.newContext({ viewport: { width, height: Math.round(width * 2.16) }, screen: { width, height: Math.round(width * 2.16) }, isMobile: true, hasTouch: true, deviceScaleFactor: 2.6, ignoreHTTPSErrors: true, serviceWorkers: 'block' });
    await c.route('**/*', r => r.request().url().startsWith(srv.url) ? r.continue() : r.abort());
    const p = await c.newPage();
    const probe = async (screenName) => rows.push({ screen: screenName, ...await p.evaluate((sticking) => {
      const scr = screen.width, pv = [...document.querySelectorAll('.pvtools')];
      const full = document.documentElement.scrollWidth;
      pv.forEach(e => { e.dataset.qaHide = e.style.display; e.style.display = 'none'; });
      const real = document.documentElement.scrollWidth, out = [];
      if (sticking && real > scr + 1) document.querySelectorAll('#app *').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && r.right > scr + 1 && out.length < 4 && !out.some(o => o.contains(e)) && !e.closest('.hscroll,[class*="scroll"]')) out.push(e); });
      const names = out.map(e => e.tagName.toLowerCase() + '.' + String(e.className).split(' ')[0] + ' "' + (e.textContent || '').trim().slice(0, 30) + '" right ' + Math.round(e.getBoundingClientRect().right));
      pv.forEach(e => { e.style.display = e.dataset.qaHide; delete e.dataset.qaHide; });
      return { real, full, sticking: names };
    }, withSticking) });
    await p.goto(srv.url); await p.waitForTimeout(600); await probe('Home');
    await p.locator('.rootbar [data-go="me"], #tabs [data-tab="me"]').first().dispatchEvent('click'); await p.waitForTimeout(500); await probe('Me');
    await p.locator('#tabs .addbtn').first().dispatchEvent('click'); await p.locator('[data-act="f-pastetext"]').click(); await p.locator('#f-paste').fill(COOKIES);
    await p.waitForTimeout(400); const sort = p.locator('[data-act="f-parsetext"]'); if (await sort.isVisible()) await sort.click();
    await p.waitForTimeout(400); await p.locator('button[form="edform"]').click(); await p.locator('#sec-ing').waitFor(); await p.waitForTimeout(500);
    await probe('Recipe page');
  } finally { await b.close(); srv.close(); }
  return rows;
}
(async () => {
  const [cand, base, out] = process.argv.slice(2);
  const result = { rows: [], sticking: [] };
  for (const w of WIDTHS) {
    const cr = await measure(cand, w, true), br = base ? await measure(base, w, false).catch(() => null) : null;
    cr.forEach((r, i) => {
      result.rows.push({ width: w, screen: r.screen, cand: { real: r.real, full: r.full }, base: br && br[i] ? { real: br[i].real, full: br[i].full } : null });
      r.sticking.forEach(s => result.sticking.push(w + ' px, ' + r.screen + ': ' + s));
    });
  }
  fs.writeFileSync(out, JSON.stringify(result, null, 2));
  for (const r of result.rows) console.log(r.width, r.screen, 'candidate', r.cand.real, '/', r.cand.full, 'baseline', r.base ? r.base.real : '-');
})().catch(e => { console.error('width probe failed: ' + e.message); process.exit(1); });
