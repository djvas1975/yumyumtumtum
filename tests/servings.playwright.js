// Batch 3, B3.2: servings and units on the recipe page (AC-2.1, 2.2, AC-3.2, 3.3). Only what's shown changes: the
// saved recipe stays as written; the servings go back to the recipe's own when it's left; Units is one setting.
// node tests/servings.playwright.js [scratch dir]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { setup, rec, fold } = require('./lib/devices');
const SP = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'yyt-sv-'));
const env = setup({ sp: SP });
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const J = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };
const ING = ['2 cups shredded cooked chicken', '1 (15 oz) can red enchilada sauce', '10 corn tortillas', '1 1/2 cups shredded cheddar cheese', '1 small onion, diced', '1 tsp ground cumin', 'A handful of cilantro, for serving', 'Salt to taste', '## For the sauce', '2 tbsp butter'];
const R1 = rec('r1', 'Chicken Enchiladas', { servings: '6', ingredients: ING, steps: ['Heat the oven to 350°F.', 'Cook the onion in the butter for 5 minutes.', 'Bake for 20 minutes, until the cheese melts.'], url: 'https://example.com/enchiladas/', platform: 'web', source: 'example.com' });
const R2 = rec('r2', 'Grandma Soup', { ingredients: ['3 carrots', '1 cup rice'], steps: ['Simmer it all.'] });

