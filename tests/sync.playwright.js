// Two devices (a phone and a tablet) on the 0.5b sync, through the real api/backup.js on the pretend Blob store
// (tests/lib/devices.js, tests/lib/blobstore.js). Spec v0.4 section 6, browser side: T-W1 to T-W11, T-M1, T-M3, T-M5 to
// T-M7, T-M11 to T-M14, the review screens, Sync health and the activity log.
// Not in the quick list (Playwright's Chromium, about 3 minutes):
//     python3 tools/build.py https://djvas1975.github.io/yumyumtumtum/ && node tests/sync.playwright.js [scratch folder]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { setup, rec } = require('./lib/devices');
const { makeStore } = require('./lib/blobstore');
const env = setup({ sp: process.argv[2] });
const SP = env.SP;
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const PNG2 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

(async () => {
  env.listen(8790, 'new'); env.listen(8791, 'new');
  const b = await chromium.launch();
  const errs = [];
  const T = (p, fn, arg) => p.evaluate(fn, arg);
  // one whole sync, started after any the app is already doing by itself: syncRun answers at once when another is running,
  // so a check right after it could look before that one had finished (3.0 preview 3; the checks themselves are the same)
  const idle = (p, ms) => p.waitForFunction(() => window.__t.syncStatus().k !== 'busy', null, { timeout: ms || 30000, polling: 50 });
  const run = async (p, how) => { await idle(p); return p.evaluate(h => window.__t.syncRun(h), how === undefined ? true : how); };
  const ids = p => p.evaluate(() => window.__t.list().filter(r => !r.sample && !/^fill/.test(r.id)).map(r => r.id).sort().join(','));
  const st = p => p.evaluate(() => { const s = window.__t.syncStatus(); return s.k; });
  const counts = p => p.evaluate(() => window.__t.syncCounts());
  const groc = p => p.evaluate(() => (window.__t.Store.settings.grocery || []).map(x => x.name + (x.done ? '✓' : '')).sort().join(','));
  const puts = () => env.store.ops.filter(x => /^put .*latest\.json/.test(x)).length;
  const shot = async (p, name, sel) => { if (sel) { await p.evaluate(s => { const e = document.querySelector(s); if (e) e.scrollIntoView({ block: 'center' }); }, sel); await p.waitForTimeout(150); } await p.screenshot({ path: path.join(SP, name + '.png') }); };
  const me = async p => { await T(p, () => window.__t.go({ name: 'me' })); await p.waitForTimeout(250); };
  const addPhoto = (p, key, b64) => T(p, async a => { const blob = await (await fetch('data:image/png;base64,' + a.b64)).blob(); await window.__t.IDB.put('photos', blob, a.key); }, { key, b64 });

  // ---------- the phone: recipes, a photo, a collection, the grocery list ----------
  const P = await env.device(b, 8790, 390, 844, errs);
  await addPhoto(P, 'p-phone1', PNG);
  await T(P, a => {
    const t = window.__t;
    t.putCol({ id: 'c-sunday', name: 'Sunday dinners', createdAt: t.now() });
    a.recs.forEach(r => t.putRecipe(r));
    t.putSettings({ name: 'Dave', grocery: [{ id: 'g-milk', name: 'Milk', food: 'milk', detail: '', recipes: [], done: false, t: t.now() }] });
  }, { recs: [rec('enchiladas', 'Mom\'s Enchiladas', { photoKey: 'p-phone1', collections: ['c-sunday'], madeCount: 8 }), rec('friedrice', 'Fried Rice'), rec('chili', 'Chili')] });
  await me(P); await shot(P, 's01_off', '#cloudp');
  await P.click('[data-act="cloudon"]'); await P.waitForTimeout(300);
  const code = await P.evaluate(() => document.querySelector('.codebox').textContent);
  await P.click('[data-act="cloudstart"]'); await P.waitForTimeout(1800);
  let L = env.latest();
  ok(L && L.syncv === 3 && L.wid && L.chain.length === 1 && L.recipes.length === 3 && L.recipes.find(r => r.id === 'enchiladas').photoRef === 'p-phone1' && L.collections.length === 1 && L.settings.name === 'Dave' && L.sync.keyH.name, 'phone turns on: 3 recipes, photo, collection, name and list in the cloud, written as the new sync (syncv 3, write id)');
  ok(env.marker() && env.store.ops.some(x => /latest\.json createOnly/.test(x)), 'the first copy is created only if none exists, and writes the move marker');
  const ph = await T(P, () => window.__t.SY.photos['p-phone1']);
  ok(ph && ph.s === 'c' && /^[0-9a-f]{64}$/.test(ph.h), 'the photo counts as sent only once the cloud\'s SHA-256 matches this phone\'s');
  ok(await st(P) === 'ok', 'Me shows Synced (confirmed, nothing waiting)');
  await me(P); await shot(P, 's02_synced', '#cloudp');

  // ---------- the tablet joins with the code ----------
  const Tb = await env.device(b, 8791, 800, 1280, errs);
  await T(Tb, a => { const t = window.__t; t.putRecipe(a.r); t.putSettings({ grocery: [{ id: 'g-eggs', name: 'Eggs', food: 'eggs', detail: '', recipes: [], done: false, t: t.now() }] }); }, { r: rec('carne', 'Carne Guisada') });
  await me(Tb);
  await Tb.click('[data-act="cloudjoin"]'); await Tb.waitForTimeout(300);
  await Tb.fill('#cr-code', code.toLowerCase().replace(/-/g, ' '));
  await Tb.click('[data-act="crjoin"]'); await Tb.waitForTimeout(2500);
  ok(await ids(Tb) === 'carne,chili,enchiladas,friedrice', 'tablet connects: the phone\'s recipes plus its own -> ' + await ids(Tb));
  ok(await T(Tb, async () => { const r = window.__t.Store.recipes.get('enchiladas'); const bl = r.photoKey && await window.__t.IDB.get('photos', r.photoKey); return !!(bl && bl.size) && !r.photoRef; }), 'the photo came down to the tablet');
  ok(await groc(Tb) === 'Eggs,Milk' && await T(Tb, () => window.__t.Store.cols.has('c-sunday') && window.__t.Store.settings.name === 'Dave'), 'list merged, collection and name came over');
  ok(env.latest().recipes.length === 4 && (env.latest().settings.grocery || []).length === 2 && env.latest().chain.length === 2, 'the tablet sent its Carne Guisada and eggs (the write history now has both saves)');
  await run(P);
  ok(await ids(P) === 'carne,chili,enchiladas,friedrice' && await groc(P) === 'Eggs,Milk', 'the phone gets them');

  // ---------- T-W11: nothing changed -> one look, nothing downloaded, nothing written ----------
  let o0 = env.store.ops.length; await run(Tb, false); let got = env.store.ops.slice(o0);
  ok(!got.some(x => /^put/.test(x)) && got.filter(x => /^get .*latest/.test(x)).length <= 1 && await st(Tb) === 'ok', 'T-W11: unchanged -> confirmed without a write -> ' + got.join(' | ') + ' ' + JSON.stringify(await T(Tb, () => [window.__t.syncStatus(), window.__t.SY.err, window.__t.SY.okRev, window.__t.localRev()])));

  // ---------- a realistic collection from here on (v0.9: deleting 1 of 4 elsewhere is now held, as it should be) ----------
  await T(P, () => { const t = window.__t; for (let i = 0; i < 8; i++) t.putRecipe({ id: 'fill' + i, title: 'Everyday ' + i, url: '', platform: 'none', source: '', meal: [], tags: [], collections: [], ingredients: [], steps: [], notes: '', rating: 0, fav: false, madeCount: 0, sample: false, createdAt: t.now(), updatedAt: t.now() }); });
  await run(P); await run(Tb); await run(P);
  ok(await T(Tb, () => window.__t.list().filter(r => /^fill/.test(r.id)).length === 8), '8 more everyday recipes reach the tablet (12 in all)');
  // ---------- delete and edit ----------
  await T(P, () => { const t = window.__t; t.delRecipe('chili'); t.putRecipe(Object.assign({}, t.Store.recipes.get('friedrice'), { rating: 5, notes: 'Add more soy' })); });
  ok(await st(P) === 'pend' && (await counts(P)).changes === 2, 'right after a change: "Waiting to send · 2 changes", not Synced');
  await me(P); await shot(P, 's03_pending', '#cloudp');
  await run(P); await run(Tb);
  ok(await ids(Tb) === 'carne,enchiladas,friedrice' && await T(Tb, () => { const r = window.__t.Store.recipes.get('friedrice'); return r.rating === 5 && r.notes === 'Add more soy'; }), 'the delete and the edit reach the tablet');
  await run(P); await run(Tb);
  ok(await ids(P) === 'carne,enchiladas,friedrice', 'and the deleted one doesn\'t come back');

  // ---------- T-M1, T-W3: both change different things at once ----------
  await T(P, () => { const t = window.__t; t.putSettings({ grocery: (t.Store.settings.grocery || []).concat([{ id: 'g-tort', name: 'Tortillas', food: 'tortillas', detail: '', recipes: [], done: false, t: t.now() }]) }); t.putRecipe(Object.assign({}, t.Store.recipes.get('carne'), { notes: 'Phone note' })); });
  await T(Tb, a => { const t = window.__t; t.putSettings({ grocery: (t.Store.settings.grocery || []).map(x => x.id === 'g-eggs' ? Object.assign({}, x, { done: true }) : x) }); t.putRecipe(a.r); t.putRecipe(Object.assign({}, t.Store.recipes.get('carne'), { rating: 4 })); t.delCol('c-sunday'); }, { r: rec('pozole', 'Pozole') });
  await run(P); await run(Tb); await run(P);
  ok(await ids(P) === 'carne,enchiladas,friedrice,pozole' && await ids(Tb) === 'carne,enchiladas,friedrice,pozole', 'T-W3: changes made on both at once end up on both');
  ok(await groc(P) === 'Eggs✓,Milk,Tortillas' && await groc(Tb) === 'Eggs✓,Milk,Tortillas', 'grocery: added on one, checked off on the other, both kept');
  ok(await T(Tb, () => { const r = window.__t.Store.recipes.get('carne'); return r.notes === 'Phone note' && r.rating === 4; }) && await T(P, () => window.__t.Store.recipes.get('carne').rating === 4), 'T-M1: the same recipe, different fields on each device: both kept on both');
  ok(await T(P, () => !window.__t.Store.cols.has('c-sunday') && !(window.__t.Store.recipes.get('enchiladas').collections || []).includes('c-sunday')), 'the collection deleted on the tablet is gone on the phone and off the recipe');

  // ---------- T-M3: the same notes changed on both -> review, nothing lost ----------
  await T(P, () => { const t = window.__t; t.putRecipe(Object.assign({}, t.Store.recipes.get('pozole'), { notes: 'Phone: use hominy' })); });
  await T(Tb, () => { const t = window.__t; t.putRecipe(Object.assign({}, t.Store.recipes.get('pozole'), { notes: 'Tablet: use pork shoulder' })); });
  await run(P); await run(Tb); await run(P);
  const alt = await T(P, () => { const r = window.__t.Store.recipes.get('pozole'); return { notes: r.notes, alt: r._y && r._y.alt && r._y.alt.notes && r._y.alt.notes.v }; });
  ok(alt.notes === 'Tablet: use pork shoulder' && alt.alt === 'Phone: use hominy', 'T-M3: the same notes edited on both: the newer shows, the other waits in Review -> ' + JSON.stringify(alt));
  ok((await counts(P)).review === 1 && (await counts(Tb)).review === 1, 'both devices show 1 thing to review');
  await P.reload(); await P.waitForTimeout(1200); await run(P);
  ok((await counts(P)).review === 1 && await T(P, () => window.__t.Store.recipes.get('pozole')._y.alt.notes.v === 'Phone: use hominy'), 'an unresolved review survives closing and reopening the app, and another sync');
  await T(P, () => window.__t.go({ name: 'recipe', id: 'pozole' })); await P.waitForTimeout(300);
  ok(await P.$('.revcard') !== null, 'the recipe page says "Edited on two devices"'); await shot(P, 's04_recipe_review', '.revcard');
  await P.click('.revcard'); await P.waitForTimeout(400); await shot(P, 's05_review_sheet');
  await P.click('[data-act="rvother"][data-fld="notes"]'); await P.waitForTimeout(400);
  ok(await T(P, () => { const r = window.__t.Store.recipes.get('pozole'); return r.notes === 'Phone: use hominy' && !(r._y.alt && r._y.alt.notes); }), '"Use the other one": the phone\'s notes come back, the review item is gone');
  await run(P); await run(Tb);
  ok(await T(Tb, () => { const r = window.__t.Store.recipes.get('pozole'); return r.notes === 'Phone: use hominy' && !(r._y.alt && r._y.alt.notes); }) && (await counts(Tb)).review === 0, 'the answer travels: the tablet has the chosen notes and nothing to review');
  // twice in a row on the same field: still one review item, with a count
  for (let i = 0; i < 2; i++) {
    await T(P, i => { const t = window.__t; t.putRecipe(Object.assign({}, t.Store.recipes.get('friedrice'), { title: 'Fried Rice P' + i })); }, i);
    await T(Tb, i => { const t = window.__t; t.putRecipe(Object.assign({}, t.Store.recipes.get('friedrice'), { title: 'Fried Rice T' + i })); }, i);
    await run(P); await run(Tb); await run(P);
  }
  const al2 = await T(P, () => window.__t.Store.recipes.get('friedrice')._y.alt);
  ok(al2 && Object.keys(al2).length === 1 && al2.title.n === 2, 'T-M3: the same field in conflict twice: one review item, replaced not stacked (count 2)');
  await T(P, () => window.__t.rvField('friedrice', 'title', false)); await run(P); await run(Tb);
  ok(await T(Tb, () => !(window.__t.Store.recipes.get('friedrice')._y.alt || {}).title), 'dismissing clears it on both');

  // ---------- T-M7: "Made it" counts: 8 before, 2 on the phone (one asked "count it again?"), 1 on the tablet ----------
  await T(P, () => window.__t.markMade('enchiladas')); await P.waitForTimeout(200);
  const askP = T(P, () => window.__t.markMade('enchiladas')); await P.waitForTimeout(300);
  const asked = await P.$('#dlg-yes') !== null; if (asked) await P.click('#dlg-yes'); await askP;
  await T(Tb, () => window.__t.markMade('enchiladas'));
  await run(P); await run(P); await run(Tb); await run(Tb); await run(P);
  const mc = [await T(P, () => window.__t.Store.recipes.get('enchiladas').madeCount), await T(Tb, () => window.__t.Store.recipes.get('enchiladas').madeCount), env.latest().recipes.find(r => r.id === 'enchiladas').madeCount];
  ok(asked && mc.every(x => x === 11), 'T-M7: 8 + 2 here (the second tap asked first) + 1 there = 11 everywhere, retries count nothing twice -> ' + mc.join(','));

  // ---------- T-M6: deleted on one, changed on the other later -> review, not a silent delete or comeback ----------
  await T(Tb, () => window.__t.delRecipe('friedrice'));
  await run(Tb);
  await T(P, () => { const t = window.__t; t.putRecipe(Object.assign({}, t.Store.recipes.get('friedrice'), { notes: 'Changed after the delete' })); });
  await run(P);
  const dr = await T(P, () => ({ here: !!window.__t.Store.recipes.get('friedrice'), rv: Object.keys(window.__t.SY.rv) }));
  ok(dr.here && dr.rv.includes('del:there:friedrice') && !env.latest().recipes.some(r => r.id === 'friedrice'), 'T-M6: deleted on the tablet, changed on the phone later: kept here, asked about, not sent back yet');
  await me(P); await P.click('[data-act="rvlist"]'); await P.waitForTimeout(400); await shot(P, 's06_review_list');
  await P.click('[data-act="rvyes"][data-kind="delthere"]'); await P.waitForTimeout(300);
  await run(P); await run(Tb);
  ok(await ids(Tb) === 'carne,enchiladas,friedrice,pozole' && await T(Tb, () => window.__t.Store.recipes.get('friedrice').notes === 'Changed after the delete'), '"Keep it": it goes back up with the change and returns on the tablet');

  // ---------- T-W7: a change made while a send is on its way stays pending and goes next ----------
  let release; const gate = new Promise(r => { release = r; });
  env.hook = async q => { if (q.op === 'save') { env.hook = null; await gate; } };
  await T(P, () => { const t = window.__t; t.putRecipe(Object.assign({}, t.Store.recipes.get('carne'), { notes: 'First' })); });
  const sending = run(P); await P.waitForTimeout(500);
  await T(P, () => { const t = window.__t; t.putRecipe(Object.assign({}, t.Store.recipes.get('carne'), { servings: 6 })); });
  release(); await sending;
  ok(await st(P) === 'pend', 'T-W7: changed during the send: still "waiting to send" afterwards, not Synced');
  await run(P);
  ok(env.latest().recipes.find(r => r.id === 'carne').servings === 6 && await st(P) === 'ok', 'the next send includes it, then Synced');

  // ---------- T-W8: the write landed but its answer was lost ----------
  env.after = async (q, out, route) => { if (q.op === 'save') { env.after = null; await route.abort('connectionreset'); return 'handled'; } };
  await T(P, () => { const t = window.__t; t.putRecipe(Object.assign({}, t.Store.recipes.get('pozole'), { rating: 3 })); });
  const p0 = puts(); await run(P);
  const log8 = await T(P, () => window.__t.SY.log.map(x => x.t).join(' | '));
  ok(puts() === p0 + 1 && env.latest().recipes.find(r => r.id === 'pozole').rating === 3 && await st(P) === 'ok' && /answer got lost/.test(log8), 'T-W8: a save whose answer was lost is found by its write id: confirmed once, not sent twice');

  // ---------- T-W9: offline, then online ----------
  await P.ctx.setOffline(true);
  await T(P, () => { const t = window.__t; t.putRecipe(Object.assign({}, t.Store.recipes.get('pozole'), { servings: 8 })); });
  await run(P, false);
  await me(P); await shot(P, 's07_offline', '#cloudp');
  ok(await st(P) === 'pend' && /Offline/.test(await P.$eval('#cloudp', e => e.textContent)), 'T-W9: offline: "Offline · Waiting to send · 1 change"');
  await P.ctx.setOffline(false);
  for (let i = 0; i < 40 && env.latest().recipes.find(r => r.id === 'pozole').servings !== 8; i++) await P.waitForTimeout(1000);
  ok(env.latest().recipes.find(r => r.id === 'pozole').servings === 8 && (await idle(P), await st(P)) === 'ok', 'back online: sent by itself, Synced');

  // ---------- T-W10: 3 photos, 1 fails -> "1 photo waiting", never Synced; then retried ----------
  await addPhoto(P, 'p-a', PNG); await addPhoto(P, 'p-b', PNG2); await addPhoto(P, 'p-c', PNG);
  await T(P, a => a.forEach(x => window.__t.putRecipe(x)), [rec('ph1', 'Photo 1', { photoKey: 'p-a' }), rec('ph2', 'Photo 2', { photoKey: 'p-b' }), rec('ph3', 'Photo 3', { photoKey: 'p-c' })]);
  env.hook = async (q, rq, route) => { if (q.op === 'photo' && q.id === 'p-b' && rq.method() === 'POST') { await route.abort('connectionreset'); return 'handled'; } };
  await run(P);
  const c10 = await counts(P);
  ok(await st(P) === 'pend' && c10.photosUp === 1, 'T-W10: one of 3 photos failed: "1 photo waiting", not Synced -> ' + JSON.stringify(c10));
  await me(P); await shot(P, 's08_photo_waiting', '#cloudp');
  env.hook = null; await run(P);
  ok(await st(P) === 'ok' && (await counts(P)).photosUp === 0, 'retried: all photos confirmed, Synced');
  // a photo changed on the way: the hash doesn't match, so it doesn't count
  await addPhoto(P, 'p-d', PNG2); await T(P, a => window.__t.putRecipe(a), rec('ph4', 'Photo 4', { photoKey: 'p-d' }));
  env.hook = async (q, rq) => { if (q.op === 'photo' && q.id === 'p-d' && rq.method() === 'POST') { env.hook = null; return { body: Buffer.from('not the picture') }; } };
  await run(P);
  ok((await counts(P)).photosUp === 1 && await T(P, () => window.__t.SY.log.some(x => /didn't arrive in one piece/.test(x.t))), 'photo content check: the cloud\'s bytes differ (same name) -> not counted as sent');

  // ---------- T-W4: the store can't say what's there during a conflict -> unclear, nothing marked synced ----------
  await run(P); await run(Tb);
  await T(Tb, () => { const t = window.__t; t.putRecipe(Object.assign({}, t.Store.recipes.get('pozole'), { notes: 'tablet w4' })); }); await run(Tb);
  await T(P, () => { const t = window.__t; t.putRecipe(Object.assign({}, t.Store.recipes.get('carne'), { notes: 'phone w4' })); });
  // the phone's copy is out of date: its save meets a changed copy, and the check after that fails
  for (let i = 0; i < 4; i++) { env.store.fail('put', 'precondition'); env.store.fail('head', 'unknown'); }
  await run(P);
  const w4 = await T(P, () => ({ k: window.__t.syncStatus().k, err: window.__t.SY.err }));
  ok(w4.k === 'fail' && /didn't confirm/.test(w4.err) && env.latest().recipes.find(r => r.id === 'carne').notes !== 'phone w4', 'T-W4: the store can\'t say what happened (4 tries): "Couldn\'t sync: the cloud didn\'t confirm", never Synced -> ' + JSON.stringify(w4));
  await run(P);
  ok(await st(P) === 'ok' && env.latest().recipes.find(r => r.id === 'carne').notes === 'phone w4' && env.latest().recipes.find(r => r.id === 'pozole').notes === 'tablet w4', 'and syncs on a later try with both changes');

  // ---------- T-W5: the store wrongly says the copy changed -> fresh full pull, never an unchecked write ----------
  await T(P, () => { const t = window.__t; t.putRecipe(Object.assign({}, t.Store.recipes.get('carne'), { notes: 'phone w5' })); });
  env.store.fail('put', 'precondition'); o0 = env.store.ops.length;
  await run(P);
  got = env.store.ops.slice(o0).filter(x => /^put .*latest/.test(x));
  ok(await st(P) === 'ok' && got.length >= 1 && got.every(x => / ifMatch| createOnly/.test(x)) && env.latest().recipes.find(r => r.id === 'carne').notes === 'phone w5', 'T-W5: every write checked (ifMatch), no fallback to an unchecked save -> ' + got.join(' | '));

  // ---------- T-W6: 4 conflicts in a row -> error, backoff, never Synced ----------
  await T(P, () => { const t = window.__t; t.putRecipe(Object.assign({}, t.Store.recipes.get('carne'), { notes: 'phone w6' })); });
  env.hook = async q => { if (q.op === 'save') { const pth = env.latestPath(); const o = JSON.parse(env.store.text(pth)); o.recipes.find(r => r.id === 'pozole').notes = 'busy ' + Math.random(); o.wid = 'wbusy' + Math.random(); o.chain = (o.chain || []).concat([o.wid]).slice(-8); await env.store.put(pth, JSON.stringify(o), { allowOverwrite: true }); } };
  await run(P); env.hook = null;
  const w6 = await T(P, () => ({ k: window.__t.syncStatus().k, next: window.__t.SY.nextAt - Date.now(), err: window.__t.SY.err }));
  ok(w6.k === 'fail' && w6.next > 20e3 && /kept changing/.test(w6.err), 'T-W6: four conflicts in a row: "Couldn\'t sync", next try in about 30 s, never Synced -> ' + JSON.stringify(w6));
  await me(P); await shot(P, 's09_failed', '#cloudp');
  await run(P);
  ok(await st(P) === 'ok', '"Sync now" tries again right away and syncs');

  // ---------- T-M11: 12 deletions arrive at once -> held, not re-uploaded, asked; survives a restart ----------
  await T(P, () => { const t = window.__t; for (let i = 0; i < 12; i++) t.putRecipe({ id: 'bulk' + i, title: 'Bulk ' + i, url: '', platform: 'none', source: '', meal: [], tags: [], collections: [], ingredients: [], steps: [], notes: '', rating: 0, fav: false, madeCount: 0, sample: false, createdAt: t.now() }); });
  await run(P); await run(Tb);
  await T(Tb, () => { for (let i = 0; i < 12; i++) window.__t.delRecipe('bulk' + i); }); await run(Tb);
  await run(P);
  const m11 = await T(P, () => ({ n: window.__t.list().filter(r => /^bulk/.test(r.id)).length, held: Object.keys(window.__t.SY.held).length, rv: !!window.__t.SY.rv.mass }));
  ok(m11.n === 12 && m11.held === 12 && m11.rv && !env.latest().recipes.some(r => /^bulk/.test(r.id)), 'T-M11: 12 deleted on the tablet at once: none deleted here, held, asked, not sent back -> ' + JSON.stringify(m11));
  await P.reload(); await P.waitForTimeout(1200); await run(P); await run(P);
  ok(await T(P, () => window.__t.list().filter(r => /^bulk/.test(r.id)).length === 12 && Object.keys(window.__t.SY.held).length === 12) && !env.latest().recipes.some(r => /^bulk/.test(r.id)), 'still held after closing and reopening the app and two more syncs');
  await me(P); await P.click('[data-act="rvlist"]'); await P.waitForTimeout(400); await shot(P, 's10_mass_review');
  await P.click('[data-act="rvyes"][data-kind="mass"]'); await P.waitForTimeout(400);
  ok(await T(P, () => window.__t.list().filter(r => /^bulk/.test(r.id)).length === 0), '"Delete here too" deletes them here');

  // ---------- T-M12: a send much smaller than the cloud's copy, with no deletions made here -> blocked ----------
  await run(P); await idle(P);
  await T(P, () => { const Y = window.__t.YSync, mb = Y.mergeBox; window.__mb = mb; Y.mergeBox = function () { const m = mb.apply(this, arguments); m.send = m.send.slice(0, 2); return m; }; });
  const p12 = puts(); await T(P, () => { const t = window.__t; t.putRecipe(Object.assign({}, t.Store.recipes.get('carne'), { notes: 'w12' })); }); await run(P);
  ok(puts() === p12 && await T(P, () => !!window.__t.SY.rv.shrink), 'T-M12: a send missing most of the cloud\'s recipes (none deleted here) is blocked and asked about');
  await T(P, () => { window.__t.YSync.mergeBox = window.__mb; window.__t.rvAnswer('shrink', '', false); });
  await run(P);
  ok(await st(P) === 'ok' && env.latest().recipes.length >= 8, 'after "Put them back here" it syncs normally');

  // ---------- T-M13: restoring an older backup file: adds what's missing, keeps newer, review for differences ----------
  const bk = { app: 'yumyumtumtum', version: 1, exportedAt: new Date(Date.now() - 864e5).toISOString(), settings: {}, collections: [], recipes: [rec('gone1', 'Brought Back'), Object.assign(rec('carne', 'Carne Guisada'), { notes: 'old backup note' })] };
  await T(P, () => window.__t.delRecipe('pozole'));
  bk.recipes.push(rec('pozole', 'Pozole'));
  await run(P);
  const n13 = await T(P, async o => window.__t.restoreData(o, null, 'add'), bk);
  const r13 = await T(P, () => { const t = window.__t; return { carne: t.Store.recipes.get('carne').notes, alt: (t.Store.recipes.get('carne')._y.alt || {}).notes, back: !!t.Store.recipes.get('gone1'), pozole: !!t.Store.recipes.get('pozole') }; });
  await run(P); await run(Tb);
  ok(n13.added === 2 && r13.carne !== 'old backup note' && r13.alt && r13.alt.v === 'old backup note' && r13.back && r13.pozole, 'T-M13: a stale backup adds what\'s missing (even one deleted here), keeps newer notes and offers the old ones in Review');
  ok(await T(Tb, () => !!window.__t.Store.recipes.get('pozole') && !!window.__t.Store.recipes.get('gone1')), 'brought back on purpose: it beats the delete on the other device too');

  // ---------- T-M5: the tablet's clock is 3 hours fast ----------
  env.listen(8792, 'new');
  const Tc = await env.device(b, 8792, 800, 1280, errs, {});
  await Tc.clock.install({ time: new Date(Date.now() + 3 * 3600e3) });
  await Tc.reload(); await Tc.waitForTimeout(1200);
  await me(Tc); await Tc.click('[data-act="cloudjoin"]'); await Tc.waitForTimeout(300); await Tc.fill('#cr-code', code); await Tc.click('[data-act="crjoin"]'); await Tc.waitForTimeout(2500);
  await T(Tc, () => { const t = window.__t; t.putRecipe(Object.assign({}, t.Store.recipes.get('carne'), { notes: 'from the fast clock' })); }); await run(Tc);
  const off = await T(Tc, () => window.__t.SY.hlc.off);
  await run(P); await T(P, () => { const t = window.__t; t.putRecipe(Object.assign({}, t.Store.recipes.get('carne'), { notes: 'phone, after seeing it' })); }); await run(P); await run(Tc);
  ok(Math.abs(off + 3 * 3600e3) < 120e3 && await T(Tc, () => window.__t.Store.recipes.get('carne').notes) === 'phone, after seeing it', 'T-M5: a clock 3 h fast is corrected from the server\'s time; a later change elsewhere still wins (no review)');
  await me(Tc); ok(/clock is off by 1[78]\d minutes/.test(await Tc.$eval('#cloudp', e => e.textContent)), 'Me says the clock is off'); await shot(Tc, 's11_clock', '#cloudp');

  // ---------- small things (taste learning) ride along ----------
  const pt = puts();
  await T(P, () => { const t = window.__t; t.putSettings({ taste: Object.assign({}, t.Store.settings.taste || {}, { w: { 'food:rice': 2 } }) }); });
  await run(P, false);
  ok(puts() === pt && await st(P) === 'ok', 'a taste change alone waits to ride along (no send, still Synced) ' + JSON.stringify([puts() - pt, await T(P, () => [window.__t.syncStatus(), window.__t.SY.err])]));
  await T(P, () => { const t = window.__t; t.putRecipe(Object.assign({}, t.Store.recipes.get('carne'), { rating: 2 })); });
  await P.waitForTimeout(33000);
  ok(puts() === pt + 1 && env.latest().recipes.find(r => r.id === 'carne').rating === 2 && env.latest().settings.taste.w['food:rice'] === 2, 'a real change goes out by itself (15 s later, at least 30 s apart), the taste riding along');

  // ---------- Sync health, compared with a downloaded backup; the activity log ----------
  await me(P); await P.click('[data-act="cloudmenu"]'); await P.waitForTimeout(300); await P.click('[data-act="synchealth"]'); await P.waitForTimeout(400);
  await shot(P, 's12_health');
  { // Batch 2: the size of the cloud copy this device last confirmed (read only)
    const row = await P.$$eval('#sheet .hgrid tr', rs => (rs.map(r => r.textContent).find(t => /^Cloud copy size/.test(t)) || ''));
    const want = await T(P, () => { const n = new Blob([JSON.stringify(window.__t.SY.base.o)]).size; return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; });
    ok(row === 'Cloud copy size' + want + ' of 3.9 MB', 'Sync health shows the cloud copy\'s size -> ' + row);
  }
  const file = path.join(SP, 'backup.json');
  fs.writeFileSync(file, await T(P, () => JSON.stringify({ app: 'yumyumtumtum', version: 1, exportedAt: window.__t.now(), settings: window.__t.Store.settings, collections: Array.from(window.__t.Store.cols.values()), recipes: window.__t.list() })));
  await P.setInputFiles('#hfile', file); await P.waitForTimeout(500);
  ok(/Every number matches the file/.test(await P.$eval('#sheet', e => e.textContent)), 'Sync health: comparing with a backup file downloaded now: every number matches');
  await shot(P, 's13_health_compare');
  await P.click('#sheet [data-act="closesheet"]').catch(() => {}); await P.waitForTimeout(300);
  await me(P); await P.click('[data-act="cloudmenu"]'); await P.waitForTimeout(300); await P.click('[data-act="syncactivity"]'); await P.waitForTimeout(400);
  ok((await P.$$('.slog li')).length > 5, 'the activity log lists what sync did on its own');
  await shot(P, 's14_activity');

  // ---------- T-W1 / T-W2: two first saves at once, on an atomic and a non-atomic store ----------
  for (const atomic of [true, false]) {
    env.useStore(makeStore({ atomic }));
    env.listen(8793 + (atomic ? 0 : 2), 'new'); env.listen(8794 + (atomic ? 0 : 2), 'new');
    const A = await env.device(b, 8793 + (atomic ? 0 : 2), 390, 844, errs);
    const B = await env.device(b, 8794 + (atomic ? 0 : 2), 800, 1280, errs);
    const c2 = 'YUM-' + (atomic ? 'AAAA-BBBB-CCCC-DDDD' : 'EEEE-FFFF-GGGG-HHHH');
    for (const [D, id] of [[A, 'fromA'], [B, 'fromB']]) await T(D, a => { const t = window.__t; t.putRecipe(a.r); Object.assign(t.CLOUD, { on: true, key: a.c }); t.SY.neverSynced = true; }, { r: rec(id, id), c: c2 });
    // both first saves are held until both have arrived, so they always meet (before, it was left to chance)
    let met = 0, both; const meet = new Promise(r => { both = r; });
    env.hook = async q => { if (q.op !== 'save' || met >= 2) return; if (++met === 2) both(); await Promise.race([meet, new Promise(r => setTimeout(r, 15000))]); };
    await Promise.all([run(A), run(B)]); env.hook = null;
    ok(met === 2, (atomic ? 'T-W1' : 'T-W2') + ' set-up: the two first saves reached the store together');
    for (let i = 0; i < 3; i++) { await run(A); await run(B); }
    const la = env.latest();
    ok(la && ['fromA', 'fromB'].every(id => la.recipes.some(r => r.id === id)) && await ids(A) === 'fromA,fromB' && await ids(B) === 'fromA,fromB', (atomic ? 'T-W1' : 'T-W2') + ': two devices create the first copy at the same moment' + (atomic ? '' : ' on a store whose checks aren\'t atomic') + ': both recipes end up everywhere');
    if (!atomic) ok(await T(A, () => window.__t.SY.log.concat([]).some(x => /doesn't have this device's last save|same moment/.test(x.t))) || await T(B, () => window.__t.SY.log.some(x => /doesn't have this device's last save|same moment/.test(x.t))), 'T-W2: the lost write was noticed and sent again (activity log)');
    await A.ctx.close(); await B.ctx.close();
  }

  console.log('Blob ops:', env.store.ops.length);
  ok(!errs.length, 'no page errors ' + (errs.length ? JSON.stringify(errs) : ''));
  console.log(fails ? '\n' + fails + ' FAILED' : '\nall passed');
  await b.close(); env.close();
  process.exit(fails ? 1 : 0);
})();
