// Batch 3, B3.6: Before you start, cooking mode and Finished (AC-2.3 to 2.5, 2.8, 2.9). Prep and step ingredients at
// the servings chosen on the recipe page; time chips start the timers; Read aloud with the phone's own voice; Show all
// ingredients; swipe; the screen stays on (or says plainly when it can't); the session comes back after a reload and on
// Home (Continue cooking); Finished counts Made it once, saves a rating and a note.
// node tests/cookmode.playwright.js [scratch dir]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { setup, rec, fold } = require('./lib/devices');
const SP = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'yyt-cm-'));
const env = setup({ sp: SP });
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const J = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };
const R1 = rec('r1', 'Chicken Enchiladas', { servings: '6', url: 'https://example.com/e/', platform: 'web', source: 'example.com',
  ingredients: ['2 tbsp olive oil', '1 small onion, diced', '2 cloves garlic, minced', '1 tsp ground cumin', '2 cups shredded cooked chicken', '## Sauce', '1 (15 oz) can enchilada sauce', '1/2 cup fresh cilantro, chopped'],
  steps: ['Heat the oven to 350°F.', 'Cook the onion in the oil over medium heat until soft, about 5 minutes. Add the garlic and cumin and stir for 1 minute.', '## Sauce', 'Add the sauce ingredients and simmer 10 minutes.', 'Fill the tortillas with the chicken and bake for 20 minutes.'] });
const R2 = rec('r2', 'Quick Toast', { ingredients: ['2 slices bread', '1 tbsp butter'], steps: ['Toast the bread.', 'Spread the butter on it.'] });
const R3 = rec('r3', 'Mystery Dish', { ingredients: ['1 thing'], steps: [] });
const STUBS = (wake) => `
  window.__said = [];
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak(u) { window.__said.push(u.text); setTimeout(() => u.onend && u.onend(), 50); }, cancel() {} } });
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request() { window.__wake = (window.__wake || 0) + 1; return ${wake ? 'Promise.resolve({ release() { return Promise.resolve(); }, addEventListener() {} })' : 'Promise.reject(new Error("NotAllowedError"))'}; } } });`;

