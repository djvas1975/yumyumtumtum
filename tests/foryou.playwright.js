// Just for You lanes in the app (Batch 2, AC-1.3 to AC-1.11), Playwright on a phone-sized screen with a pretend Discover
// that answers each search with made-up ideas (a carnitas-style search with lots of near-repeats, quick ones, sides...).
// Not in the quick list:
//     python3 tools/build.py https://djvas1975.github.io/yumyumtumtum/ && node tests/foryou.playwright.js [scratch folder]
const { chromium } = require('playwright');
const path = require('path');
const { setup, rec } = require('./lib/devices');
const env = setup({ sp: process.argv[2] });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

const DAY = new Date('2026-12-15T12:00:00'); // one fixed day: the seasonal search changes with the month, and this small test pool with it
const SITES = require('../lib/quality').ACTIVE.filter(s => !/marinad|bak/.test(s)).slice(0, 30); // 3.0: only approved sites with a real rating may show
const RATING = { value: 4.8, best: 5, count: 240, at: DAY.toISOString() };
const it = (title, i, extra) => Object.assign({ title: title, url: 'https://' + SITES[i % 30] + '/' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '/', source: SITES[i % 30], sourceName: 'Site ' + (i % 30 + 1), image: '', rating: RATING }, extra || {});
const CARN = ['Carnitas', 'Easy Carnitas', 'Slow Cooker Carnitas', 'Instant Pot Carnitas', 'Pork Carnitas', 'Crispy Carnitas', 'Carnitas Tacos', 'Carnitas Burrito Bowls', 'Carnitas Quesadillas', 'Carnitas Enchiladas'];
const MIX = ['Chicken Tikka Masala', 'Lasagna Roll Ups', 'Beef Stir Fry', 'Easy Fried Rice', 'Chicken and Dumplings', 'Instant Pot Pot Roast', 'Instant Pot Chicken Curry', 'Instant Pot Chili',
  'Chocolate Chip Cookies', 'Peach Cobbler', 'Mashed Potatoes', 'Roasted Vegetables', 'Strawberry Lemonade', 'Horchata', 'Beef Stew', 'Chicken Noodle Soup', 'Potato Soup', 'Christmas Cookies',
  'Lemon Garlic Salmon', 'Greek Chicken Bowls', 'Teriyaki Chicken', 'Meatball Subs', 'Baked Ziti', 'Chicken Alfredo', 'Biscuits and Gravy', 'Stuffed Peppers', 'Tuna Casserole', 'Orange Chicken'];
const QUICK = ['30-Minute Pork Fried Rice', '20 Minute Pork Tacos', '15-Minute Garlic Noodles', '25 Minute Chili'];
function answer(q) {
  if (q === 'carnitas' || /pork/.test(q) && !/minute/.test(q)) return Array.from({ length: 60 }, (_, i) => it(CARN[i % CARN.length], i));
  if (/minute/.test(q)) return QUICK.map((t, i) => it(t, i + 3));
  if (q === '') return MIX.map((t, i) => it(t, i * 7 + 1));
  return MIX.slice(10).map((t, i) => it(t, i * 11 + 2)).concat([it('Pozole Rojo', 4), it('Beef Chili', 5)]);
}

