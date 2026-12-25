// T-W2, made to happen every time (Batch 2 corrective patch, QA item 3). tests/tw2-soak.playwright.js finds the race by
// chance; this one builds its result on purpose: phone B makes the first cloud copy, then tablet A's first save (made
// on its own) lands over it, as a store whose create-only check isn't atomic can let happen. Then:
//   1. B's recipe must go up again (no Review question, no data loss), and B must not say Synced before it's there;
//   2. a recipe that really was in the cloud and went missing without a delete waits in Review, and the device says
//      "Not synced yet: ... only on this device until you answer in Review", not Synced; Keep it sends it.
// The same scenario runs on the live 2.7.1 build (616b986) for comparison: its result is printed as INFO, not checked.
//     python3 tools/build.py https://djvas1975.github.io/yumyumtumtum/ && node tests/tw2-lost.playwright.js [scratch folder]
const { chromium } = require('playwright');
const { setup, rec } = require('./lib/devices');
const { makeStore } = require('./lib/blobstore');
const env = setup({ sp: process.argv[2], prev: true });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

(async () => {
  const b = await chromium.launch();
  const errs = [];
  const T = (p, fn, a) => p.evaluate(fn, a);
  const run = p => T(p, () => window.__t.syncRun(true));
  const ids = p => T(p, () => window.__t.list().filter(r => !r.sample).map(r => r.id).sort().join(','));
  const st = p => T(p, () => window.__t.syncStatus());
  const cloudIds = () => { const la = env.latest(); return la ? la.recipes.map(r => r.id).filter(x => /^from/.test(x)).sort().join(',') : ''; };
  for (const build of ['new', 'prev']) {
    const port = build === 'new' ? 8805 : 8807;
    env.listen(port, build); env.listen(port + 1, build);
    const s1 = makeStore({ atomic: false }), s2 = makeStore({ atomic: false });
    const A = await env.device(b, port, 800, 1280, errs), B = await env.device(b, port + 1, 390, 844, errs);
    const code = 'YUM-LOST-' + (build === 'new' ? 'NNNN' : 'PPPP') + '-QQQQ-RRRR';
    for (const [D, id] of [[A, 'fromA'], [B, 'fromB']]) await T(D, a => { const t = window.__t; t.putRecipe(a.r); Object.assign(t.CLOUD, { on: true, key: a.c }); t.SY.neverSynced = true; }, { r: rec(id, id), c: code });
    // B makes the first copy; A makes its own first copy elsewhere; then A's copy lands over B's (B's save is lost)
    env.useStore(s1); await run(B);
    const bFirst = cloudIds();
    env.useStore(s2); await run(A);
    const path = Array.from(s2.files.keys()).find(k => /latest\.json$/.test(k));
    s1.files.set(path, s2.files.get(path));
    env.useStore(s1);
    const lostBefore = cloudIds();
    await run(B);
    const after = { b: await ids(B), cloud: cloudIds(), st: await st(B), rv: await T(B, () => Object.keys(window.__t.SY.rv)), log: await T(B, () => window.__t.SY.log.slice(-4).map(x => x.t)) };
    await run(A);
    const aIds = await ids(A), aSt = (await st(A)).k;
    if (build === 'new') {
      ok(bFirst === 'fromB' && lostBefore === 'fromA', 'set-up: B\'s first save is in the cloud, then A\'s first save lands over it (' + bFirst + ' -> ' + lostBefore + ')');
      ok(after.cloud === 'fromA,fromB' && after.b === 'fromA,fromB', 'B noticed its lost save and sent its recipe again: cloud ' + after.cloud + ', B has ' + after.b);
      ok(!after.rv.length, 'nothing went to Review (the recipe was never really in the cloud) -> ' + JSON.stringify(after.rv));
      ok(after.st.k === 'ok' && aIds === 'fromA,fromB' && aSt === 'ok', 'B says Synced only now that the cloud has its recipe; A gets it on its next sync');
      ok(after.log.some(t => /doesn't have this device's last save/.test(t)), 'the activity log says what happened');
      // 2. a recipe the cloud had, gone from it without a delete: asked about, and no Synced until answered
      const la = env.latest(); la.recipes = la.recipes.filter(r => r.id !== 'fromA');
      const p = Array.from(s1.files.keys()).find(k => /latest\.json$/.test(k)), f = s1.files.get(p);
      s1.files.set(p, Object.assign({}, f, { body: Buffer.from(JSON.stringify(la)), etag: f.etag + 'x' }));
      await run(B);
      const s2b = await st(B), rep = await T(B, () => window.__t.syncReport ? window.__t.syncReport() : '');
      const panel = await T(B, () => window.__t.cloudPanel());
      ok(s2b.k === 'ask' && s2b.onlyHere === 1 && /only on this device until you answer in Review/.test(panel) && !/Synced today/.test(panel.replace(/Everything else synced[^<]*/, '')), 'fromA went missing from the cloud with no delete: B asks in Review and doesn\'t say Synced -> ' + s2b.k + (rep ? ' / ' + rep : ''));
      ok(cloudIds() === 'fromB' && await ids(B) === 'fromA,fromB', 'nothing is thrown away while it waits (still here, not sent)');
      await T(B, () => window.__t.rvAnswer('only', 'fromA', true));
      await run(B);
      ok(cloudIds() === 'fromA,fromB' && (await st(B)).k === 'ok', 'Keep it: it goes back up, and only then Synced');
    } else {
      console.log('INFO 2.7.1, same scenario: cloud ' + after.cloud + ', B has ' + after.b + ', B status ' + after.st.k + ', Review ' + JSON.stringify(after.rv) + (after.st.k === 'ok' && after.cloud.indexOf('fromB') < 0 ? ' -> said Synced while the cloud lacked fromB (the T-W2 false success)' : ''));
    }
    await A.ctx.close(); await B.ctx.close();
  }
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); env.close();
  console.log(fails ? '\n' + fails + ' failed' : '\nall passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
