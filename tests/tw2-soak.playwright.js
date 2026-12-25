// T-W2 soak (Batch 2 QA item 3): two devices create the first cloud copy at the same moment on a pretend store whose
// conditional writes aren't atomic (tests/lib/blobstore.js atomic:false), many times, on this build and on the live
// 2.7.1 build. After each sync round both devices are checked: does any device say "Synced" while the cloud copy or a
// device is missing a recipe (a false success)? Does every run end with both recipes everywhere (no data loss), and
// after how many rounds?
//     node tests/tw2-soak.playwright.js [scratch folder] [runs per build, default 30] [builds, default new,prev]
const { chromium } = require('playwright');
const { setup, rec } = require('./lib/devices');
const { makeStore } = require('./lib/blobstore');
const env = setup({ sp: process.argv[2], prev: true });
const RUNS = +(process.argv[3] || 30), BUILDS = (process.argv[4] || 'new,prev').split(',');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

(async () => {
  const b = await chromium.launch();
  const errs = [];
  const T = (p, fn, a) => p.evaluate(fn, a);
  const run = p => p.evaluate(() => window.__t.syncRun(true));
  const ids = p => p.evaluate(() => window.__t.list().filter(r => !r.sample).map(r => r.id).sort().join(','));
  const st = p => p.evaluate(() => window.__t.syncStatus().k);
  const cloudIds = () => { const la = env.latest(); return la ? la.recipes.map(r => r.id).filter(x => /^from/.test(x)).sort().join(',') : ''; };
  const ALL = 'fromA,fromB';
  const summary = {};
  for (const build of BUILDS) {
    env.listen(8800 + (build === 'new' ? 0 : 2), build); env.listen(8801 + (build === 'new' ? 0 : 2), build);
    const S = summary[build] = { runs: 0, at3: 0, rounds: {}, falseOk: 0, lost: 0, noticed: 0, details: [] };
    for (let n = 0; n < RUNS; n++) {
      env.useStore(makeStore({ atomic: false }));
      const A = await env.device(b, 8800 + (build === 'new' ? 0 : 2), 390, 844, errs);
      const B = await env.device(b, 8801 + (build === 'new' ? 0 : 2), 390, 844, errs);
      const code = 'YUM-SOAK-' + String(n).padStart(4, '0') + '-QQQQ-RRRR';
      for (const [D, id] of [[A, 'fromA'], [B, 'fromB']]) await T(D, a => { const t = window.__t; t.putRecipe(a.r); Object.assign(t.CLOUD, { on: true, key: a.c }); t.SY.neverSynced = true; }, { r: rec(id, id), c: code });
      await Promise.all([run(A), run(B)]);
      let round = 0, done = false, falseOk = false;
      const check = async () => {
        const a = await ids(A), bb = await ids(B), c = cloudIds(), sa = await st(A), sb = await st(B);
        const full = a === ALL && bb === ALL && c === ALL;
        // a false success: a device says Synced while the cloud copy lacks its own recipe. (A device that says Synced
        // before it has pulled the other device's newer save is right: "Synced" means this device's changes are in the
        // cloud; the other's arrive on its next sync.)
        if ((sa === 'ok' && c.split(',').indexOf('fromA') < 0) || (sb === 'ok' && c.split(',').indexOf('fromB') < 0)) falseOk = { round, a, bb, c, sa, sb };
        if (!S.behind && ((sa === 'ok' && a !== ALL) || (sb === 'ok' && bb !== ALL))) S.behind = 0;
        if ((sa === 'ok' && a !== ALL) || (sb === 'ok' && bb !== ALL)) S.behindChecks = (S.behindChecks || 0) + 1;
        return full;
      };
      done = await check();
      while (!done && round < 12) { round++; await run(A); await run(B); done = await check(); }
      // what the activity logs say about the lost write
      const noticed = await T(A, () => window.__t.SY.log.some(x => /doesn't have this device's last save|same moment/.test(x.t))) || await T(B, () => window.__t.SY.log.some(x => /doesn't have this device's last save|same moment/.test(x.t)));
      S.runs++; if (done && round <= 3) S.at3++; S.rounds[done ? round : 'never'] = (S.rounds[done ? round : 'never'] || 0) + 1;
      if (falseOk) { S.falseOk++; S.details.push({ n, falseOk }); }
      if (!done) {
        S.lost++;
        const dump = p => T(p, () => { const t = window.__t; return { log: t.SY.log.slice(-14).map(x => x.t), rv: Object.keys(t.SY.rv || {}), known: t.SY.known, lastWid: t.SY.lastWid, baseWid: t.SY.base && t.SY.base.wid, counts: t.syncCounts() }; });
        const la = env.latest();
        S.details.push({ n, end: { a: await ids(A), b: await ids(B), cloud: cloudIds(), cloudWid: la && la.wid, chain: la && la.chain, sa: await st(A), sb: await st(B), A: await dump(A), B: await dump(B), ops: env.store.ops.slice(0, 40) } });
      }
      if (noticed) S.noticed++;
      // and after a further round both say Synced
      if (done) { await run(A); await run(B); const s2 = [await st(A), await st(B)]; if (s2.join() !== 'ok,ok') S.details.push({ n, statusAfter: s2 }); }
      await A.ctx.close(); await B.ctx.close();
    }
    console.log(build + ': ' + JSON.stringify({ runs: S.runs, convergedWithin3: S.at3, roundsNeeded: S.rounds, lostWriteNoticed: S.noticed, falseSuccess: S.falseOk, neverConverged: S.lost, syncedButNotYetPulled: S.behindChecks || 0 }));
    S.details.slice(0, 8).forEach(d => console.log('   ' + JSON.stringify(d, null, 1)));
    ok(S.lost === 0, build + ': every run ends with both recipes on both devices and in the cloud (no data loss)');
    ok(S.falseOk === 0, build + ': no device ever said Synced while the cloud copy was missing its own recipe (no false success)');
  }
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); env.close();
  console.log(fails ? '\n' + fails + ' failed' : '\nall passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
