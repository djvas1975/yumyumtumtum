// One recipe on paper (lib/print.js) in Chromium's print engine: page counts on Letter and A4, nothing cut between
// pages, and sample PDFs and pictures for Dave's design sign-off. The sample recipes are written for this test.
// Not in the quick list (needs Playwright's Chromium; about 20 seconds):
//     node tests/print.playwright.js [output folder]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const P = require('../lib/print.js');
const OUT = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'yyt-print-'));
fs.mkdirSync(OUT, { recursive: true });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const at = new Date(2026, 11, 23, 19, 30);

const { SAMPLES, placeholderPng } = require('./fixtures/print-samples');

const pages = buf => { const m = buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g); return m ? m.length : 0; };

(async () => {
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 816, height: 1056 } });
  for (const s of SAMPLES) {
    await page.setContent(P.doc(s.r, Object.assign({ printedAt: at }, s.opts)), { waitUntil: 'load' });
    for (const fmt of ['Letter', 'A4']) {
      const pdf = await page.pdf({ format: fmt, preferCSSPageSize: true, printBackground: false });
      const n = pages(pdf);
      fs.writeFileSync(path.join(OUT, s.file + '-' + fmt + '.pdf'), pdf);
      ok(n >= 1 && n <= s.maxPages, s.file + ' on ' + fmt + ': ' + n + ' page(s), at most ' + s.maxPages);
      if (n > 1) {
        // a second page says what it belongs to; the first page doesn't repeat it above the title
        const f = path.join(OUT, s.file + '-' + fmt + '.pdf'), txt = p => require('child_process').execFileSync('pdftotext', ['-f', p, '-l', p, f, '-']).toString();
        ok(/\(continued\)/.test(txt(2)) && /Holiday Roast Turkey/.test(txt(2).split('(continued)')[0]) && !/\(continued\)/.test(txt(1)), s.file + ' on ' + fmt + ': page 2 starts with the recipe name (continued), page 1 doesn\'t');
      }
    }
    // nothing cut between pages: every step and ingredient stays whole (checked on Letter with the print layout)
    await page.emulateMedia({ media: 'print' });
    const lay = await page.evaluate(() => ({ cls: document.getElementById('yprint').className, steps: document.querySelectorAll('.yp-steps li').length, ing: document.querySelectorAll('.yp-ing li').length,
      over: Array.from(document.querySelectorAll('#yprint *')).some(e => e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== 'visible') }));
    ok(lay.steps === s.r.steps.filter(x => !/^## /.test(x)).length && lay.ing === s.r.ingredients.filter(x => !/^## /.test(x)).length, s.file + ': every step and ingredient printed');
    ok(!lay.over, s.file + ': nothing cut off sideways');
    ok(lay.cls.includes(s.file === 'long-recipe' ? 'yp-stack' : 'yp-side'), s.file + ': ' + (s.file === 'long-recipe' ? 'long list across the page' : 'ingredients beside the steps'));
    await page.screenshot({ path: path.join(OUT, s.file + '.png'), fullPage: true });
    await page.emulateMedia({ media: 'screen' });
  }
  // layouts (Batch 2 corrective patch): Compact fits the long turkey on one page on both papers; Large print uses
  // 14 pt text and no page in the middle is left mostly empty; nutrition only when asked for
  const fill = require('./lib/pagefill');
  const long = SAMPLES[2];
  for (const size of ['standard', 'compact', 'large']) {
    await page.setContent(P.doc(long.r, Object.assign({ printedAt: at, size }, long.opts)), { waitUntil: 'load' });
    for (const fmt of ['Letter', 'A4']) {
      const f = path.join(OUT, 'long-recipe-' + size + '-' + fmt + '.pdf');
      fs.writeFileSync(f, await page.pdf({ format: fmt, preferCSSPageSize: true }));
      const fl = fill(f);
      if (size === 'compact') ok(fl.length === 1 && fl[0] > 0.8, 'long recipe, Compact on ' + fmt + ': one page, ' + Math.round(fl[0] * 100) + '% used');
      if (size === 'standard') ok(fl.length === 2, 'long recipe, Standard on ' + fmt + ': 2 pages (' + fl.map(x => Math.round(x * 100) + '%').join(', ') + '), so Automatic picks Compact');
      if (size === 'large') ok(fl.length >= 2 && fl.slice(0, -1).every(x => x > 0.75), 'long recipe, Large print on ' + fmt + ': ' + fl.length + ' pages, every page but the last at least 75% used (' + fl.map(x => Math.round(x * 100) + '%').join(', ') + ')');
    }
    if (size !== 'standard') {
      const fs2 = await page.evaluate(() => ({ step: parseFloat(getComputedStyle(document.querySelector('.yp-steps p')).fontSize), safe: parseFloat(getComputedStyle(document.querySelector('.yp-safe p')).fontSize) }));
      // px: 14 pt = 18.67 px; compact steps 9.5 pt = 12.67 px, safe temperatures 9 pt = 12 px
      ok(size === 'large' ? fs2.step >= 18.6 : fs2.step >= 12.6 && fs2.safe >= 12, size + ': step text ' + (fs2.step * 0.75).toFixed(1) + ' pt, safe temperatures ' + (fs2.safe * 0.75).toFixed(1) + ' pt');
    }
  }
  await page.setContent(P.doc(SAMPLES[0].r, { printedAt: at }), { waitUntil: 'load' });
  const noNut = await page.evaluate(() => document.body.textContent);
  await page.setContent(P.doc(SAMPLES[0].r, { printedAt: at, nutrition: true }), { waitUntil: 'load' });
  const withNut = await page.evaluate(() => document.body.textContent);
  ok(!/Calories 410/.test(noNut) && /Calories 410/.test(withNut), 'nutrition prints only when asked for');

  // inside the app: the recipe prints alone, the app's screens are hidden
  await page.setContent('<style>' + P.css() + '</style><div id="app"><h1>APP SCREEN</h1></div><nav class="tabbar">TABS</nav>' + P.markup(SAMPLES[1].r, { printedAt: at }), { waitUntil: 'load' });
  const onScreen = await page.evaluate(() => ({ app: getComputedStyle(document.getElementById('app')).display, rec: getComputedStyle(document.getElementById('yprint')).display }));
  await page.emulateMedia({ media: 'print' });
  const inPrint = await page.evaluate(() => ({ app: getComputedStyle(document.getElementById('app')).display, nav: getComputedStyle(document.querySelector('.tabbar')).display, rec: getComputedStyle(document.getElementById('yprint')).display }));
  ok(onScreen.rec === 'none' && onScreen.app !== 'none', 'in the app: the print copy is hidden on screen');
  ok(inPrint.rec === 'block' && inPrint.app === 'none' && inPrint.nav === 'none', 'in the app: printing shows only the recipe');
  await b.close();
  console.log('output: ' + OUT);
  console.log(fails ? '\n' + fails + ' failed' : '\nall passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
