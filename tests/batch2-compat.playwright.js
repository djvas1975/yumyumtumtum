// Batch 2 with the live 2.7.1 build (commit 616b986) on the same sync (Tier 1 check for the release): while the phone
// has updated and the tablet hasn't, both keep the new holiday choices (r.hols, r.holsOff) and each other's edits;
// rolling the phone back to 2.7.1 keeps everything; updating the tablet to Batch 2 then shows the choices. Real
// api/backup.js on the pretend Blob store (tests/lib/devices.js). Not in the quick list:
//     python3 tools/build.py https://djvas1975.github.io/yumyumtumtum/ && node tests/batch2-compat.playwright.js [scratch folder]
const { chromium } = require('playwright');
const { setup, rec } = require('./lib/devices');
const env = setup({ sp: process.argv[2], prev: true });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

(async () => {
  env.listen(8796, 'new'); env.listen(8797, 'prev');
  const b = await chromium.launch();
  const errs = [];
  const T = (p, fn, a) => p.evaluate(fn, a);
  const run = p => p.evaluate(() => window.__t.syncRun(true));
  const R1 = p => T(p, () => { const r = window.__t.Store.recipes.get('pozole'); return r ? { title: r.title, hols: r.hols || null, off: r.holsOff || null, rating: r.rating || 0, review: !!(r._y && r._y.alt && Object.keys(r._y.alt).length) } : null; });
  const st = p => T(p, () => window.__t.syncStatus().k);
  const code = 'YUM-JJJJ-KKKK-LLLL-MMMM';
  const on = (p, recs) => T(p, a => { const t = window.__t; (a.recs || []).forEach(r => t.putRecipe(r)); Object.assign(t.CLOUD, { on: true, key: a.code }); t.SY.neverSynced = true; }, { recs, code });

  const P = await env.device(b, 8796, 390, 844, errs);   // the phone: Batch 2
  const TB = await env.device(b, 8797, 800, 1280, errs); // the tablet: still 2.7.1
  ok(await T(P, () => !!window.__t.b2) && await T(TB, () => window.__t.b2 === null), 'phone runs Batch 2, tablet runs 2.7.1');
  await on(P, [rec('pozole', 'New Year Pozole Rojo'), rec('tamales', 'Tamales')]);
  await run(P);
  await on(TB, [rec('chili', 'Beef Chili')]);
  await run(TB); await run(P); await run(TB);
  ok(await T(TB, () => window.__t.list().filter(r => !r.sample).map(r => r.id).sort().join()) === 'chili,pozole,tamales', 'both devices have all 3 recipes');

  // on the phone (Batch 2): add Christmas, take New Year's off (its name matches) through the sheet's own code
  await T(P, () => { const t = window.__t; const B = t.b2; let r = t.Store.recipes.get('pozole'); r = Object.assign({}, r, B.holSet(r, B.holById('christmas'), true)); r = Object.assign({}, r, B.holSet(r, B.holById('newyear'), false)); t.putRecipe(r); });
  await run(P); await run(TB);
  let t1 = await R1(TB);
  ok(t1 && JSON.stringify(t1.hols) === '["christmas"]' && JSON.stringify(t1.off) === '["newyear"]', 'the 2.7.1 tablet receives and keeps the holiday choices it can\'t show -> ' + JSON.stringify(t1));
  // the tablet (2.7.1) renames and rates the same recipe; the phone changes nothing else
  await T(TB, () => { const t = window.__t; const r = t.Store.recipes.get('pozole'); t.putRecipe(Object.assign({}, r, { title: 'New Year Pozole Rojo (Mom\'s)', rating: 5 })); });
  await run(TB); await run(P); await run(TB);
  const p1 = await R1(P); t1 = await R1(TB);
  ok(p1.title === 'New Year Pozole Rojo (Mom\'s)' && p1.rating === 5 && JSON.stringify(p1.hols) === '["christmas"]' && JSON.stringify(p1.off) === '["newyear"]' && !p1.review, 'the phone gets the tablet\'s rename and rating, keeps its holiday choices, nothing to review -> ' + JSON.stringify(p1));
  ok(JSON.stringify(t1) === JSON.stringify(p1), 'both devices end with the same recipe');
  // both change different things at once: phone puts Thanksgiving on, tablet changes the notes
  await T(P, () => { const t = window.__t; const B = t.b2; const r = t.Store.recipes.get('pozole'); t.putRecipe(Object.assign({}, r, B.holSet(r, B.holById('thanksgiving'), true))); });
  await T(TB, () => { const t = window.__t; const r = t.Store.recipes.get('pozole'); t.putRecipe(Object.assign({}, r, { notes: 'Double the hominy.' })); });
  await run(P); await run(TB); await run(P); await run(TB);
  const p2 = await T(P, () => { const r = window.__t.Store.recipes.get('pozole'); return { hols: r.hols, notes: r.notes }; }), t2 = await T(TB, () => { const r = window.__t.Store.recipes.get('pozole'); return { hols: r.hols, notes: r.notes }; });
  ok(JSON.stringify(p2.hols) === '["christmas","thanksgiving"]' && p2.notes === 'Double the hominy.' && JSON.stringify(p2) === JSON.stringify(t2), 'changes on both at once: both kept on both -> ' + JSON.stringify(p2));
  ok(await st(P) === 'ok' && await st(TB) === 'ok', 'both say Synced');

  // roll the phone back to 2.7.1 (same storage), then forward again
  env.setBuild(8796, 'prev'); await P.reload(); await P.waitForTimeout(1200);
  ok(await T(P, () => window.__t.b2 === null), 'the phone now runs 2.7.1 (rollback)');
  await run(P); await run(TB);
  const p3 = await R1(P);
  ok(p3 && JSON.stringify(p3.off) === '["newyear"]' && JSON.stringify(p3.hols) === '["christmas","thanksgiving"]' && p3.title === 'New Year Pozole Rojo (Mom\'s)' && await st(P) === 'ok', 'after the rollback the phone keeps everything and syncs -> ' + JSON.stringify(p3));
  await T(P, () => window.__t.go({ name: 'hol', key: 'newyear' })); await P.waitForTimeout(400);
  ok(/New Year Pozole/.test(await T(P, () => document.getElementById('view').textContent)), '(2.7.1 can\'t read the taken-off list, so it shows the recipe under New Year\'s by its name: expected, nothing lost)');
  env.setBuild(8796, 'new'); env.setBuild(8797, 'new');
  await P.reload(); await TB.reload(); await P.waitForTimeout(1200); await TB.waitForTimeout(400);
  await run(P); await run(TB);
  await T(TB, () => window.__t.go({ name: 'hol', key: 'newyear' })); await TB.waitForTimeout(400);
  const nyTab = await T(TB, () => document.getElementById('view').textContent);
  await T(TB, () => window.__t.go({ name: 'hol', key: 'christmas' })); await TB.waitForTimeout(400);
  const xTab = await T(TB, () => document.getElementById('view').textContent);
  ok(!/New Year Pozole/.test(nyTab) && /New Year Pozole/.test(xTab), 'both updated to Batch 2: the tablet shows it under Christmas, not New Year\'s');
  ok(await st(P) === 'ok' && await st(TB) === 'ok', 'both still say Synced');

  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); env.close();
  console.log(fails ? '\n' + fails + ' failed' : '\nall passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
