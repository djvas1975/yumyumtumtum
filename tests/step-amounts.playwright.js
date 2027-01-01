// Corrective patch (Dec 24, 2026, after ChatGPT's QA of Batch 3 v1.0): amounts in the directions follow the servings and
// units chosen on the recipe page, in cooking mode and on the printout; an amount YumYum can't tie to one of the
// recipe's ingredients stays as written and says so. The saved recipe is never changed.
// node tests/step-amounts.playwright.js [scratch dir]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { setup, rec, fold } = require('./lib/devices');
const SP = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'yyt-steps-'));
const env = setup({ sp: SP });
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const J = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };
const ING = ['2 cups chicken broth', '1 tbsp olive oil', '2 large eggs', '1/16 tsp cayenne', '1 (15 oz) can black beans, drained', '1 cup all-purpose flour'];
const STEPS = ['Heat 1 tbsp olive oil in a 12-inch skillet for 2 minutes.', 'Add 2 cups of the chicken broth and 1/16 tsp cayenne.',
  'Beat 2 eggs, then fill 12 muffin cups.', 'Stir in 1 (15 oz) can black beans and 1 cup water.', 'Bake at 350°F for 20 minutes, until it reaches 165°F.'];
const R = rec('rs', 'Bean Muffins', { servings: '4', ingredients: ING, steps: STEPS });

