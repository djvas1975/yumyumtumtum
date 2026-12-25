// Batch 3, B3.3: Me > My kitchen (AC-3.5): a synced checklist; suggestions only with a tap; it decides the Just for you
// equipment lanes once set, and What you'll need says "You have it" or what to use instead.
// node tests/kitchen-gear.playwright.js [scratch dir]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { setup, rec } = require('./lib/devices');
const SP = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'yyt-gear-'));
const env = setup({ sp: SP });
let fails = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const J = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };
const AIR = ['Air Fryer Wings', 'Air Fryer Salmon', 'Crispy Air Fryer Potatoes'].map((t, i) => rec('a' + i, t, { ingredients: ['1 lb thing'], steps: ['Air fry at 400°F for 12 minutes.'] }));
const SLOW = ['Slow Cooker Chili', 'Slow Cooker Pot Roast', 'Crockpot Beans'].map((t, i) => rec('s' + i, t, { ingredients: ['1 lb thing'], steps: ['Cook in the slow cooker on low for 8 hours.'] }));
const BOTH = rec('b1', 'Pulled Pork Two Ways', { ingredients: ['3 lb pork shoulder'], steps: ['Cook the pork in the slow cooker on low for 8 hours.', 'Shred it, then air fry at 400°F until crisp.'] });

