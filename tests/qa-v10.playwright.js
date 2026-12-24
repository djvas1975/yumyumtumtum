// Regression tests for ChatGPT's QA of 0.5b v0.9 (commit 2e0160c), browser part: the real app, the real 2.6 build as the
// device that deletes, and the real api/backup.js on the pretend Blob store (tests/lib/devices.js).
//   1. an open deletion conflict survives repeated syncs, a restart, the move, and a rollback to 2.6 and back, until
//      Dave answers; Keep it and Delete both stick, and the device that deleted gets the answer
//   2. confirmations (moving to the new sync, turning sync on, connecting with a code, Sync now) say "Synced" only
//      when the real status is Synced, and name what still waits
// Checks marked * failed on 2e0160c.
//     python3 tools/build.py https://djvas1975.github.io/yumyumtumtum/ && node tests/qa-v10.playwright.js [scratch folder]
const { chromium } = require('playwright');
const { setup, rec } = require('./lib/devices');
const env = setup({ sp: process.argv[2], old: true });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

(async () => {
  const b = await chromium.launch();
  const errs = [];
  const T = (p, fn, a) => p.evaluate(fn, a);
  const run = p => T(p, () => window.__t.syncRun(true));
  const run26 = p => T(p, () => window.__t.cloudBackup(true));
  const swap = async (p, port, kind) => { env.builds[port] = kind; await p.reload(); await p.waitForTimeout(4500); };
  const one = (p, id) => T(p, id => { const r = window.__t.Store.recipes.get(id); return r ? JSON.parse(JSON.stringify(r)) : null; }, id);
  const asked = (p, id) => T(p, id => !!(window.__t.SY && window.__t.SY.rv && window.__t.SY.rv['del:there:' + id]), id);
  const st = p => T(p, () => window.__t.syncStatus().k);
  const press = (p, act) => T(p, a => { const x = document.createElement('button'); x.dataset.act = a; x.hidden = true; document.body.appendChild(x); x.click(); x.remove(); }, act);
  const watch = p => T(p, () => {
    window.__tw = []; const t = document.querySelector('#toast'); if (window.__two) window.__two.disconnect();
    window.__two = new MutationObserver(() => { const s = t.textContent.trim(); if (s && window.__tw[window.__tw.length - 1] !== s) window.__tw.push(s); });
    window.__two.observe(t, { childList: true, subtree: true, characterData: true });
  });
  const toasts = p => T(p, () => (window.__tw || []).slice());
  // which device a request came from (each device is its own port), so a failure can be aimed at one of them
  const from = rq => { const m = /localhost:(\d+)/.exec(rq.headers().referer || rq.headers().origin || ''); return m ? +m[1] : 0; };
  const block = { down: new Set(), up: new Set() };
  env.hook = async (q, rq, route) => {
    if (q.op === 'photo' && rq.method() === 'GET' && block.down.has(from(rq))) { await route.abort('connectionreset'); return 'handled'; }
    if (q.op === 'photo' && rq.method() === 'POST' && block.up.has(from(rq))) { await route.abort('connectionreset'); return 'handled'; }
  };
  const addPhoto = (p, id, key) => T(p, async a => { const t = window.__t; const blob = await (await fetch('data:image/png;base64,' + a.png)).blob(); await t.IDB.put('photos', blob, a.key); t.putRecipe(Object.assign({}, t.Store.recipes.get(a.id), { photoKey: a.key })); }, { png: PNG, id, key });
  const turnOn = async p => { await T(p, () => window.__t.go({ name: 'me' })); await p.waitForTimeout(300); await p.click('[data-act="cloudon"]'); await p.waitForTimeout(300); const code = await p.evaluate(() => document.querySelector('.codebox').textContent); await p.click('[data-act="cloudstart"]'); await p.waitForTimeout(3500); return code; };
  const join = async (p, code) => { await T(p, () => window.__t.go({ name: 'me' })); await p.waitForTimeout(300); await p.click('[data-act="cloudjoin"]'); await p.waitForTimeout(300); await p.fill('#cr-code', code); await p.click('[data-act="crjoin"]'); await p.waitForTimeout(4000); };
  const ids = ['qa', 'qb', 'qc', 'qd', 'qe', 'qf', 'qg', 'qh', 'qi', 'qj'];
  ['old', 'new', 'new', 'new'].forEach((k, i) => env.listen(8871 + i, k));
  env.server = 'new';

  // ================= setup: the tablet on 2.6 (10 recipes, one photo), the phone updates to 0.5b and connects =================
  const Tb = await env.device(b, 8871, 800, 1280, errs);
  await T(Tb, rs => rs.forEach(r => window.__t.putRecipe(r)), ids.map(id => rec(id, 'Recipe ' + id.toUpperCase())));
  await addPhoto(Tb, 'qc', 'p-qc');
  const code = await turnOn(Tb);
  ok(env.latest() && env.latest().recipes.length === 10 && !env.marker(), 'setup: the 2.6 tablet saved 10 recipes and a photo; nobody has moved yet');
  const P = await env.device(b, 8872, 390, 844, errs);
  block.down.add(8872); // the photo can't come down to the phone yet
  await join(P, code);
  ok((await T(P, () => window.__t.list().filter(r => !r.sample).length)) === 10 && (await st(P)) === 'hold', 'setup: the phone (0.5b) has the 10 recipes and waits for the other devices to update');

  // ================= 1. ChatGPT's case: changed here, then deleted on the 2.6 tablet =================
  await T(P, () => { const t = window.__t; ['qa', 'qb'].forEach(id => t.putRecipe(Object.assign({}, t.Store.recipes.get(id), { notes: 'Changed on the phone first' }))); });
  await P.waitForTimeout(1200);
  await T(Tb, () => { window.__t.delRecipe('qa'); window.__t.delRecipe('qb'); });
  await run26(Tb);
  const lat = env.latest();
  ok(!lat.recipes.some(r => r.id === 'qa' || r.id === 'qb') && lat.sync && lat.sync.gone && lat.sync.gone['r:qa'] && !(lat.sync.gonev && lat.sync.gonev['r:qa']), 'the 2.6 tablet deleted both after the phone changed them (a 2.6 delete: a time only)');
  await run(P);
  const k1 = [await one(P, 'qa'), await one(P, 'qb')];
  ok(k1.every(r => r && r.notes === 'Changed on the phone first') && await asked(P, 'qa') && await asked(P, 'qb'), '1: first sync: both edited recipes are kept and asked about');
  for (let i = 0; i < 3; i++) await run(P);
  ok((await one(P, 'qa')) && (await one(P, 'qb')) && await asked(P, 'qa') && await asked(P, 'qb'), '1*: 3 more syncs without an answer: both are still here and still asked about');
  await P.reload(); await P.waitForTimeout(4500); await run(P);
  ok((await one(P, 'qa')) && (await one(P, 'qb')) && await asked(P, 'qa') && await asked(P, 'qb'), '1*: after closing and reopening the app: still here, still asked about');

  // ================= 2a. moving to the new sync while a photo is still coming down =================
  await watch(P);
  await press(P, 'syncmigrate'); await P.waitForTimeout(400); await P.click('#dlg-yes'); await P.waitForTimeout(4500);
  const tm = (await toasts(P)).filter(t => /new sync/i.test(t));
  ok(env.marker() && tm.length && !tm.some(t => /\bSynced\b/.test(t)) && tm.some(t => /photo/.test(t) && /still coming down/.test(t)) && (await st(P)) !== 'ok', '2a*: "All my devices are updated" with a photo still coming down: the message says so, not "Synced" (' + JSON.stringify(tm) + ')');
  block.down.delete(8872); await run(P);
  // Batch 2 corrective patch (T-W2): the two recipes kept here over the other device's delete aren't in the cloud until
  // Dave answers, so the status is "only on this device until you answer in Review" (ask), not Synced
  ok((await st(P)) === 'ask' && (await T(P, () => window.__t.syncStatus().onlyHere)) === 2 && (await one(P, 'qc')).photoKey === 'p-qc', '2a: once the photo is down: nothing waits but the 2 kept recipes, so it says they\'re only here until answered (not Synced)');
  for (let i = 0; i < 2; i++) await run(P);
  ok((await one(P, 'qa')) && (await one(P, 'qb')) && await asked(P, 'qa') && await asked(P, 'qb') && !env.latest().recipes.some(r => r.id === 'qa'), '1*: after the move, over 2 more syncs: still kept here, still asked about, not sent back yet');

  // ================= 1. rollback to 2.6 (app and server together) and back =================
  env.server = 'old'; await swap(P, 8872, 'old');
  await run26(P);
  const on26 = await T(P, () => window.__t.list().filter(r => !r.sample).map(r => r.id).sort().join(','));
  ok(/qa/.test(on26) && /qb/.test(on26), '1*: rolled back to 2.6: the 2.6 app keeps both recipes (got: ' + on26 + ')');
  env.server = 'new'; await swap(P, 8872, 'new'); await run(P);
  ok((await one(P, 'qa')) && (await one(P, 'qb')) && await asked(P, 'qa') && await asked(P, 'qb'), '1*: updated again: both are here and both questions are still open');
  await run(P);
  ok((await one(P, 'qa')) && (await one(P, 'qb')) && await asked(P, 'qa') && await asked(P, 'qb'), '1*: and stay so on the next sync');

  // ================= 1. the answers: Keep it (qa) and Delete (qb) =================
  await T(P, async () => { await window.__t.rvAnswer('delthere', 'qa', true); await window.__t.rvAnswer('delthere', 'qb', false); });
  await run(P); await run(P);
  const c1 = env.latest();
  const qaC = c1.recipes.find(r => r.id === 'qa');
  ok(qaC && qaC.notes === 'Changed on the phone first' && !(c1.sync.gone || {})['r:qa'] && !(await asked(P, 'qa')), '1: Keep it: the phone\'s edit goes to the cloud, the delete is dropped, the question is gone');
  ok(!(await one(P, 'qb')) && !c1.recipes.some(r => r.id === 'qb') && (c1.sync.gone || {})['r:qb'] && !(await asked(P, 'qb')), '1: Delete: gone on the phone and in the cloud, the delete kept, the question is gone');
  await P.reload(); await P.waitForTimeout(4500); await run(P);
  ok((await one(P, 'qa')) && !(await one(P, 'qb')) && !(await T(P, () => Object.keys(window.__t.SY.rv).length)) && (await st(P)) === 'ok', '1: after a restart: Keep and Delete both stuck, nothing to review, Synced');
  // the tablet that deleted them updates to 0.5b: it takes the kept recipe back, without being asked, and qb stays gone
  await swap(Tb, 8871, 'new');
  await run(Tb); await run(Tb);
  const tq = [await one(Tb, 'qa'), await one(Tb, 'qb')];
  ok(tq[0] && tq[0].notes === 'Changed on the phone first' && !tq[1] && !(await T(Tb, () => Object.keys(window.__t.SY.rv).length)), '1*: the tablet that deleted them (now 0.5b) gets "Keep it": the kept recipe comes back, nothing to answer, the deleted one stays gone');
  await run(P);
  ok((await one(P, 'qa')) && (await st(P)) === 'ok', '1: and the phone still has it after the tablet\'s sync');

  // ================= 2b. turning sync on while a photo can't go up =================
  const Q = await env.device(b, 8873, 390, 844, errs);
  await T(Q, r => window.__t.putRecipe(r), rec('zz', 'Recipe ZZ'));
  await addPhoto(Q, 'zz', 'p-zz');
  block.up.add(8873);
  await watch(Q);
  await turnOn(Q);
  const tq2 = (await toasts(Q)).filter(t => /Sync is on/.test(t));
  ok(tq2.length && !tq2.some(t => /\bSynced\b|saved in the cloud/.test(t)) && tq2.some(t => /photo/.test(t)) && (await st(Q)) !== 'ok', '2b*: turning sync on while a photo can\'t go up: not "saved in the cloud", the photo is named (' + JSON.stringify(tq2) + ')');
  block.up.delete(8873); await run(Q);
  ok((await st(Q)) === 'ok', '2b: once the photo goes up: Synced');

  // ================= 2c. connecting a new device while a photo can't come down =================
  const Z = await env.device(b, 8874, 800, 1280, errs);
  block.down.add(8874);
  await watch(Z);
  await join(Z, code);
  const tz = (await toasts(Z)).filter(t => /Connected/.test(t));
  ok(tz.length && !tz.some(t => /\bSynced\b/.test(t)) && tz.some(t => /Not synced yet/.test(t) && /photo/.test(t)), '2c*: connecting with a code while a photo can\'t come down: says it isn\'t synced yet and why (' + JSON.stringify(tz) + ')');

  // ================= 2d. Sync now names every state that waits =================
  await T(Z, r => window.__t.putRecipe(r), rec('zy', 'Recipe ZY'));
  await addPhoto(Z, 'zy', 'p-zy');
  block.up.add(8874);
  await watch(Z);
  await T(Z, () => window.__t.go({ name: 'me' })); await Z.waitForTimeout(300);
  await press(Z, 'cloudnow'); await Z.waitForTimeout(3500);
  const tn = await toasts(Z);
  ok(tn.some(t => /Not synced yet/.test(t) && /still coming down/.test(t) && /couldn.t be sent yet/.test(t)), '2d*: Sync now with one photo that can\'t come down and one that can\'t go up: both are named (' + JSON.stringify(tn) + ')');
  block.up.delete(8874); block.down.delete(8874);
  await watch(Z); await press(Z, 'cloudnow'); await Z.waitForTimeout(3500);
  const tn2 = await toasts(Z);
  ok(tn2.some(t => /^Synced/.test(t)) && (await st(Z)) === 'ok', '2d: once both photos are through: "Synced" (' + JSON.stringify(tn2) + ')');

  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); env.close();
  console.log(fails ? fails + ' FAILED' : 'All v1.0 browser checks passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
