// Batch 3, B3.5: the duplicate check (AC-1.5.5, AC-3.6; Tier 1). Before saving from the form, the Inbox and Discover,
// and after recipes come in from the other device. Never merges, changes or deletes a recipe; the answer is kept on the
// new recipe (notDup, versionOf) so a pair is asked about once.
// node tests/dupes.playwright.js [scratch dir]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { setup, rec } = require('./lib/devices');
const SP = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'yyt-dup-'));
const env = setup({ sp: SP });
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const J = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };
const ING = ['3 lb pork shoulder', '1 orange, juiced', '1 onion', '4 cloves garlic', '1 tsp cumin', '1 tsp oregano', '1 tsp salt', '1 cup chicken broth', '2 bay leaves'];
const MINE = rec('mine', 'Instant Pot Carnitas', { ingredients: ING, steps: ['Season.', 'Pressure cook in the Instant Pot 60 minutes.', 'Shred.'], url: 'https://www.tiktok.com/@cook/video/7404617088431557931', platform: 'tiktok', source: 'TikTok', createdAt: '2026-12-01T10:00:00.000Z' });
const OTHER = rec('other', 'Carnitas Tacos', { ingredients: ['2 cups carnitas', '12 corn tortillas', 'cilantro', 'onion', 'lime'], steps: ['Warm tortillas.', 'Fill.'] });

