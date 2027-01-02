// YumYum 2.9.3 release checklist as automated steps (the Samsung checklist, parts A to E and the tablet part).
// The steps and fixtures are ChatGPT's (QA bot v1.0); Claude (v1.1) split them out so the same steps run in the
// simulated layer (desktop Chromium) and the emulator layer (Chrome for Android), and added the tablet rail check.
// Synthetic data only. Gemini is a pretend answer from the loopback server.
'use strict';
const path = require('node:path');
const { H, assert, netProbe } = require('../lib/harness.cjs');

// a made-up cookbook laid out like the first real one Dave opened (plain paragraphs, bold headings with colons, a cover that is
// a picture inside a drawing), with its answer key
const MAKE = require('../books/make.cjs'), BOOK = MAKE.epub('epub-paragraphs', 0), { judge, judgePic, n: same } = require('../books/judge.cjs'), person = require('../books/person.cjs');
const touch = require('./boxes.cjs');
const MADE = { 'made.epub': BOOK.bytes, [touch.BOOK.name]: touch.BOOK.bytes };

const COOKIES = `Test Spice Cookies
Ingredients
1/32 tsp cayenne
1/128 tsp saffron
1 cup flour (125 g)
½ cup sugar plus 2 tbsp cornstarch
1 tbsp butter
Directions
Melt 1 tbsp butter. Stir in 2 tbsp almond butter, then add 1 cup flour (125 g) and the cayenne.
Fold in 1 cup butter beans.
Bake at 350°F for 20 minutes.
Freeze at -18°C until firm, then refrigerate at 40°F.`;
// 3.1: a dozen ingredients, one of them a food that used to be read as cheese
const CARNITAS = `Test Pot Carnitas
Serves 4
Ingredients
2 lb pork shoulder, cut into 2-inch chunks
1 cup Mexican Coke
2 tbsp lard
3 cloves garlic, minced
1 white onion, quartered
1 tbsp kosher salt
2 tsp dried oregano
1 tsp ground cumin
2 bay leaves
1/2 cup orange juice
12 corn tortillas
Directions
1. Season the pork with the salt, oregano and cumin.
2. Melt the lard and brown the pork, about 8 minutes.
3. Add the garlic, onion, bay leaves, orange juice and Coke.
4. Cook on High Pressure for 35 minutes.
5. Shred the pork.`;
const CHILI = `Test Slow Cooker Chili
Ingredients
1 lb ground turkey
1 onion
Directions
Thaw the ground turkey in the refrigerator.
Put everything in the slow cooker and cook on low for 8 hours.
Or cook it in the Instant Pot on high pressure for 15 minutes, then let the pressure release naturally.`;
// long enough that both columns scroll on a tablet held either way
const STEW = ['Test Turning Stew', 'Serves 4', 'Ingredients', ...Array.from({ length: 48 }, (_, i) => (i % 4 + 1) + ' cups ' + ['rice', 'black beans', 'corn', 'salsa', 'milk'][i % 5] + (i % 4 === 2 ? ', rinsed well and drained in a colander before it goes in the pot' : '')), 'Directions', ...Array.from({ length: 30 }, (_, i) => 'Stir the pot and taste it, round ' + (i + 1) + (i % 3 ? ', then add a little more salt if it needs it before you go on to the next one.' : '.'))].join('\n');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64');
const GEM_RECIPE = { isRecipe: true, title: 'QA synthetic screenshot recipe', ingredients: ['1 cup rice'], steps: ['Rinse the rice.', 'Cook the rice.'], time: 20, servings: 2, guesses: [] };

// pretend answers for the 3.0 Discover: ten that meet the rule, and one of each kind that must stay hidden (the phone checks
// again, whatever the finder sends). Made-up names on real approved addresses; nothing is ever fetched from them here
const DISC_ITEMS = () => { const at = new Date().toISOString(), S = ['recipetineats.com', 'skinnytaste.com', 'jocooks.com', 'thewoksoflife.com', 'koreanbapsang.com'], mk = (title, host, value, count, x) => Object.assign({ title, url: 'https://' + host + '/' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '/', image: '', source: host, sourceName: host, rating: { value, best: 5, count, at }, totalTime: 40 }, x);
  return ['Carnitas', 'Pozole', 'Chili', 'Fried Rice', 'Lasagna', 'Chicken Tacos', 'Beef Stew', 'Garlic Noodles', 'Brownies', 'Pork Tamales'].map((t, i) => mk('QA ' + t, S[i % 5], 4.6 + (i % 4) / 10, 60 + i * 40)).concat([mk('Hidden few', S[0], 5, 49), mk('Hidden low', S[1], 4.49, 900), mk('Hidden none', S[2], 0, 0, { rating: null }), mk('Hidden stranger', 'not-approved.example.com', 4.9, 900), mk('Hidden old', S[3], 4.9, 900, { rating: { value: 4.9, best: 5, count: 900, at: new Date(Date.now() - 40 * 864e5).toISOString() } })]); };
// the pretend API: Gemini calls are counted, so the consent checks can prove nothing was sent without permission
function makeApi() {
  const st = { gemCalls: 0 };
  const api = u => { if (u.pathname === '/api/video') { st.gemCalls++; return { ok: true, recipe: GEM_RECIPE }; } if (u.pathname === '/api/discover' && u.searchParams.get('rated')) return { ok: true, items: DISC_ITEMS() }; return { ok: true, items: [] }; };
  return { api, st };
}

