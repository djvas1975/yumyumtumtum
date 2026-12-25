// Batch 3 with the live 2.8.1 build (commit 96613b6) on the same sync (Tier 1 check for the new synced fields): while
// the phone runs Batch 3 and the tablet still runs 2.8.1, both keep the Units and My kitchen settings (settings.units,
// settings.gear, settings.gearNo) and the duplicate answers (r.notDup, r.versionOf), and each other's edits; the Inbox
// stays on the phone; rolling the phone back to 2.8.1 keeps everything, and forward again uses it all. Real
// api/backup.js on the pretend Blob store (tests/lib/devices.js). Not in the quick list:
//     python3 tools/build.py https://djvas1975.github.io/yumyumtumtum/ && node tests/batch3-compat.playwright.js [scratch folder]
const { chromium } = require('playwright');
const { setup, rec } = require('./lib/devices');
const env = setup({ sp: process.argv[2], rel: true });
let fails = 0, n = 0; const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

(async () => {
  env.listen(8798, 'new'); env.listen(8799, 'rel');
  const b = await chromium.launch();
  const errs = [];
  const T = (p, fn, a) => p.evaluate(fn, a);
  const run = p => p.evaluate(() => window.__t.syncRun(true));
  const st = p => T(p, () => window.__t.syncStatus().k);
  const code = 'YUM-NNNN-PPPP-QQQQ-RRRR';
  const on = (p, recs) => T(p, a => { const t = window.__t; (a.recs || []).forEach(r => t.putRecipe(r)); Object.assign(t.CLOUD, { on: true, key: a.code }); t.SY.neverSynced = true; }, { recs, code });
  const S = p => T(p, () => { const s = window.__t.Store.settings; return { units: s.units || null, gear: s.gear || null, gearNo: s.gearNo || null, name: s.name || '' }; });
  const R = (p, id) => T(p, i => { const r = window.__t.Store.recipes.get(i); return r ? { title: r.title, notDup: r.notDup || null, versionOf: r.versionOf || null, rating: r.rating || 0, notes: r.notes || '', made: r.madeCount || 0, review: !!(r._y && r._y.alt && Object.keys(r._y.alt).length) } : null; }, id);

  const P = await env.device(b, 8798, 390, 844, errs);    // the phone: Batch 3
  const TB = await env.device(b, 8799, 800, 1280, errs);  // the tablet: still 2.8.1
  ok(await T(P, () => !!window.__t.b3) && await T(TB, () => window.__t.b3 === null), 'phone runs Batch 3, tablet runs 2.8.1');
  await on(P, [rec('carn', 'Instant Pot Carnitas'), rec('pozole', 'Pozole Rojo')]);
  await run(P);
  await on(TB, [rec('chili', 'Beef Chili')]);
  await run(TB); await run(P); await run(TB);
  ok(await T(TB, () => window.__t.list().filter(r => !r.sample).map(r => r.id).sort().join()) === 'carn,chili,pozole', 'both devices have all 3 recipes');

  // Batch 3 on the phone: Units Metric, My kitchen, a duplicate answer, a cooking-mode note and Made it
  await T(P, () => { const t = window.__t; t.putSettings({ units: 'metric' }); t.putSettings({ gear: ['air', 'scale'] }); t.putSettings({ gearNo: ['slow'] }); });
  await T(P, () => { const t = window.__t; t.putRecipe(Object.assign({}, { id: 'carn2', title: 'Crispy Instant Pot Carnitas', ingredients: ['3 lb pork'], steps: ['Cook.'], createdAt: new Date().toISOString(), notDup: ['carn'], versionOf: 'carn' })); });
  await T(P, () => { const t = window.__t; const r = t.Store.recipes.get('carn'); t.putRecipe(Object.assign({}, r, { notes: 'Dec 24: Used less orange.' })); });
  await T(P, () => window.__t.markMade('carn')); await P.waitForTimeout(300);
  await T(P, async () => { const x = { id: 'ibkeep', at: Date.now(), kind: 'link', url: 'https://example.com/x/', title: 'X', text: '', n: 0, state: 'needs', msg: '', tries: 0 }; window.__ib().unshift(x); await window.__t.IDB.put('meta', JSON.parse(JSON.stringify(window.__ib())), 'inbox'); });
  await run(P); await run(TB);
  const s1 = await S(TB), c2 = await R(TB, 'carn2'), c1 = await R(TB, 'carn');
  ok(s1.units === 'metric' && JSON.stringify(s1.gear) === '["air","scale"]' && JSON.stringify(s1.gearNo) === '["slow"]', 'the 2.8.1 tablet receives and keeps the Units and My kitchen settings it can\'t show -> ' + JSON.stringify(s1));
  ok(c2 && JSON.stringify(c2.notDup) === '["carn"]' && c2.versionOf === 'carn', 'and the duplicate answers on the new recipe -> ' + JSON.stringify(c2));
  ok(c1 && /Used less orange/.test(c1.notes) && c1.made === 1, 'and the note and Made it from cooking mode');
  ok(await T(TB, () => !('inbox' in window.__t.Store.settings)), 'the Inbox stays on the phone (nothing synced)');
  // the 2.8.1 tablet edits the same recipe and its own settings; the phone changes nothing else
  await T(TB, () => { const t = window.__t; const r = t.Store.recipes.get('carn2'); t.putRecipe(Object.assign({}, r, { title: 'Crispy IP Carnitas (Mom\'s)', rating: 5 })); t.putSettings({ name: 'Dave T' }); });
  await run(TB); await run(P); await run(TB);
  const p2 = await R(P, 'carn2'), t2 = await R(TB, 'carn2'), ps = await S(P);
  ok(p2.title === 'Crispy IP Carnitas (Mom\'s)' && p2.rating === 5 && JSON.stringify(p2.notDup) === '["carn"]' && p2.versionOf === 'carn' && !p2.review, 'the phone gets the tablet\'s rename and rating, keeps the duplicate answers, nothing to review');
  ok(JSON.stringify(p2) === JSON.stringify(t2), 'both devices end with the same recipe');
  ok(ps.units === 'metric' && JSON.stringify(ps.gear) === '["air","scale"]' && ps.name === 'Dave T', 'settings changed on each side both stay');
  // both at once: phone changes units, tablet changes the recipe's notes
  await T(P, () => window.__t.putSettings({ units: 'us' }));
  await T(TB, () => { const t = window.__t; const r = t.Store.recipes.get('carn'); t.putRecipe(Object.assign({}, r, { notes: r.notes + '\nDouble it for parties.' })); });
  await run(P); await run(TB); await run(P); await run(TB);
  ok((await S(TB)).units === 'us' && /Double it/.test((await R(P, 'carn')).notes), 'changes on both at once: both kept on both');
  ok(await st(P) === 'ok' && await st(TB) === 'ok', 'both say Synced');

  // roll the phone back to 2.8.1 (same storage), then forward again
  env.setBuild(8798, 'rel'); await P.reload(); await P.waitForTimeout(1200);
  ok(await T(P, () => window.__t.b3 === null), 'the phone now runs 2.8.1 (rollback)');
  await run(P); await run(TB);
  const rb = await S(P), rbr = await R(P, 'carn2');
  ok(rb.units === 'us' && JSON.stringify(rb.gear) === '["air","scale"]' && rbr.versionOf === 'carn' && JSON.stringify(rbr.notDup) === '["carn"]' && await st(P) === 'ok', 'after the rollback the phone keeps everything and says Synced');
  env.setBuild(8798, 'new'); env.setBuild(8799, 'new');
  await P.reload(); await TB.reload(); await P.waitForTimeout(1200); await TB.waitForTimeout(600);
  await run(P); await run(TB);
  ok(await T(P, () => window.__ib().some(x => x.id === 'ibkeep')), 'forward again: the phone\'s Inbox item is still there');
  ok(await T(TB, () => window.__ib().length === 0), 'and the tablet\'s Inbox is its own (empty)');
  await T(TB, () => { window.__t.go({ name: 'kitchen' }); }); await TB.waitForTimeout(400);
  ok(await T(TB, () => document.querySelector('input[data-gearck="air"]').checked && document.querySelector('input[data-gearck="scale"]').checked), 'both on Batch 3: the tablet\'s My kitchen shows what the phone ticked');
  ok(await st(P) === 'ok' && await st(TB) === 'ok', 'both still say Synced');
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); env.close();
  console.log(fails ? '\n' + fails + ' failed' : '\n' + n + ' passed, 0 failed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
