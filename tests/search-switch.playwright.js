// Search's My Yums / New ideas switch (Batch 2, AC-1.15), Playwright on a phone-sized screen. My Yums is today's Search
// (unchanged); New ideas is Discover's search for the same words, with the switch on top to go back.
// Not in the quick list (Playwright's Chromium, about 15 seconds):
//     python3 tools/build.py https://djvas1975.github.io/yumyumtumtum/ && node tests/search-switch.playwright.js [scratch folder]
const { chromium } = require('playwright');
const path = require('path');
const { setup, rec } = require('./lib/devices');
const env = setup({ sp: process.argv[2] });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

(async () => {
  env.listen(8772, 'new');
  const b = await chromium.launch();
  const errs = [], asked = [];
  const p = await env.device(b, 8772, 390, 844, errs);
  p.on('request', r => { if (/\/api\/discover\?/.test(r.url())) asked.push(decodeURIComponent(r.url())); });
  const T = (fn, a) => p.evaluate(fn, a);
  await T(a => { a.forEach(r => window.__t.putRecipe(r)); }, [rec('s1', 'Pozole Rojo'), rec('s2', 'Pozole Verde de Pollo'), rec('s3', 'Carne Asada Tacos')]);
  await T(() => window.__t.go({ name: 'search' })); await p.waitForTimeout(400);
  ok(await p.$eval('.seg2 .on', e => e.id === 'smine' && e.getAttribute('aria-selected') === 'true'), 'Search opens on My Yums');
  await p.fill('#q', 'pozole'); await p.waitForTimeout(300);
  ok(await p.$eval('#smine', e => e.textContent) === 'My Yums · 2' && /2 recipes/.test(await p.$eval('#rescount', e => e.textContent)), 'My Yums: 2 of your recipes, the count on the switch');
  await p.screenshot({ path: path.join(env.SP, 'search-mine.png') });
  await p.click('[data-act="snew"]'); await p.waitForTimeout(600);
  const d = await T(() => ({ route: window.__t.cur().name, key: window.__t.cur().key, dq: (document.getElementById('dq') || {}).value, on: (document.querySelector('.seg2 .on') || {}).textContent }));
  ok(d.route === 'discover' && d.key === 'q:pozole' && d.dq === 'pozole' && d.on === 'New ideas', 'New ideas: the recipe sites searched for the same words, the switch on top -> ' + JSON.stringify(d));
  ok(asked.some(u => /q=pozole/.test(u)), 'it asked Discover for "pozole"');
  await p.screenshot({ path: path.join(env.SP, 'search-new.png') });
  await p.click('[data-act="smine"]'); await p.waitForTimeout(500);
  const m = await T(() => ({ route: window.__t.cur().name, q: document.getElementById('q').value, n: document.getElementById('rescount').textContent }));
  ok(m.route === 'search' && m.q === 'pozole' && /2 recipes/.test(m.n), 'back to My Yums with the same words and results');
  await p.fill('#q', ''); await p.waitForTimeout(200);
  await p.click('[data-act="snew"]'); await p.waitForTimeout(300);
  const t = await T(() => ({ route: window.__t.cur().name, toast: (document.getElementById('toast') || document.body).textContent }));
  ok(t.route === 'search' && /Type what you're looking for first/.test(t.toast), 'with nothing typed, New ideas asks for words first');
  await p.fill('#q', 'tacos'); await p.waitForTimeout(200);
  const u = await T(() => ({ n: document.getElementById('rescount').textContent, find: (document.querySelector('[data-dfind]') || {}).outerHTML || '', q: window.__t.cur().name }));
  ok(/^2 recipes$/.test(u.n) && /data-dfind="tacos"/.test(u.find), 'My Yums is unchanged: results (Carne Asada Tacos and the example Birria Tacos) and the Find new row -> ' + JSON.stringify(u).slice(0, 200));
  await p.emulateMedia({ colorScheme: 'dark' }); await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(env.SP, 'search-mine-dark.png') });
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); env.close();
  console.log(fails ? '\n' + fails + ' failed' : '\nall passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
