// A recipe's holidays chosen by hand (Batch 2): the recipe menu's Holidays item, the "Which holidays is it for?" sheet,
// each tap saved right away, a name match taken off (and put back), Let YumYum pick again, the holiday pages following
// along, and the choices kept after the app reloads. Playwright on a phone-sized screen. Not in the quick list:
//     python3 tools/build.py https://djvas1975.github.io/yumyumtumtum/ && node tests/holiday-tags.playwright.js [scratch folder]
const { chromium } = require('playwright');
const path = require('path');
const { setup, rec } = require('./lib/devices');
const env = setup({ sp: process.argv[2] });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

(async () => {
  env.listen(8773, 'new');
  const b = await chromium.launch();
  const errs = [];
  const p = await env.device(b, 8773, 390, 844, errs);
  const T = (fn, a) => p.evaluate(fn, a);
  const R = () => T(() => { const r = window.__t.Store.recipes.get('h1'); return { hols: r.hols || null, off: r.holsOff || null }; });
  const row = k => T(k => { const e = document.querySelector('[data-hol="' + k + '"]'); return e ? { on: e.getAttribute('aria-checked'), sub: (e.querySelector('small') || {}).textContent || '' } : null; }, k);
  const onHol = k => T(k => { window.__t.go({ name: 'hol', key: k }); return new Promise(res => setTimeout(() => res(document.getElementById('app').textContent.indexOf('Black Eyed Peas Pozole') >= 0), 400)); }, k);
  const back = () => T(() => window.__t.go({ name: 'recipe', id: 'h1' }));

  // "black eyed peas" is one of New Year's words, so the name matches New Year's
  await T(r => window.__t.putRecipe(r), rec('h1', 'Black Eyed Peas Pozole'));
  await back(); await p.waitForTimeout(400);
  await p.click('[data-act="more"]'); await p.waitForTimeout(400);
  const mi = await T(() => { const e = document.querySelector('#sheet [data-act="holtags"]'); return e ? e.textContent : ''; });
  ok(/Holidays/.test(mi) && /New Year/.test(mi), 'the recipe menu has Holidays, saying which ones -> ' + JSON.stringify(mi));
  await p.screenshot({ path: path.join(env.SP, 'holtags-menu.png') });
  await p.click('#sheet [data-act="holtags"]'); await p.waitForTimeout(700);
  ok(await T(() => /Which holidays is it for\?/.test(document.querySelector('#sheet').textContent)), 'the Holidays sheet opens');
  const first = await T(() => document.querySelector('#sheet .htg').dataset.hol);
  ok(first === 'newyear', 'the ones it is on come first -> ' + first);
  const ny = await row('newyear');
  ok(ny.on === 'true' && /name or tags/.test(ny.sub), "New Year's is checked: its name says so -> " + JSON.stringify(ny));
  ok(!(await T(() => !!document.querySelector('#sheet [data-act="holauto"]'))), 'no "Let YumYum pick again" before anything is chosen by hand');
  await p.screenshot({ path: path.join(env.SP, 'holtags-open.png') });

  // add Christmas: saved at once
  await p.click('[data-hol="christmas"]'); await p.waitForTimeout(300);
  let r = await R();
  ok(JSON.stringify(r.hols) === '["christmas"]' && !r.off, 'tapping Christmas adds it, saved right away -> ' + JSON.stringify(r));
  ok((await row('christmas')).sub === 'You added it', 'Christmas says "You added it"');
  // take New Year's off: remembered, so the name doesn't match it again
  await p.click('[data-hol="newyear"]'); await p.waitForTimeout(300);
  r = await R();
  ok(JSON.stringify(r.off) === '["newyear"]', "taking New Year's off is remembered -> " + JSON.stringify(r));
  const off = await row('newyear');
  ok(off.on === 'false' && /Taken off/.test(off.sub), "New Year's shows as taken off -> " + JSON.stringify(off));
  ok(await T(() => document.querySelector('#sheet .htg').dataset.hol === 'newyear'), 'the order stays put while the sheet is open');
  await p.screenshot({ path: path.join(env.SP, 'holtags-changed.png') });
  // close with Done, then the holiday pages follow
  await p.click('#sheet [data-act="closesheet"].btn'); await p.waitForTimeout(400);
  ok(await onHol('christmas'), "Christmas's page lists the recipe");
  ok(!(await onHol('newyear')), "New Year's page doesn't");

  // put New Year's back: it goes back to matching by the name, not added by hand
  await back(); await p.waitForTimeout(300);
  await T(() => window.__t.go({ name: 'recipe', id: 'h1' }));
  await p.click('[data-act="more"]'); await p.waitForTimeout(400);
  ok(/Christmas/.test(await T(() => document.querySelector('#sheet [data-act="holtags"]').textContent)), 'the menu line now says Christmas');
  await p.click('#sheet [data-act="holtags"]'); await p.waitForTimeout(700);
  await p.click('[data-hol="newyear"]'); await p.waitForTimeout(300);
  r = await R();
  ok(JSON.stringify(r.hols) === '["christmas"]' && !r.off && (await row('newyear')).sub === 'Its name or tags say so', "putting New Year's back makes it a name match again -> " + JSON.stringify(r));

  // reload: kept
  await p.click('[data-hol="newyear"]'); await p.waitForTimeout(300);
  await p.reload(); await p.waitForTimeout(1500);
  r = await R();
  ok(JSON.stringify(r.hols) === '["christmas"]' && JSON.stringify(r.off) === '["newyear"]', 'the choices are kept after the app reloads -> ' + JSON.stringify(r));
  ok(await T(() => !!(window.__t.Store.recipes.get('h1')._y || {}).fs && !!window.__t.Store.recipes.get('h1')._y.fs.hols), 'the change is stamped for sync (hols has a field stamp)');

  // Let YumYum pick again: both lists gone, back to the name
  await back(); await p.waitForTimeout(300);
  await p.click('[data-act="more"]'); await p.waitForTimeout(400);
  await p.click('#sheet [data-act="holtags"]'); await p.waitForTimeout(700);
  await p.click('#sheet [data-act="holauto"]'); await p.waitForTimeout(300);
  r = await R();
  ok(!r.hols && !r.off && (await row('newyear')).on === 'true' && (await row('christmas')).on === 'false', 'Let YumYum pick again clears both lists -> ' + JSON.stringify(r));
  ok(await T(() => !('hols' in window.__t.Store.recipes.get('h1')) && !('holsOff' in window.__t.Store.recipes.get('h1'))), 'no empty lists are left on the recipe');

  await p.click('[data-hol="christmas"]'); await p.waitForTimeout(200);
  await p.emulateMedia({ colorScheme: 'dark' }); await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(env.SP, 'holtags-dark.png') });
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); env.close();
  console.log(fails ? '\n' + fails + ' failed' : '\nall passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
