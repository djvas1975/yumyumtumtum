// The three Minor layout findings from Batch 2's independent verification (GitHub Actions run 1, Dec 24, 2026), fixed
// first in Batch 3, plus the two found next to M3 while fixing it:
//  M1  Discover > For you: Filter and Refresh 44 px tall (were 38)
//  M2  the Holidays/Seasons tabs and Search's My Yums/New ideas switch 44 px tall (were 42)
//  M3  tablets: a recipe scrolled to the end shows its last line above the recipe's bottom bar (it sat under it)
//  M3b tablets: on a recipe page the timer pill and messages sit above that bar (they sat on it); phones too while a
//      timer runs (a message sat over the timer pill; already so in 2.7.1)
//  M4  tablets: the side rail stays on recipe pages (it was hidden, leaving an empty strip; AC-1.16)
// Phones are checked too, so nothing moved there. node tests/tablet-bars.playwright.js [scratch dir]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { setup, rec } = require('./lib/devices');
const SP = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'yyt-bars-'));
const env = setup({ sp: SP });
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const J = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };
const ITEMS = Array.from({ length: 30 }, (_, i) => ({ title: ['Carnitas', 'Pozole', 'Chili', 'Fried Rice', 'Lasagna', 'Tacos'][i % 6] + ' ' + i, rating: { value: 4.8, best: 5, count: 240, at: new Date().toISOString() }, url: 'https://' + require('../lib/quality').ACTIVE[i] + '/r' + i + '/', source: 'site' + i + '.com', sourceName: 'Site ' + i, image: '' }));
const LONG = rec('r1', 'Holiday Roast Turkey', { ingredients: Array.from({ length: 20 }, (_, i) => (i + 1) + ' cups thing ' + i), steps: Array.from({ length: 12 }, (_, i) => 'Step text number ' + (i + 1) + ' cook it well.'), notes: 'Note', cuisine: 'American', url: 'https://example.com/holiday-roast-turkey/', platform: 'web', source: 'example.com' });

(async () => {
  env.listen(8783, 'new');
  const b = await chromium.launch();
  for (const [w, h] of [[390, 844], [800, 1280], [1280, 800]]) {
    const tag = w + 'x' + h, tablet = w >= 768;
    const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/vercel\.app\/api\/backup/, env.apiRoute);
    await p.route(/vercel\.app\/api\/discover/, r => r.fulfill({ status: 200, headers: J, body: JSON.stringify({ ok: true, items: ITEMS }) }));
    await p.route(/fonts\.g|vercel\.app\/api\/(recipe|cook|image|similar|video)/, r => r.fulfill({ status: 200, headers: J, body: '{"ok":true,"items":[]}' }));
    await p.goto('http://localhost:8783/'); await p.waitForTimeout(900);
    await p.evaluate(r => { window.__t.putRecipe(r); window.__t.putSettings({ name: 'Dave' }); }, LONG);
    const go = async (r, t) => { await p.evaluate(x => window.__t.go(x), r); await p.waitForTimeout(t || 700); };
    const box = sel => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, height: r.height, width: r.width }; }, sel);

    // M1
    await go({ name: 'discover', key: 'foryou' }, 1300);
    const f = await box('[data-act="fyfilter"]'), rf = await box('[data-act="fyrefresh"][data-s="discover"]');
    ok(f && rf && f.height >= 44 && rf.height >= 44, tag + ' M1: Filter and Refresh are 44 px tall -> ' + (f && f.height) + ', ' + (rf && rf.height));
    // M2
    await go({ name: 'hol', key: '_all' });
    const hs = await p.$$eval('.seg2 button', a => a.map(e => e.getBoundingClientRect().height));
    ok(hs.length === 2 && hs.every(x => x >= 44), tag + ' M2: Holidays and Seasons tabs are 44 px tall -> ' + hs.join(', '));
    await go({ name: 'search' });
    const ss = await p.$$eval('.seg2 button', a => a.map(e => e.getBoundingClientRect().height));
    ok(ss.length === 2 && ss.every(x => x >= 44), tag + ' M2: My Yums and New ideas are 44 px tall -> ' + ss.join(', '));
    // M3: the end of a recipe, above its bottom bar
    await go({ name: 'recipe', id: 'r1' }, 900);
    await p.evaluate(() => { scrollTo(0, document.documentElement.scrollHeight); const l = document.querySelector('[data-sy]'); if (l) l.scrollTop = l.scrollHeight; }); await p.waitForTimeout(300); // 3.1: in two columns the ingredients scroll by themselves
    const bar = await box('.cta-bar');
    const last = await p.evaluate(() => { let low = 0; document.querySelectorAll('#view *').forEach(e => { if (e.children.length || e.closest('.cta-bar')) return; const r = e.getBoundingClientRect(); if (r.height && r.width && r.bottom > low) low = r.bottom; }); return low; });
    ok(bar && last <= bar.top + 1, tag + ' M3: the recipe\'s last line ends above its bottom bar -> ' + Math.round(last) + ' vs bar at ' + (bar && Math.round(bar.top)));
    // M4: the side rail on a tablet's recipe page; no bottom bar on a phone's
    const rail = await p.evaluate(() => { const e = document.querySelector('.tabbar'), r = e.getBoundingClientRect(); return { shown: getComputedStyle(e).display !== 'none' && r.width > 0, w: Math.round(r.width), h: Math.round(r.height) }; });
    if (tablet) ok(rail.shown && rail.w === 88 && rail.h >= h - 1, tag + ' M4: the side rail stays on the recipe page -> ' + JSON.stringify(rail));
    else ok(!rail.shown, tag + ' M4: phones still hide the bottom bar on the recipe page');
    // M3b: a message and the timer pill on the recipe page
    await p.evaluate(() => window.__t.ui.toast('Saved to Yums')); await p.waitForTimeout(350);
    const t1 = await box('#toast');
    ok(t1 && t1.bottom <= bar.top + 1, tag + ' M3b: a message on the recipe page sits above the bar -> ' + (t1 && Math.round(t1.bottom)) + ' vs ' + Math.round(bar.top));
    await p.evaluate(() => window.__t.ui.tmStart(5 * 60000, 'Test', '', '')); await p.waitForTimeout(400);
    await p.evaluate(() => { const x = document.querySelector('#tpanel [data-act="tclose"], #tpanel .x'); if (x) x.click(); history.length && document.getElementById('tpanel') && !document.getElementById('tpanel').hidden && history.back(); }); await p.waitForTimeout(400);
    const pill = await box('#tpill');
    ok(pill && pill.height && pill.bottom <= bar.top + 1, tag + ' M3b: the timer pill on the recipe page sits above the bar -> ' + (pill && Math.round(pill.bottom)) + ' vs ' + Math.round(bar.top));
    await p.evaluate(() => window.__t.ui.toast('Another message')); await p.waitForTimeout(350);
    const t2 = await box('#toast');
    ok(t2 && pill && t2.bottom <= pill.top + 1, tag + ' M3b: with the timer pill showing, a message sits above the pill -> ' + (t2 && Math.round(t2.bottom)) + ' vs ' + (pill && Math.round(pill.top)));
    ok(!errs.length, tag + ' no page errors' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
    if (tablet) await p.screenshot({ path: path.join(SP, 'recipe-end-' + tag + '.png') });
    await c.close();
  }
  await b.close(); env.close();
  console.log(fails ? '\n' + fails + ' failed' : '\n' + n + ' passed, 0 failed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
