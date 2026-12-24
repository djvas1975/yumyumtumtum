// Print from the app (Batch 2), Playwright on a phone-sized screen: the recipe's ⋯ menu > Print this recipe, or the Print
// recipe button under the directions > the Print sheet (paper, layout, photo, boxes, my notes, nutrition, kept on this
// device) > Print or save as PDF. window.print is stubbed, so what is checked is the page the phone's print screen would
// get: the recipe alone, its photo, safe temperatures, the choices. Then the real printed output of the app's page is made
// with Chromium's print engine (page.pdf) and measured: page counts and how full each page is, for Automatic, Standard,
// Compact and Large print on Letter and A4 (the long turkey sample from tests/fixtures/print-samples.js).
// Not in the quick list (Playwright's Chromium, about 20 seconds):
//     python3 tools/build.py https://djvas1975.github.io/yumyumtumtum/ && node tests/print-app.playwright.js [scratch folder]
const { chromium } = require('playwright');
const path = require('path');
const { setup, rec } = require('./lib/devices');
const fs = require('fs');
const fill = require('./lib/pagefill');
const { SAMPLES } = require('./fixtures/print-samples');
const env = setup({ sp: process.argv[2] });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==';

(async () => {
  env.listen(8771, 'new');
  const b = await chromium.launch();
  const errs = [];
  const p = await env.device(b, 8771, 390, 844, errs, { locale: 'en-US' });
  const T = (fn, a) => p.evaluate(fn, a);
  await T(async a => {
    const t = window.__t;
    const blob = await (await fetch('data:image/png;base64,' + a.png)).blob();
    await t.IDB.put('photos', blob, 'p-print');
    t.putRecipe(a.one); t.putRecipe(a.two); t.putRecipe(a.three);
    window.__printed = 0; window.print = () => { window.__printed++; };
  }, {
    png: PNG,
    one: rec('pr1', 'Weeknight Chicken Enchiladas', { photoKey: 'p-print', servings: '6', notes: 'Kids liked it mild.', ingredients: ['## Sauce', '2 tbsp olive oil', '2 cups red enchilada sauce', '## Filling', '3 cups cooked chicken, shredded', '8 flour tortillas'], steps: ['Heat the oven to 375°F.', 'Roll the chicken in the tortillas.', 'Bake 20 minutes in a 9x13 baking dish.'] }),
    two: rec('pr2', 'Plain Rice', { ingredients: ['1 cup rice', '2 cups water'], steps: ['Simmer 18 minutes.'] }),
    three: rec('pr3', SAMPLES[2].r.title, Object.assign({}, SAMPLES[2].r, { source: 'Example Kitchen', platform: 'web' }))
  });
  await T(() => { const t = window.__t, r = t.Store.recipes.get('pr1'); r.nutrition = [{ label: 'Calories', value: '410' }, { label: 'Protein', value: '28 g' }]; t.putRecipe(r); });
  const open = async id => { await T(id => window.__t.go({ name: 'recipe', id }), id); await p.waitForTimeout(400); };
  const sheetText = () => p.$eval('#sheet', e => e.textContent).catch(() => '');

  await open('pr1');
  await p.click('[data-act="more"]'); await p.waitForTimeout(350);
  const menu = await sheetText();
  ok(/Print this recipe/.test(menu) && menu.indexOf('Print this recipe') < menu.indexOf('Edit recipe'), 'the recipe menu starts with Print this recipe');
  await p.click('#sheet [data-act="print"]'); await p.waitForTimeout(700);
  let s = await sheetText();
  ok(/Paper/.test(s) && /Letter/.test(s) && /A4/.test(s) && /Photo/.test(s) && /Boxes to check off/.test(s) && /My notes/.test(s), 'the Print sheet: paper, photo, boxes, my notes');
  ok(/Layout/.test(s) && /Automatic/.test(s) && /Standard/.test(s) && /Compact/.test(s) && /Large print/.test(s) && await p.$eval('[data-act="printsize"][data-k="auto"]', e => e.classList.contains('on') && e.getAttribute('aria-pressed') === 'true'), 'Layout: Automatic (picked), Standard, Compact, Large print');
  ok(/Nutrition/.test(s) && await p.$eval('[data-act="printopt"][data-k="nutrition"]', e => !e.classList.contains('on')), 'Nutrition is offered for a recipe that has it, off at first');
  ok(await p.$eval('[data-act="printpaper"][data-k="letter"]', e => e.classList.contains('on')), 'Letter is picked on a US phone');
  ok(/amounts for 6, as the recipe makes/.test(s) && /Save as PDF/.test(s), 'it says the servings it prints and what happens next');
  await p.screenshot({ path: path.join(env.SP, 'print-sheet.png') });

  await p.click('[data-act="printgo"]'); await p.waitForTimeout(900);
  let out = await T(() => {
    const a = document.getElementById('yprint'), img = a && a.querySelector('img'), css = (document.getElementById('yprint-css') || {}).textContent || '';
    return { printed: window.__printed, child: !!a && a.parentElement === document.body, text: a ? a.textContent : '', img: img ? img.getAttribute('src') : '', box: !!a && !a.classList.contains('yp-nobox'), size: (css.match(/size:[^;]+/) || [''])[0], sheet: document.getElementById('sheet').hidden };
  });
  ok(out.printed === 1 && out.child && out.sheet, 'Print or save as PDF: the sheet closes and the phone\'s print screen is asked for once');
  ok(/Weeknight Chicken Enchiladas/.test(out.text) && /SAUCE/i.test(out.text) && /Roll the chicken/.test(out.text) && /Kids liked it mild/.test(out.text), 'the printout has the recipe, its groups, steps and my notes');
  ok(/^blob:/.test(out.img), 'the recipe\'s own photo from this phone is on it -> ' + out.img.slice(0, 20));
  ok(!/Calories 410/.test(out.text), 'no nutrition unless it\'s picked');
  ok(/Safe temperatures/.test(out.text) && /165°F/.test(out.text) && /9x13/i.test(out.text), 'safe temperature for the chicken and the cookware are on it');
  ok(out.box && out.size === 'size:letter', 'boxes to check off, Letter paper');
  await p.emulateMedia({ media: 'print' });
  const pr = await T(() => ({ app: getComputedStyle(document.getElementById('app')).display, rec: getComputedStyle(document.getElementById('yprint')).display }));
  ok(pr.app === 'none' && pr.rec === 'block', 'when printing, only the recipe shows (the app is hidden)');
  await p.emulateMedia({ media: 'screen' });
  ok(await T(() => getComputedStyle(document.getElementById('yprint')).display === 'none'), 'on screen the printout stays hidden');

  // choices are kept on this phone
  await p.click('[data-act="more"]'); await p.waitForTimeout(350); await p.click('#sheet [data-act="print"]'); await p.waitForTimeout(700);
  await p.click('[data-act="printpaper"][data-k="a4"]'); await p.waitForTimeout(150);
  await p.click('[data-act="printopt"][data-k="boxes"]'); await p.waitForTimeout(150);
  await p.click('[data-act="printopt"][data-k="photo"]'); await p.waitForTimeout(150);
  await p.click('[data-act="printopt"][data-k="nutrition"]'); await p.waitForTimeout(150);
  ok(await p.$eval('[data-act="printpaper"][data-k="a4"]', e => e.classList.contains('on') && e.getAttribute('aria-pressed') === 'true'), 'A4 picked');
  await p.click('[data-act="printgo"]'); await p.waitForTimeout(900);
  out = await T(() => { const a = document.getElementById('yprint'); return { printed: window.__printed, n: document.querySelectorAll('#yprint').length, nobox: a.classList.contains('yp-nobox'), img: !!a.querySelector('img'), size: ((document.getElementById('yprint-css') || {}).textContent.match(/size:[^;]+/) || [''])[0], keep: localStorage.getItem('yyt-print-v1') }; });
  ok(out.printed === 2 && out.n === 1, 'printing again replaces the printout (one on the page)');
  ok(out.nobox && !out.img && out.size === 'size:A4', 'no boxes, no photo, A4');
  ok(await T(() => /Calories 410 · Protein 28 g/.test(document.getElementById('yprint').textContent)), 'Nutrition picked: it prints per serving, as the recipe lists it');
  ok(/"paper":"a4"/.test(out.keep) && /"boxes":false/.test(out.keep) && /"photo":false/.test(out.keep), 'the choices are kept on this phone (not synced)');

  // a recipe with no photo and no notes: those choices aren't offered
  await open('pr2');
  await p.click('[data-act="more"]'); await p.waitForTimeout(350); await p.click('#sheet [data-act="print"]'); await p.waitForTimeout(700);
  s = await sheetText();
  ok(!/Photo/.test(s) && !/My notes/.test(s) && /Boxes to check off/.test(s) && /amounts as written/.test(s), 'no photo and no notes: only what applies is offered');
  ok(await p.$eval('[data-act="printpaper"][data-k="a4"]', e => e.classList.contains('on')), 'the last paper (A4) is remembered');
  // the Print recipe button under the directions: a real button with its name, 44 px or taller, opens the Print sheet
  await open('pr3');
  const btn = p.getByRole('button', { name: 'Print recipe', exact: true });
  ok(await btn.count() === 1, 'the recipe page has a Print recipe button (found by its accessible name)');
  await btn.scrollIntoViewIfNeeded();
  const bb = await btn.boundingBox();
  ok(bb && bb.height >= 44 && bb.width >= 300, 'it\'s easy to tap: ' + (bb ? Math.round(bb.width) + ' x ' + Math.round(bb.height) + ' px' : 'not shown'));
  await btn.click(); await p.waitForTimeout(700);
  ok(/Layout/.test(await sheetText()) && !/Nutrition/.test(await sheetText()), 'it opens the Print sheet (no Nutrition choice: this recipe has none)');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);

  // the real printed output of the app's page, for each layout on Letter and A4
  const pdfOf = async (fmt, name) => { await p.emulateMedia({ media: 'print' }); const f = path.join(env.SP, name + '.pdf'); fs.writeFileSync(f, await p.pdf({ format: fmt, preferCSSPageSize: true })); await p.emulateMedia({ media: 'screen' }); return fill(f); };
  const printAs = async (paper, size) => {
    await T(a => { localStorage.setItem('yyt-print-v1', JSON.stringify({ paper: a.paper, size: a.size, photo: true, boxes: true, notes: true, nutrition: false })); }, { paper, size });
    await T(() => window.__t.go({ name: 'recipe', id: 'pr3' })); await p.waitForTimeout(300);
    await p.click('[data-act="more"]'); await p.waitForTimeout(300); await p.click('#sheet [data-act="print"]'); await p.waitForTimeout(500);
    await p.click('[data-act="printgo"]'); await p.waitForTimeout(900);
    return T(() => document.getElementById('yprint').className);
  };
  const pct = fl => fl.map(x => Math.round(x * 100) + '%').join(', ');
  for (const [paper, fmt] of [['letter', 'Letter'], ['a4', 'A4']]) {
    const cAuto = await printAs(paper, 'auto'), fAuto = await pdfOf(fmt, 'app-turkey-auto-' + paper);
    ok(/yp-compact/.test(cAuto) && fAuto.length === 1 && fAuto[0] > 0.8, fmt + ', Automatic: Compact, the long turkey on one page (' + pct(fAuto) + ')');
    const cStd = await printAs(paper, 'standard'), fStd = await pdfOf(fmt, 'app-turkey-standard-' + paper);
    ok(/yp-standard/.test(cStd) && fStd.length === 2, fmt + ', Standard picked: 2 pages (' + pct(fStd) + '), which is why Automatic uses Compact');
    const cLg = await printAs(paper, 'large'), fLg = await pdfOf(fmt, 'app-turkey-large-' + paper);
    ok(/yp-large/.test(cLg) && fLg.length >= 2 && fLg.slice(0, -1).every(x => x > 0.75), fmt + ', Large print: ' + fLg.length + ' pages, every page but the last at least 75% used (' + pct(fLg) + ')');
  }
  // a short recipe stays Standard under Automatic (Compact wouldn't save a page)
  await T(() => window.__t.go({ name: 'recipe', id: 'pr2' })); await p.waitForTimeout(300);
  await T(() => localStorage.setItem('yyt-print-v1', JSON.stringify({ paper: 'letter', size: 'auto' })));
  await p.click('[data-act="more"]'); await p.waitForTimeout(300); await p.click('#sheet [data-act="print"]'); await p.waitForTimeout(500);
  await p.click('[data-act="printgo"]'); await p.waitForTimeout(900);
  ok(/yp-standard/.test(await T(() => document.getElementById('yprint').className)) && (await pdfOf('Letter', 'app-rice-auto')).length === 1, 'a short recipe: Automatic keeps Standard, one page');
  ok(await T(() => document.querySelectorAll('#yprint').length === 1 && !document.querySelector('[style*="-10000px"]')), 'measuring leaves nothing behind (one printout on the page)');

  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); env.close();
  console.log(fails ? '\n' + fails + ' failed' : '\nall passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