(async () => {
  env.listen(8775, 'new');
  const b = await chromium.launch();
  const errs = [], asked = [];
  const p = await env.device(b, 8775, 390, 844, errs);
  await p.clock.install({ time: DAY }); await p.reload(); await p.waitForTimeout(900);
  await p.route(/vercel\.app\/api\/discover/, r => { const q = new URL(r.request().url()).searchParams.get('q') || ''; asked.push(q); r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify({ ok: true, items: answer(q) }) }); });
  const T = (fn, a) => p.evaluate(fn, a);
  await p.reload(); await p.waitForTimeout(900); // the first Home load used the harness's empty Discover
  // Dave saves carnitas and Instant Pot recipes, so his taste leans Mexican and the Instant Pot gets a lane
  await T(a => { a.forEach(r => window.__t.putRecipe(r)); }, [rec('m1', 'Instant Pot Carnitas'), rec('m2', 'Instant Pot Pozole'), rec('m3', 'Instant Pot Birria Tacos'), rec('m4', 'Pork Carnitas Tacos')]);
  asked.length = 0;
  await T(() => window.__t.go({ name: 'discover', key: 'foryou' })); await p.waitForTimeout(1500);
  const first = asked.slice();
  ok(first.length >= 1 && first.length <= 6 && new Set(first).size === first.length, 'a full Just for You load: at most 6 searches, no repeats -> ' + JSON.stringify(first));
  const L = () => T(() => Array.from(document.querySelectorAll('.lane')).map(s => ({ h: s.querySelector('h2').textContent, n: s.querySelectorAll('.card').length, uw: !!s.querySelector('[data-act="uwopen"]'),
    titles: Array.from(s.querySelectorAll('.card h3')).map(x => x.textContent), tm: Array.from(s.querySelectorAll('.card .tm')).map(x => x.textContent) })));
  let lanes = await L();
  const all = [].concat.apply([], lanes.map(l => l.titles));
  console.log('     ' + lanes.map(l => l.h).join(' | '));
  ok(lanes.filter(l => l.n).length >= 4 && all.length >= 20, 'lanes with ideas: ' + lanes.filter(l => l.n).length + ', ideas: ' + all.length);
  ok(new Set(all).size === all.length, 'no idea shows twice');
  const fam = t => { const k = t.toLowerCase().replace(/[^a-z ]/g, ''); return /taco/.test(k) ? 'taco' : /enchilada/.test(k) ? 'enchilada' : /bowl/.test(k) ? 'bowl' : /quesadilla/.test(k) ? 'quesadilla' : /carnitas/.test(k) ? 'carnitas' : k; };
  const plain = all.slice(0, 24).filter(t => fam(t) === 'carnitas');
  ok(plain.length <= 2, 'plain carnitas at most twice in the first 24 (one dish family), though the search sent 60 -> ' + plain.join(', '));
  const quick = lanes.find(l => /^Quick/.test(l.h));
  ok(quick && quick.tm.every(x => /min · from the name/.test(x)), 'Quick: each says its time and that it came from the name -> ' + (quick ? quick.tm.join('; ') : 'no lane'));
  ok(lanes.some(l => /^Your Instant Pot/.test(l.h)), 'Your Instant Pot lane (3 saved Instant Pot recipes)');
  const uw = lanes.find(l => /^Use what you have/.test(l.h));
  ok(!uw, 'no kitchen list yet: no Use what you have lane');
  ok(!all.some(t => /christmas/i.test(t.toLowerCase()) && lanes.find(l => /^Good for/.test(l.h) && l.titles.indexOf(t) >= 0)), 'the season\'s lane has no holiday ideas');
  await p.screenshot({ path: path.join(env.SP, 'foryou-lanes.png'), fullPage: false });

  // Home within 3 hours: no new searches
  asked.length = 0;
  await T(() => window.__t.go({ name: 'home' })); await p.waitForTimeout(800);
  ok(asked.length === 0, 'Home right after: no new searches (cache under 3 hours) -> ' + asked.length);
  await T(() => window.__t.go({ name: 'discover', key: 'foryou' })); await p.waitForTimeout(600);
  // Refresh on Discover, 4 times: each time the first lane starts with ideas not on the screen before, no new searches
  const firsts = [(await L())[0].titles.slice(0, 4)], seenTitles = new Set([].concat.apply([], (await L()).map(l => l.titles)));
  let newEach = true;
  for (let i = 0; i < 4; i++) {
    await p.click('[data-act="fyrefresh"][data-s="discover"]'); await p.waitForTimeout(500);
    const ls = await L(); const top = ls[0].titles.slice(0, 4);
    if (i === 0 && !top.some(t => !seenTitles.has(t))) newEach = false; // the first Refresh brings ideas that weren't shown
    if (top.join('|') === firsts[firsts.length - 1].join('|')) newEach = false;
    firsts.push(top);
  }
  const distinct = new Set([].concat.apply([], firsts)).size;
  ok(asked.length === 0 && newEach && distinct >= 6, 'Refresh 4 times on Discover: the first lane changes every time and the first Refresh brings ideas that weren\'t on screen (' + distinct + ' different at its top from this small test pool), no new searches -> ' + firsts.map(x => x[0]).join(' | '));

  // Skip for now + Undo; More like this + Undo (taste changes)
  const firstCard = await T(() => document.querySelector('.lane .card').dataset.dopen);
  await p.click('.lane .card'); await p.waitForTimeout(500);
  ok(await T(() => !!document.querySelector('#sheet [data-act="dmorel"]') && !!document.querySelector('#sheet [data-act="dskip"]')), 'the idea\'s sheet has More like this, Less like this, Skip for now, Not for me');
  const w0 = await T(() => JSON.stringify(window.__t.Store.settings.taste.w || {}));
  await p.click('#sheet [data-act="dmorel"]'); await p.waitForTimeout(300);
  const w1 = await T(() => JSON.stringify(window.__t.Store.settings.taste.w || {}));
  ok(w0 !== w1, 'More like this changes what it learns');
  await T(() => { const b = document.querySelector('#toast button'); if (b) b.click(); }); await p.waitForTimeout(300);
  ok(await T(() => JSON.stringify(window.__t.Store.settings.taste.w || {})) === w0, '...and Undo puts it back');
  await p.click('.lane .card[data-dopen="' + firstCard + '"]'); await p.waitForTimeout(400);
  await p.click('#sheet [data-act="dskip"]'); await p.waitForTimeout(300);
  ok(await T(id => !document.querySelector('.card[data-dopen="' + id + '"]'), firstCard), 'Skip for now takes it away');
  await T(() => { const b = document.querySelector('#toast button'); if (b) b.click(); }); await p.waitForTimeout(300);
  ok(await T(id => !!document.querySelector('.card[data-dopen="' + id + '"]'), firstCard), '...and Undo brings it back');

  // Use what you have: nothing asked until it's opened
  await T(() => window.__t.putSettings({ pantry: { items: [{ id: 'chicken', name: 'Chicken', t: Date.now() }, { id: 'rice', name: 'Rice', t: Date.now() }], basics: [] } }));
  const cookAsked = [];
  await p.route(/vercel\.app\/api\/cook/, r => { cookAsked.push(r.request().url()); r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify({ ok: true, items: [
    { title: 'Chicken Fried Rice', rating: RATING, url: 'https://' + SITES[8] + '/cfr/', source: SITES[8], sourceName: 'Site 9', ingredients: ['2 cups cooked rice', '1 lb chicken', '2 eggs', '1 cup peas', '3 tbsp soy sauce'] },
    { title: 'Chicken and Rice Casserole', rating: RATING, url: 'https://' + SITES[7] + '/crc/', source: SITES[7], sourceName: 'Site 8', ingredients: ['1 cup rice', '1 lb chicken', '1 can cream of chicken soup', '1 cup cheddar'] }] }) }); });
  await T(() => window.__t.go({ name: 'home' })); await T(() => window.__t.go({ name: 'discover', key: 'foryou' })); await p.waitForTimeout(600);
  lanes = await L();
  ok(lanes.some(l => /^Use what you have/.test(l.h) && l.uw) && cookAsked.length === 0, 'with a kitchen list: a Use what you have lane, nothing searched until it\'s opened');
  await p.click('[data-act="uwopen"]'); await p.waitForTimeout(900);
  const uwl = (await L()).find(l => /^Use what you have/.test(l.h));
  ok(cookAsked.length === 1 && uwl && uwl.n >= 1 && await T(() => /Have \d of \d/.test(document.querySelector('.lane [data-sx="ln-uw"]').textContent)), 'opened: What can I cook\'s search once, ideas with "Have X of Y" -> ' + (uwl ? uwl.titles.join(', ') : ''));

  // leaving while Just for You is still searching stops the searches, with no error; coming back loads it again
  let slow = 0, aborted = 0;
  await p.unroute(/vercel\.app\/api\/discover/);
  await p.route(/vercel\.app\/api\/discover/, async r => { slow++; await new Promise(res => setTimeout(res, 2500)); try { await r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify({ ok: true, items: answer('') }) }); } catch (e) { aborted++; } });
  p.on('requestfailed', rq => { if (/api\/discover/.test(rq.url())) aborted++; });
  await T(() => { const real = Date.now.bind(Date); Date.now = () => real() + 4 * 3600e3; }); // 4 hours later: the searches' copies are old
  await T(() => { const t = window.__t; t.putSettings({ taste: Object.assign({}, t.Store.settings.taste, { never: ['salmon'] }) }); }); // and a new taste: the feed is built again
  await T(() => window.__t.go({ name: 'discover', key: 'foryou' })); await p.waitForTimeout(400);
  const loading = await T(() => !!document.querySelector('.readst .spin, .skel'));
  await T(() => window.__t.go({ name: 'list' })); await p.waitForTimeout(3500);
  ok(slow > 0 && aborted > 0, 'leaving for the List while it searched stopped the searches (' + aborted + ' of ' + slow + ' stopped)' + (loading ? '' : ' [no spinner seen]'));
  await T(() => window.__t.go({ name: 'discover', key: 'foryou' })); await p.waitForTimeout(3500);
  ok(await T(() => !/Couldn't load recipes/.test(document.getElementById('dfeed').textContent) && document.querySelectorAll('.lane .card').length > 0), 'back on Just for You: no error, the ideas load again');

  // the recipe sites can't be reached (offline): the last ideas come back from the phone, saying when they're from
  await p.unroute(/vercel\.app\/api\/discover/);
  await p.route(/vercel\.app\/api\/discover/, r => r.abort('internetdisconnected'));
  await p.reload(); await p.waitForTimeout(1200);
  await T(() => window.__t.go({ name: 'discover', key: 'foryou' })); await p.waitForTimeout(1500);
  const off = await T(() => ({ txt: document.getElementById('dfeed').textContent, n: document.querySelectorAll('.lane .card').length }));
  ok(/Saved from/.test(off.txt) && off.n > 0, 'can\'t reach the recipe sites: the last ideas, "Saved from <time>" -> ' + (off.txt.match(/Saved from[^.]*\./) || [''])[0] + ' ' + off.n + ' ideas');
  // some searches answer, some don't: what arrived, plus "Some sites didn't answer"
  await p.unroute(/vercel\.app\/api\/discover/);
  let k = 0;
  await p.route(/vercel\.app\/api\/discover/, r => { if (k++ % 2) return r.abort('failed'); r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify({ ok: true, items: answer('') }) }); });
  await T(() => { const real = Date.now.bind(Date); Date.now = () => real() + 8 * 3600e3; }); // old copies
  await T(() => window.__t.go({ name: 'home' })); await p.waitForTimeout(300);
  await T(() => window.__t.go({ name: 'discover', key: 'foryou' })); await p.waitForTimeout(400);
  await p.click('[data-act="fyrefresh"]'); await p.waitForTimeout(2500);
  ok(/Some sites didn't answer/.test(await T(() => document.getElementById('dfeed').textContent)), 'some searches failed: "Some sites didn\'t answer", with the ideas that came');
  // nothing answers and nothing saved: a clear message with Try again
  await T(() => { try { localStorage.removeItem('yyt-discover-v1'); } catch (e) {} });
  await p.unroute(/vercel\.app\/api\/discover/);
  await p.route(/vercel\.app\/api\/discover/, r => r.abort('internetdisconnected'));
  await p.reload(); await p.waitForTimeout(1200);
  await T(() => window.__t.go({ name: 'discover', key: 'foryou' })); await p.waitForTimeout(1500);
  ok(await T(() => /Couldn't load recipes/.test(document.getElementById('dfeed').textContent) && !!document.querySelector('[data-act="dretry"]')), 'nothing answers and nothing saved: "Couldn\'t load recipes" with Try again');

  await p.evaluate(() => window.scrollTo(0, 0));
  await p.emulateMedia({ colorScheme: 'dark' }); await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(env.SP, 'foryou-dark.png') });
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); env.close();
  console.log(fails ? '\n' + fails + ' failed' : '\nall passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