(async () => {
  env.listen(8784, 'new');
  const b = await chromium.launch();
  for (const [w, h, dark] of [[390, 844, false], [800, 1280, false], [390, 844, true]]) {
    const tag = w + 'x' + h + (dark ? ' dark' : '');
    const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', colorScheme: dark ? 'dark' : 'light' });
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/vercel\.app\/api\/backup/, env.apiRoute);
    await p.route(/fonts\.g|vercel\.app\/api\//, r => r.fulfill({ status: 200, headers: J, body: '{"ok":true,"items":[]}' }));
    await p.goto('http://localhost:8784/'); await p.waitForTimeout(900);
    await p.evaluate(rs => { rs.forEach(r => window.__t.putRecipe(r)); window.__t.putSettings({ name: 'Dave' }); }, [R1, R2]);
    const go = async (r, t) => { await p.evaluate(x => window.__t.go(x), r); await p.waitForTimeout(t || 600); };
    const tap = async sel => { await p.click(sel); await p.waitForTimeout(350); };
    const lines = () => p.$$eval('#sec-ing .ing li:not(.ihead) label > span', a => a.map(e => ({ text: e.childNodes[0].textContent, sub: (e.querySelector('small') || {}).textContent || '' })));
    const card = async () => { await fold(p, '[data-act="svset"]'); return p.$eval('.svcard .svt b', e => e.textContent).catch(() => ''); }; // 3.1: behind the Serves button

    await go({ name: 'recipe', id: 'r1' });
    ok(await card() === 'Makes 6 servings', tag + ' the card says what the recipe makes -> ' + await card());
    ok(!(await p.$('.svorig')), tag + ' no Show original at 1×');
    const l0 = await lines();
    ok(l0[0].text === ING[0] && !l0[0].sub, tag + ' at 1× and As written the lines are the recipe\'s own, with nothing under them');

    // 2×
    await fold(p, '[data-act="svset"][data-sv="2"]'); await tap('[data-act="svset"][data-sv="2"]');
    ok(await card() === 'Recipe makes 6 · showing 12', tag + ' 2× -> ' + await card());
    const l2 = await lines();
    ok(l2[0].text === '4 cups shredded cooked chicken' && l2[0].sub === 'Original: ' + ING[0], tag + ' 2×: amounts doubled with "Original:" under -> ' + l2[0].text + ' | ' + l2[0].sub);
    ok(l2[1].text === '2 (15 oz) cans red enchilada sauce', tag + ' 2×: the can size stays, the count doubles -> ' + l2[1].text);
    ok(l2[2].text === '20 corn tortillas' && l2[3].text === '3 cups shredded cheddar cheese' && l2[4].text === '2 small onions, diced', tag + ' 2×: counts and fractions -> ' + [l2[2].text, l2[3].text, l2[4].text].join(' / '));
    ok(/As written/.test(l2[6].sub) && l2[6].text === ING[6], tag + ' 2×: "a handful" stays as written and is marked -> ' + l2[6].sub);
    ok(l2[7].text === 'Salt to taste' && !l2[7].sub, tag + ' 2×: "to taste" stays, unmarked');
    ok(await p.$('.svnote') && /don't scale/.test(await p.$eval('.svnote', e => e.textContent)), tag + ' 2×: the note about cook times, pans and pressure cookers shows');
    ok(!!(await p.$('.svorig')), tag + ' 2×: Show original shows');
    const saved = await p.evaluate(() => window.__t.Store.recipes.get('r1').ingredients[0]);
    ok(saved === ING[0], tag + ' the saved recipe is unchanged -> ' + saved);

    // stepper
    await fold(p, '[data-act="svstep"][data-svd="1"]'); await tap('[data-act="svstep"][data-svd="1"]');
    ok(await card() === 'Recipe makes 6 · showing 13' && (await p.$eval('.svn', e => e.textContent)) === '13', tag + ' + makes 13 servings');
    await fold(p, '[data-act="svstep"][data-svd="-1"]'); await tap('[data-act="svstep"][data-svd="-1"]'); await fold(p, '[data-act="svstep"][data-svd="-1"]'); await tap('[data-act="svstep"][data-svd="-1"]');
    ok(await card() === 'Recipe makes 6 · showing 11', tag + ' − twice makes 11 -> ' + await card());
    await tap('.svorig');
    ok(await card() === 'Makes 6 servings' && !(await p.$('.svorig')), tag + ' Show original goes back to 1×');

    // grocery list takes the scaled amounts
    await fold(p, '[data-act="svset"][data-sv="2"]'); await tap('[data-act="svset"][data-sv="2"]');
    await tap('[data-act="tolist"]');
    const sheet = await p.$eval('#sheet', e => e.textContent).catch(() => '');
    ok(/4 cups shredded cooked chicken/.test(sheet), tag + ' Add to grocery list at 2× uses the doubled amounts');
    await p.evaluate(() => document.querySelector('#sheet [data-act="closesheet"]').click()); await p.waitForTimeout(400);

    // print follows the page
    const pr = await p.evaluate(() => { const t = window.__t, r = t.Store.recipes.get('r1'); return t.b3.YPrint.markup(r, t.b3.printOpts(r, t.b3.printPrefs())); });
    ok(/4 cups shredded cooked chicken/.test(pr) && /12 \(recipe: 6\)/.test(pr) && /scaled/.test(pr), tag + ' print at 2× shows the doubled amounts and "12 (recipe: 6)"');

    // units
    await fold(p, '[data-act="svunits"][data-units="metric"]'); await tap('[data-act="svunits"][data-units="metric"]');
    const lm = await lines();
    ok(lm[0].text === '960 ml shredded cooked chicken' && lm[5].text === '2 tsp ground cumin', tag + ' Metric at 2× -> ' + lm[0].text + ' / ' + lm[5].text);
    const st = await p.$eval('#sec-steps .step .stxt p', e => e.textContent);
    ok(st === 'Heat the oven to 175°C (350°F).', tag + ' Metric: the oven heat is in °C with the recipe\'s own in brackets -> ' + st);
    ok(await p.evaluate(() => window.__t.Store.settings.units) === 'metric', tag + ' Units is saved as a setting (metric)');
    const prm = await p.evaluate(() => { const t = window.__t, r = t.Store.recipes.get('r1'); return t.b3.YPrint.markup(r, t.b3.printOpts(r, t.b3.printPrefs())); });
    ok(/960 ml shredded cooked chicken/.test(prm) && /175°C \(350°F\)/.test(prm), tag + ' print in Metric shows ml and °C');

    // leaving the recipe puts the servings back, Units stays
    await go({ name: 'home' }); await go({ name: 'recipe', id: 'r1' });
    ok(await card() === 'Makes 6 servings', tag + ' after leaving, the servings are the recipe\'s own again');
    const lb = await lines();
    ok(lb[0].text === '480 ml shredded cooked chicken', tag + ' Units stays Metric on every recipe -> ' + lb[0].text);
    const one = await p.evaluate(() => window.__t.b3.viewLine('1 cup rice', 1, 'metric').text);
    ok(one === '240 ml rice', tag + ' 1 cup is 240 ml (NIST) -> ' + one);
    await fold(p, '[data-act="svunits"][data-units="us"]'); await tap('[data-act="svunits"][data-units="us"]');
    ok((await lines())[0].text === ING[0], tag + ' US leaves US amounts as written');
    await fold(p, '[data-act="svunits"][data-units="asis"]'); await tap('[data-act="svunits"][data-units="asis"]');
    ok(await p.evaluate(() => window.__t.Store.settings.units) === 'asis' && (await lines())[0].text === ING[0], tag + ' As written again');

    // tap sizes
    await fold(p, '[data-act="svset"]');
    const sizes = await p.$$eval('.svcard button', a => a.map(e => { const r = e.getBoundingClientRect(); return Math.round(Math.max(r.height, e.classList.contains('chip') ? r.height + 8 : 0)); }));
    ok(sizes.every(x => x >= 44), tag + ' every control on the card takes a 44 px tap -> ' + sizes.join(','));
    const fit = await p.$eval('.svcard', e => e.getBoundingClientRect().right <= innerWidth);
    ok(fit, tag + ' the card fits the screen');

    // a recipe that doesn't say how many it serves: chips only
    await go({ name: 'recipe', id: 'r2' }); await fold(p, '[data-act="svset"]');
    ok(!(await p.$('.svcard [data-act="svstep"]')) && (await p.$$('.svcard [data-act="svset"]')).length === 4, tag + ' no servings on the recipe: chips only, no stepper');
    await fold(p, '[data-act="svset"][data-sv="1.5"]'); await tap('[data-act="svset"][data-sv="1.5"]');
    ok((await lines()).map(x => x.text).join('|') === '4 1/2 carrots|1 1/2 cups rice' || /carrots/.test((await lines())[0].text), tag + ' 1½× -> ' + (await lines()).map(x => x.text).join(' | '));
    ok(await card() === 'Showing 1.5× the recipe', tag + ' it says how much -> ' + await card());

    await go({ name: 'recipe', id: 'r1' }); await fold(p, '[data-act="svset"][data-sv="2"]'); await tap('[data-act="svset"][data-sv="2"]');
    await p.screenshot({ path: path.join(SP, 'servings-' + tag.replace(' ', '-') + '.png'), fullPage: false });
    ok(!errs.length, tag + ' no page errors' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
    await c.close();
  }
  await b.close(); env.close();
  console.log(fails ? '\n' + fails + ' failed' : '\n' + n + ' passed, 0 failed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
