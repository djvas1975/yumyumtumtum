// Just for You filters (Batch 2 corrective patch, QA item 4), Playwright on a phone-sized screen with a pretend Discover:
// Discover > For you > Filter: cuisine, meal & course, time, method and main ingredient, each from what the idea's name or
// recipe card says. Checks that every chip's count is the true count (worked out here from the ideas themselves), that
// picking chips narrows the ideas (any in one group, all across groups), and that clearing brings the lanes back.
// Not in the quick list:
//     python3 tools/build.py https://djvas1975.github.io/yumyumtumtum/ && node tests/foryou-filters.playwright.js [scratch folder]
const { chromium } = require('playwright');
const path = require('path');
const { setup, rec } = require('./lib/devices');
const env = setup({ sp: process.argv[2] });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

const SITES = require('../lib/quality').ACTIVE.filter(s => !/marinad|bak/.test(s)).slice(0, 20); // 3.0: only approved sites with a real rating may show
const RATING = { value: 4.8, best: 5, count: 240, at: new Date().toISOString() };
const it = (title, i, extra) => Object.assign({ title: title, url: 'https://' + SITES[i % 20] + '/' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '/', source: SITES[i % 20], sourceName: 'Site ' + (i % 20 + 1), image: '', rating: RATING }, extra || {});
// made-up ideas; a few carry recipe-card facts (time, cuisine) the way some sites send them
const POOL = [
  it('Chicken Tacos', 0, { totalTime: 25 }), it('Instant Pot Chicken Curry', 1), it('Slow Cooker Beef Stew', 2), it('30-Minute Chicken Fajitas', 3),
  it('Beef Enchiladas', 4, { totalTime: 55 }), it('Air Fryer Salmon', 5, { totalTime: 15 }), it('Chicken Noodle Soup', 6), it('Pork Carnitas', 7, { totalTime: 240 }),
  it('Shrimp Scampi', 8, { totalTime: 20 }), it('Black Bean Soup', 9), it('Chocolate Chip Cookies', 10), it('Peach Cobbler', 11), it('Mashed Potatoes', 12),
  it('Greek Salad', 13), it('Teriyaki Chicken', 14), it('Sheet Pan Sausage and Veggies', 15), it('Horchata', 16), it('Breakfast Burritos', 17),
  it('Grilled Steak with Chimichurri', 18), it('Lemon Garlic Butter Cod', 19, { cuisine: 'Mediterranean' }), it('Instant Pot Pot Roast', 20), it('Pozole Rojo', 21),
  it('Chicken Alfredo', 22), it('Egg Fried Rice', 23, { totalTime: 20 })
];