const NOTES = [];
// what sticks out past the screen's right edge (a page wider than the screen breaks taps on fixed bars)
// the screen's own width, not the page's: a mobile browser widens the page to fit what sticks out, so innerWidth can't be trusted
const OVERFLOW = () => { const iw = Math.min(innerWidth, screen.width || innerWidth, Math.round((window.visualViewport && visualViewport.width * visualViewport.scale) || innerWidth)), out = []; document.querySelectorAll('#app *').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && r.right > iw + 1 && out.length < 3 && !out.some(o => o.el.contains(e))) out.push({ el: e, r }); }); return { scrollWidth: document.documentElement.scrollWidth, innerWidth: iw, layoutWidth: innerWidth, panX: Math.round((visualViewport && visualViewport.offsetLeft) || 0), wider: out.map(o => (o.el.tagName.toLowerCase() + '.' + String(o.el.className).split(' ')[0] + (o.el.dataset && Object.keys(o.el.dataset).length ? '[data-' + Object.keys(o.el.dataset)[0] + ']' : '') + ' "' + (o.el.textContent || '').trim().slice(0, 50) + '" right ' + Math.round(o.r.right))) }; };
// tap something only once it has stopped moving (smooth scrolling and re-renders on a slow machine); if a real tap is
// still refused, tap it directly, keep a picture of the screen and say so in the report (a note, never a silent pass)
async function tapStable(p, loc, what, out, dev) {
  await loc.scrollIntoViewIfNeeded().catch(() => {});
  let last = null;
  for (let i = 0; i < 20; i++) { const b = await loc.boundingBox().catch(() => null); if (b && last && Math.abs(b.y - last.y) < 0.5 && Math.abs(b.x - last.x) < 0.5) break; last = b; await p.waitForTimeout(150); }
  for (let i = 0; i < 3; i++) { try { await loc.click({ timeout: 4000 }); return; } catch (e) { if (i === 2) { const n = 'NOTE-' + (dev || 'x') + '-' + NOTES.length + '.png'; if (out) await p.screenshot({ path: require('node:path').join(out, n) }).catch(() => {}); const ov = await p.evaluate(OVERFLOW).catch(() => null); if (MARK) MARK({ direct: what }); NOTES.push(what + ': a normal tap was refused 3 times (' + (String(e).replace(/\x1b\[[0-9;]*m/g, '').split('\n').find(l => /intercepts|not stable|not visible/.test(l)) || '').trim() + '), so the click was dispatched straight to the element (functional check only, not a verified tap); screen in ' + n + (ov ? '; page ' + ov.scrollWidth + ' px wide on a ' + ov.innerWidth + ' px screen, panned ' + ov.panX + ' px' + (ov.wider.length ? ', sticking out: ' + ov.wider.join(' | ') : '') : '')); await loc.dispatchEvent('click'); } else await p.waitForTimeout(500); } }
}
let OUT = null, DEV = null, MARK = null;
// the page fits the screen, measured without the preview-only tools (".pvtools", the pretend-cloud buttons that exist only
// on previews); if those tools alone make the page wider, that is reported as a preview-only note, not hidden
async function fitsReal(p, where) {
  const m = await p.evaluate(() => {
    const scr = Math.min(screen.width || innerWidth, Math.round((window.visualViewport && visualViewport.width * visualViewport.scale) || innerWidth));
    const full = document.documentElement.scrollWidth, pv = [...document.querySelectorAll('.pvtools')];
    pv.forEach(e => { e.dataset.qaHide = e.style.display; e.style.display = 'none'; });
    const real = document.documentElement.scrollWidth;
    pv.forEach(e => { e.style.display = e.dataset.qaHide; delete e.dataset.qaHide; });
    return { full, real, screen: scr, pv: pv.length };
  });
  if (m.full > m.screen + 1 && m.real <= m.screen + 1) NOTES.push(where + ': only the preview-only pretend-cloud buttons (.pvtools) make the page ' + m.full + ' px wide on a ' + m.screen + ' px screen; they don\'t exist in the real app (long labels don\'t wrap with wide fonts or bigger text)');
  assert.ok(m.real <= m.screen + 1, where + ' is wider than the screen: ' + JSON.stringify(m));
}
// 3.0 moved Add, the Inbox and Me from the bottom bar to a bar on top (phones); on tablets they stay in the side rail. Older
// builds (the self-check's) still have them in the bottom bar, so each place is looked for in both.
const place = (p, name) => p.locator('#tabs [data-tab="' + name + '"], .rootbar [data-go="' + name + '"]').filter({ visible: true }).first();
const addBtn = p => p.locator('#tabs .addbtn, .rootbar [data-act="add"]').filter({ visible: true }).first();
async function tab(p, name) {
  await p.waitForFunction(() => document.body && document.body.getAttribute('data-route') && document.querySelector('#tabs .tab'), null, { timeout: 30000 }); // the app has drawn its first screen (a cold emulator can be slow)
  if (await p.evaluate(n => document.body.getAttribute('data-route') === n, name)) return; // already there
  for (let i = 0; i < 4 && !(await place(p, name).count()); i++) { await p.locator('[data-act="back"]').first().click(); await p.waitForTimeout(300); }
  const t = place(p, name);
  if (await t.getAttribute('aria-current') === 'page') return; // already there
  await tapStable(p, t, 'tab "' + name + '"', OUT, DEV);
  await p.waitForTimeout(300);
}
// a tap in a form where Android's on-screen keyboard can open, sometimes a second or two late. While it's open, clicks sent through
// DevTools land beside what they're meant for, so it's closed first, as a person's Back would. Only a keyboard that was really there
// earns another try (and a note with its size); anything else in the way still fails
const KB = p => p.evaluate(() => { const v = window.visualViewport; return v ? { page: innerHeight, seen: Math.round(v.height * v.scale), top: Math.round(v.offsetTop) } : { page: 1, seen: 1, top: 0 }; });
const isKb = k => k.page - k.seen > 120;
async function clear(p, loc, what) {
  await loc.waitFor(); await p.waitForTimeout(500);
  for (let i = 0; ; i++) {
    const k = await KB(p), up = isKb(k); if (up) { NOTES.push((DEV || '') + ': closed Android\'s on-screen keyboard before tapping "' + what + '" ' + JSON.stringify(k)); await p.evaluate(() => document.activeElement && document.activeElement.blur()); for (let q = 0; q < 24 && isKb(await KB(p)); q++) await p.waitForTimeout(250); await p.waitForTimeout(300); }
    try { await loc.click({ timeout: 6000 }); return; } catch (e) { const n = await KB(p); if (i >= 4 || !(up || isKb(n))) { e.message += '\n(visible part of the page: ' + JSON.stringify(n) + ')'; throw e; } }
  }
}
async function paste(p, fixture, name) {
  for (let i = 0; i < 4 && !(await addBtn(p).count()); i++) { await p.locator('[data-act="back"]').first().click(); await p.waitForTimeout(300); }
  await addBtn(p).click();
  await clear(p, p.locator('[data-act="f-pastetext"]'), 'Paste recipe text');
  await p.locator('#f-paste').fill(fixture);
  // Chrome for Android sorts a paste by itself (v2.1.1: 40+ characters with line breaks typed at once); desktop needs the tap
  await p.waitForTimeout(400);
  const sort = p.locator('[data-act="f-parsetext"]');
  if (await sort.isVisible()) await sort.click();
  for (let i = 0; i < 20 && (await p.locator('#f-title').inputValue()) !== name; i++) await p.waitForTimeout(250);
  assert.equal(await p.locator('#f-title').inputValue(), name, 'pasted title');
  await clear(p, p.locator('button[form="edform"]'), 'Yum it');
  await p.locator('#sec-ing').waitFor();
}
// 3.1: Serves and Units are two buttons that open their controls; open the right one first if it's closed (older builds have no such buttons)
async function pick(p, sel, k) { const f = p.locator('.svfold[data-k="' + k + '"]'); if (await f.count() && !(await p.locator(sel).count())) { await f.click(); await p.locator(sel).waitFor(); } await p.locator(sel).click(); await p.waitForTimeout(300); } // the page redraws after each tap, and a choice closes its controls
const unit = (p, u) => pick(p, '[data-act="svunits"][data-units="' + u + '"]', 'units');
const scale = (p, f) => pick(p, '[data-act="svset"][data-sv="' + f + '"]', 'sv');
const grams = (p, u) => pick(p, '[data-act="svwt"][data-wt="' + u + '"]', 'units');

// The tests by stable id (the report requires these ids per device, from the candidate file). Names are for people.
const TESTS = {
  network: 'network isolation verified before testing',
  netend: 'network still isolated at the end',
  preview: 'isolated preview and version',
  paste: 'paste and save test recipe via UI',
  scale: '2x and half scale; ambiguous lines retained',
  temps: 'signed/cold temperature and paired units',
  print: 'print at 2x: Standard and Large print',
  cards: 'three technique cards via recipe UI',
  layout: 'Recipe page: ingredients first on a phone, two columns on a tablet held either way, warnings in view, Mexican Coke isn\'t cheese, Yums is the one name (3.1)',
  turn: 'Turned in the middle of a long recipe: the ingredient and the step being read each stay at the top, the open tab and the checkmarks stay, and it all comes back (3.1)',
  cooking: 'cooking mode, then landscape',
  rail: 'tablet: side rail',
  weight: 'Weight mode: exact, the recipe\'s own, and as written; grams and ounces; nothing saved changes (3.0)',
  discover: 'Discover tab: only recipes that meet the rating rule show, whatever the finder answers, each with its rating, count and site (3.0)',
  library: 'Library: an EPUB and a PDF open, turn pages, and a recipe converts with its book and page; a hostile page can\'t run anything (3.0)',
  cookbook: 'A whole cookbook the way a person uses it: cover, Convert, every line compared with the answer, save, shopping list, cooking mode (3.0)',
  boxes: 'Part of this page by touch: one box, two, overlapping, drawn backwards, cancelled, removed, sideways; the saved amounts and directions are the book\'s (3.0)',
  keyboard: 'Saving a recipe with Android\'s on-screen keyboard: open when Yum it is tapped, and put away with Back; read back from the phone\'s storage',
  gemini: 'Gemini off: nothing sent; Read with Gemini is one item; on: reads by itself',
  gemoff: 'Gemini with no network: nothing is sent (switch off, Read with Gemini, switch on) and it says it waits for a connection',
  mefits: 'Me page fits the screen width',
  errors: 'no uncaught app errors',
};

// ctx: {page, dev, run, mark, out, w, h, version, print(p, dev, layout) -> checks the print output, rotate(p) -> turns
// to landscape and back, gemini: true to run the consent checks (needs https), st}
async function checklist(ctx) {
  ctx.only31 = /^3\.(?:[1-9]|\d\d)/.test(ctx.version) || !!process.env.QA_LAYOUT; // QA_LAYOUT=1: the self-check runs the 3.1 check on 3.0.0.10, where it has to fail
  ctx.only3 = /^3\./.test(ctx.version); // checks for screens that exist from 3.0 on
  const { page: p, dev, run, out, w } = ctx; OUT = out; DEV = dev; MARK = ctx.mark || null;
  // after a failure, close any open sheet or cooking screen so the next test starts clean
  const reset = async () => { for (let i = 0; i < 3; i++) { const c = p.locator('#sheet:not([hidden]) [data-act="closesheet"]'); if (await c.count()) await c.last().click().catch(() => {}); } if (await p.locator('[data-act="cookleave"]').count()) await p.locator('[data-act="cookleave"]').first().click().catch(() => {}); };
  // ctx.only (QA_TESTS, for debugging) runs just those ids; ctx.before(id) lets a runner prepare the device for a test
  const R = async (id, fn, needs = []) => { if (ctx.only && !ctx.only.includes(id)) return true; if (ctx.before) await ctx.before(id); const ok = await run(dev, p, id, TESTS[id], fn, ['network', ...needs.filter(n => n !== 'network')]); if (!ok) await reset().catch(() => {}); return ok; };
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  // fail closed: nothing else runs on this device unless every outside address is refused from inside the page
  await run(dev, p, 'network', TESTS.network, async () => {
    await p.goto(ctx.url); await p.waitForLoadState('domcontentloaded');
    const r = await netProbe(p);
    ctx.netProbe = r;
    const open = Object.entries(r).filter(([, v]) => v !== 'refused');
    assert.deepEqual(open, [], 'outside addresses were not refused: ' + JSON.stringify(r));
  });
  await R('preview', async () => {
    await p.goto(ctx.url); await p.waitForLoadState('domcontentloaded');
    // 3.0 is dark unless a person picks otherwise: follow the device's own setting, so the light devices test the light look
    await p.evaluate(() => localStorage.setItem('yyt-theme', 'auto')); await p.reload(); await p.waitForLoadState('domcontentloaded');
    ctx.w = await p.evaluate(() => innerWidth); // measured on the page (a blank tab reports 980 on Android)
    await tab(p, 'me');
    assert.ok(await p.locator('html[data-preview]').count() === 1, 'not in preview mode');
    await H.match(p, '.ver', new RegExp(ctx.version.replace(/\./g, '\\.')));
    assert.ok(await p.locator('link[rel="manifest"]').count() === 0, 'manifest active in preview');
    await fitsReal(p, 'Me page');
  });
  await R('paste', () => paste(p, COOKIES, 'Test Spice Cookies'), ['preview']);
  await R('scale', async () => {
    await scale(p, 1); await scale(p, 2);
    await H.match(p, '#sec-ing', /1\/16 tsp cayenne/); await H.match(p, '#sec-ing', /1\/64 tsp saffron/); await H.match(p, '#sec-ing', /2 cups flour \(250 g\)/); await H.match(p, '#sec-ing', /Use 2× each/);
    await H.match(p, 'body', /2 tbsp almond butter\s*as written/); await H.match(p, 'body', /1 cup butter beans\s*as written/);
    await p.locator('#sec-ing').scrollIntoViewIfNeeded().catch(() => {}); await p.waitForTimeout(300);
    await H.shot(p, path.join(out, dev + '-scaled.png'), ctx.fullShots !== false);
    await scale(p, .5); await H.match(p, '#sec-ing', /1\/256 tsp saffron/); await H.match(p, '#sec-ing', /Use ½× each/); await H.noOverflow(p);
  }, ['paste']);
  await R('temps', async () => {
    await scale(p, 1); await unit(p, 'us'); await H.match(p, 'body', /-1°F \(-18°C\)/); await H.match(p, '#sec-ing', /1 cup flour/); await unit(p, 'metric');
    await H.match(p, '#sec-ing', /125 g flour/); await H.match(p, 'body', /175°C \(350°F\)/); await H.match(p, 'body', /4°C \(40°F\)/); await unit(p, 'asis');
  }, ['paste']);
  await R('print', async () => {
    await scale(p, 2);
    for (const layout of ['standard', 'large']) {
      await p.locator('[data-act="print"]').first().click();
      await p.locator('[data-act="printsize"][data-k="' + layout + '"]').click();
      await p.locator('[data-act="printgo"]').click();
      await p.locator('#yprint').waitFor({ state: 'attached' });
      const t = await p.locator('#yprint').textContent();
      assert.match(t, /Test Spice Cookies/); assert.match(t, /Amounts scaled ×2/); assert.match(t, /2 cups flour \(250 g\)/); assert.match(t, /cornstarch \(as written\)/);
      await ctx.print(p, dev, layout);
    }
    await scale(p, 1);
  }, ['paste']);
  if (ctx.only3) await R('weight', async () => {
    await scale(p, 1); await unit(p, 'weight');
    await H.match(p, '#sec-ing', /125 g flour\s*The recipe's own weight · Original: 1 cup \(125 g\)/); await H.match(p, '#sec-ing', /about 14 g butter\s*About, by USDA/);
    await H.match(p, '#sec-ing', /1\/32 tsp cayenne\s*Weight unavailable · as written/); await H.match(p, '#sec-ing', /½ cup sugar plus 2 tbsp cornstarch\s*As written · more than one amount/);
    await H.match(p, 'body', /Bake at 350°F for 20 minutes/); await H.noOverflow(p);
    await H.shot(p, path.join(out, dev + '-weight.png'), ctx.fullShots !== false);
    await grams(p, 'oz'); await scale(p, 2); await H.match(p, '#sec-ing', /8\.8 oz flour/);
    await grams(p, 'g'); await scale(p, 1); await unit(p, 'asis'); await H.match(p, '#sec-ing', /1 cup flour \(125 g\)/);
    assert.ok(!/Original:|about /.test(await p.locator('#sec-ing .ing').innerText()), 'As written still shows a changed amount');
  }, ['paste']);
  if (ctx.only3) await R('discover', async () => {
    await tab(p, 'discover'); await p.locator('.dtc:not(.skel)').first().waitFor({ timeout: 40000 }); await p.waitForFunction(() => !document.querySelector('#dtlist .spin'), null, { timeout: 40000 });
    assert.ok(!/Example results|made up/i.test(await p.locator('#view').innerText()), 'made-up examples are still there');
    const seen = await p.locator('.dtc').allInnerTexts(); assert.equal(seen.length, 10, 'recipes that meet the rule: ' + seen.length); assert.ok(!seen.some(t => /Hidden/.test(t)), 'a recipe that fails the rating rule is showing');
    for (const t of seen) { const m = t.match(/(\d\.\d)\s*·\s*(\d+) ratings/); assert.ok(m && +m[1] >= 4.5 && +m[2] >= 50, 'below 4.5 stars or 50 ratings: ' + t.replace(/\s+/g, ' ')); }
    await H.noOverflow(p); await H.shot(p, path.join(out, dev + '-discover.png'), false);
    await tab(p, 'home'); await H.noOverflow(p); await H.shot(p, path.join(out, dev + '-home3.png'), false);
  }, ['preview']);
  if (ctx.only3) await R('library', async () => {
    await tab(p, 'yums'); await p.locator('[data-act="segbooks"]').click(); await H.match(p, '#view', /Your bookshelf is empty/);
    // the phone's own file picker can't be driven, so the picker's input is handed the made-up books instead
    await p.evaluate(() => { const real = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () { if (this.id !== 'bkfile') return real.call(this); const i = this; (async () => { const d = new DataTransfer(); for (const n of ['sample-kitchen.epub', 'sample-cookbook.pdf']) d.items.add(new File([await (await fetch('/qa-books/' + n)).blob()], n)); i.files = d.files; i.dispatchEvent(new Event('change')); })(); }; });
    await p.locator('.empty [data-act="bkadd"]').click(); await p.locator('[data-act="bkpick"]').click();
    await p.locator('#shelf .bk').nth(1).waitFor({ timeout: 60000 }); await p.locator('.bkbusy').waitFor({ state: 'hidden', timeout: 60000 }).catch(() => {}); await H.noOverflow(p); await H.shot(p, path.join(out, dev + '-books.png'), false);
    // the PDF: page 3 from the contents, then Convert
    await p.locator('#shelf .bk-go').filter({ hasText: 'Sample Sunday Kitchen' }).click(); await p.locator('.rd-page canvas').first().waitFor({ timeout: 60000 }); await H.match(p, '.rd-pl', /Page 1 of 5/);
    await p.locator('[data-act="rdmenu"]').click(); await p.locator('.rdl button').filter({ hasText: 'Orange Pork' }).first().click(); await p.waitForFunction(() => /Page (?:3|2–3) of 5/.test((document.querySelector('.rd-pl') || {}).textContent || ''), null, { timeout: 30000 }); await H.shot(p, path.join(out, dev + '-reader-pdf.png'), false);
    await p.locator('[data-act="rdconvert"]').click(); await p.locator('[data-act="cvuse"]').first().click({ timeout: 30000 }); await p.locator('#f-book').waitFor(); await H.match(p, '#f-book', /From Sample Sunday Kitchen[\s\S]*page/);
    await p.locator('[data-act="bkcmp"]').click(); await p.locator('#cmp canvas').first().waitFor({ timeout: 40000 }); await H.match(p, '#cmp', /Orange Pork Carnitas[\s\S]*3 pounds/); await H.shot(p, path.join(out, dev + '-compare.png'), false); await p.locator('[data-act="cmpclose"]').click();
    assert.equal(await p.locator('#f-title').inputValue(), 'Orange Pork Carnitas'); const ing = (await p.locator('#f-ing').inputValue()).split('\n'); assert.equal(ing[0], '3 pounds boneless pork shoulder, cut into 2-inch chunks'); assert.equal(ing.length, 8, 'ingredient lines: ' + ing.join(' | '));
    await p.locator('.sh-foot button[type="submit"]').click(); await p.locator('.bkline').waitFor(); await H.match(p, '.bkline', /Sample Sunday Kitchen[\s\S]*Test Author/); await H.noOverflow(p);
    // the EPUB: a screen turns by exactly its width, and the hostile chapter does nothing
    await tab(p, 'yums'); await p.locator('[data-act="segbooks"]').click(); await p.locator('#shelf .bk-go').filter({ hasText: 'Sample Weeknight Book' }).click(); await p.waitForFunction(() => { const f = document.querySelector('.rd-flow'); return f && f.style.visibility !== 'hidden' && f.contentDocument && f.contentDocument.body; }, null, { timeout: 30000 });
    await p.locator('[data-act="rdnext"]').click(); await p.waitForTimeout(400); const g = await p.evaluate(() => { const f = document.querySelector('.rd-flow'); return [f.contentDocument.documentElement.scrollLeft, f.clientWidth]; }); assert.ok(Math.abs(g[0] - g[1]) <= 1, 'one page is one screen: ' + g); await H.shot(p, path.join(out, dev + '-reader-epub.png'), false);
    await p.locator('[data-act="rdmenu"]').click(); await p.locator('.rdl button').filter({ hasText: 'Hostile page' }).click(); await p.waitForFunction(() => { const f = document.querySelector('.rd-flow'); return f && /Hostile page/.test(f.contentDocument.body.textContent); }, null, { timeout: 30000 }); await p.waitForTimeout(800);
    const bad = await p.evaluate(() => { const d = document.querySelector('.rd-flow').contentDocument; return { ran: window.__pwn, tags: d.querySelectorAll('script,iframe,form,object,embed,[href],[onclick],[onerror],[onload]').length, sandbox: document.querySelector('.rd-flow').getAttribute('sandbox') }; }); assert.deepEqual(bad, { ran: undefined, tags: 0, sandbox: 'allow-same-origin' });
    await p.locator('.rd-top [data-act="back"]').click(); await tab(p, 'home');
  }, ['preview']);
  if (ctx.only3) await R('cookbook', async () => {
    const me = person(p, BOOK, out, dev); await me.shelf();
    await p.evaluate(() => { window.__qaBooks = ['made.epub']; const real = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () { if (this.id !== 'bkfile' || !window.__qaBooks) return real.call(this); const i = this, l = window.__qaBooks; window.__qaBooks = null; (async () => { const d = new DataTransfer(); for (const n of l) d.items.add(new File([await (await fetch('/qa-books/' + n)).blob()], n)); i.files = d.files; i.dispatchEvent(new Event('change')); })(); }; });
    await p.locator('[data-act="bkadd"]').filter({ visible: true }).first().click(); await p.locator('[data-act="bkpick"]').click(); await p.locator('#shelf .bk-go').filter({ hasText: BOOK.title }).first().waitFor({ timeout: 60000 }); await p.locator('.bkbusy').waitFor({ state: 'hidden', timeout: 60000 }).catch(() => {});
    await me.openBook(); await me.goTo(0, 1); const m = await p.evaluate(() => { const f = document.querySelector('.rd-flow'), r = f.contentDocument.querySelector('img,svg').getBoundingClientRect(); return { w: r.width, h: r.height, l: r.left, W: f.clientWidth, H: f.clientHeight }; });
    assert.ok(Math.abs(m.w / m.h - 0.75) < 0.03 && m.l >= -1 && m.l + m.w <= m.W + 1 && m.h <= m.H + 1, 'the cover is cut off: ' + JSON.stringify(m)); await me.shot('cookbook-cover');
    const all = BOOK.where.length + 2, wrong = [];
    for (const k of [0, 4]) { const w = BOOK.where[k], r = w.recipes[0]; if (!(await p.locator('[data-act="rdconvert"]').count())) await me.openBook(); await me.goTo(w.at, all); await me.convert(); await p.locator('#sheet [data-act="cvuse"]').first().click({ timeout: 30000 }); await p.locator('#f-book').waitFor(); await p.waitForTimeout(100);
      judge(r, await me.form(), BOOK.o).wrong.forEach(x => wrong.push(r.title + ': ' + x)); if (/^3\.(?:[2-9]|\d\d)/.test(ctx.version)) { const q = judgePic(r, BOOK.o, await me.picture(), MAKE); if (!q.right) wrong.push(r.title + ' ' + (q.wrong || 'had to be asked about its picture')); await me.shot('cookbook-picture'); } const f = await me.save(), s = await me.saved(); assert.deepEqual(s.ing.map(same), f.ing.map(same), 'saved ingredients'); assert.deepEqual(s.steps.map(same), f.steps.map(same), 'saved directions'); await H.noOverflow(p);
      if (!k) { await me.shot('cookbook-saved'); await me.extras(f); assert.equal(me.ex.list, 'ok', 'shopping list: ' + me.ex.list); assert.equal(me.ex.cook, 'ok', 'cooking mode: ' + me.ex.cook); for (let q = 2; q <= 3; q++) assert.equal(await me.cook(f), 'ok', 'cooking mode, time ' + q + ': ' + me.ex.cook); } }
    assert.deepEqual(wrong, []); await tab(p, 'home');
  }, ['library']);
  if (ctx.only3) await R('boxes', async () => {
    await touch.boxes(ctx, async name => {
      const me = person(p, { title: 'touch', type: 'pdf' }, out, dev); await me.shelf();
      await p.evaluate(name => { window.__qaBooks = [name]; const real = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () { if (this.id !== 'bkfile' || !window.__qaBooks) return real.call(this); const i = this, l = window.__qaBooks; window.__qaBooks = null; (async () => { const d = new DataTransfer(); for (const n of l) d.items.add(new File([await (await fetch('/qa-books/' + n)).blob()], n)); i.files = d.files; i.dispatchEvent(new Event('change')); })(); }; }, name);
      await p.locator('[data-act="bkadd"]').filter({ visible: true }).first().click(); await p.locator('[data-act="bkpick"]').click(); await p.locator('#shelf .bk-go').filter({ hasText: 'touch' }).first().waitFor({ timeout: 60000 }); await p.locator('.bkbusy').waitFor({ state: 'hidden', timeout: 60000 }).catch(() => {});
    });
    await tab(p, 'home');
  }, ['library']);
  if (ctx.only31) await R('layout', async () => {
    await tab(p, 'home'); await H.match(p, '#view', /Your Yums/); await H.match(p, '#tabs', /Yums/); assert.ok(!/cookbook|\brecipes\b/i.test(await p.locator('#tabs').innerText()), 'the menu still says recipes');
    await paste(p, CARNITAS, 'Test Pot Carnitas'); await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForFunction(() => !document.querySelector('#toast.show'), null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(500); // "Saved to your Yums" sits over the list for a few seconds
    // whole rows between the top bar and the bottom bar, with nothing over them
    const look = () => p.evaluate(() => { const bar = document.querySelector('.cta-bar').getBoundingClientRect().top, t = document.querySelector('.rbar').getBoundingClientRect().bottom, whole = s => [...document.querySelectorAll(s)].filter(e => { const r = e.getBoundingClientRect(), m = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.height && r.top >= t - 1 && r.bottom <= bar + 1 && e.contains(m); }).length, a = document.querySelector('#sec-ing .ing').getBoundingClientRect(), s = document.querySelector('.step').getBoundingClientRect(); return { ing: whole('#sec-ing .ing li:not(.ihead)'), steps: whole('.step'), two: s.width > 0 && s.left >= a.right - 1, w: innerWidth, h: innerHeight, over: document.documentElement.scrollWidth - innerWidth }; });
    const a = await look(), room = a.w - (a.w >= 720 ? 88 : 0) >= 640 && a.h >= 500; (ctx.notes = ctx.notes || []).push(dev + ': first screen ' + JSON.stringify(a)); assert.ok(a.over <= 1, 'runs off the side: ' + JSON.stringify(a)); assert.equal(a.two, room, 'two columns only where there is room: ' + JSON.stringify(a));
    if (room) assert.ok(a.ing >= (a.w > a.h ? 3 : 8) && a.steps >= 3, 'ingredients and steps on the first screen: ' + JSON.stringify(a)); else if (a.w >= 340 && a.h >= 690) assert.ok(a.ing >= (a.h >= 800 ? 5 : 3), 'too few whole ingredients on the first screen: ' + JSON.stringify(a)); else assert.ok(a.ing >= 1, 'no ingredient on the first screen: ' + JSON.stringify(a));
    await H.shot(p, path.join(out, dev + '-layout.png'), false);
    // the warning stays when the controls are closed; the original amount is under the line
    await scale(p, 2); assert.equal(await p.locator('.svcard').count(), 0, 'the controls closed after a choice'); await H.match(p, '#sec-ing', /Cook times, pan sizes and pressure-cooker times don't scale/); await H.match(p, '#sec-ing', /4 lb pork shoulder[\s\S]*Original: 2 lb pork shoulder/); await p.locator('[data-act="svorig"]').click(); await p.waitForTimeout(300); assert.ok(!/Original:/.test(await p.locator('#sec-ing').innerText()), 'Show original goes back');
    if (room) { await p.locator('#rp-notes').click(); await H.match(p, '.rmain', /My notes[\s\S]*About this recipe/); await p.locator('#rp-steps').click(); }
    // turned in the middle of the recipe: the checked ingredient stays checked, nothing runs off the side
    await p.locator('#sec-ing .ing label').nth(1).click(); if (ctx.turn) await ctx.turn(p, async () => { await p.waitForTimeout(900); const t = await look(), r2 = t.w - (t.w >= 720 ? 88 : 0) >= 640 && t.h >= 500; ctx.notes.push(dev + ': turned ' + JSON.stringify(t)); assert.ok(t.over <= 1, 'turned, it runs off the side: ' + JSON.stringify(t)); assert.equal(t.two, r2, 'turned: ' + JSON.stringify(t)); assert.ok(await p.locator('#sec-ing .ing input').nth(1).isChecked(), 'the checkmark was lost when it turned'); await H.shot(p, path.join(out, dev + '-layout-turned.png'), false); });
    await p.waitForTimeout(900); assert.ok(await p.locator('#sec-ing .ing input').nth(1).isChecked(), 'the checkmark was lost when it turned back');
    // the shopping list: Mexican Coke is itself, and not under Dairy
    await p.locator('.cta-bar [data-act="tolist"]').click(); await p.locator('[data-act="tladd"]').click(); await p.waitForTimeout(600); await tab(p, 'list'); const li = await p.evaluate(() => { const e = [...document.querySelectorAll('.gitem')].find(x => /coke/i.test(x.innerText)), s = e && e.closest('.gsec'); return { row: e ? e.innerText.replace(/\s+/g, ' ') : 'not on the list', sec: s ? s.querySelector('h2').innerText : '' }; }); assert.ok(/Mexican coke/i.test(li.row) && !/dairy/i.test(li.sec), 'Mexican Coke on the list: ' + JSON.stringify(li));
  }, ['preview']);
  if (ctx.only31 && ctx.turn) await R('turn', async () => {
    await paste(p, STEW, 'Test Turning Stew'); await p.waitForFunction(() => !document.querySelector('#toast.show'), null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(400);
    // what's at the top of the ingredient column and of the directions (two columns), or under the tabs (one column)
    const at = () => p.evaluate(() => { const L = document.querySelector('[data-sy]'), li = [...document.querySelectorAll('#sec-ing .ing li')], st = [...document.querySelectorAll('.step')], t = document.querySelector('.rsegw,.rtabs').getBoundingClientRect().bottom, top = (a, y) => { const e = a.find(x => { const r = x.getBoundingClientRect(); return r.height && r.bottom > y + 2; }); return !e ? 'none' : e.classList.contains('step') ? 'step ' + (+e.dataset.step + 1) : 'ingredient ' + (li.indexOf(e) + 1); };
      const tab = document.querySelector('.rseg .on'); return { w: innerWidth, h: innerHeight, cols: document.querySelector('.dbody').dataset.cols, ing: L ? top(li, L.getBoundingClientRect().top) : '', dir: top(L ? st : li.concat(st), t), tab: tab ? tab.dataset.k : '', checks: li.map((e, i) => e.querySelector('input') && e.querySelector('input').checked ? i + 1 : 0).filter(Boolean).join() + ' / ' + st.filter(e => e.classList.contains('done')).map(e => +e.dataset.step + 1).join() }; });
    await p.locator('#sec-ing .ing label').nth(1).click(); await p.locator('.step').nth(1).click(); await p.waitForTimeout(300);
    const two = await p.evaluate(() => !!document.querySelector('[data-sy]'));
    for (let i = 0; i < 2; i++) { await p.evaluate(() => window.scrollBy(0, document.querySelector('.step[data-step="7"]').getBoundingClientRect().top - document.querySelector('.rsegw,.rtabs').getBoundingClientRect().bottom + 3)); await p.waitForTimeout(400); }
    if (two) { await p.evaluate(() => { const L = document.querySelector('[data-sy]'); L.scrollTop += document.querySelectorAll('#sec-ing .ing li')[13].getBoundingClientRect().top - L.getBoundingClientRect().top + 3; }); await p.waitForTimeout(400); }
    const same = (x, when) => { (ctx.notes = ctx.notes || []).push(dev + ': ' + when + ' ' + JSON.stringify(x)); assert.equal(x.dir, 'step 8', when + ': the step at the top changed: ' + JSON.stringify(x)); if (x.cols) assert.equal(x.ing, 'ingredient 14', when + ': the ingredient at the top changed: ' + JSON.stringify(x)); assert.equal(x.checks, '2 / 2', when + ': the checkmarks changed: ' + JSON.stringify(x)); if (x.cols) assert.equal(x.tab, 'steps', when + ': the open tab changed'); };
    const a = await at(); same(a, 'mid-recipe');
    await ctx.turn(p, async () => { await p.waitForTimeout(900); const t = await at(); await H.shot(p, path.join(out, dev + '-turned.png'), false); assert.ok(t.w !== a.w, 'it didn\'t turn: ' + JSON.stringify(t)); same(t, 'turned mid-recipe'); });
    await p.waitForTimeout(900); same(await at(), 'turned back');
  }, ['preview']);
  await R('cards', async () => {
    await paste(p, CHILI, 'Test Slow Cooker Chili');
    const cards = [['Thawing meat and poultry safely', /^(?=[\s\S]*40°F \(4°C\) or below)(?=[\s\S]*one exception is a slow cooker)/i], ['Slow cooker food safety', /165°F[\s\S]*140°F/], ['Instant Pot says', /fully depressurized/i]];
    for (const [name, re] of cards) { await p.locator('.tipchip').filter({ hasText: name }).first().click(); await H.match(p, '#sheet', re); await p.locator('#sheet [data-act="closesheet"]').last().click(); }
  }, ['preview']);
  await R('cooking', async () => {
    await p.locator('[data-act="cookstart"]').click(); await p.locator('.cm-body').waitFor();
    if (await p.locator('.cm-prepbody').count()) await p.locator('.cm-foot [data-act="cooknext"]').last().click();
    await p.locator('.cm-text').waitFor(); await p.locator('.cm-more .tipchip').first().click(); await H.match(p, '#sheet', /40°F/); await p.locator('#sheet [data-act="closesheet"]').last().click();
    await H.noOverflow(p);
    if (ctx.rotate && ctx.w >= 768 || ctx.rotateAll) await ctx.rotate(p, async () => { await H.noOverflow(p); await H.shot(p, path.join(out, dev + '-landscape.png'), false); });
    await p.locator('[data-act="cookleave"]').click();
  }, ['cards']);
  if (ctx.w >= 768) await R('rail', async () => {
    await tab(p, 'home');
    const b = await p.locator('#tabs').boundingBox();
    assert.ok(b && b.x <= 1 && b.height > b.width && b.width <= 120, 'the tabs are not a side rail: ' + JSON.stringify(b));
    await H.shot(p, path.join(out, dev + '-home.png'), false);
  }, ['preview']);
  if (ctx.gemini) await R('gemini', async () => {
    const st = ctx.st;
    await tab(p, 'me'); const sw = p.locator('[data-gemauto]'); if (await sw.isChecked()) await tapStable(p, sw, 'Gemini switch', out, dev);
    assert.ok(!(await sw.isChecked()), 'the Gemini switch did not turn off');
    await tab(p, 'yums'); const initial = st.gemCalls;
    // the file is handed to the page's own picker input (no system file picker, on either layer); Chrome for Android
    // can't take a file from this machine, so there the same File is built inside the page
    const add = async () => {
      try { await p.locator('#pvib-image').setInputFiles({ name: 'qa-recipe.png', mimeType: 'image/png', buffer: PNG }); }
      catch (e) {
        await p.evaluate(b64 => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          const dt = new DataTransfer(); dt.items.add(new File([u], 'qa-recipe.png', { type: 'image/png' })); const el = document.querySelector('#pvib-image'); el.files = dt.files; el.dispatchEvent(new Event('change', { bubbles: true })); }, PNG.toString('base64'));
      }
    };
    await add(); await p.locator('.ibitem').first().waitFor(); await add();
    await p.waitForFunction(() => document.querySelectorAll('.ibitem').length >= 2);
    await p.waitForFunction(() => [...document.querySelectorAll('.ibitem')].every(a => a.innerText.includes('Not read yet')));
    assert.equal(st.gemCalls, initial, 'a screenshot was sent without permission');
    await p.locator('.ibitem [data-act="ibgem"]').first().click();
    await p.waitForFunction(() => [...document.querySelectorAll('.ibitem')].some(a => a.innerText.includes('Ready')));
    assert.equal(st.gemCalls, initial + 1, 'Read with Gemini sent more than one');
    assert.ok(await p.locator('.ibitem').filter({ hasText: 'Not read yet' }).count() === 1, 'the other item did not stay Not read yet');
    await tab(p, 'me'); assert.ok(!(await p.locator('[data-gemauto]').isChecked()), 'one tap changed the setting');
    await tapStable(p, p.locator('[data-gemauto]'), 'Gemini switch', out, dev); assert.ok(await p.locator('[data-gemauto]').isChecked(), 'the Gemini switch did not turn on');
    await tab(p, 'yums'); await add();
    await p.waitForFunction(() => [...document.querySelectorAll('.ibitem')].length >= 3 && [...document.querySelectorAll('.ibitem')].every(a => /Ready|Looks like one you have/.test(a.innerText)), null, { timeout: 20000 });
    assert.equal(st.gemCalls, initial + 3);
  }, ['preview']);
  // the emulator has no network (on purpose), so Chrome says offline and the app rightly waits: this checks that nothing at
  // all is sent offline, whatever the switch says. The online half is the 'gemini' test in the simulated layer.
  if (ctx.geminiOffline) await R('gemoff', async () => {
    const st = ctx.st, initial = st.gemCalls;
    assert.equal(await p.evaluate(() => navigator.onLine), false, 'Chrome thinks it is online, so this offline check would mean nothing');
    const add = async () => { await p.evaluate(b64 => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const dt = new DataTransfer(); dt.items.add(new File([u], 'qa-recipe.png', { type: 'image/png' })); const el = document.querySelector('#pvib-image'); el.files = dt.files; el.dispatchEvent(new Event('change', { bubbles: true })); }, PNG.toString('base64')); };
    await tab(p, 'me'); const sw = p.locator('[data-gemauto]'); if (await sw.isChecked()) await tapStable(p, sw, 'Gemini switch', out, dev);
    await tab(p, 'yums'); await add(); await p.locator('.ibitem').first().waitFor(); await p.waitForTimeout(1000);
    assert.equal(st.gemCalls, initial, 'something was sent to Gemini with the switch off and no network');
    await p.locator('.ibitem [data-act="ibgem"]').first().click(); await p.waitForTimeout(2500);
    assert.equal(st.gemCalls, initial, 'Read with Gemini sent something with no network');
    await H.match(p, '.ibitem', /when you.re online/);
    await tab(p, 'me'); await tapStable(p, p.locator('[data-gemauto]'), 'Gemini switch', out, dev); assert.ok(await p.locator('[data-gemauto]').isChecked(), 'the Gemini switch did not turn on');
    await tab(p, 'yums'); await add(); await p.waitForTimeout(3000);
    assert.equal(st.gemCalls, initial, 'something was sent to Gemini with no network');
    await H.match(p, '.ibitem', /when you.re online/);
  }, ['preview']);
  // Android's own keyboard, so only where there is one (the emulator layer gives ctx.keyboard)
  if (ctx.only3 && ctx.keyboard) await R('keyboard', () => require('./keyboard.cjs').keyboard(ctx, async () => { await tab(p, 'home'); await addBtn(p).click(); }), ['preview']);
  await R('mefits', async () => {
    await tab(p, 'me'); await p.waitForTimeout(300);
    await fitsReal(p, 'Me page (after the Inbox was used)');
  }, ['preview']);
  await R('errors', async () => assert.deepEqual(errors, []));
  // the same check at the end: a network that came back during the device's tests fails it
  await R('netend', async () => { const r = await netProbe(p); const open = Object.entries(r).filter(([, v]) => v !== 'refused'); assert.deepEqual(open, [], 'outside addresses were reachable by the end: ' + JSON.stringify(r)); });
  if (NOTES.length) ctx.notes = (ctx.notes || []).concat(NOTES.splice(0).map(n => ctx.dev + ': ' + n));
}

// what only a physical Samsung can show (reported as such, never as passed by the bot)
const PHYSICAL_ONLY = [
  'Share > YumYum from TikTok, Instagram, Chrome and the gallery (the installed app\'s share target; previews are not installable on purpose)',
  'The installed app updating itself from 2.8.1 to 2.9.3, with your real recipes, photos and sync',
  'Samsung\'s own print screen and Save as PDF on the installed app',
  'Real Gemini reading a real screenshot (the bot uses a pretend answer; real Gemini is the free tier and is not called by tests)',
  'Your tablet\'s own screen and One UI settings (font size, display zoom)',
];

module.exports = { MADE, checklist, makeApi, PHYSICAL_ONLY, TESTS, COOKIES, CHILI };
