// The checklist's "manual look in a browser", done automatically (independent browser verification, Dec 24, 2026).
// Runs the frozen build (index.html of the checked-out commit) as the real app on localhost, with every YumYum service
// answered by a pretend one (tests/lib/devices.js: pretend Blob store, empty readers, a pretend Discover here), and
// visits the screens Batch 2 and Batch 3 changed at 360x800, 390x844, 412x915, 800x1280 and 1280x800, light and dark.
// Pass means: nothing wider than the screen (page or open sheet), nothing hidden behind the bottom bar or the side
// rail, tap targets 44 px or more (with the signed-off exceptions the Home test uses: chips take taps 4 px above and
// below, small buttons inside a card 32 px or more, inline text links in a sentence), and no page or console errors.
// It copies itself into tests/ at run time (the workflow does that), so the commit being checked is never changed:
//     cp ci-verify/layout-pass.js app/tests/ci-layout-pass.playwright.js && node app/tests/ci-layout-pass.playwright.js <out>
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { setup, rec } = require('./lib/devices');
const { SAMPLES } = require('./fixtures/print-samples');
const OUT = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'yyt-layout-'));
// which build: 'new' = the checked-out commit (pass/fail), 'prev' = the live build, run the same way only to tell which
// findings were already there (it never fails the run). Run 1 (Batch 2): 2.7.1, commit 616b986. Since run 2 (Batch 3):
// 2.8.1, commit 96613b6 (tests/lib/devices.js setup({rel:true}), live since Dec 24, 2026). Batch 3's screens (servings
// and units, My kitchen, cooking mode, the Inbox) are looked at only on 'new': 2.8.1 doesn't have them.
const BUILD = process.argv[3] === 'prev' ? 'prev' : 'new';
const SHOTS = path.join(OUT, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const env = setup({ sp: path.join(OUT, 'work'), rel: BUILD === 'prev' });
// since the 3.1.1 candidate the baseline is the live 3.1.0.4 (467474a), written over the harness's older one
const BASE = '3.1.0.4', BASE_COMMIT = '467474a';
if (BUILD === 'prev') { const dv = fs.readFileSync(path.join(__dirname, 'lib/devices.js'), 'utf8'), hook = dv.match(/const HOOK_NEW = '([\s\S]*?)';\nconst HOOK_OLD/)[1].replace(/\\'/g, "'"), html = require('child_process').execFileSync('git', ['-C', path.join(__dirname, '..'), 'show', BASE_COMMIT + ':index.html'], { encoding: 'utf8', maxBuffer: 1 << 27 }); fs.writeFileSync(path.join(OUT, 'work', 'rel', 'index.html'), require('./lib/devices').testCopy(html, hook, true)); }
let fails = 0, checks = 0; const findings = [];
const ok = (c, m) => { checks++; console.log((c ? 'PASS ' : BUILD === 'prev' ? 'NOTE ' : 'FAIL ') + m); if (!c) fails++; };

// 3.0 shows an idea only from an approved site whose own page publishes 4.5 stars from 50 ratings, so the pretend ideas say so
const YQ = (() => { try { return require('../lib/quality.js').SITES; } catch (e) { return null; } })(), V3 = !!YQ;
const SITES = V3 ? YQ.slice(0, 30) : Array.from({ length: 30 }, (_, i) => 'site' + (i + 1) + '.com');
const it = (title, i) => ({ title, url: 'https://' + SITES[i % 30] + '/' + title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '/', source: SITES[i % 30], sourceName: 'Site ' + (i % 30 + 1), image: '', rating: { value: 4.8, best: 5, count: 210, at: new Date(2026, 11, 24, 9).toISOString() } });
const MIX = ['Chicken Tikka Masala', 'Lasagna Roll Ups', 'Beef Stir Fry', 'Easy Fried Rice', '30-Minute Chicken Fajitas', 'Instant Pot Pot Roast', '20 Minute Shrimp Tacos', 'Instant Pot Chili',
  'Chocolate Chip Cookies', 'Peach Cobbler', 'Mashed Potatoes', 'Beef Stew', 'Chicken Noodle Soup', 'Greek Chicken Bowls', 'Teriyaki Chicken', 'Pozole Verde', 'Carnitas', 'Birria Tacos',
  '15-Minute Garlic Noodles', 'Potato Soup', 'Meatball Subs', 'Baked Ziti', 'Orange Chicken', 'Tuna Casserole', 'Stuffed Peppers', 'Horchata', 'Roasted Vegetables', 'Banana Bread',
  'Slow Cooker Chicken Tortilla Soup', 'Air Fryer Salmon', 'Christmas Ham', 'Eggnog', 'Sheet Pan Chicken Thighs', 'Chicken Alfredo'];
const long = SAMPLES.find(s => /turkey/i.test(s.r.title)) || SAMPLES[SAMPLES.length - 1];
const SAVED = [
  rec('r-print', long.r.title, Object.assign({}, long.r, { nutrition: { calories: '520', protein: '38 g', fat: '22 g', carbohydrates: '41 g' }, tags: ['christmas'] })),
  rec('a1', 'Pozole Rojo'), rec('a2', 'Carne Asada Tacos'), rec('a3', 'Christmas Tamales'), rec('a4', 'Chicken Enchiladas', { fav: true, rating: 5 }),
  rec('a5', 'Beef Chili', { madeCount: 3 }), rec('a6', 'Instant Pot Carnitas')];

(async () => {
  env.listen(8781, BUILD === 'prev' ? 'rel' : 'new');
  const b = await chromium.launch();
  for (const [w, h] of [[360, 800], [390, 844], [412, 915], [753, 1205], [800, 1280], [1205, 753], [1280, 800]]) for (const dark of [false, true]) {
    env.useStore(require('./lib/blobstore').makeStore()); // a fresh pretend cloud each time: the server takes at most 10 sync codes, and this pass makes 14
    const tag = w + 'x' + h + (dark ? '-dark' : ''), errs = [], cons = [];
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, serviceWorkers: 'block', colorScheme: dark ? 'dark' : 'light' });
    await c.addInitScript(t => { try { localStorage.setItem('yyt-theme', t); } catch (e) {} }, dark ? 'dark' : 'light'); // 3.0 is dark unless this device picked light
    const p = await c.newPage();
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|net::/.test(m.text())) cons.push(m.text().slice(0, 200)); });
    await p.route(u => u.hostname !== 'localhost', r => r.abort()); // nothing outside this machine is ever asked for anything
    await p.route(/vercel\.app\/api\/backup/, env.apiRoute);
    await p.route(/vercel\.app\/api\/discover/, r => { const q = new URL(r.request().url()).searchParams.get('q') || ''; r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify({ ok: true, items: MIX.map((t, i) => it(t, i * 7 + q.length)) }) }); });
    await p.route(/fonts\.g|vercel\.app\/api\/(recipe|cook|image|similar|video)/, r => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: '{"ok":true,"items":[]}' }));
    await p.clock.install({ time: new Date(2026, 11, 24, 12, 0) });
    await p.goto('http://localhost:8781/'); await p.waitForTimeout(1000);
    await p.evaluate(a => { a.forEach(r => window.__t.putRecipe(r)); window.__t.putSettings({ name: 'Dave', grocery: [{ id: 'g1', name: 'Milk', food: 'milk', t: Date.now() }] }); }, SAVED);
    const T = (fn, a) => p.evaluate(fn, a);
    const go = async (route, wait) => { await T(r => window.__t.go(r), route); await p.waitForTimeout(wait || 700); };
    const sheetOpen = () => T(() => !!document.querySelector('#sheet.open'));
    const close = async () => { await T(() => { const x = document.querySelector('#sheet [data-act="closesheet"]'); if (x) x.click(); }); await p.waitForTimeout(450); };
    const fold = async sel => { const f = await p.$('.svfold[data-k="' + (/units|wt/.test(sel) ? 'units' : 'sv') + '"]'); if (f && !(await p.$(sel))) { await f.click(); await p.waitForTimeout(350); } }; // 3.1: Serves and Units are two buttons
    const click = async (sel, wait) => { const e = await p.$(sel); if (!e) return false; await e.click(); await p.waitForTimeout(wait || 500); return true; };

    // the checks on what is on screen now
    const audit = () => T(() => {
      const vw = innerWidth, vh = innerHeight, sheet = document.querySelector('#sheet.open .sheet');
      const where = sheet ? sheet : document.getElementById('view');
      const out = { wide: document.documentElement.scrollWidth > vw + 1, sheetWide: false, small: [], under: [], rail: [] };
      if (sheet) { const bd = sheet.querySelector('.sh-body'); out.sheetWide = !!bd && bd.scrollWidth > bd.clientWidth + 1; }
      const label = e => ((e.getAttribute('aria-label') || e.textContent || e.className || e.tagName) + '').replace(/\s+/g, ' ').trim().slice(0, 34);
      // the area that really takes the tap: a 44 x 44 box around the middle counts when every edge of it lands on the
      // element (a ::before or padding that widens the tap area counts; a neighbour or the page behind doesn't)
      const reach = (e, r) => { const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        return [[cx, cy - 21.5], [cx, cy + 21.5], [cx - 21.5, cy], [cx + 21.5, cy]].every(([x, y]) => { if (x < 0 || y < 0 || x >= vw || y >= vh) return true; const h = document.elementFromPoint(x, y); return !!h && (h === e || e.contains(h)); }); };
      const fixedUp = e => { for (let x = e; x && x !== document.body; x = x.parentElement) { const ps = getComputedStyle(x).position; if (ps === 'fixed' || ps === 'sticky') return true; } return false; };
      const vis = e => { const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity !== 0; };
      // tap targets: what a person can tap in the view (or the open sheet) and the bottom bar or rail
      const cands = Array.from(where.querySelectorAll('button, a, [data-dopen], [data-act], input[type="checkbox"], select'));
      if (!sheet) cands.push.apply(cands, Array.from(document.querySelectorAll('.tabbar button, .tabbar a, .cta-bar button, .cta-bar a')));
      new Set(cands).forEach(e0 => {
        const e = e0.matches('input') && e0.closest('label') ? e0.closest('label') : e0; // a checkbox's tap area is its label
        const r = e.getBoundingClientRect();
        if (!r.width || !r.height || r.right <= 0 || r.left >= vw || r.bottom <= 0 || r.top >= vh || !vis(e)) return;
        if (e.matches('a') && e.closest('p, li, .hint, .sub') && !e.matches('.btn, .chip')) return; // a link inside a sentence
        if (e.closest('button, a') && e.closest('button, a') !== e) return; // part of a bigger button
        if (e.closest('.card') && !e.matches('.card')) { if (r.width < 32 || r.height < 32) out.small.push(label(e) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' (in a card)'); return; }
        const grow = e.matches('.chip') && getComputedStyle(e, '::before').content !== 'none' ? 8 : 0;
        if ((r.height + grow < 43.5 || r.width < 43.5) && !reach(e, r)) out.small.push(label(e) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
      });
      if (!sheet) {
        // nothing behind the bottom bar: scrolled to the bottom, the view's last content ends above the bars at the bottom
        const bars = Array.from(document.querySelectorAll('.tabbar, .cta-bar')).map(x => x.getBoundingClientRect()).filter(r => r.width > vw * 0.6 && r.bottom >= vh - 1 && r.height < vh / 2);
        const barTop = bars.length ? Math.min.apply(null, bars.map(r => r.top)) : vh;
        const all = Array.from(document.querySelectorAll('#view *')).filter(e => vis(e) && !e.children.length && !fixedUp(e));
        let low = null; all.forEach(e => { const r = e.getBoundingClientRect(); if (r.height && r.width && (!low || r.bottom > low.r.bottom)) low = { e, r }; });
        // only when there's nothing more to scroll: a page a little taller than the screen ends under the bar until scrolled (run 2 on)
        const atEnd = scrollY + vh >= document.documentElement.scrollHeight - 2;
        if (atEnd && low && low.r.bottom > barTop + 1 && low.r.top < vh) out.under.push(label(low.e) + ' ends at ' + Math.round(low.r.bottom) + ', bar starts at ' + Math.round(barTop));
        // nothing under the side rail on tablets
        const rail = document.querySelector('.tabbar').getBoundingClientRect();
        if (rail.height >= vh - 1 && rail.left <= 0 && rail.width < vw / 3) all.forEach(e => { const r = e.getBoundingClientRect(); if (r.width && r.left < rail.right - 1 && r.right > 0 && r.top < vh && r.bottom > 0) out.rail.push(label(e)); });
        out.rail = out.rail.slice(0, 4);
      }
      return out;
    });
    const look = async (name, what) => {
      const a = await audit();
      const shot = path.join(SHOTS, tag + '-' + name + '.jpg');
      await p.screenshot({ path: shot, type: 'jpeg', quality: 60 });
      const bad = [];
      if (a.wide) bad.push('the page is wider than the screen');
      if (a.sheetWide) bad.push('the sheet scrolls sideways');
      if (a.under.length) bad.push('behind the bottom bar: ' + a.under.join(', '));
      if (a.rail.length) bad.push('under the side rail: ' + a.rail.join(', '));
      if (a.small.length) bad.push('tap targets under 44 px: ' + a.small.slice(0, 8).join(', '));
      ok(!bad.length, tag + ' ' + name + (what ? ' (' + what + ')' : '') + (bad.length ? ' -> ' + bad.join('; ') : ''));
      if (bad.length) findings.push({ size: tag, screen: name, problems: bad, shot: path.basename(shot) });
    };
    const bottom = async () => { await T(() => scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(350); };
    const top = async () => { await T(() => scrollTo(0, 0)); await p.waitForTimeout(150); };
    const step = async (name, fn) => { try { await fn(); } catch (e) { ok(false, tag + ' ' + name + ' -> could not run: ' + String(e.message || e).split('\n')[0]); findings.push({ size: tag, screen: name, problems: ['could not run: ' + String(e.message || e).split('\n')[0]] }); } };

    await step('home', async () => { await go({ name: 'home' }, 1400); await look('01-home', 'top'); await bottom(); await look('02-home-bottom', 'scrolled to the end'); await top(); });
    await step('home-refresh', async () => { // 3.0: Home has no ideas on purpose; Refresh is on the ideas screen
      if (V3) { ok(!await p.$('[data-act="fyrefresh"]'), tag + ' Home asks for no ideas (3.0)'); await go({ name: 'discover', key: 'foryou' }, 1500); }
      if (!await click(V3 ? '[data-act="fyrefresh"]' : '[data-act="fyrefresh"][data-s="home"]', 600)) throw new Error('no Refresh button'); await T(() => { const e = document.querySelector('[data-act="fyrefresh"]'); if (e) e.scrollIntoView({ block: 'start' }); }); await look('03-home-refresh', 'after Refresh'); });
    await step('discover', async () => { await go({ name: 'discover', key: 'foryou' }, 1500); await look('04-foryou'); await bottom(); await look('05-foryou-bottom'); await top(); });
    await step('filter', async () => {
      if (!await click('[data-act="fyfilter"]', 600)) throw new Error('no Filter button');
      ok(await sheetOpen(), tag + ' the Filter sheet opens'); await look('06-filter-sheet');
      await click('#sheet [data-act="fyfpick"][data-g="main"]', 300);
      await click('#sheet .sh-foot .btn.primary', 600); await look('07-filtered', 'one filter on');
      await click('.fy-on [data-act="fyfclear"]', 500);
    });
    await step('idea', async () => { await go({ name: 'discover', key: 'foryou' }, 800); if (!await click('.lane .card', 700)) throw new Error('no idea card'); ok(await sheetOpen(), tag + ' an idea opens its sheet'); await look('08-idea-sheet'); await close(); });
    await step('holidays', async () => { await go({ name: 'hol', key: '_all' }, 700); await look('09-holidays'); await bottom(); await look('10-holidays-bottom'); await top(); await click('[data-ht="seasons"]', 500); await look('11-seasons'); });
    await step('recipe', async () => { await go({ name: 'recipe', id: 'r-print' }, 900); await look('12-recipe'); await bottom(); ok(!!await p.$('.printrow[data-act="print"]'), tag + ' the Print recipe button is under the directions'); await look('13-recipe-bottom', 'Print recipe button'); await top(); });
    await step('holtags', async () => { await click('[data-act="more"]', 450); await look('14-more-menu'); if (!await click('#sheet [data-act="holtags"]', 800)) throw new Error('no Holidays item in the menu'); await look('15-holiday-tags'); await close(); });
    await step('print', async () => {
      await go({ name: 'recipe', id: 'r-print' }, 700); await click('[data-act="more"]', 450);
      if (!await click('#sheet [data-act="print"]', 800)) throw new Error('no Print item in the menu');
      for (const k of ['auto', 'standard', 'compact', 'large']) { if (!await click('#sheet [data-act="printsize"][data-k="' + k + '"]', 300)) throw new Error('no ' + k + ' layout chip'); await look('16-print-' + k, 'Layout ' + k); }
      await T(() => { const bd = document.querySelector('#sheet .sh-body'); if (bd) bd.scrollTop = bd.scrollHeight; }); await p.waitForTimeout(200); await look('17-print-sheet-end');
      await close();
    });
    await step('search', async () => { await go({ name: 'search' }, 600); await look('18-search-mine', 'My Yums'); if (!await click('[data-act="snew"]', 700)) throw new Error('no New ideas switch'); await look('19-search-new', 'New ideas'); });
    await step('sync', async () => {
      await go({ name: 'me' }, 600); await T(() => { const e = document.getElementById('cloudp'); if (e) e.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(200); await look('20-me-sync-off');
      if (!await click('[data-act="cloudon"]', 500)) throw new Error('no Turn on button'); await look('21-sync-code-sheet');
      await click('[data-act="cloudstart"]', 2200);
      await go({ name: 'me' }, 600); await T(() => { const e = document.getElementById('cloudp'); if (e) e.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(200);
      ok(/Synced/.test(await T(() => (document.getElementById('cloudp') || {}).innerText || '')), tag + ' Me > Sync & backup says Synced');
      await look('22-me-synced');
      await click('[data-act="cloudmenu"]', 500); await look('23-sync-more'); await click('#sheet [data-act="synchealth"]', 900); await look('24-sync-health'); await close();
      await go({ name: 'me' }, 500); await bottom(); await look('25-me-bottom');
    });
    // on both builds (run 2 on), so the baseline shows what was there before: the recipe's ingredients, and Yums
    await step('ingredients', async () => { await go({ name: 'recipe', id: 'r-print' }, 800); await T(() => { const e = document.querySelector('ul.ing'); if (e) e.scrollIntoView({ block: 'start' }); scrollBy(0, -70); }); await p.waitForTimeout(250); await look('12b-recipe-ingredients'); await top(); });
    await step('yums', async () => { await go({ name: 'yums' }, 800); await look('25b-yums'); });
    if (BUILD === 'new') {
      // Batch 3 (run 2 on): the tablet rail stays on a recipe page (M4), servings and units, My kitchen, cooking mode, the Inbox
      await step('b3-rail', async () => { await go({ name: 'recipe', id: 'r-print' }, 800); if (w >= 720) ok(await T(() => { const t = document.querySelector('.tabbar'); const r = t && t.getBoundingClientRect(); return !!r && getComputedStyle(t).display !== 'none' && r.width > 40 && r.height > innerHeight - 2; }), tag + ' the side rail shows on a recipe page (M4)'); });
      await step('b3-servings', async () => {
        await go({ name: 'recipe', id: 'r-print' }, 800);
        await T(() => { const e = document.querySelector('.svcard'); if (e) e.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(200);
        await fold('[data-sv="2"]'); await look('26a-serves-open', 'Serves, open'); if (!await click('[data-act="svset"][data-sv="2"]', 500)) throw new Error('no 2x servings chip');
        await T(() => { const e = document.querySelector('.svbar'); if (e) e.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(200);
        await look('26-recipe-2x', 'servings 2x');
        await fold('[data-units="metric"]'); await look('27a-units-open', 'Units, open'); if (!await click('[data-act="svunits"][data-units="metric"]', 500)) throw new Error('no Metric button');
        await look('27-recipe-metric', 'Units: Metric');
        await fold('[data-units="asis"]'); await click('[data-act="svunits"][data-units="asis"]', 400); await fold('[data-sv="1"]'); await click('[data-act="svset"][data-sv="1"]', 400);
        for (const k of ['equip', 'notes']) if (await click('#rp-' + k, 400)) await look('27b-' + k, 'two columns: ' + k);
      });
      await step('b3-kitchen', async () => { await go({ name: 'kitchen' }, 700); await look('28-kitchen', 'Me > My kitchen'); await bottom(); await look('29-kitchen-bottom'); await top(); });
      await step('b3-cook', async () => {
        await go({ name: 'recipe', id: 'r-print' }, 800);
        if (!await click('.startcook', 900)) throw new Error('no Start cooking button');
        await look('30-cook-prep', 'Before you start'); await bottom(); await look('31-cook-prep-bottom'); await top();
        if (!await click('.cm-foot .btn.primary', 700)) throw new Error('no Next on Before you start');
        await look('32-cook-step', 'a step');
        if (w < 720) { if (!await click('[data-act="cookall"]', 600)) throw new Error('no Show all ingredients'); await look('33-cook-all-sheet'); await close(); }
        await click('[data-act="cookleave"]', 600);
        await go({ name: 'home' }, 900); await look('34-home-continue', 'Continue cooking');
        await click('[data-act="cookend"]', 500);
      });
      await step('b3-inbox', async () => {
        await T(async () => { const now = Date.now(), I = window.__ib();
          I.unshift({ id: 'ibl1', at: now - 4e3, kind: 'link', url: 'https://site1.com/birria-tacos/', title: 'Birria Tacos', text: '', n: 0, state: 'ready', tries: 0, j: { ok: true, title: 'Birria Tacos', siteName: 'Site 1', ingredients: ['3 lb beef', '6 dried chiles', '1 onion'], steps: ['Toast the chiles.', 'Braise.', 'Fry the tacos.'] } },
            { id: 'ibl2', at: now - 3e3, kind: 'link', url: 'https://www.instagram.com/reel/ABC123/', title: '', text: '', n: 0, state: 'needs', msg: 'No ingredients or steps in the caption. Edit to paste them or use a screenshot.', hint: 'record', tries: 1 },
            { id: 'ibl3', at: now - 2e3, kind: 'image', title: 'Screenshot', text: '', n: 0, state: 'busy', msg: 'Gemini is busy right now. Try again in a few minutes.', tries: 3 },
            { id: 'ibl4', at: now - 1e3, kind: 'link', url: 'https://site2.com/x/', title: '', text: '', n: 0, state: 'failed', msg: 'Couldn\'t read this page.', tries: 1 },
            { id: 'ibl5', at: now, kind: 'image', title: 'Screenshot', text: '', n: 0, state: 'ask', msg: '', tries: 0 }); // 2.9.1: waiting for the Gemini first-use choice
          await window.__t.IDB.put('meta', JSON.parse(JSON.stringify(I)), 'inbox'); });
        await go({ name: 'yums' }, 800); await look('35-yums-inbox', 'the Inbox at the top of Yums');
        await go({ name: 'inbox' }, 800); await look('36-inbox', 'the whole Inbox'); await bottom(); await look('37-inbox-bottom'); await top();
        await go({ name: 'me' }, 700); await T(() => { const e = document.querySelector('.gempanel'); if (e) e.scrollIntoView({ block: 'center' }); }); await look('38-me-gemini', 'Me > Gemini and your shares (2.9.1)'); await top();
      });
    }
    ok(!errs.length && !cons.length, tag + ' no page or console errors' + (errs.length || cons.length ? ' -> ' + errs.concat(cons).slice(0, 4).join(' | ') : ''));
    if (errs.length || cons.length) findings.push({ size: tag, screen: 'all', problems: errs.concat(cons).slice(0, 6) });
    await c.close();
  }
  await b.close(); env.close();
  fs.writeFileSync(path.join(OUT, 'findings.json'), JSON.stringify({ build: BUILD, checks, fails, findings }, null, 1));
  console.log(BUILD === 'prev' ? '\n' + BASE + ' baseline: ' + fails + ' of ' + checks + ' looks had a finding (for comparison only)' : fails ? '\n' + fails + ' failed' : '\nall passed');
  process.exit(BUILD === 'prev' || !fails ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