(async () => {
  env.listen(8786, 'new');
  const b = await chromium.launch();
  for (const [w, h, dark, wake] of [[390, 844, false, true], [1280, 800, false, true], [390, 844, true, false]]) {
    const tag = w + 'x' + h + (dark ? ' dark' : '') + (wake ? '' : ' no-wake-lock');
    const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', colorScheme: dark ? 'dark' : 'light', hasTouch: true });
    await c.addInitScript(STUBS(wake));
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/vercel\.app\/api\/backup/, env.apiRoute);
    await p.route(/fonts\.g|vercel\.app\/api\//, r => r.fulfill({ status: 200, headers: J, body: '{"ok":true,"items":[]}' }));
    await p.goto('http://localhost:8786/'); await p.waitForTimeout(900);
    await p.evaluate(rs => { rs.forEach(r => window.__t.putRecipe(r)); window.__t.putSettings({ name: 'Dave' }); }, [R1, R2, R3]);
    const go = async (r, t) => { await p.evaluate(x => window.__t.go(x), r); await p.waitForTimeout(t || 600); };
    const tap = async (sel, t) => { await p.click(sel); await p.waitForTimeout(t || 450); };
    const text = sel => p.$eval(sel, e => e.textContent).catch(() => '');
    const route = () => p.evaluate(() => window.__t.cur().name);
    const swipe = async dx => { await p.evaluate(d => { const el = document.querySelector('.cm-main') || document.querySelector('.cm-body'); const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + 40;
      const mk = (cx) => new Touch({ identifier: 1, target: el, clientX: cx, clientY: y });
      el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [mk(x)], changedTouches: [mk(x)] }));
      el.dispatchEvent(new TouchEvent('touchend', { bubbles: true, touches: [], changedTouches: [mk(x + d)] })); }, dx); await p.waitForTimeout(450); };

    // no steps: no Start cooking
    await go({ name: 'recipe', id: 'r3' });
    ok(!(await p.$('.startcook')), tag + ' a recipe with no steps has no Start cooking');
    // start at 2×
    await go({ name: 'recipe', id: 'r1' });
    ok(/Start cooking/.test(await text('.startcook')), tag + ' the recipe page has Start cooking');
    await fold(p, '[data-act="svset"][data-sv="2"]'); await tap('[data-act="svset"][data-sv="2"]');
    await tap('.startcook', 700);
    ok(await route() === 'cookmode', tag + ' Start cooking opens cooking mode');
    ok(/Before you start/.test(await text('.cm-prog b')) && /12 servings/.test(await text('.cm-prog small')), tag + ' it opens on Before you start, at 12 servings -> ' + await text('.cm-prog small'));
    const prep = await p.$$eval('.cm-prep label > span', a => a.map(e => e.childNodes[0].textContent));
    ok(prep.indexOf('Dice 2 small onions') >= 0 && prep.indexOf('Mince 4 cloves garlic') >= 0, tag + ' prep amounts follow the servings -> ' + prep.join(' | '));
    ok(prep.some(x => /^Heat the oven to 350°F/.test(x)), tag + ' heating the oven is on the list');
    const bar = await p.evaluate(() => getComputedStyle(document.querySelector('.tabbar')).display);
    ok(bar === 'none', tag + ' full screen: no bottom bar or side rail -> ' + bar);
    await p.waitForTimeout(300);
    const wk = await text('#cmwake');
    ok(wake ? /Screen stays on/.test(wk) : /won't keep the screen on/.test(wk), tag + ' the screen note says what the phone does -> ' + wk);
    ok(await p.evaluate(() => window.__wake || 0) >= 1, tag + ' it asked the phone to keep the screen on');
    await p.click('.cm-prep input[data-prep] >> nth=0'); await p.waitForTimeout(250);
    ok(/^1 of \d+ done/.test(await text('#cmprepn')), tag + ' ticking updates the count -> ' + await text('#cmprepn'));
    const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('yyt-prep-v1') || '{}').r1 || {});
    ok(Object.keys(stored).filter(k => k !== 'at').length === 1, tag + ' prep ticks are kept on this device');

    // steps
    await tap('.cm-foot .btn.primary');
    ok(await text('.cm-prog b') === 'Step 1 of 4', tag + ' Start step 1 -> ' + await text('.cm-prog b'));
    ok(/^Heat the oven to 350°F\.$/.test(await text('.cm-text')), tag + ' the step in large text');
    await tap('.cm-foot .btn.primary');
    ok(await text('.cm-prog b') === 'Step 2 of 4', tag + ' Next step -> 2 of 4');
    const tablet = w >= 768;
    const uses = await p.$$eval(tablet ? '.cm-all li.use label > span' : '.cm-uses label > span', a => a.map(e => e.textContent));
    ok(uses.join('|') === '4 tbsp olive oil|2 small onions, diced|4 cloves garlic, minced|2 tsp ground cumin', tag + ' the ingredients this step uses, at 12 servings -> ' + uses.join(' | '));
    if (tablet) {
      const others = await p.$$eval('.cm-all li:not(.use) label > span', a => a.length);
      ok(others >= 3, tag + ' tablet: every ingredient beside the step, the ones for this step in bold');
      ok(await p.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.cm-text')).fontSize)) >= 34, tag + ' tablet: big step text');
      ok(await p.evaluate(() => getComputedStyle(document.body).paddingLeft) === '0px', tag + ' tablet: no room kept for the rail');
    }
    const chips = await p.$$eval('.cm-t .tchip', a => a.map(e => e.textContent.trim()));
    ok(chips.join('|') === '5 min|1 min', tag + ' time chips -> ' + chips.join(', '));
    await tap('.cm-t .tchip >> nth=0', 700);
    await p.evaluate(() => { const x = document.querySelector('#tpanel [data-act="tclose"]'); if (x) x.click(); }); await p.waitForTimeout(500);
    ok(await p.evaluate(() => { const e = document.getElementById('tpill'); return !!e && !e.hidden && e.getBoundingClientRect().height > 0; }), tag + ' a time chip starts a timer (the pill shows)');
    const pill = await p.$eval('#tpill', e => e.getBoundingClientRect().bottom), foot = await p.$eval('.cm-foot', e => e.getBoundingClientRect().top);
    ok(pill <= foot + 1, tag + ' the timer pill sits above Back and Next');
    // read aloud
    await tap('[data-act="cooksay"]', 200);
    const said = await p.evaluate(() => window.__said.slice(-1)[0] || '');
    ok(/^Step 2\. Cook the onion/.test(said), tag + ' Read aloud says the step -> ' + said.slice(0, 40));
    // show all ingredients
    if (!tablet) await tap('[data-act="cookall"]', 500);
    const sheet = await text('#sheet');
    if (tablet) ok(true, tag + ' (tablet shows all ingredients beside the step)'); else ok(/All ingredients · 12 servings/.test(sheet) && /2 cups enchilada sauce|2 \(15 oz\) cans enchilada sauce/.test(sheet), tag + ' Show all ingredients opens a sheet at 12 servings');
    await p.evaluate(() => { const x = document.querySelector('#sheet [data-act="closesheet"]'); if (x) x.click(); }); await p.waitForTimeout(400);
    ok(await text('.cm-prog b') === 'Step 2 of 4', tag + ' and you keep your place');
    // the section heading and swipe
    await swipe(-120);
    ok(await text('.cm-prog b') === 'Step 3 of 4' && /^Sauce$/i.test(await text('.cm-head')), tag + ' swipe left: next step, with its section -> ' + await text('.cm-head'));
    await swipe(120);
    ok(await text('.cm-prog b') === 'Step 2 of 4', tag + ' swipe right: the step before');
    await swipe(-20);
    ok(await text('.cm-prog b') === 'Step 2 of 4', tag + ' a small swipe does nothing');

    // the session comes back after a reload, and on Home
    const sess = await p.evaluate(() => JSON.parse(localStorage.getItem('yyt-cook-v1') || 'null'));
    ok(sess && sess.id === 'r1' && sess.step === 1 && sess.f === 2, tag + ' the session is kept -> ' + JSON.stringify(sess));
    await p.reload(); await p.waitForTimeout(1200);
    const card = await text('.cookon-go');
    ok(/Continue cooking/.test(card) && /Chicken Enchiladas · Step 2 of 4/.test(card), tag + ' after a reload Home shows Continue cooking -> ' + card);
    await tap('.cookon-go', 700);
    ok(await route() === 'cookmode' && await text('.cm-prog b') === 'Step 2 of 4' && /12 servings/.test(await text('.cm-prog small')), tag + ' Continue cooking comes back to step 2 at 12 servings');
    // leave keeps it
    await tap('[data-act="cookleave"]', 700);
    ok(await route() === 'recipe' && /Continue cooking/.test(await text('.startcook')), tag + ' leaving goes to the recipe; its button says Continue cooking');
    await tap('.startcook', 700);
    ok(await text('.cm-prog b') === 'Step 2 of 4', tag + ' and it picks up on the same step');

    // finish
    await tap('.cm-foot .btn.primary'); await tap('.cm-foot .btn.primary');
    ok(/Finish/.test(await text('.cm-foot .btn.primary')), tag + ' the last step says Finish');
    await tap('.cm-foot .btn.primary', 600);
    ok(/Nice cooking!/.test(await text('.cm-fin')), tag + ' Finished');
    await tap('[data-act="cookmade"]', 700);
    ok(await p.evaluate(() => window.__t.Store.recipes.get('r1').madeCount) === 1 && /Marked as made/.test(await text('.cm-made')), tag + ' Made it counts once');
    await tap('.cm-stars [data-rate="4"]', 400);
    ok(await p.evaluate(() => window.__t.Store.recipes.get('r1').rating) === 4, tag + ' the rating is saved');
    await p.fill('#cmnote', 'Used less sauce. Kids loved it.');
    await p.screenshot({ path: path.join(SP, 'finish-' + tag.replace(/ /g, '-') + '.png') });
    await tap('[data-act="cookdone"]', 700);
    const notes = await p.evaluate(() => window.__t.Store.recipes.get('r1').notes || '');
    ok(/: Used less sauce\. Kids loved it\.$/.test(notes), tag + ' the note goes into My notes -> ' + notes.slice(-40));
    ok(await route() === 'recipe' && !(await p.evaluate(() => localStorage.getItem('yyt-cook-v1'))), tag + ' Done ends the session and goes back to the recipe');
    await go({ name: 'home' });
    ok(!(await p.$('.cookon')), tag + ' Home no longer shows Continue cooking');
    ok(await p.evaluate(() => window.__t.Store.recipes.get('r1').madeCount) === 1, tag + ' still made once');

    // a recipe with nothing to prep starts at step 1
    await go({ name: 'recipe', id: 'r2' }); await tap('.startcook', 700);
    ok(await text('.cm-prog b') === 'Step 1 of 2', tag + ' nothing to prep: starts at step 1');
    ok(await p.$eval('[data-act="cookprev"]', e => e.disabled), tag + ' Back is off on the first step');
    const small = await p.$$eval('.cm-top button, .cm-foot button, .cm-allbtn', a => a.map(e => Math.round(e.getBoundingClientRect().height)).filter(x => x && x < 44));
    ok(small.length === 0, tag + ' cooking mode controls take a 44 px tap' + (small.length ? ' -> ' + small.join(',') : ''));
    await go({ name: 'recipe', id: 'r1' }); await tap('.startcook', 700); await tap('.cm-foot .btn.primary'); await tap('.cm-foot .btn.primary');
    await p.screenshot({ path: path.join(SP, 'step-' + tag.replace(/ /g, '-') + '.png') });
    await p.evaluate(() => { localStorage.removeItem('yyt-cook-v1'); });
    ok(!errs.length, tag + ' no page errors' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
    await c.close();
  }
  await b.close(); env.close();
  console.log(fails ? '\n' + fails + ' failed' : '\n' + n + ' passed, 0 failed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
