// The bookshelf on two devices through the real sync (3.0 preview 3): titles, places and bookmarks travel, two devices
// reading at once don't lose each other's, the books themselves never go up, and a device still on 2.8.1 keeps it all.
// Run after building: node tests/library-sync.playwright.js [scratch folder]
const { chromium } = require('playwright');
const { setup } = require('./lib/devices');
const env = setup({ sp: process.argv[2], rel: true });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(), errs = [], T = (p, f, a) => p.evaluate(f, a), code = 'YUM-BOOK-SHEL-FSYN-CTST';
  const run = async p => { await p.waitForFunction(() => window.__t.syncStatus().k !== 'busy'); return T(p, () => window.__t.syncRun(true)); };
  const on = p => T(p, c => { const t = window.__t; Object.assign(t.CLOUD, { on: true, key: c }); t.SY.neverSynced = true; }, code), S = (p, o) => T(p, o => window.__t.putSettings(o), o), get = p => T(p, () => { const s = window.__t.Store.settings, o = {}; Object.keys(s).filter(k => /^b[kpm]:/.test(k)).sort().forEach(k => { o[k] = s[k]; }); return o; });
  env.listen(8841, 'new'); env.listen(8842, 'new'); env.listen(8843, 'rel');
  const P = await env.device(b, 8841, 390, 844, errs), Q = await env.device(b, 8842, 800, 1280, errs), O = await env.device(b, 8843, 390, 844, errs);
  const bk = (t, x) => Object.assign({ t, a: 'Test Author', k: 'epub', z: 1000, c: ['Mexican'], f: false, add: 1 }, x);
  await S(P, { 'bk:aa': bk('Book A'), 'bk:bb': bk('Book B', { od: { id: 'X1', n: 'b.epub' } }) });
  for (const p of [P, Q, O]) { await on(p); await run(p); } await run(P); await run(Q);
  ok(JSON.stringify(await get(Q)) === JSON.stringify(await get(P)) && (await get(Q))['bk:aa'].t === 'Book A', 'the tablet gets the shelf');
  await T(Q, () => window.__t.go({ name: 'books', tab: true })); await Q.waitForTimeout(400); const txt = await Q.textContent('#view'); ok(/Book A/.test(txt) && /Not on this device/.test(txt) && /In OneDrive/.test(txt), 'and says which books aren\'t on it, and which are in OneDrive');
  // both read at the same time, different books, and both bookmark the same one
  await S(P, { 'bp:aa': { s: 3, f: 0.5, p: 0.4, at: 10 }, 'bm:aa:p1': { s: 3, f: 0.5, l: 'phone', at: 10 } }); await S(Q, { 'bp:bb': { s: 7, f: 0, p: 0.8, at: 11 }, 'bm:aa:t1': { s: 5, f: 0, l: 'tablet', at: 11 } });
  await run(P); await run(Q); await run(P); const a = await get(P), c = await get(Q);
  ok(JSON.stringify(a) === JSON.stringify(c) && a['bp:aa'].s === 3 && a['bp:bb'].s === 7 && a['bm:aa:p1'] && a['bm:aa:t1'], 'both places and both bookmarks are kept');
  await S(P, { 'bp:aa': { s: 4, f: 0, p: 0.5, at: 20 } }); await run(P); await P.waitForTimeout(30); await run(Q); await S(Q, { 'bp:aa': { s: 9, f: 0, p: 0.9, at: 30 } }); await run(Q); await run(P); ok((await get(P))['bp:aa'].s === 9, 'the same book read on both: the later place wins');
  await S(P, { 'bm:aa:p1': { gone: 40 } }); await run(P); await run(Q); ok((await get(Q))['bm:aa:p1'].gone === 40, 'a removed bookmark stays removed');
  // an older app in the middle
  await run(O); await T(O, () => window.__t.putRecipe({ id: 'old1', title: 'From the older app', url: '', platform: 'none', source: '', meal: [], tags: [], collections: [], ingredients: [], steps: [], notes: '', rating: 0, fav: false, madeCount: 0, sample: false, createdAt: window.__t.now() })); await run(O); await run(P); await run(Q);
  ok(await T(P, () => !!window.__t.Store.recipes.get('old1')) && (await get(P))['bk:aa'].t === 'Book A' && (await get(P))['bp:aa'].s === 9 && JSON.stringify(await get(P)) === JSON.stringify(await get(O)), 'a device still on 2.8.1 keeps the shelf as it is and still syncs');
  await T(P, () => window.__t.putRecipe({ id: 'bkr', title: 'From a book', url: '', platform: 'none', source: 'Book A', book: { id: 'aa', t: 'Book A', a: 'Test Author', s: 3, e: 3, l: 'page 4', fn: 'a.pdf' }, meal: [], tags: [], collections: [], ingredients: ['1 egg'], steps: ['Cook.'], notes: '', rating: 0, fav: false, madeCount: 0, sample: false, createdAt: window.__t.now() })); await run(P); await run(O);
  await T(O, () => window.__t.putRecipe(Object.assign({}, window.__t.Store.recipes.get('bkr'), { notes: 'changed on the older app' }))); await run(O); await run(Q); ok(await T(Q, () => { const r = window.__t.Store.recipes.get('bkr'); return r.notes === 'changed on the older app' && r.book.l === 'page 4' && r.book.a === 'Test Author'; }), 'a recipe from a book keeps its book and page through an edit on the older app');
  const cloud = JSON.stringify(env.latest()); ok(cloud.length < 9000 && !/PK\u0003|%PDF|TOPSECRET|yyt-od/.test(cloud) && Array.from(env.store.files.keys()).every(k => !/book/i.test(k)), 'only small notes go up, never a book (' + cloud.length + ' bytes in all)');
  ok(!errs.length, 'no page errors ' + errs.slice(0, 3)); await b.close(); env.close(); console.log(fails ? fails + ' failed' : 'all passed'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error('FAIL crashed ' + e.stack); process.exit(1); });
