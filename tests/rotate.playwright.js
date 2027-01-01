// Turning the tablet on a recipe (after 3.1.0.3; ChatGPT's review, Dec 31, 2026): the ingredients and the directions scroll by
// themselves in two columns, so each keeps its own place: the same ingredient and the same step at the top, held either way,
// turned back, and through one column. Checkmarks, the open tab and the amounts stay. Made-up recipes, nothing on the network.
//     node tests/rotate.playwright.js [scratch]
// Checks marked [fix] have to FAIL on 3.1.0.3, [stays] have to pass on it: YYT_INDEX=<the 3.1.0.3 index.html> node tests/rotate.playwright.js
const { chromium } = require('playwright'), { setup, rec, fold } = require('./lib/devices');
const env = setup({ sp: process.argv[2] });
const tally = { fix: [0, 0], stays: [0, 0] }; let fails = 0;
const ok = (kind, c, m) => { tally[kind][c ? 0 : 1]++; if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + '[' + kind + '] ' + m); };
const PIC = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEklEQVR42mNk+M9QzwAEjDAGABEfAf+oKJJzAAAAAElFTkSuQmCC';
const FOOD = ['flour', 'sugar', 'butter', 'milk', 'rice', 'black beans', 'corn', 'salsa', 'sour cream', 'cilantro'];
const ings = n => Array.from({ length: n }, (_, i) => i % 9 === 4 ? '## Part ' + (i + 1) : (i % 5 + 1) + ' cups ' + FOOD[i % FOOD.length] + ' number ' + (i + 1) + (i % 4 === 2 ? ', rinsed, drained, and patted dry with paper towels before it goes in' : ''));
const steps = n => Array.from({ length: n }, (_, i) => 'Step number ' + (i + 1) + ': stir the pot and taste it' + (i % 3 ? ', then add a little more salt if it needs it before you go on to the next thing.' : '.') + (i % 4 === 1 ? ' Cook for 20 minutes.' : ''));
const LONG = rec('long', 'Long One', { servings: '4', time: 70, photoUrl: PIC, ingredients: ings(60), steps: steps(34), notes: 'Crisp it.', srcNotes: Array.from({ length: 24 }, (_, i) => 'Tip number ' + (i + 1) + ': leftovers keep well, and they make good tacos the next day too.'), equipment: Array.from({ length: 26 }, (_, i) => 'Large pan number ' + (i + 1)), nutrition: [{ label: 'Calories', value: '410' }] });
const SHORT = rec('short', 'Short One', { servings: '4', time: 20, photoUrl: PIC, ingredients: ings(6), steps: steps(4) });
const UP = [753, 1205], SIDE = [1205, 753], NARROW = [579, 927], BIG = [1280, 800], PHONE = [390, 844];