(async () => {
  env.listen(8785, 'new');
  const b = await chromium.launch();
  for (const [w, h, dark] of [[390, 844, false], [800, 1280, true]]) {
    const tag = w + 'x' + h + (dark ? ' dark' : '');
    const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', colorScheme: dark ? 'dark' : 'light' });
    const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/vercel\.app\/api\/backup/, env.apiRoute);
    await p.route(/fonts\.g|vercel\.app\/api\//, r => r.fulfill({ status: 200, headers: J, body: '{"ok":true,"items":[]}' }));
    await p.goto('http://localhost:8785/'); await p.waitForTimeout(900);
    await p.evaluate(rs => { rs.forEach(r => window.__t.putRecipe(r)); window.__t.putSettings({ name: 'Dave' }); }, [BOTH]);
    const go = async (r, t) => { await p.evaluate(x => window.__t.go(x), r); await p.waitForTimeout(t || 600); };
    const tap = async sel => { await p.click(sel); await p.waitForTimeout(400); };
    const gear = () => p.evaluate(() => window.__t.Store.settings.gear);

    // before the list is set: no marks on What you'll need, and the lanes are guessed from saved names
    await go({ name: 'recipe', id: 'b1' });
    ok((await p.$$('.gown')).length === 0, tag + ' before My kitchen is set, What you\'ll need has no "You have it" marks');
    await go({ name: 'me' });
    ok(/Set it up/.test(await p.$eval('[data-act="kitchen"]', e => e.textContent)), tag + ' Me has My kitchen with Set it up');
    ok(!(await p.$('.gsug')), tag + ' no suggestion with only one recipe');
    await p.evaluate(rs => rs.forEach(r => window.__t.putRecipe(r)), AIR.concat(SLOW)); await p.waitForTimeout(400);
    const guessed = await p.evaluate(t => window.__t.b3.gearLanes(t), AIR.concat(SLOW).map(r => r.title));
    ok(JSON.stringify(guessed.slice().sort()) === JSON.stringify(['air fryer', 'slow cooker']), tag + ' unset: the lanes are guessed from saved names -> ' + guessed.join(', '));

    // suggestion: Add it
    await go({ name: 'kitchen' });
    const sug = await p.$eval('.gsug b', e => e.textContent).catch(() => '');
    ok(/Looks like you use (an air fryer|a slow cooker) \(3 of your recipes\)\. Add it\?/.test(sug), tag + ' a suggestion from saved names -> ' + sug);
    ok(await gear() === undefined, tag + ' nothing is added without a tap');
    const first = await p.$eval('.gsug [data-act="gearyes"]', e => e.dataset.gear);
    await tap('.gsug [data-act="gearyes"]');
    ok(JSON.stringify(await gear()) === JSON.stringify([first]), tag + ' Add it ticks it -> ' + JSON.stringify(await gear()));
    ok(await p.$eval('input[data-gearck="' + first + '"]', e => e.checked), tag + ' and the checklist shows it ticked');
    // Not now for the other one
    const second = await p.$eval('.gsug [data-act="gearno"]', e => e.dataset.gear).catch(() => '');
    ok(second && second !== first, tag + ' the next suggestion is the other one -> ' + second);
    await tap('.gsug [data-act="gearno"]');
    ok(!(await p.$('.gsug')) && (await p.evaluate(() => window.__t.Store.settings.gearNo || [])).indexOf(second) >= 0, tag + ' Not now hides it and is remembered');
    ok(JSON.stringify(await gear()) === JSON.stringify([first]), tag + ' Not now adds nothing');

    // the checklist: tick the scale and the air fryer, untick the slow cooker
    await p.evaluate(() => window.__t.putSettings({ gear: [] })); await p.waitForTimeout(300);
    await go({ name: 'kitchen' });
    const groups = await p.$$eval('.kgrp', a => a.map(e => e.textContent));
    ok(groups.join('|') === 'Appliances|Cooking|Tools', tag + ' three groups -> ' + groups.join(', '));
    ok((await p.$$('input[data-gearck]')).length === 20, tag + ' 20 things to tick');
    await p.click('input[data-gearck="air"]'); await p.waitForTimeout(300);
    await p.click('input[data-gearck="scale"]'); await p.waitForTimeout(300);
    ok(JSON.stringify(await gear()) === JSON.stringify(['air', 'scale']), tag + ' ticking saves at once -> ' + JSON.stringify(await gear()));
    const lanes = await p.evaluate(t => window.__t.b3.gearLanes(t), AIR.concat(SLOW).map(r => r.title));
    ok(JSON.stringify(lanes) === JSON.stringify(['air fryer']), tag + ' set: the lanes follow My kitchen, not saved names -> ' + lanes.join(', '));
    await p.click('input[data-gearck="air"]'); await p.waitForTimeout(300);
    const none = await p.evaluate(t => window.__t.b3.gearLanes(t), AIR.concat(SLOW).map(r => r.title));
    ok(none.length === 0, tag + ' only a scale ticked: no equipment lanes, nothing guessed -> ' + JSON.stringify(none));
    await p.click('input[data-gearck="air"]'); await p.waitForTimeout(300);

    // What you'll need
    await go({ name: 'recipe', id: 'b1' });
    const marks = await p.$$eval('#sec-equip .gear li', a => a.map(e => (e.querySelector('label > span') || e).childNodes[0].textContent + ' => ' + ((e.querySelector('.gown') || {}).textContent || '')));
    ok(marks.some(x => /air fryer/i.test(x) && /You have it/.test(x)), tag + ' What you\'ll need: the air fryer says You have it -> ' + marks.join(' ; '));
    ok(marks.some(x => /slow cooker/i.test(x) && /No slow cooker\?/.test(x)), tag + ' What you\'ll need: the slow cooker says what to use instead');
    ok(marks.some(x => /^Two forks/.test(x) && !/=> \S/.test(x)) || !marks.some(x => /forks/i.test(x)), tag + ' things not on the checklist get no mark');

    // Me panel shows what's ticked; tap sizes
    await go({ name: 'me' });
    const mp = await p.$$eval('.panel', a => (a.find(e => e.querySelector('[data-act="kitchen"]')) || {}).textContent || '');
    ok(/Air fryer, Kitchen scale/.test(mp), tag + ' Me lists what you have -> ' + mp.slice(0, 90));
    await go({ name: 'kitchen' });
    const small = await p.$$eval('.kgear label, .gsug button, #view .bar button, #view header button', a => a.map(e => Math.round(e.getBoundingClientRect().height)).filter(x => x && x < 44));
    ok(small.length === 0, tag + ' every row and button takes a 44 px tap' + (small.length ? ' -> ' + small.join(',') : ''));
    await p.screenshot({ path: path.join(SP, 'kitchen-' + tag.replace(' ', '-') + '.png'), fullPage: true });
    ok(!errs.length, tag + ' no page errors' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
    await c.close();
  }
  await b.close(); env.close();
  console.log(fails ? '\n' + fails + ' failed' : '\n' + n + ' passed, 0 failed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
