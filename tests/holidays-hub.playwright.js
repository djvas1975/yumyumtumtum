// Holidays & seasons page (Batch 2, AC-1.12/1.13) on other days than tests/holidays.playwright.js: Dec 23 (Christmas
// next, New Year's crossing into January), Dec 26 (Christmas went by: it rolls to next December, at the end), Feb 1, 2027
// (Valentine's Day and the Super Bowl on the same day) and Mar 1, 2027 (the 2028 Super Bowl: "date to confirm").
// Not in the quick list:
//     python3 tools/build.py https://djvas1975.github.io/yumyumtumtum/ && node tests/holidays-hub.playwright.js [scratch folder]
const { chromium } = require('playwright');
const path = require('path');
const { setup } = require('./lib/devices');
const env = setup({ sp: process.argv[2] });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

(async () => {
  env.listen(8774, 'new');
  const b = await chromium.launch();
  const errs = [];
  const on = async (when, w) => {
    const p = await env.device(b, 8774, w || 390, 844, errs);
    await p.clock.install({ time: when }); await p.reload(); await p.waitForTimeout(900);
    await p.evaluate(() => window.__t.go({ name: 'hol', key: '_all' })); await p.waitForTimeout(400);
    p.hub = () => p.evaluate(() => ({ hero: (document.querySelector('.holhero') || {}).innerText || '', heroId: (document.querySelector('.holhero') || { dataset: {} }).dataset.holgo,
      heads: Array.from(document.querySelectorAll('.wrap .sec-h h2')).map(h => h.textContent), rows: Array.from(document.querySelectorAll('.holrow')).map(x => x.dataset.holgo + ' ' + x.innerText.replace(/\s+/g, ' ').trim()),
      wide: document.documentElement.scrollWidth > innerWidth + 1 }));
    return p;
  };

  let p = await on(new Date(2026, 11, 23, 18, 0));
  let h = await p.hub();
  ok(h.heroId === 'christmas' && /Christmas/.test(h.hero) && /Tomorrow/.test(h.hero), 'Dec 23: Christmas next up, "Tomorrow" -> ' + h.hero.replace(/\s+/g, ' '));
  ok(h.heads.slice(0, 3).join() === 'Also coming up,December,February', 'then Also coming up, December, February -> ' + h.heads.join(', '));
  ok(h.rows.some(r => /^newyear \S+ New Year’s Dec 31–Jan 1/u.test(r)), "New Year's spans Dec 31–Jan 1");
  ok(!h.wide, 'nothing wider than the phone');
  await p.screenshot({ path: path.join(env.SP, 'hub-dec23.png') });
  await p.ctx.close();

  p = await on(new Date(2026, 11, 26, 9, 0));
  h = await p.hub();
  const last = h.rows.slice(-2).map(r => r.split(' ')[0]).join();
  ok(h.heroId === 'newyear' && h.heads[h.heads.length - 1] === 'December 2027' && /christmas/.test(last) && /Dec 24–25/.test(h.rows.find(r => r.indexOf('christmas') === 0)), "Dec 26: New Year's next; Christmas rolls to December 2027, at the end (with Hanukkah 2027) -> " + h.heroId + ' | ' + last);
  ok(new Set(h.rows.slice(h.heads[0] === 'Also coming up' ? h.rows.length - 17 : 0).map(r => r.split(' ')[0])).size === 17, 'still all 17 in the by-month list');
  await p.ctx.close();

  p = await on(new Date(2027, 1, 1, 9, 0));
  h = await p.hub();
  const feb = h.rows.filter(r => /Feb 14/.test(r)).map(r => r.split(' ')[0]);
  ok(feb.indexOf('gameday') >= 0 && feb.indexOf('valentines') >= 0 && !h.rows.some(r => /date to confirm/.test(r)), 'Feb 1, 2027: Valentine\'s Day and the Super Bowl both on Feb 14 (checked, no "date to confirm") -> ' + feb.join(', '));
  await p.screenshot({ path: path.join(env.SP, 'hub-feb1.png') });
  await p.ctx.close();

  p = await on(new Date(2027, 2, 1, 9, 0));
  h = await p.hub();
  const sb = h.rows.find(r => r.indexOf('gameday') === 0) || '';
  ok(/Feb 13 · date to confirm/.test(sb), 'Mar 1, 2027: the 2028 Super Bowl says "date to confirm" -> ' + sb);
  await p.evaluate(() => window.__t.go({ name: 'hol', key: 'gameday' })); await p.waitForTimeout(400);
  ok(/date to confirm/.test(await p.textContent('.ph-t')), "...and so does the Super Bowl's own page");
  await p.ctx.close();

  // the smallest common phone width: nothing cut off
  p = await on(new Date(2026, 11, 23, 18, 0), 360);
  h = await p.hub();
  ok(!h.wide, '360 px wide: nothing wider than the screen');
  await p.evaluate(() => document.querySelector('[data-ht="seasons"]').click()); await p.waitForTimeout(300);
  const s = await p.evaluate(() => ({ hero: document.querySelector('.holhero').dataset.holgo, rows: Array.from(document.querySelectorAll('.holrow')).map(x => x.dataset.holgo).join() }));
  ok(s.hero === 'winter' && s.rows === 'spring,summer,fall', 'Seasons on Dec 23: Winter now, then spring, summer, fall -> ' + JSON.stringify(s));
  await p.emulateMedia({ colorScheme: 'dark' }); await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(env.SP, 'hub-seasons-dark-360.png') });
  await p.ctx.close();

  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); env.close();
  console.log(fails ? '\n' + fails + ' failed' : '\nall passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