(async () => {
  env.listen(8787, 'new');
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/vercel\.app\/api\/backup/, env.apiRoute);
  await p.route(/vercel\.app\/api\/recipe/, r => r.fulfill({ status: 200, headers: J, body: JSON.stringify({ ok: false, error: 'offline test' }) }));
  await p.route(/fonts\.g|vercel\.app\/api\//, r => r.fulfill({ status: 200, headers: J, body: '{"ok":true,"items":[]}' }));
  await p.goto('http://localhost:8787/'); await p.waitForTimeout(900);
  await p.evaluate(rs => { rs.forEach(r => window.__t.putRecipe(r)); window.__t.putSettings({ name: 'Dave' }); }, [MINE, OTHER]);
  const go = async (r, t) => { await p.evaluate(x => window.__t.go(x), r); await p.waitForTimeout(t || 500); };
  const mine = () => p.evaluate(() => window.__t.list().filter(r => !r.sample).map(r => ({ id: r.id, title: r.title, notDup: r.notDup || [], versionOf: r.versionOf || '' })));
  const dlg = () => p.$eval('#modal', e => e.hidden ? '' : e.textContent).catch(() => '');
  const openForm = async (title, ing, url) => {
    await p.evaluate(() => document.querySelector('[data-act="add"]').click()); await p.waitForTimeout(500);
    if (url) { await p.fill('#f-url', url); await p.dispatchEvent('#f-url', 'input'); await p.waitForTimeout(300); }
    await p.fill('#f-title', title); await p.fill('#f-ing', ing.join('\n')); await p.fill('#f-steps', 'Season.\nPressure cook 60 minutes in the Instant Pot.\nShred.');
  };
  const save = async () => { await p.click('button[form="edform"]'); await p.waitForTimeout(600); };

  // ---- the form: looks like one you have ----
  const before = (await mine()).length;
  await openForm('Crispy Instant Pot Carnitas', ING.slice(0, 7).concat(['1 tbsp brown sugar']));
  await save();
  let d = await dlg();
  ok(/Looks like one you have/.test(d) && /Instant Pot Carnitas/.test(d), 'saving a recipe like one you have asks first');
  ok(/Both are carnitas/.test(d) && /Same main ingredient: pork/.test(d) && /Same method: Instant Pot/.test(d) && /% of the ingredients are the same/.test(d), 'it says why: dish, main ingredient, method, ingredients -> ' + d.slice(150, 400));
  ok((await mine()).length === before, 'nothing saved while it asks');
  await p.screenshot({ path: path.join(SP, 'dup-sheet.png') });
  // compare
  await p.click('#modal [data-dup="compare"]'); await p.waitForTimeout(300);
  d = await dlg();
  ok(/Compare/.test(d) && /Only in the new one/.test(d) && /1 tbsp brown sugar/.test(d) && /Only in yours/.test(d) && /chicken broth/.test(d) && /Neither recipe is changed/.test(d), 'Compare shows what\'s only in each');
  await p.screenshot({ path: path.join(SP, 'dup-compare.png') });
  await p.click('#modal [data-dup="both"]'); await p.waitForTimeout(800);
  let rs = await mine();
  const kept = rs.find(r => r.title === 'Crispy Instant Pot Carnitas');
  ok(kept && kept.notDup.indexOf('mine') >= 0 && !kept.versionOf, 'Keep both saves it, remembering it isn\'t the same as yours');
  ok(rs.find(r => r.id === 'mine').notDup.length === 0, 'your saved recipe isn\'t changed');
  // Add as a version
  await openForm('Pressure Cooker Carnitas', ING.slice(0, 8));
  await save();
  ok(/Looks like one you have/.test(await dlg()), 'another look-alike asks again');
  await p.click('#modal [data-dup="version"]'); await p.waitForTimeout(800);
  const ver = (await mine()).find(r => r.title === 'Pressure Cooker Carnitas');
  ok(ver && ver.versionOf && ver.notDup.indexOf(ver.versionOf) >= 0, 'Add as a version saves it as a version of the one it looks like');
  // Skip
  await openForm('Carnitas (Instant Pot)', ING);
  await save();
  ok(/Looks like one you have/.test(await dlg()), 'asks');
  const nSkip = (await mine()).length;
  await p.click('#modal [data-dup="skip"]'); await p.waitForTimeout(500);
  ok((await mine()).length === nSkip, 'Skip saves nothing');
  ok(!!(await p.$('#edform')), 'and the form stays open');
  await p.evaluate(() => document.querySelector('[data-act="closesheet"]').click()); await p.waitForTimeout(500);
  // not alike: no question
  const n1 = (await mine()).length;
  await openForm('Carnitas Tacos Supreme', ['2 cups carnitas', '12 corn tortillas', 'salsa']);
  await p.fill('#f-steps', 'Warm.\nFill.'); await save();
  ok(!(await dlg()) && (await mine()).length === n1 + 1, 'a recipe that isn\'t alike saves without a question ("Carnitas" vs "Carnitas Tacos")');
  // same link
  await openForm('Some other name', ['1 thing'], 'https://www.tiktok.com/@cook/video/7404617088431557931?is_from_webapp=1&sender_device=pc');
  await save();
  d = await dlg();
  ok(/Already in My Yums/.test(d) && /Instant Pot Carnitas/.test(d), 'the same link (with tracking codes) says Already in My Yums');
  await p.click('#modal [data-dup="open"]'); await p.waitForTimeout(700);
  ok(await p.evaluate(() => window.__t.cur().name === 'recipe' && window.__t.cur().id === 'mine'), 'Open it goes to the saved one');

  // ---- the Inbox: Looks like one you have, Compare, Keep both ----
  await p.evaluate(async () => {
    const x = { id: 'ibtest', at: Date.now(), kind: 'link', url: 'https://example.com/carnitas/', title: 'Carnitas', text: '', n: 0, state: 'wait', msg: '', tries: 0 };
    window.__ib().unshift(x);
  });
  await p.evaluate(() => { const x = window.__ib()[0]; x.j = { ok: true, kind: 'recipe', title: 'Easy Instant Pot Carnitas', ingredients: ['3 lb pork shoulder', '1 orange, juiced', '1 onion', '4 cloves garlic', '1 tsp cumin', '1 tsp oregano', '1 tsp salt'], steps: ['Season.', 'Pressure cook in the Instant Pot.', 'Shred.'] }; window.__b3.dupInboxMark(x); x.state = 'ready'; window.__t.refresh(); });
  await go({ name: 'yums' });
  const item = await p.$eval('.ibitem', e => e.textContent);
  ok(/Looks like one you have/.test(item) && /Compare/.test(item) && /Keep both/.test(item), 'an Inbox item like one you have says so, with Compare and Keep both');
  await p.click('.ibitem [data-act="ibcompare"]'); await p.waitForTimeout(400);
  ok(/Compare/.test(await dlg()), 'Compare opens');
  await p.click('#modal [data-dup="both"]'); await p.waitForTimeout(800);
  const fromIb = (await mine()).find(r => r.title === 'Easy Instant Pot Carnitas');
  ok(fromIb && fromIb.notDup.length === 1 && !(await p.$('.ibitem')), 'Keep both saves it from the Inbox with the answer, and the item leaves');

  // ---- after a sync: a recipe from the other device that looks like one here ----
  const pairs0 = await p.$$('.dupsec .ibitem');
  ok(pairs0.length === 0, 'no pairs to check before');
  await p.evaluate(() => {
    const r = { id: 'fromTablet', title: 'Slow Cooker Pork Carnitas', ingredients: ['3 lb pork shoulder', '1 orange, juiced', '1 onion', '4 cloves garlic', '1 tsp cumin', '1 tsp oregano'], steps: ['Cook on low.'], createdAt: new Date().toISOString() };
    const r2 = { id: 'fromTablet2', title: 'Slow Cooker Carnitas', ingredients: ['3 lb pork shoulder', '1 orange, juiced', '1 onion', '4 cloves garlic', '1 tsp cumin', '1 tsp oregano', '1 tsp salt'], steps: ['Cook on low for 8 hours in the slow cooker.'], createdAt: new Date().toISOString() };
    window.__t.putRecipe(r); window.__t.putRecipe(r2); window.__b3.dupScan();
  });
  await go({ name: 'yums' });
  const ps = await p.$$eval('.dupsec .ibitem', a => a.map(e => e.textContent));
  ok(ps.length === 1 && /Slow Cooker/.test(ps[0]), 'a recipe that came in and looks like one here shows under Check these -> ' + ps.join(' | '));
  ok((await mine()).some(r => r.id === 'fromTablet2') && (await mine()).some(r => r.id === 'fromTablet'), 'nothing was merged or deleted');
  await p.click('.dupsec [data-act="dupnot"]'); await p.waitForTimeout(500);
  ok(!(await p.$('.dupsec')), 'Not the same clears it');
  const ans = (await mine()).filter(r => r.id === 'fromTablet' || r.id === 'fromTablet2');
  ok(ans.some(r => r.notDup.length === 1), 'the answer is kept on the newer one, so it isn\'t asked again');
  await p.evaluate(() => window.__b3.dupScan()); await go({ name: 'yums' });
  ok(!(await p.$('.dupsec')), 'scanning again asks nothing');
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await c.close(); await b.close(); env.close();
  console.log(fails ? '\n' + fails + ' failed' : '\n' + n + ' passed, 0 failed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