(async () => {
  env.listen(8849, 'new'); const b = await chromium.launch(), errs = [];
  const dev = async ([w, h]) => { const p = await env.device(b, 8849, w, h, errs, { hasTouch: true }); await p.evaluate(rs => rs.forEach(r => window.__t.putRecipe(r)), [LONG, SHORT]); await p.waitForTimeout(150); return p; };
  const open = async (p, id) => { await p.evaluate(x => { window.__t.go({ name: 'home' }); window.__t.go({ name: 'recipe', id: x }); }, id); await p.waitForTimeout(450); };
  const turn = async (p, [w, h]) => { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(650); };
  // what's at the top: the ingredient in its own column (two columns), the step or part on the right, or the one thing under the tabs (one column)
  const at = p => p.evaluate(() => {
    const top = (els, y) => { const e = els.find(x => { const r = x.getBoundingClientRect(); return r.height && r.bottom > y + 2; }); return e ? [e, y - e.getBoundingClientRect().top] : [null, 0]; };
    const d = document.querySelector('.dbody'), L = document.querySelector('[data-sy]'), li = Array.from(document.querySelectorAll('#sec-ing .ing li')), right = Array.from(document.querySelectorAll('.rmain .step,.rmain .block[id]:not(#sec-steps)')), t = document.querySelector('.rsegw,.rtabs').getBoundingClientRect().bottom;
    const name = e => !e ? '' : e.classList.contains('step') ? 'step ' + (+e.dataset.step + 1) : e.id || 'ing ' + (li.indexOf(e) + 1);
    const pane = Array.from(document.querySelectorAll('.rpane')).filter(e => !e.hidden).map(e => e.dataset.pane).join(), tab = document.querySelector('.rseg .on');
    const o = { cols: d.dataset.cols, y: Math.round(scrollY), tab: tab ? tab.dataset.k : '', pane };
    if (L) { const a = top(li, L.getBoundingClientRect().top), r = top(right, t), vis = li.filter(e => { const x = e.getBoundingClientRect(), y = L.getBoundingClientRect(), bar = document.querySelector('.cta-bar').getBoundingClientRect().top; return x.top >= y.top - 2 && x.bottom <= Math.min(y.bottom, bar) + 2; }).map(e => li.indexOf(e) + 1); return Object.assign(o, { ing: name(a[0]), ioff: Math.round(a[1]), dir: name(r[0]), dup: r[0] ? Math.round(100 * r[1] / r[0].getBoundingClientRect().height) : 0, ls: Math.round(L.scrollTop), see: vis, title: document.querySelector('.dtitle').getBoundingClientRect().bottom > document.querySelector('.rbar').getBoundingClientRect().bottom + 4 }); }
    const r = top(li.concat(right), t); return Object.assign(o, { one: name(r[0]) });
  });
  const ingTo = (p, n, how) => p.evaluate(({ n, how }) => { const L = document.querySelector('[data-sy]'), e = document.querySelectorAll('#sec-ing .ing li')[n - 1]; L.scrollTop += e.getBoundingClientRect().top - L.getBoundingClientRect().top + (how || 3); }, { n, how }).then(() => p.waitForTimeout(150));
  const dirTo = async (p, css, add) => { for (let i = 0; i < 2; i++) { await p.evaluate(({ css, add }) => { const t = document.querySelector('.rsegw,.rtabs').getBoundingClientRect().bottom; window.scrollBy(0, document.querySelector(css).getBoundingClientRect().top - t + (add || 3)); }, { css, add }); await p.waitForTimeout(150); } };
  const say = a => a.cols ? a.cols + ' ' + a.ing + ' / ' + a.dir + (a.tab !== 'steps' ? ' (' + a.tab + ')' : '') : 'one column ' + a.one;
  const step = n => '.step[data-step="' + (n - 1) + '"]';
  let p, a, t; // a = before, t = after

  // ---------- 1. both columns scrolled, held upright first, turned four times ----------
  for (const [n, m] of [[6, 9], [13, 4], [20, 12]]) {
    p = await dev(UP); await open(p, 'long'); await dirTo(p, step(m)); await ingTo(p, n); a = await at(p); const trip = [];
    for (const s of [SIDE, UP, BIG, UP]) { await turn(p, s); trip.push(await at(p)); }
    ok('stays', a.cols === 'up' && a.ing === 'ing ' + n && a.dir === 'step ' + m, 'upright, before turning: ' + say(a));
    ok('fix', trip.every(x => x.ing === 'ing ' + n), 'upright to sideways and back, twice: ingredient ' + n + ' stays at the top of its column -> ' + trip.map(say).join(' | '));
    ok('stays', trip.every(x => x.dir === 'step ' + m), 'and step ' + m + ' stays at the top on the right'); await p.ctx.close();
  }
  // ---------- 2. held sideways first ----------
  for (const [n, m] of [[3, 8], [11, 15], [20, 3]]) {
    p = await dev(SIDE); await open(p, 'long'); await dirTo(p, step(m)); await ingTo(p, n); a = await at(p); const trip = [];
    for (const s of [UP, SIDE, UP, SIDE]) { await turn(p, s); trip.push(await at(p)); }
    ok('fix', a.ing === 'ing ' + n && trip.every(x => x.ing === 'ing ' + n), 'sideways to upright and back, twice: ingredient ' + n + ' stays -> ' + trip.map(say).join(' | '));
    ok('stays', a.dir === 'step ' + m && trip.every(x => x.dir === 'step ' + m), 'and step ' + m + ' stays'); await p.ctx.close();
  }
  // ---------- 3. one side scrolled, the other not ----------
  p = await dev(UP); await open(p, 'long'); await ingTo(p, 10); await turn(p, SIDE); a = await at(p); await turn(p, UP); t = await at(p);
  ok('fix', a.ing === 'ing 10' && t.ing === 'ing 10', 'only the ingredients scrolled: ingredient 10 stays -> ' + say(a) + ' | ' + say(t)); ok('stays', a.y === 0 && t.y === 0, 'and the directions stay at their start'); await p.ctx.close();
  p = await dev(UP); await open(p, 'long'); await dirTo(p, step(8)); await turn(p, SIDE); a = await at(p); await turn(p, UP); t = await at(p);
  ok('stays', a.dir === 'step 8' && t.dir === 'step 8' && a.ls === 0 && t.ls === 0 && a.title, 'only the directions scrolled: step 8 stays, and the ingredients stay at their start with the photo and name -> ' + say(a) + ' | ' + say(t)); await p.ctx.close();
  for (const s of [UP, SIDE]) { p = await dev(s); await open(p, 'long'); await turn(p, s === UP ? SIDE : UP); a = await at(p); await turn(p, s); t = await at(p); ok('stays', a.y === 0 && a.ls === 0 && t.y === 0 && t.ls === 0, 'nothing scrolled, ' + (s === UP ? 'upright' : 'sideways') + ' first: both stay at their start'); await p.ctx.close(); }
  // ---------- 4. the end of the list, where one layout can't put the same ingredient at the top ----------
  p = await dev(SIDE); await open(p, 'long'); await dirTo(p, step(5)); await p.evaluate(() => { document.querySelector('[data-sy]').scrollTop = 99999; }); await p.waitForTimeout(150); a = await at(p); await turn(p, UP); t = await at(p);
  ok('stays', a.see.length >= 4 && a.see.every(x => t.see.includes(x)), 'the end of the list, sideways to upright: everything you could see is still in view -> ' + a.see.join() + ' | ' + t.see.join());
  await p.evaluate(() => window.__t.refresh()); await p.waitForTimeout(250); await turn(p, SIDE); t = await at(p); ok('fix', t.ing === a.ing && Math.abs(t.ioff - a.ioff) <= 3, 'and back, with a sync in between: exactly where it was -> ' + say(a) + ' | ' + say(t)); await p.ctx.close();
  // partly off the top: the same part of it stays
  p = await dev(UP); await open(p, 'long'); await ingTo(p, 12, 20); a = await at(p); await turn(p, SIDE); await turn(p, UP); t = await at(p); ok('stays', a.ing === 'ing 12' && t.ing === 'ing 12' && Math.abs(a.ioff - t.ioff) <= 3, 'an ingredient partly off the top comes back to the same spot -> ' + a.ioff + ' px, ' + t.ioff + ' px'); await p.ctx.close();
  // ---------- 5. checkmarks and amounts ----------
  p = await dev(UP); await open(p, 'long'); await p.evaluate(() => { const x = document.querySelectorAll('#sec-ing .ing input'); x[1].click(); x[12].click(); const s = document.querySelectorAll('.step'); s[1].click(); s[8].click(); }); await p.waitForTimeout(250);
  const marks = () => p.evaluate(() => Array.from(document.querySelectorAll('#sec-ing .ing input')).map((e, i) => e.checked ? i : '').filter(String).join() + ' / ' + Array.from(document.querySelectorAll('.step')).map((e, i) => e.classList.contains('done') ? i : '').filter(String).join()), m0 = await marks();
  await fold(p, '[data-sv="2"]'); await p.click('[data-sv="2"]'); await p.waitForTimeout(350); await dirTo(p, step(10)); await ingTo(p, 15); { const trip = [], mk = []; for (const s of [SIDE, NARROW, SIDE, UP]) { await turn(p, s); trip.push(await at(p)); mk.push(await marks()); }
    ok('stays', m0 === '1,12 / 1,8' && mk.every(x => x === m0), 'checkmarks on both sides stay, turned four times -> ' + m0); const two = trip.filter(x => x.cols); ok('fix', two.length === 3 && two.every(x => x.ing === 'ing 15'), 'at 2×, with the original amounts under the lines: ingredient 15 stays -> ' + trip.map(say).join(' | ')); ok('stays', /^(4|8|2|6|10) cups/.test(await p.evaluate(() => document.querySelectorAll('#sec-ing .ing li')[14].innerText.trim())) && two.every(x => x.dir === 'step 10'), 'the amounts stay at 2×, and step 10 stays'); } await p.ctx.close();
  // ---------- 6. the open tab ----------
  for (const [k, what] of [['equip', 'Cookware & tips'], ['notes', 'Notes']]) {
    p = await dev(UP); await open(p, 'long'); await p.click('#rp-' + k); await p.waitForTimeout(250); if (k === 'equip') { await p.evaluate(() => window.scrollTo(0, 900)); await p.waitForTimeout(150); } await ingTo(p, 17); a = await at(p); const trip = [];
    for (const s of [SIDE, UP, NARROW, UP, SIDE]) { await turn(p, s); trip.push(await at(p)); } const two = trip.filter(x => x.cols);
    ok('stays', a.tab === k && two.length === 4 && two.every(x => x.tab === k && x.pane === k), what + ' stays open, also after one column -> ' + two.map(x => x.tab).join()); ok('fix', two.every(x => x.ing === 'ing 17'), 'and ingredient 17 stays beside it -> ' + trip.map(say).join(' | ')); ok('stays', two.every(x => x.dir === a.dir && Math.abs(x.dup - a.dup) < 3), 'and the same part of it is at the top -> ' + a.dir + ' ' + a.dup + '% past, ' + two.map(x => x.dup + '%').join()); await p.ctx.close();
  }
  // ---------- 7. through one column and back ----------
  for (const s of [UP, SIDE]) {
    const from = s === UP ? 'upright' : 'sideways';
    p = await dev(s); await open(p, 'long'); await dirTo(p, step(11)); await ingTo(p, 14); await turn(p, NARROW); a = await at(p); await turn(p, s); t = await at(p); const u = (await turn(p, s === UP ? SIDE : UP), await at(p));
    ok('stays', a.cols === '' && a.one === 'step 11', from + ' to one column: step 11 is at the top -> ' + say(a)); ok('fix', t.ing === 'ing 14' && u.ing === 'ing 14', from + ', one column, back, and turned: ingredient 14 stays -> ' + say(t) + ' | ' + say(u)); ok('stays', t.dir === 'step 11' && u.dir === 'step 11', 'and step 11 stays'); await p.ctx.close();
  }
  p = await dev(UP); await open(p, 'long'); await ingTo(p, 16); await turn(p, NARROW); a = await at(p); await turn(p, SIDE); t = await at(p); ok('fix', a.one === 'ing 16' && t.ing === 'ing 16' && t.y === 0, 'only the ingredients scrolled, to one column and back: ingredient 16 is at the top in both, the directions at their start -> ' + say(a) + ' | ' + say(t)); await p.ctx.close();
  p = await dev(UP); await open(p, 'long'); await dirTo(p, step(9)); await ingTo(p, 14); await turn(p, NARROW); await dirTo(p, step(17)); await turn(p, SIDE); t = await at(p); ok('stays', t.dir === 'step 17', 'moved on to step 17 in one column: step 17 after turning -> ' + say(t)); ok('fix', t.ing === 'ing 14', 'and the ingredients are where they were'); await p.ctx.close();
  p = await dev(UP); await open(p, 'long'); await dirTo(p, step(9)); await ingTo(p, 14); await turn(p, NARROW); await dirTo(p, '#sec-ing .ing li:nth-child(22)'); a = await at(p); await turn(p, SIDE); t = await at(p); ok('fix', a.one === 'ing 22' && t.ing === 'ing 22', 'went back up to ingredient 22 in one column: ingredient 22 after turning -> ' + say(a) + ' | ' + say(t)); ok('fix', t.dir === 'step 9', 'and the directions are where they were -> ' + t.dir); await p.ctx.close();
  // text too big for two columns in one direction: one column there, two in the other
  p = await dev(SIDE); await open(p, 'long'); await p.addStyleTag({ content: '@media (max-width:800px){.r2 .ing li{min-width:900px}}' }); await dirTo(p, step(7)); await ingTo(p, 12); await turn(p, UP); a = await at(p); await turn(p, SIDE); t = await at(p); ok('fix', a.cols === '' && a.one === 'step 7', 'words too big for two columns upright: one column, step 7 at the top -> ' + say(a)); ok('fix', t.ing === 'ing 12', 'turned back: ingredient 12 stays -> ' + say(t)); ok('stays', t.dir === 'step 7', 'and step 7 stays'); await p.ctx.close();
  // a phone is one column both ways, as before
  p = await dev(PHONE); await open(p, 'long'); await dirTo(p, step(6)); await turn(p, [844, 390]); a = await at(p); await turn(p, PHONE); t = await at(p); ok('stays', a.cols === '' && a.one === 'step 6' && t.one === 'step 6', 'phone: step 6 stays, turned and back -> ' + say(a) + ' | ' + say(t)); await p.ctx.close();
  // ---------- 8. real scrolling, a quick double turn, and turning while cooking ----------
  p = await dev(UP); await open(p, 'long'); await p.mouse.move(250, 800); for (let i = 0; i < 5; i++) { await p.mouse.wheel(0, 130); await p.waitForTimeout(60); } await p.mouse.move(600, 800); for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, 150); await p.waitForTimeout(60); } await p.waitForTimeout(350); a = await at(p); await turn(p, SIDE); t = await at(p);
  ok('fix', a.ls > 300 && a.y > 300 && t.ing === a.ing, 'scrolled by hand, each side on its own: the same ingredient after turning -> ' + say(a) + ' | ' + say(t)); ok('stays', t.dir === a.dir, 'and the same step'); await p.ctx.close();
  p = await dev(UP); await open(p, 'long'); await dirTo(p, step(10)); await ingTo(p, 12); await p.setViewportSize({ width: 1205, height: 753 }); await p.waitForTimeout(60); await p.setViewportSize({ width: 753, height: 1205 }); await p.waitForTimeout(40); await turn(p, SIDE); t = await at(p); ok('fix', t.ing === 'ing 12', 'turned three times in a quarter of a second: ingredient 12 stays -> ' + say(t)); ok('stays', t.dir === 'step 10', 'and step 10 stays'); await p.ctx.close();
  p = await dev(UP); await open(p, 'long'); await dirTo(p, step(10)); await ingTo(p, 12); await p.click('.cta-bar [data-act="cookstart"]'); await p.waitForTimeout(500); await turn(p, SIDE); await p.evaluate(() => history.back()); await p.waitForTimeout(600); t = await at(p); ok('fix', t.ing === 'ing 12' && t.dir === 'step 10', 'turned in cooking mode, then Back: ingredient 12 and step 10 -> ' + say(t)); await p.ctx.close();
  p = await dev(UP); await open(p, 'long'); await dirTo(p, step(10)); await ingTo(p, 12); await p.click('.hbtn[data-act="timers"]'); await p.waitForTimeout(400); await turn(p, SIDE); await p.evaluate(() => history.back()); await p.waitForTimeout(600); t = await at(p); ok('fix', await p.evaluate(() => { const e = document.querySelector('#tpanel'); return !e || !e.getClientRects().length; }) && t.ing === 'ing 12' && t.dir === 'step 10', 'turned with the timers open, then Back: ingredient 12 and step 10 -> ' + say(t)); await p.ctx.close();
  p = await dev(SIDE); await open(p, 'long'); await dirTo(p, step(10)); await ingTo(p, 12); await p.click('.cta-bar [data-act="tolist"]'); await p.waitForTimeout(500); { const was = await p.evaluate(() => !document.querySelector('#sheet').hidden); await turn(p, UP); await p.evaluate(() => document.querySelector('#sheet [data-act="closesheet"]').click()); await p.waitForTimeout(500); t = await at(p); ok('fix', was && await p.evaluate(() => document.querySelector('#sheet').hidden) && t.ing === 'ing 12' && t.dir === 'step 10', 'turned with Add to list open, then closed: ingredient 12 and step 10 -> ' + say(t)); } await p.ctx.close();
  // only the height changes (the browser's address bar hiding, the keyboard): nothing is put back, so scrolling isn't undone
  p = await dev(PHONE); await open(p, 'long'); await dirTo(p, step(6)); { const y0 = await p.evaluate(() => scrollY); await p.setViewportSize({ width: 390, height: 790 }); await p.evaluate(() => window.scrollBy(0, 400)); await p.waitForTimeout(500); const y1 = await p.evaluate(() => scrollY); ok('fix', Math.abs(y1 - y0 - 400) < 3, 'phone, the address bar hides while you scroll: the page isn\'t pulled back -> moved ' + (y1 - y0) + ' of 400 px'); } await p.ctx.close();
  // a short recipe, where nothing scrolls
  p = await dev(UP); await open(p, 'short'); await turn(p, SIDE); await turn(p, NARROW); await turn(p, UP); t = await at(p); ok('stays', t.y === 0 && t.ls === 0 && t.cols === 'up', 'a short recipe stays at its start'); await p.ctx.close();
  // a tab tapped after turning opens at its start, and the ingredients don't move
  p = await dev(SIDE); await open(p, 'long'); await dirTo(p, step(14)); await ingTo(p, 9); await p.click('#rp-equip'); await p.waitForTimeout(250); a = await at(p); await turn(p, UP); t = await at(p); ok('stays', a.ing === 'ing 9' && a.tab === 'equip' && t.tab === 'equip' && t.dir === a.dir, 'a tab opened while scrolled: its start, and still there after turning -> ' + say(a) + ' | ' + say(t)); ok('fix', t.ing === 'ing 9', 'with ingredient 9 beside it'); await p.ctx.close();

  ok('stays', !errs.length, 'no page errors ' + errs.join(' | '));
  console.log('\nfix: ' + tally.fix[0] + ' passed, ' + tally.fix[1] + ' failed · stays: ' + tally.stays[0] + ' passed, ' + tally.stays[1] + ' failed\n' + (fails ? fails + ' failed' : 'all ' + (tally.fix[0] + tally.stays[0]) + ' passed'));
  await b.close(); env.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
