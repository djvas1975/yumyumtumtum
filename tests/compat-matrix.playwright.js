// Compatibility matrix (spec v0.4 5.4, T-R2): app {2.6, 0.5b} x server {2.6, 0.5b} x cloud copy {written by 2.6
// ("legacy"), written by 0.5b ("migrated", with the move marker)}. Each of the 8 cases starts from a fresh pretend
// store and a fresh device and checks the expected result. The 2.6 app is the real build from commit 7780dc9, the 2.6
// server is tests/fixtures/backup-2.6.js.
// Not in the quick list (Playwright's Chromium, about a minute):
//     python3 tools/build.py https://djvas1975.github.io/yumyumtumtum/ && node tests/compat-matrix.playwright.js [scratch folder]
const { chromium } = require('playwright');
const { setup, rec } = require('./lib/devices');
const { makeStore, call } = require('./lib/blobstore');
const env = setup({ sp: process.argv[2], old: true });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const KEY = 'YUM-MTRX-MTRX-MTRX-MTRX';

// a cloud copy written by 2.6 (no sync details) or by 0.5b (syncv 3, write ids, the move marker), straight into the store
async function seed(kind) {
  const store = makeStore(); env.useStore(store);
  const api = env.api('new');
  const body = { app: 'yumyumtumtum', version: 2, exportedAt: new Date().toISOString(), settings: { name: 'Dave' }, collections: [], recipes: [Object.assign(rec('c1', 'In the cloud'), { updatedAt: new Date(Date.now() - 6e4).toISOString() })], sync: { gone: {}, keyT: {} } };
  if (kind === 'migrated') {
    Object.assign(body, { syncv: 3, wid: 'wseed', prev: '', chain: ['wseed'], by: { dev: 'seed', ver: '2.7' } });
    await call(api, { method: 'POST', query: { op: 'save', if: 'none', sv: '3' }, headers: { 'x-backup-key': KEY }, body });
  } else {
    await call(api, { method: 'POST', query: { op: 'save', if: 'none' }, headers: { 'x-backup-key': KEY }, body });
  }
  return store;
}
(async () => {
  const b = await chromium.launch();
  const errs = [];
  let port = 8800;
  const results = [];
  for (const app of ['old', 'new']) for (const server of ['old', 'new']) for (const cloud of ['legacy', 'migrated']) {
    const store = await seed(cloud);
    env.server = server; port++;
    env.listen(port, app);
    const D = await env.device(b, port, 390, 844, errs);
    await D.evaluate(a => { const t = window.__t; t.putRecipe(a.r); Object.assign(t.CLOUD, { on: true, key: a.k }); if (t.SY) { t.SY.neverSynced = false; t.SY.known = []; } }, { r: rec('d1', 'On the device'), k: KEY });
    const before = store.etag(env.latestPath());
    const r1 = await D.evaluate(() => (window.__t.syncRun || window.__t.cloudBackup)(true));
    const after = store.etag(env.latestPath());
    const L = env.latest();
    const local = await D.evaluate(() => window.__t.list().filter(r => !r.sample).map(r => r.id).sort().join(','));
    const st = await D.evaluate(() => window.__t.syncStatus ? window.__t.syncStatus().k : (window.__t.CLOUD.err ? 'err:' + window.__t.CLOUD.err : 'ok'));
    const name = 'app ' + (app === 'old' ? '2.6' : '0.5b') + ' + server ' + (server === 'old' ? '2.6' : '0.5b') + ' + ' + cloud + ' cloud';
    let pass, want;
    if (app === 'old' && server === 'old') { want = 'syncs as today (the 2.6 server knows nothing of the move)'; pass = r1 && after !== before && L.recipes.some(r => r.id === 'd1') && local === 'c1,d1'; }
    else if (app === 'old' && cloud === 'legacy') { want = 'syncs as today (nobody moved yet)'; pass = r1 && after !== before && L.recipes.some(r => r.id === 'd1') && local === 'c1,d1'; }
    else if (app === 'old') { want = 'refused: "needs to update", nothing written, its own recipe kept'; pass = !r1 && after === before && /needs to update/.test(st) && local === 'd1'; }
    else if (cloud === 'legacy' && server === 'old') { want = 'holds (an older server can\'t say whether the person moved): takes the cloud\'s recipes, writes nothing'; pass = st === 'hold' && after === before && local === 'c1,d1'; }
    else if (cloud === 'legacy') { want = 'holds until "All my devices are updated", then writes the new format'; pass = st === 'hold' && after === before && local === 'c1,d1';
      if (pass) { await D.evaluate(async k => { const r = await fetch('https://yumyumtumtum.vercel.app/api/backup?op=migrate&dev=x&ver=2.7&sv=3', { method: 'POST', headers: { 'x-backup-key': k, 'content-type': 'application/json' }, body: '{}' }); const j = await r.json(); if (j.ok) window.__t.SY.migrated = true; return window.__t.syncRun(true); }, KEY); pass = env.latest().syncv === 3 && env.latest().recipes.some(r => r.id === 'd1'); } }
    else if (server === 'old') { want = 'syncs on the older server (no gating there; photos would show "sent, not checked")'; pass = after !== before && env.latest().syncv === 3 && env.latest().recipes.some(r => r.id === 'd1') && local === 'c1,d1'; }
    else { want = 'syncs normally'; pass = after !== before && L.syncv === 3 && L.recipes.some(r => r.id === 'd1') && local === 'c1,d1' && st === 'ok'; }
    ok(pass, name + ': ' + want + ' -> status ' + st + ', on the device ' + local + ', cloud ' + (after === before ? 'unchanged' : 'written'));
    results.push([name, want, pass]);
    await D.ctx.close();
  }
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); env.close();
  console.log(fails ? fails + ' FAILED' : 'All 8 combinations behave as expected');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
