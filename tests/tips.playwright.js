// Batch 3, B3.7: technique and troubleshooting tips (AC-2.6, 2.7; Decision 3). Only cards marked checked ever show;
// drafts never do. Matched by the steps, never the title; at most 2 on a step; on the recipe page, in cooking mode and
// on the prep list; the card sheet shows the source and the day it was checked.
// node tests/tips.playwright.js [scratch dir]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { setup, rec } = require('./lib/devices');
const SP = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'yyt-tips-'));
const env = setup({ sp: SP });
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const J = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };
const R1 = rec('r1', 'Garlic Chicken', { ingredients: ['2 lb chicken thighs, thawed', '4 cloves garlic, minced', '1 cup broth'], steps: ['Thaw the chicken in the refrigerator overnight.', 'Sear on Saute, then add the broth.', 'Pressure cook on high for 12 minutes. If it says Burn, stop and scrape the bottom.'] });
const R2 = rec('r2', 'Thawed Berry Salad', { ingredients: ['2 cups berries'], steps: ['Toss the berries with honey.'] });
(async () => {
  env.listen(8789, 'new');
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/vercel\.app\/api\/backup/, env.apiRoute);
  await p.route(/fonts\.g|vercel\.app\/api\//, r => r.fulfill({ status: 200, headers: J, body: '{"ok":true,"items":[]}' }));
  await p.goto('http://localhost:8789/'); await p.waitForTimeout(900);
  await p.evaluate(rs => { rs.forEach(r => window.__t.putRecipe(r)); window.__t.putSettings({ name: 'Dave' }); }, [R1, R2]);
  const go = async (r, t) => { await p.evaluate(x => window.__t.go(x), r); await p.waitForTimeout(t || 500); };
  const chips = () => p.$$eval('.tipchip', a => a.map(e => e.textContent.trim()));

  // 2.9.1: the three cards are checked (ChatGPT's verified sources); a card set back to draft must vanish everywhere
  ok(await p.evaluate(() => window.YTech.CARDS.length === 3 && window.YTech.CARDS.every(c => c.status === 'checked')), 'the three cards are checked');
  await p.evaluate(() => { window.YTech.CARDS.forEach(c => { c._st = c.status; c.status = 'draft'; }); window.__t.refresh(); });
  await go({ name: 'recipe', id: 'r1' });
  ok((await chips()).length === 0, 'drafts never show on the recipe page');
  await p.click('.startcook'); await p.waitForTimeout(600);
  ok((await chips()).length === 0, 'or on the prep list');
  await p.click('.cm-foot .btn.primary'); await p.waitForTimeout(400);
  ok((await chips()).length === 0, 'or in cooking mode');
  await p.click('[data-act="cookleave"]'); await p.waitForTimeout(500);
  await go({ name: 'home' }); await p.click('[data-act="cookend"]'); await p.waitForTimeout(300); await go({ name: 'recipe', id: 'r1' });

  // checked cards show
  await p.evaluate(() => { window.YTech.CARDS.forEach(c => { c.status = c._st; delete c._st; }); window.__t.refresh(); });
  await p.waitForTimeout(400);
  const steps = await p.$$eval('#sec-steps .step', a => a.map(e => Array.from(e.querySelectorAll('.tipchip')).map(x => x.textContent.trim())));
  ok(steps[0].length === 1 && /^Technique tip · Thawing meat and poultry safely$/.test(steps[0][0]), 'a checked card shows under the step it\'s for, labeled Technique tip -> ' + JSON.stringify(steps[0]));
  ok(steps[1].length === 0 && steps[2].length === 1 && /^If something goes wrong · /.test(steps[2][0]), 'a troubleshooting card is labeled If something goes wrong -> ' + JSON.stringify(steps[2]));
  ok(await p.$eval('#sec-steps .step .stxt p', e => e.textContent) === R1.steps[0], 'the recipe\'s own step text is untouched');
  await p.click('#sec-steps .step .tipchip'); await p.waitForTimeout(500);
  const sh = await p.$eval('#sheet', e => e.textContent);
  ok(/Thawing meat and poultry safely/.test(sh) && /What to do/.test(sh) && /Food safety/.test(sh) && /USDA FSIS: The Big Thaw/.test(sh) && /not made up by AI/.test(sh) && /checked against these pages on/.test(sh), 'the card sheet: steps, food safety, sources and the day checked');
  ok(/Dec 25, 2026/.test(sh) && /Change the water every 30 minutes/.test(sh) && /40°F \(4°C\) or below/.test(sh) && !/ice crystals/i.test(sh), 'the corrected thawing card (checked Dec 25, 2026; the fridge at 40°F or below; no unverified "ice crystals" cue)');
  await p.screenshot({ path: path.join(SP, 'tip-sheet.png') });
  await p.evaluate(() => document.querySelector('#sheet [data-act="closesheet"]').click()); await p.waitForTimeout(400);
  // the title doesn't count
  await go({ name: 'recipe', id: 'r2' });
  ok((await chips()).length === 0, '"Thawed" in the title doesn\'t bring the thawing card');
  // cooking mode and the prep list
  await go({ name: 'recipe', id: 'r1' });
  await p.click('.startcook'); await p.waitForTimeout(600);
  ok(/Before you start/.test(await p.$eval('.cm-prog', e => e.textContent)) && (await chips()).some(x => /Thawing/.test(x)), 'the prep list\'s Thaw item has the thawing card');
  const smallPrep = await p.$$eval('.tipchip', a => a.map(e => Math.round(e.getBoundingClientRect().height)));
  ok(smallPrep.length && smallPrep.every(h => h >= 44), 'the prep list\'s small tip chip takes a 44 px tap (it was 36 px; CI run 3) -> ' + smallPrep.join(','));
  await p.click('.cm-foot .btn.primary'); await p.waitForTimeout(400);
  ok((await chips()).some(x => /Thawing/.test(x)), 'cooking mode step 1 has it too');
  await p.click('.cm-foot .btn.primary'); await p.click('.cm-foot .btn.primary'); await p.waitForTimeout(400);
  ok((await chips()).some(x => /^If something goes wrong/.test(x)), 'and step 3 has the troubleshooting card');
  await p.screenshot({ path: path.join(SP, 'tip-cook.png') });
  const small = await p.$$eval('.tipchip', a => a.map(e => Math.round(e.getBoundingClientRect().height)).filter(x => x < 44));
  ok(small.length === 0, 'tips take a 44 px tap');
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
  await c.close(); await b.close(); env.close();
  console.log(fails ? '\n' + fails + ' failed' : '\n' + n + ' passed, 0 failed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