(async () => {
  env.listen(8776, 'new');
  const b = await chromium.launch();
  const errs = [];
  const p = await env.device(b, 8776, 390, 844, errs);
  await p.route(/vercel\.app\/api\/discover/, r => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify({ ok: true, items: POOL }) }));
  const T = (fn, a) => p.evaluate(fn, a);
  await p.reload(); await p.waitForTimeout(900);
  await T(a => { a.forEach(r => window.__t.putRecipe(r)); }, [rec('m1', 'Chicken Tacos at Home'), rec('m2', 'Beef Birria')]);
  await T(() => window.__t.go({ name: 'discover', key: 'foryou' })); await p.waitForTimeout(1500);

  // what the ideas themselves say, worked out here without the app's filter code
  const truth = await T(() => {
    const { feedItems, guessCuisine, catsOf } = window.__t.fy;
    const pool = feedItems('foryou');
    const ttl = x => String(x.title || '').toLowerCase();
    const time = x => { const t = +(x.totalTime || 0); if (t) return t; const m = ttl(x).match(/\b(\d{1,3})[- ]?minutes?\b/); return m ? +m[1] : 0; };
    return {
      n: pool.length,
      chicken: pool.filter(x => /\bchicken\b/.test(ttl(x))).length,
      beef: pool.filter(x => /\bbeef\b/.test(ttl(x))).length,
      instantPot: pool.filter(x => /instant pot/.test(ttl(x))).length,
      mexican: pool.filter(x => guessCuisine({ title: x.title }) === 'Mexican').length,
      under30: pool.filter(x => time(x) && time(x) <= 30).length,
      chickenUnder30: pool.filter(x => /\bchicken\b/.test(ttl(x)) && time(x) && time(x) <= 30).map(x => x.title).sort(),
      chickenOrBeef: pool.filter(x => /\b(chicken|beef)\b/.test(ttl(x))).length,
      soups: pool.filter(x => catsOf({ title: x.title }).indexOf('soups') >= 0).length
    };
  });
  console.log('     ' + JSON.stringify(truth));
  const btn = p.getByRole('button', { name: /^Filter ideas/ });
  ok(await btn.count() === 1, 'For you has a Filter button (found by its accessible name)');
  await btn.click(); await p.waitForTimeout(500);
  const sheet = () => p.$eval('#sheet', e => e.textContent).catch(() => '');
  let s = await sheet();
  ok(['Cuisine', 'Meal & course', 'Time', 'Method', 'Main ingredient'].every(g => s.indexOf(g) >= 0), 'the sheet has Cuisine, Meal & course, Time, Method, Main ingredient');
  ok(/name or recipe card says/.test(s), 'it says the filters only use what each idea says');
  const chipN = (g, v) => p.$eval('[data-act="fyfpick"][data-g="' + g + '"][data-v="' + v + '"] .fyn', e => +e.textContent).catch(() => -1);
  ok(await chipN('main', 'chicken') === truth.chicken, 'Chicken: ' + truth.chicken + ' ideas, the true count');
  ok(await chipN('main', 'beef') === truth.beef, 'Beef: ' + truth.beef);
  ok(await chipN('method', 'instant pot') === truth.instantPot, 'Instant Pot: ' + truth.instantPot);
  ok(await chipN('cuisine', 'Mexican') === truth.mexican, 'Mexican: ' + truth.mexican + ' (from the name)');
  ok(await chipN('time', '30') === truth.under30, '30 min or less: ' + truth.under30 + ' (time from the recipe card or the name only)');
  ok(await chipN('course', 'soups') === truth.soups, 'Soups & stews: ' + truth.soups);
  ok(await T(() => Array.from(document.querySelectorAll('[data-act="fyfpick"] .fyn')).every(e => +e.textContent > 0)), 'no chip with a count of 0');
  await p.screenshot({ path: path.join(env.SP, 'foryou-filter-sheet.png') });

  // pick Chicken: the counts in the other groups follow
  await p.click('[data-act="fyfpick"][data-g="main"][data-v="chicken"]'); await p.waitForTimeout(300);
  ok(await p.$eval('[data-act="fyfpick"][data-g="main"][data-v="chicken"]', e => e.getAttribute('aria-pressed') === 'true'), 'Chicken is picked');
  ok(await chipN('time', '30') === truth.chickenUnder30.length, 'with Chicken picked, 30 min or less counts only chicken ideas: ' + truth.chickenUnder30.length);
  ok(/Show \d+ ideas?/.test(await p.$eval('#sheet .sh-foot', e => e.textContent)) && new RegExp('Show ' + truth.chicken + ' idea').test(await p.$eval('#sheet .sh-foot', e => e.textContent)), 'the button says how many: Show ' + truth.chicken + ' ideas');
  // Beef too: any of the two
  await p.click('[data-act="fyfpick"][data-g="main"][data-v="beef"]'); await p.waitForTimeout(300);
  ok(new RegExp('Show ' + truth.chickenOrBeef + ' idea').test(await p.$eval('#sheet .sh-foot', e => e.textContent)), 'Chicken or Beef (same group): ' + truth.chickenOrBeef);
  await p.click('[data-act="fyfpick"][data-g="main"][data-v="beef"]'); await p.waitForTimeout(200);
  await p.click('[data-act="fyfpick"][data-g="time"][data-v="30"]'); await p.waitForTimeout(300);
  await p.click('#sheet .sh-foot .btn.primary'); await p.waitForTimeout(500);
  const view = await T(() => ({ titles: Array.from(document.querySelectorAll('#dfeed .grid .card h3')).map(x => x.textContent).sort(), count: (document.querySelector('.fy-count') || {}).textContent || '',
    lanes: document.querySelectorAll('#dfeed .lane').length, on: Array.from(document.querySelectorAll('.fy-on [data-act="fyfx"]')).map(x => x.getAttribute('aria-label')), btn: (document.querySelector('[data-act="fyfilter"]') || {}).textContent }));
  ok(JSON.stringify(view.titles) === JSON.stringify(truth.chickenUnder30), 'Chicken + 30 min or less: exactly ' + JSON.stringify(view.titles));
  ok(view.lanes === 0 && new RegExp('^' + truth.chickenUnder30.length + ' idea').test(view.count) && /Filter · 2/.test(view.btn), 'one grid instead of the lanes, "' + view.count + '", button "' + view.btn + '"');
  ok(view.on.join('|') === 'Remove 30 min or less|Remove Chicken' || view.on.join('|') === 'Remove Chicken|Remove 30 min or less', 'the picked filters show above, each can be taken off: ' + view.on.join(', '));
  await p.screenshot({ path: path.join(env.SP, 'foryou-filtered.png') });

  // take Time off with its chip, then Clear all brings the lanes back
  await p.click('.fy-on [data-act="fyfx"][data-g="time"]'); await p.waitForTimeout(400);
  ok((await T(() => document.querySelectorAll('#dfeed .grid .card').length)) === truth.chicken, 'Time taken off: all ' + truth.chicken + ' chicken ideas');
  await p.click('.fy-on [data-act="fyfclear"]'); await p.waitForTimeout(400);
  ok(await T(() => document.querySelectorAll('#dfeed .lane').length > 0 && !document.querySelector('.fy-on')), 'Clear all: the lanes are back');

  // a mix with nothing in common: says so, doesn't show anything wrong
  await T(() => { const f = window.__t.fy; f.DISC.fsel = { method: ['air fryer'], main: ['beef'] }; f.redrawDiscover(); }); await p.waitForTimeout(300);
  ok(await T(() => /No ideas match all of these/.test(document.getElementById('dfeed').textContent) && !document.querySelector('#dfeed .grid .card')), 'nothing matches Air fryer + Beef: it says so');
  await T(() => { const f = window.__t.fy; f.DISC.fsel = {}; f.redrawDiscover(); });
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); env.close();
  console.log(fails ? '\n' + fails + ' failed' : '\nall passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
