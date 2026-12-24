// Regression test for ChatGPT's QA of 0.5b v1.0 (commit df11fc6), browser part: the real app on a phone and a tablet
// through the real api/backup.js on the pretend Blob store (tests/lib/devices.js). ChatGPT's steps:
//   1. an edit-versus-delete conflict   2. Keep it   3. sync the kept recipe   4. delete that unchanged recipe again
//   5. sync   6. it must stay deleted on both devices, with no question (on df11fc6 it came back without one)
// Done once with the phone (which kept it) deleting it again, and once with the tablet (which made the first delete).
// Checks marked * failed on df11fc6.
//     python3 tools/build.py https://djvas1975.github.io/yumyumtumtum/ && node tests/qa-v11.playwright.js [scratch folder]
const { chromium } = require('playwright');
const { setup, rec } = require('./lib/devices');
const env = setup({ sp: process.argv[2] });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

(async () => {
  const b = await chromium.launch();
  const errs = [];
  const T = (p, fn, a) => p.evaluate(fn, a);
  const run = p => T(p, () => window.__t.syncRun(true));
  const one = (p, id) => T(p, id => { const r = window.__t.Store.recipes.get(id); return r ? JSON.parse(JSON.stringify(r)) : null; }, id);
  const rvn = p => T(p, () => Object.keys(window.__t.SY.rv || {}).length);
  const asked = (p, id) => T(p, id => !!(window.__t.SY.rv && window.__t.SY.rv['del:there:' + id]), id);
  const st = p => T(p, () => window.__t.syncStatus().k);
  const inCloud = id => !!(env.latest() && env.latest().recipes.some(r => r.id === id));
  const restart = async p => { await p.reload(); await p.waitForTimeout(4500); };
  const ids = ['qa', 'qb', 'qc', 'qd', 'qe', 'qf', 'qg', 'qh', 'qi', 'qj', 'qk', 'ql'];
  env.listen(8891, 'new'); env.listen(8892, 'new'); env.server = 'new';
  const KEY = 'YUM-QV11-AAAA-BBBB-CCCC';
  const P = await env.device(b, 8891, 390, 844, errs);
  await T(P, a => { a.rs.forEach(r => window.__t.putRecipe(r)); Object.assign(window.__t.CLOUD, { on: true, key: a.k }); }, { rs: ids.map(id => rec(id, 'Recipe ' + id.toUpperCase())), k: KEY });
  await run(P);
  const Tb = await env.device(b, 8892, 800, 1280, errs);
  await T(Tb, k => { Object.assign(window.__t.CLOUD, { on: true, key: k }); window.__t.SY.neverSynced = true; }, KEY);
  await run(Tb); await run(P);
  ok((await T(Tb, () => window.__t.list().filter(r => !r.sample).length)) === 12, 'setup: both devices have the same 12 recipes');

  // steps 1-3: the conflict, Keep it, and the kept recipe synced to both
  const conflictKept = async id => {
    await T(P, id => { const t = window.__t; t.putRecipe(Object.assign({}, t.Store.recipes.get(id), { notes: 'Changed on the phone first' })); }, id);
    await T(Tb, id => window.__t.delRecipe(id), id); await run(Tb);
    await run(P);
    const q = await asked(P, id);
    await T(P, async id => { await window.__t.rvAnswer('delthere', id, true); }, id);
    await run(P); await run(Tb); await run(P);
    return q && !!(await one(P, id)) && !!(await one(Tb, id)) && inCloud(id) && !(await rvn(P)) && !(await rvn(Tb));
  };

  // ================= A. the phone (which kept it) deletes it again =================
  ok(await conflictKept('qa'), 'A setup: conflict asked about, Keep it, the kept recipe is back on both devices, nothing to answer');
  await T(P, () => window.__t.delRecipe('qa'));
  await run(P);
  ok(!(await one(P, 'qa')) && !inCloud('qa'), 'A*: deleted again on the phone: it stays deleted on the phone and in the cloud (the old Keep doesn\'t bring it back)');
  await run(Tb);
  ok(!(await one(Tb, 'qa')) && !(await rvn(Tb)), 'A*: the tablet syncs: gone there too, nothing to answer');
  await run(P); await run(Tb);
  await restart(P); await restart(Tb); await run(P); await run(Tb);
  ok(!(await one(P, 'qa')) && !(await one(Tb, 'qa')) && !inCloud('qa') && !(await rvn(P)) && !(await rvn(Tb)) && (await st(P)) === 'ok' && (await st(Tb)) === 'ok', 'A*: more syncs and a restart of both: still gone everywhere, no questions, both Synced');

  // ================= B. the tablet (which made the first delete) deletes it again =================
  ok(await conflictKept('qb'), 'B setup: a second conflict, kept, back on both');
  await T(Tb, () => window.__t.delRecipe('qb'));
  await run(Tb);
  ok(!(await one(Tb, 'qb')) && !inCloud('qb'), 'B*: deleted again on the tablet: it stays deleted on the tablet and in the cloud');
  await run(P);
  ok(!(await one(P, 'qb')) && !(await rvn(P)), 'B*: the phone that kept it syncs: gone there too, nothing to answer');
  await restart(P); await run(P); await run(Tb);
  ok(!(await one(P, 'qb')) && !(await one(Tb, 'qb')) && !inCloud('qb') && (await st(P)) === 'ok' && (await st(Tb)) === 'ok', 'B*: after a restart and more syncs: still gone, both Synced');

  // ================= control: the other 10 recipes are untouched =================
  const left = await T(P, () => window.__t.list().filter(r => !r.sample).map(r => r.id).sort().join(','));
  ok(left === 'qc,qd,qe,qf,qg,qh,qi,qj,qk,ql' && (await T(Tb, () => window.__t.list().filter(r => !r.sample).map(r => r.id).sort().join(','))) === left, 'control: the other 10 recipes are on both devices, untouched');

  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); env.close();
  console.log(fails ? fails + ' FAILED' : 'All v1.1 browser checks passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