(async () => {
  env.listen(8785, 'new');
  const b = await chromium.launch();
  for (const [w, h, dark] of [[390, 844, false], [800, 1280, false], [390, 844, true]]) {
    const tag = w + 'x' + h + (dark ? ' dark' : '');
    const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', colorScheme: dark ? 'dark' : 'light' });
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { try { Object.defineProperty(navigator, 'wakeLock', { value: { request: () => Promise.resolve({ release: () => Promise.resolve(), addEventListener() {} }) }, configurable: true }); } catch (e) {} });
    await p.route(/vercel\.app\/api\/backup/, env.apiRoute);
    await p.route(/fonts\.g|vercel\.app\/api\//, r => r.fulfill({ status: 200, headers: J, body: '{"ok":true,"items":[]}' }));
    await p.goto('http://localhost:8785/'); await p.waitForTimeout(900);
    await p.evaluate(r => { localStorage.removeItem('yyt-cook-v1'); window.__t.putRecipe(r); window.__t.putSettings({ name: 'Dave', units: 'asis' }); }, R);
    const go = async (r, t) => { await p.evaluate(x => window.__t.go(x), r); await p.waitForTimeout(t || 600); };
    const tap = async (sel, t) => { await p.click(sel); await p.waitForTimeout(t || 400); };
    const steps = () => p.$$eval('#sec-steps .steps li.step .stxt > p', a => a.map(e => e.textContent));

    await go({ name: 'recipe', id: 'rs' });
    let s = await steps();
    ok(s.join('|') === STEPS.join('|') && !(await p.$('#sec-steps .qtag')) && !(await p.$('.qnote')), tag + ' 1×, as written: the steps are the recipe\'s own, nothing marked');

    await fold(p, '[data-act="svset"][data-sv="2"]'); await tap('[data-act="svset"][data-sv="2"]');
    s = await steps();
    ok(s[0] === 'Heat 2 tbsp olive oil in a 12-inch skillet for 2 minutes.', tag + ' 2×: the oil in a step doubles; the pan size and time stay -> ' + s[0]);
    ok(s[1] === 'Add 4 cups of the chicken broth and 1/8 tsp cayenne.', tag + ' 2×: broth and a 1/16 tsp amount double -> ' + s[1]);
    ok(s[2] === 'Beat 4 eggs, then fill 12 muffin cupsas written.', tag + ' 2×: eggs double; "12 muffin cups" isn\'t an ingredient, so it stays, tagged -> ' + s[2]);
    ok(s[3] === 'Stir in 2 (15 oz) cans black beans and 1 cup wateras written.', tag + ' 2×: the can doubles; water isn\'t an ingredient, so it stays, tagged -> ' + s[3]);
    ok(s[4] === STEPS[4], tag + ' 2×: oven heat, time and the safe temperature are untouched -> ' + s[4]);
    ok((await p.$$('#sec-steps .qtag')).length === 2 && /can't tell what these amounts/.test(await p.$eval('.qnote', e => e.textContent)), tag + ' 2×: two "as written" tags and the note under the steps');
    ok(await p.$eval('#sec-steps .qsc', e => e.getAttribute('title')) === 'Recipe says: 1 tbsp olive oil', tag + ' a changed amount keeps the recipe\'s own words (title)');
    ok(await p.evaluate(() => window.__t.Store.recipes.get('rs').steps[1]) === STEPS[1], tag + ' the saved steps are unchanged');

    // halved: small amounts don't round up
    await fold(p, '[data-act="svset"][data-sv="0.5"]'); await tap('[data-act="svset"][data-sv="0.5"]');
    s = await steps();
    ok(s[1] === 'Add 1 cup of the chicken broth and 1/32 tsp cayenne.' && s[2].indexOf('Beat 1 egg,') === 0, tag + ' ½×: 1/16 tsp becomes 1/32 tsp, 2 eggs become 1 egg -> ' + s[1] + ' | ' + s[2]);

    // Units: Metric at 1×: the broth converts; water (not an ingredient) is tagged; temperatures convert, safe minimum up
    await fold(p, '[data-act="svset"][data-sv="1"]'); await tap('[data-act="svset"][data-sv="1"]');
    await fold(p, '[data-act="svunits"][data-units="metric"]'); await tap('[data-act="svunits"][data-units="metric"]');
    s = await steps();
    ok(s[1] === 'Add 480 ml of the chicken broth and 1/16 tsp cayenne.', tag + ' Metric: the broth in a step in ml -> ' + s[1]);
    ok(s[3] === 'Stir in 1 (15 oz) can black beans and 1 cup wateras written.', tag + ' Metric: a cup of water it can\'t place stays, tagged -> ' + s[3]);
    ok(s[4] === 'Bake at 175°C (350°F) for 20 minutes, until it reaches 74°C (165°F).', tag + ' Metric: temperatures with the recipe\'s own in brackets -> ' + s[4]);
    await fold(p, '[data-act="svunits"][data-units="asis"]'); await tap('[data-act="svunits"][data-units="asis"]');

    // cooking mode at 2×: the step text and Before you start agree with the recipe page
    await fold(p, '[data-act="svset"][data-sv="2"]'); await tap('[data-act="svset"][data-sv="2"]');
    await go({ name: 'recipe', id: 'rs' });
    await tap('.startcook', 800);
    if (await p.$('.cm-prep')) await tap('.cm-foot .btn.primary', 600);
    const cm1 = await p.$eval('.cm-text', e => e.textContent);
    ok(cm1 === 'Heat 2 tbsp olive oil in a 12-inch skillet for 2 minutes.', tag + ' cooking mode step 1 at 2× -> ' + cm1);
    await tap('.cm-foot .btn.primary', 500); await tap('.cm-foot .btn.primary', 500);
    const cm3 = await p.$eval('.cm-text', e => e.textContent), tag3 = await p.$$('.cm-text .qtag');
    ok(cm3 === 'Beat 4 eggs, then fill 12 muffin cupsas written.' && tag3.length === 1, tag + ' cooking mode step 3: eggs doubled, muffin cups tagged -> ' + cm3);
    await tap('[data-act="cookleave"]', 600);
    await p.evaluate(() => { try { localStorage.removeItem('yyt-cook-v1'); } catch (e) {} });

    // print: the same amounts, the unsure ones "(as written)"
    const pr = await p.evaluate(() => { const t = window.__t, r = t.Store.recipes.get('rs'); return t.b3.printOpts(r, t.b3.printPrefs()).stepText(r.steps[2]) + ' || ' + t.b3.printOpts(r, t.b3.printPrefs()).stepText(r.steps[1]); });
    ok(pr === 'Beat 4 eggs, then fill 12 muffin cups (as written). || Add 4 cups of the chicken broth and 1/8 tsp cayenne.', tag + ' print at 2×: scaled, unsure ones "(as written)" -> ' + pr);
    if (w === 390 && !dark) { await go({ name: 'recipe', id: 'rs' }); await p.evaluate(() => { const e = document.getElementById('sec-steps'); if (e) e.scrollIntoView(); }); await p.waitForTimeout(250); await p.screenshot({ path: path.join(SP, 'steps-2x.png') }); }
    ok(!errs.length, tag + ' no page errors' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
    await c.close();
  }
  // ---- 2.9.2 (Dec 25, 2026, ChatGPT's QA of 2.9.1): on the real recipe page ----
  {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/vercel\.app\/api\/backup/, env.apiRoute);
    await p.route(/fonts\.g|vercel\.app\/api\//, r => r.fulfill({ status: 200, headers: J, body: '{"ok":true,"items":[]}' }));
    await p.goto('http://localhost:8785/'); await p.waitForTimeout(900);
    const R2 = rec('rs2', 'Nut Butter Bars', { servings: '4', ingredients: ['1/2 cup butter', '2 cups all-purpose flour', '1/32 tsp cayenne'],
      steps: ['Stir in 2 tbsp almond butter.', 'Add 1 cup flour (125 g) and mix.', 'Add 1/32 tsp cayenne.', 'Freeze at -18°C or below.', 'Sous vide at 135°F for 2 hours.'] });
    await p.evaluate(r => { window.__t.putRecipe(r); window.__t.putSettings({ name: 'Dave', units: 'asis' }); }, R2);
    await p.evaluate(() => window.__t.go({ name: 'recipe', id: 'rs2' })); await p.waitForTimeout(600);
    const steps2 = () => p.$$eval('#sec-steps .steps li.step .stxt > p', a => a.map(e => e.textContent));
    await fold(p, '[data-act="svset"][data-sv="2"]'); await p.click('[data-act="svset"][data-sv="2"]'); await p.waitForTimeout(400);
    let s = await steps2();
    ok(s[0] === 'Stir in 2 tbsp almond butteras written.', '2.9.2 2×: almond butter isn\'t the recipe\'s butter: stays, tagged -> ' + s[0]);
    ok(s[1] === 'Add 2 cups flour (250 g) and mix.', '2.9.2 2×: cups and their grams double together -> ' + s[1]);
    await fold(p, '[data-act="svset"][data-sv="0.5"]'); await p.click('[data-act="svset"][data-sv="0.5"]'); await p.waitForTimeout(400);
    s = await steps2();
    ok(s[2] === 'Add 1/64 tsp cayenne.', '2.9.2 ½×: 1/32 tsp halves to 1/64 tsp, exactly -> ' + s[2]);
    await fold(p, '[data-act="svset"][data-sv="1"]'); await p.click('[data-act="svset"][data-sv="1"]'); await p.waitForTimeout(300);
    await fold(p, '[data-act="svunits"][data-units="us"]'); await p.click('[data-act="svunits"][data-units="us"]'); await p.waitForTimeout(400);
    s = await steps2();
    ok(s[3] === 'Freeze at -1°F (-18°C) or below.', '2.9.2 US: -18°C is -1°F (it showed -65°F) -> ' + s[3]);
    await fold(p, '[data-act="svunits"][data-units="metric"]'); await p.click('[data-act="svunits"][data-units="metric"]'); await p.waitForTimeout(400);
    s = await steps2();
    ok(s[1] === 'Add 125 g flour and mix.', '2.9.2 Metric: the recipe\'s own 125 g, one figure -> ' + s[1]);
    ok(s[4] === 'Sous vide at 135°Fas written for 2 hours.', '2.9.2 Metric: a temperature with no clear purpose stays, tagged -> ' + s[4]);
    ok(!errs.length, '2.9.2: no page errors -> ' + errs.join(' | '));
    await c.close();
  }
  // ---- 2.9.3 (Dec 25, 2026, ChatGPT's QA of 2.9.2): tiny amounts, two ingredients in a line, prefix names, print ----
  {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/vercel\.app\/api\/backup/, env.apiRoute);
    await p.route(/fonts\.g|vercel\.app\/api\//, r => r.fulfill({ status: 200, headers: J, body: '{"ok":true,"items":[]}' }));
    await p.goto('http://localhost:8785/'); await p.waitForTimeout(900);
    const R3 = rec('rs3', 'Saffron Butter Shortbread', { servings: '4', ingredients: ['1/128 tsp saffron', '1/256 tsp smoked salt', '½ cup flour plus 2 tbsp cornstarch', '1/2 cup butter'],
      steps: ['Add 2 cups butter beans and stir.', 'Melt 2 tbsp butter in a pan.'] });
    await p.evaluate(r => { window.__t.putRecipe(r); window.__t.putSettings({ name: 'Dave', units: 'asis' }); }, R3);
    await p.evaluate(() => window.__t.go({ name: 'recipe', id: 'rs3' })); await p.waitForTimeout(600);
    const ings = () => p.$$eval('#sec-ing ul.ing li label > span', a => a.map(e => e.textContent));
    const steps3 = () => p.$$eval('#sec-steps .steps li.step .stxt > p', a => a.map(e => e.textContent));
    await fold(p, '[data-act="svset"][data-sv="0.5"]'); await p.click('[data-act="svset"][data-sv="0.5"]'); await p.waitForTimeout(400);
    let g = await ings();
    ok(g[0] === '1/256 tsp saffronOriginal: 1/128 tsp saffron', '2.9.3 ½×: 1/128 tsp halves to exactly 1/256 tsp (2.9.2: about 1/128) -> ' + g[0]);
    ok(/^1\/256 tsp smoked saltAs written Too small to measure at this size\. Use a tiny pinch, less than this$/.test(g[1]), '2.9.3 ½×: 1/256 tsp can\'t halve truly: kept, with the warning -> ' + g[1]);
    ok(/^½ cup flour plus 2 tbsp cornstarchAs written It has more than one amount, so it isn't changed\. Use ½× each$/.test(g[2]), '2.9.3 ½×: flour plus cornstarch kept, with the factor to use -> ' + g[2]);
    ok(g[3] === '1/4 cup butterOriginal: 1/2 cup butter', '2.9.3 ½×: an ordinary line still scales -> ' + g[3]);
    await fold(p, '[data-act="svset"][data-sv="2"]'); await p.click('[data-act="svset"][data-sv="2"]'); await p.waitForTimeout(400);
    g = await ings(); let s = await steps3();
    ok(/Use 2× each$/.test(g[2]), '2.9.3 2×: the factor follows the servings -> ' + g[2]);
    ok(s[0] === 'Add 2 cups butter beansas written and stir.', '2.9.3 2×: butter beans aren\'t the recipe\'s butter: stays, tagged -> ' + s[0]);
    ok(s[1] === 'Melt 4 tbsp butter in a pan.', '2.9.3 2×: the recipe\'s own butter still doubles -> ' + s[1]);
    const pr = await p.evaluate(() => { const t = window.__t.b3, r = window.__t.Store.recipes.get('rs3'); const o = t.printOpts(r, t.printPrefs()); return r.ingredients.map(x => o.amount(x, o.scale)); });
    ok(pr[2] === '½ cup flour plus 2 tbsp cornstarch (as written)' && pr[1] === '1/128 tsp smoked salt' && pr[3] === '1 cup butter', '2.9.3 print at 2×: the kept line is marked on paper too -> ' + JSON.stringify(pr));
    await fold(p, '[data-act="svset"][data-sv="0.5"]'); await p.click('[data-act="svset"][data-sv="0.5"]'); await p.waitForTimeout(300);
    const pr2 = await p.evaluate(() => { const t = window.__t.b3, r = window.__t.Store.recipes.get('rs3'); const o = t.printOpts(r, t.printPrefs()); return r.ingredients.map(x => o.amount(x, o.scale)); });
    ok(pr2[0] === '1/256 tsp saffron' && pr2[1] === '1/256 tsp smoked salt (as written)', '2.9.3 print at ½×: exact 1/256, and the too-small line marked -> ' + JSON.stringify(pr2));
    await p.screenshot({ path: SP + '/tiny-multi-half.png', fullPage: false });
    ok(!errs.length, '2.9.3: no page errors -> ' + errs.join(' | '));
    await c.close();
  }
  await b.close(); env.close();
  console.log(fails ? '\n' + fails + ' failed' : '\n' + n + ' passed, 0 failed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
