// Home, the five places and the tablet rail (3.0; it was Batch 2's Home A+ test), Playwright with a pretend Discover and the clock at
// Dec 23, 2026, 7 PM. Phones 360, 390, 412, 430 px, tablets 800x1280 and 1280x800, light and dark: nothing wider than
// the screen, tap targets 44 px or more, only the cookbook on Home (no recommendations, no searches), Holidays & seasons on
// Recipes with any page in two taps, the side rail on tablets, and the
// back gesture and ?go= shortcuts still working. Not in the quick list:
//     python3 tools/build.py https://djvas1975.github.io/yumyumtumtum/ && node tests/home.playwright.js [scratch folder]
const { chromium } = require('playwright');
const path = require('path');
const { setup, rec } = require('./lib/devices');
const env = setup({ sp: process.argv[2] });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const SITES = require('../lib/quality').ACTIVE.filter(s => !/marinad|bak/.test(s)).slice(0, 30); // 3.0: only approved sites with a real rating may show
const RATING = { value: 4.8, best: 5, count: 240, at: new Date().toISOString() };
const it = (title, i) => ({ title, url: 'https://' + SITES[i % 30] + '/' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '/', source: SITES[i % 30], sourceName: 'Site ' + (i % 30 + 1), image: '', rating: RATING });
const MIX = ['Chicken Tikka Masala', 'Lasagna Roll Ups', 'Beef Stir Fry', 'Easy Fried Rice', '30-Minute Chicken Fajitas', 'Instant Pot Pot Roast', '20 Minute Shrimp Tacos', 'Instant Pot Chili',
  'Chocolate Chip Cookies', 'Peach Cobbler', 'Mashed Potatoes', 'Beef Stew', 'Chicken Noodle Soup', 'Greek Chicken Bowls', 'Teriyaki Chicken', 'Pozole Verde', 'Carnitas', 'Birria Tacos',
  '15-Minute Garlic Noodles', 'Potato Soup', 'Meatball Subs', 'Baked Ziti', 'Orange Chicken', 'Tuna Casserole', 'Stuffed Peppers', 'Horchata', 'Roasted Vegetables', 'Banana Bread'];
const SAVED = [rec('a1', 'Pozole Rojo'), rec('a2', 'Carne Asada Tacos'), rec('a3', 'Christmas Tamales'), rec('a4', 'Chicken Enchiladas'), rec('a5', 'Beef Chili'), rec('a6', 'Instant Pot Carnitas')];

