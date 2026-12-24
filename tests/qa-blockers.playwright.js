// Regression tests for the release blockers ChatGPT's QA found in 0.5b v0.8 (commit a6eeff8), browser part: the real
// app on two devices through the real api/backup.js on the pretend Blob store (tests/lib/devices.js).
//   blocker 2: edit versus delete with the app's own delete (both directions, and a phone clock 2 h fast)
//   blocker 3: 2 of 5 recipes deleted on the other device are held, not applied
//   blocker 4: never "Synced" while a photo is coming down, missing from the cloud, or sent but not checked
//   blocker 5: restoring keeps a photo reference that couldn't be fetched (sync brings it later) and keeps a recipe's
//              open review items and Made it history
// Each check failed on a6eeff8 and passes with the corrective patch.
//     python3 tools/build.py https://djvas1975.github.io/yumyumtumtum/ && node tests/qa-blockers.playwright.js [scratch folder]
const { chromium } = require('playwright');
const { setup, rec } = require('./lib/devices');
const { makeStore } = require('./lib/blobstore');
const env = setup({ sp: process.argv[2] });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

(async () => {
  const b = await chromium.launch();
  const errs = [];
  const T = (p, fn, a) => p.evaluate(fn, a);
  const run = p => T(p, () => window.__t.syncRun(true));
  const st = p => T(p, () => window.__t.syncStatus().k);
  const has = (p, id) => T(p, id => !!window.__t.Store.recipes.get(id), id);
  const one = (p, id) => T(p, id => JSON.parse(JSON.stringify(window.__t.Store.recipes.get(id) || null)), id);
  const edit = (p, id, ch) => T(p, a => { const t = window.__t; t.putRecipe(Object.assign({}, t.Store.recipes.get(a.id), a.ch)); }, { id, ch });
  let port = 8840, code = 0;
  // two devices on a fresh store and code, with five recipes synced on both
  const pair = async (opts) => {
    env.useStore(makeStore()); env.server = 'new';
    const key = 'YUM-QABL-' + String(++code).padStart(4, '0') + '-QABL-QABL';
    const P1 = ++port, P2 = ++port; env.listen(P1, 'new'); env.listen(P2, 'new');
    const P = await env.device(b, P1, 390, 844, errs, opts && opts.phone);
    const Tb = await env.device(b, P2, 800, 1280, errs);
    await T(P, a => { a.rs.forEach(r => window.__t.putRecipe(r)); Object.assign(window.__t.CLOUD, { on: true, key: a.k }); }, { rs: ['a', 'b', 'c', 'd', 'e'].map(x => rec('q' + x, 'Recipe ' + x.toUpperCase())), k: key });
    await run(P);
    await T(Tb, k => { Object.assign(window.__t.CLOUD, { on: true, key: k }); window.__t.SY.neverSynced = true; }, key);
    await run(Tb); await run(P);
    return { P, Tb, key };
  };

  // ================= blocker 2: edit versus delete, the app's own delete =================
  for (const [name, phoneOpts] of [['same clocks', null], ['phone clock 2 h fast', { fast: true }]]) {
    const { P, Tb } = await pair();
    if (phoneOpts && phoneOpts.fast) { await P.clock.install({ time: new Date(Date.now() + 2 * 3600e3) }); await P.reload(); await P.waitForTimeout(4500); }
    // A: the tablet edits (not sent), then the phone deletes the recipe and syncs; then the tablet syncs
    await edit(Tb, 'qa', { notes: 'Tablet edit, not sent yet' });
    await P.waitForTimeout(300);
    await T(P, () => window.__t.delRecipe('qa')); await run(P);
    await run(Tb);
    const kept = await one(Tb, 'qa');
    ok(kept && kept.notes === 'Tablet edit, not sent yet' && await T(Tb, () => Object.keys(window.__t.SY.rv).some(k => /qa$/.test(k))), '2A (' + name + '): deleted on the phone after the tablet\'s unsent edit: the tablet keeps the edit and asks');
    // B: the tablet edits and syncs; the phone, not having pulled, deletes its older copy; the phone's sync brings it back
    await edit(Tb, 'qb', { notes: 'Tablet edit, synced' }); await run(Tb);
    await T(P, () => { const t = window.__t; t.SY.base.etag = ''; }); // so its next pull really downloads
    await T(P, () => window.__t.delRecipe('qb'));
    await run(P); await run(Tb);
    const back = [await one(P, 'qb'), await one(Tb, 'qb')];
    ok(back[0] && back[0].notes === 'Tablet edit, synced' && back[1] && back[1].notes === 'Tablet edit, synced', '2B (' + name + '): the phone deleted an older copy than the cloud\'s: the tablet\'s edit comes back on the phone and stays on the tablet');
    await P.ctx.close(); await Tb.ctx.close();
  }

  // ================= blocker 3: 2 of 5 deleted on the other device =================
  {
    const { P, Tb } = await pair();
    await T(Tb, () => { window.__t.delRecipe('qa'); window.__t.delRecipe('qb'); }); await run(Tb);
    await run(P);
    ok(await has(P, 'qa') && await has(P, 'qb') && await T(P, () => !!window.__t.SY.rv.mass), '3: 2 of 5 recipes (40%) deleted on the tablet at once are held on the phone and asked about');
    await P.ctx.close(); await Tb.ctx.close();
  }

  // ================= blocker 4: photo status =================
  {
    const { P, Tb } = await pair();
    await T(P, async b64 => { const t = window.__t; const blob = await (await fetch('data:image/png;base64,' + b64)).blob(); await t.IDB.put('photos', blob, 'p-qa'); t.putRecipe(Object.assign({}, t.Store.recipes.get('qa'), { photoKey: 'p-qa' })); }, PNG);
    await run(P);
    // the photo can't come down to the tablet yet (the download fails)
    env.hook = async (q, rq, route) => { if (q.op === 'photo' && rq.method() === 'GET') { await route.abort('connectionreset'); return 'handled'; } };
    await run(Tb);
    const s1 = await st(Tb);
    ok(s1 !== 'ok' && await T(Tb, () => { const r = window.__t.Store.recipes.get('qa'); return !!(r.photoRef && !r.photoKey); }), '4a: a photo still coming down: not "Synced" (' + s1 + ')');
    env.hook = null; await run(Tb);
    ok(await st(Tb) === 'ok', '4a: once it\'s down: Synced');
    // a photo the other device never managed to send: missing from the cloud
    await T(P, async b64 => { const t = window.__t; const blob = await (await fetch('data:image/png;base64,' + b64)).blob(); await t.IDB.put('photos', blob, 'p-qb'); t.putRecipe(Object.assign({}, t.Store.recipes.get('qb'), { photoKey: 'p-qb' })); }, PNG);
    env.hook = async (q, rq, route) => { if (q.op === 'photo' && rq.method() === 'POST') { await route.abort('connectionreset'); return 'handled'; } };
    await run(P); env.hook = null;
    ok(await st(P) !== 'ok', '4b: the phone whose photo didn\'t go up isn\'t "Synced"');
    await run(Tb);
    const s2 = await st(Tb);
    ok(s2 !== 'ok', '4b: the tablet, whose recipe points at a photo that isn\'t in the cloud, isn\'t "Synced" (' + s2 + ')');
    await run(P); await run(Tb);
    ok(await st(P) === 'ok' && await st(Tb) === 'ok', '4b: after the phone sends it, both Synced');
    // a photo sent through an older server (API-only rollback): sent, not checked
    env.server = 'old';
    await T(P, async b64 => { const t = window.__t; const blob = await (await fetch('data:image/png;base64,' + b64)).blob(); await t.IDB.put('photos', blob, 'p-qc'); t.putRecipe(Object.assign({}, t.Store.recipes.get('qc'), { photoKey: 'p-qc' })); }, PNG);
    await run(P);
    const s3 = await st(P);
    ok(s3 !== 'ok', '4c: a photo sent through a server that can\'t confirm it isn\'t counted as synced (' + s3 + ')');
    env.server = 'new'; await run(P);
    ok(await st(P) === 'ok', '4c: checked once the new server is back: Synced');
    await P.ctx.close(); await Tb.ctx.close();
  }

  // ================= blocker 5: restoring a backup =================
  {
    const { P } = await pair();
    // a backup with a recipe that's gone here, carrying an open review item and a Made it history, and a cloud photo
    const bk = {
      app: 'yumyumtumtum', version: 1, exportedAt: new Date().toISOString(), settings: {}, collections: [],
      recipes: [Object.assign(rec('qz', 'From the backup'), { photoRef: 'p-qz', madeCount: 3, notes: 'kept notes',
        _y: { v: '1798000000000.0000.dold', fs: {}, alt: { notes: { v: 'the other notes', s: '1798000000000.0001.dold', n: 1, at: 1798000000000 } }, made: { base: 1, ev: { m1: { at: new Date(Date.now() - 864e5).toISOString(), dev: 'dold' }, m2: { at: new Date(Date.now() - 432e5).toISOString(), dev: 'dold' } }, gone: {} } } })]
    };
    const n = await T(P, async o => window.__t.restoreData(o, async () => { throw new Error('offline'); }, 'add'), bk);
    const r = await one(P, 'qz');
    ok(r && r.photoRef === 'p-qz' && !r.photoKey, '5a: a photo that couldn\'t be fetched keeps its reference (not dropped)');
    ok(n && n.photosLater === 1, '5a: and the restore reports it (' + JSON.stringify(n) + ')');
    ok(r && r._y && r._y.alt && r._y.alt.notes && r._y.alt.notes.v === 'the other notes', '5b: the restored recipe keeps its open review item');
    ok(r && r.madeCount === 3 && r._y && r._y.made && Object.keys(r._y.made.ev).length === 2, '5b: and its Made it history (3: a baseline of 1 plus 2 completions)');
    // the photo is in the cloud: sync brings it down
    await T(P, async b64 => { const blob = await (await fetch('data:image/png;base64,' + b64)).blob(); const k = window.__t.CLOUD.key; await fetch('https://yumyumtumtum.vercel.app/api/backup?op=photo&id=p-qz&sv=3', { method: 'POST', headers: { 'x-backup-key': k, 'x-photo-type': 'image/png', 'content-type': 'application/octet-stream' }, body: blob }); }, PNG);
    await run(P);
    const r2 = await one(P, 'qz');
    ok(r2 && r2.photoKey === 'p-qz' && !r2.photoRef && await st(P) === 'ok', '5c: the next sync fetches the photo, then Synced');
    // replacing a recipe here keeps the open review items and completions on both sides
    await T(P, () => { const t = window.__t, x = t.Store.recipes.get('qa'); t.putRecipe(t.YSync.madeAdd(x, 'mhere', t.SY.dev)); });
    const bk2 = { app: 'yumyumtumtum', version: 1, settings: {}, collections: [], recipes: [Object.assign(rec('qa', 'Replaced from backup'), { madeCount: 1, _y: { made: { base: 0, ev: { mb: { at: new Date(Date.now() - 9e6).toISOString(), dev: 'dold' } }, gone: {} }, alt: { title: { v: 'Old title', s: '1798000000000.0002.dold', n: 1, at: 1 } } } })] };
    await T(P, async o => window.__t.restoreData(o, null, 'replace'), bk2);
    const r3 = await one(P, 'qa');
    ok(r3 && r3.title === 'Replaced from backup' && r3.madeCount === 2 && r3._y.alt && r3._y.alt.title, '5d: "Replace everything" keeps every completion (here and in the backup: 2) and the backup\'s open review item');
    await P.ctx.close();
  }

  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); env.close();
  console.log(fails ? fails + ' FAILED' : 'All QA blocker browser checks passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