(async () => {
  env.listen(8777, 'new');
  const b = await chromium.launch();
  const errs = [], asked = [];
  const open = async (w, h, dark) => {
    const p = await env.device(b, 8777, w, h, errs);
    asked.length = 0; await p.route(/vercel\.app\/api\/discover/, r => { asked.push(r.request().url()); const q = new URL(r.request().url()).searchParams.get('q') || ''; r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify({ ok: true, items: MIX.map((t, i) => it(t, i * 7 + q.length)) }) }); });
    await p.clock.install({ time: new Date(2026, 11, 23, 19, 0) });
    await p.reload(); await p.waitForTimeout(800);
    await p.evaluate(a => { a.forEach(r => window.__t.putRecipe(r)); window.__t.putSettings({ name: 'Dave', grocery: [{ id: 'g1', name: 'Milk', food: 'milk', t: Date.now() }, { id: 'g2', name: 'Eggs', food: 'eggs', t: Date.now() }] }); }, SAVED);
    if (dark) await p.emulateMedia({ colorScheme: 'dark' });
    await p.evaluate(() => window.__t.go({ name: 'home' })); await p.waitForTimeout(1200);
    return p;
  };
  // what a person can tap on Home, with its size (ignoring things scrolled sideways out of view)
  const audit = p => p.evaluate(() => {
    const small = [], vw = innerWidth;
    document.querySelectorAll('#view button, #view a, #view [data-dopen], .tabbar button').forEach(e => {
      const r = e.getBoundingClientRect(); if (!r.width || !r.height || r.right < 0 || r.left > vw || getComputedStyle(e).visibility === 'hidden') return;
      if (e.closest('.card') && !e.matches('.card')) { if (r.width < 32 || r.height < 32) small.push((e.getAttribute('aria-label') || e.textContent).trim().slice(0, 30) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)); return; }
      const grow = e.matches('.chip') && getComputedStyle(e, '::before').content !== 'none' ? 8 : 0; // chips take taps 4 px above and below
      if (r.height + grow < 44 || r.width < 44) small.push((e.getAttribute('aria-label') || e.textContent).trim().slice(0, 30) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
    });
    return { wide: document.documentElement.scrollWidth > vw + 1, small: small,
      heads: Array.from(document.querySelectorAll('#view .sec-h h2')).map(h => h.textContent),
      holTiles: document.querySelectorAll('#view [data-sx="hol"]').length, hsc: Array.from(document.querySelectorAll('#view .hsc')).map(x => x.innerText.replace(/\s+/g, ' ').trim()),
      tabbar: (() => { const t = document.querySelector('.tabbar').getBoundingClientRect(); return { x: Math.round(t.x), y: Math.round(t.y), w: Math.round(t.width), h: Math.round(t.height) }; })(),
      railShown: Array.from(document.querySelectorAll('.tabbar .tab')).filter(x => x.getBoundingClientRect().width > 0).map(x => { const k = x.cloneNode(true); k.querySelectorAll('[hidden]').forEach(e => e.remove()); return k.textContent.trim(); }) }; // a hidden badge's text doesn't count
  });

  for (const [w, h, dark] of [[360, 780, false], [390, 844, false], [412, 915, false], [430, 932, false], [390, 844, true], [800, 1280, false], [1280, 800, false], [800, 1280, true]]) {
    const p = await open(w, h, dark), a = await audit(p), tag = w + 'x' + h + (dark ? ' dark' : '');
    ok(!a.wide, tag + ': nothing wider than the screen');
    ok(!a.small.length, tag + ': every tap target 44 px or more (card buttons 32+)' + (a.small.length ? ' -> ' + a.small.slice(0, 6).join(', ') : ''));
    ok(a.heads.join('|') === 'Collections|Recently saved', tag + ': only the cookbook\'s sections -> ' + a.heads.join(' | '));
    ok(!asked.length, tag + ': opening Home searches nothing');
    const rail = w >= 768;
    ok(rail ? a.tabbar.x === 0 && a.tabbar.y === 0 && a.tabbar.w === 88 && a.tabbar.h === h : a.tabbar.y + a.tabbar.h === h && a.tabbar.w === w, tag + ': ' + (rail ? 'side rail on the left' : 'bottom bar') + ' -> ' + JSON.stringify(a.tabbar));
    // Batch 3 built the Inbox: its own place in the tablet rail (on phones it's at the top of Yums); the Plan stays hidden until built
    ok(rail ? a.railShown.join() === 'Home,Recipes,Discover,List2,Cook,Inbox,Timers,Me' : a.railShown.join() === 'Home,Recipes,Discover,List2,Cook', tag + ': the places shown -> ' + a.railShown.join());
    await p.screenshot({ path: path.join(env.SP, 'home-' + w + 'x' + h + (dark ? '-dark' : '') + '.png'), fullPage: true });
    await p.ctx.close();
  }

  // two taps or fewer to any holiday or season page; back gesture; ?go= shortcuts
  const p = await open(390, 844, false);
  await p.click('[data-tab="yums"]'); await p.waitForTimeout(400);
  await p.click('.hsc-hol'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => window.__t.cur().name === 'hol' && window.__t.cur().key === '_all' && document.querySelector('.seg2 .on').textContent === 'Holidays'), 'tap 1: Holidays opens Holidays & seasons on the Holidays tab');
  await p.click('.holrow[data-holgo="valentines"]'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => window.__t.cur().key === 'valentines'), 'tap 2: any holiday\'s page (Valentine\'s Day, in February)');
  await p.goBack(); await p.waitForTimeout(400); await p.goBack(); await p.waitForTimeout(400);
  ok(await p.evaluate(() => window.__t.cur().name === 'yums'), 'the back gesture goes back to Recipes');
  await p.click('.hsc-sea'); await p.waitForTimeout(400);
  await p.click('.holrow[data-holgo="summer"]'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => window.__t.cur().key === 'summer'), 'Seasonal, then any season (Summer) in two taps');
  for (const [go, name] of [['cook', 'cook'], ['list', 'list'], ['timers', null]]) {
    await p.goto('http://localhost:8777/?go=' + go); await p.waitForTimeout(1000);
    const r = await p.evaluate(() => ({ name: window.__t.cur().name, tp: !document.getElementById('tpanel').hidden }));
    ok(name ? r.name === name : r.tp, '?go=' + go + ' still opens ' + (name || 'the timers'));
  }
  await p.goto('http://localhost:8777/'); await p.waitForTimeout(900);
  await p.click('.bigsearch .bs-ing'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => window.__t.cur().name === 'cook'), 'Ingredients in the search bar opens What can I cook');
  await p.goBack(); await p.waitForTimeout(400);
  await p.click('.bigsearch .bs-main'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => window.__t.cur().name === 'search' && document.activeElement && document.activeElement.id === 'q'), 'the search bar opens Search, ready to type');
  await p.evaluate(() => window.__t.go({ name: 'home' })); await p.waitForTimeout(600); // Search is a bottom-bar place: no back step
  // the quick filters change what's below, and Back returns from Search and Me
  await p.evaluate(() => window.__t.list().filter(r => r.sample).forEach(r => window.__t.delRecipe(r.id))); await p.waitForTimeout(300);
  await p.click('[data-act="homef"][data-k="_fav"]'); await p.waitForTimeout(300);
  ok(/Tap the heart/.test(await p.textContent('#view')), 'Favorites with none yet says how to add one');
  await p.click('[data-act="homef"][data-k="_all"]'); await p.waitForTimeout(300);
  await p.click('.card.hc [data-fav]'); await p.waitForTimeout(300); await p.click('[data-act="homef"][data-k="_fav"]'); await p.waitForTimeout(300);
  ok((await p.$$('.card.hc')).length === 1, 'a hearted recipe is under Favorites');
  for (const [sel, name] of [['.hbtn[data-go="me"]', 'me'], ['.hbtn[data-go="inbox"]', 'inbox'], ['.bigsearch .bs-main', 'search']]) {
    await p.click(sel); await p.waitForTimeout(400); const at = await p.evaluate(() => window.__t.cur().name); await p.goBack(); await p.waitForTimeout(400);
    ok(at === name && await p.evaluate(() => window.__t.cur().name === 'home'), name + ' opens from the top, and Back returns to Home');
  }
  await p.ctx.close();

  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); env.close();
  console.log(fails ? '\n' + fails + ' failed' : '\nall passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
