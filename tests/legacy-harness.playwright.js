// Old and new app across the 0.5b move (Playwright), every field of a full made-up recipe box checked throughout
// (tests/fixtures/box-full.json, fields a future version might add included). A "phone" and a "tablet" start on the real
// 2.6 build (index.html from commit 7780dc9); "updating" or "rolling back" swaps the files their address serves and
// reloads, so each keeps its own storage, like a real phone. The server is this branch's api/backup.js (or, for the
// rollback, the 2.6 one in tests/fixtures/backup-2.6.js) on the pretend Blob store.
// Spec v0.4 section 6: T-L1 to T-L4, T-M10, T-M15, T-R1 (rollback drill), migration races and idempotent recovery.
// Not in the quick list (Playwright's Chromium, about 2 minutes):
//     python3 tools/build.py https://djvas1975.github.io/yumyumtumtum/ && node tests/legacy-harness.playwright.js [scratch folder]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { setup, rec } = require('./lib/devices');
const { diffRecords, byId } = require('./lib/preserve');
const env = setup({ sp: process.argv[2], old: true });
const SP = env.SP;
const BOX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'box-full.json'), 'utf8'));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const IGNORE = ['updatedAt', 'photoKey', 'photoRef', '_y', 'lastMade']; // sync bookkeeping; the photo is checked on its own

(async () => {
  env.listen(8781, 'old'); env.listen(8782, 'old');
  const b = await chromium.launch();
  const errs = [];
  const T = (p, fn, a) => p.evaluate(fn, a);
  const run = p => T(p, () => (window.__t.syncRun || window.__t.cloudBackup)(true));
  const recs = p => T(p, () => window.__t.list().filter(r => !r.sample).map(r => JSON.parse(JSON.stringify(r))));
  const one = (p, id) => T(p, id => JSON.parse(JSON.stringify(window.__t.Store.recipes.get(id) || null)), id);
  const hasPhoto = (p, id) => T(p, async id => { const r = window.__t.Store.recipes.get(id); const blob = r && r.photoKey && await window.__t.IDB.get('photos', r.photoKey); return !!(blob && blob.size); }, id);
  const edit = (p, id, ch) => T(p, a => { const t = window.__t; t.putRecipe(Object.assign({}, t.Store.recipes.get(a.id), a.ch)); }, { id, ch });
  const savesSv3 = () => env.reqs.filter(x => /^POST save sv3/.test(x)).length;
  const panel = async p => { await T(p, () => window.__t.go({ name: 'me' })); await p.waitForTimeout(300); return p.$eval('#cloudp', e => e.textContent).catch(() => ''); };
  const shot = async (p, name) => { await T(p, () => { const e = document.getElementById('cloudp'); if (e) e.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(150); await p.screenshot({ path: path.join(SP, name + '.png') }); };
  // both builds start a sync by themselves 2.5 s after opening; wait for it, so a test's sync isn't turned away as "busy"
  const swap = async (p, port, kind) => { env.builds[port] = kind; await p.reload(); await p.waitForTimeout(4500); };
  const isNew = p => T(p, () => !!window.__t.SY);

  // ---------- 1. both on 2.6, syncing through the new server before anyone moved (works as today) ----------
  const P = await env.device(b, 8781, 390, 844, errs);
  await T(P, async box => {
    const t = window.__t;
    const png = await (await fetch('data:image/png;base64,' + box.photoPng)).blob();
    await t.IDB.put('photos', png, 'p-fx-web');
    box.collections.forEach(c => t.putCol(c)); box.recipes.forEach(r => t.putRecipe(r)); t.putSettings(box.settings);
  }, BOX);
  await T(P, () => window.__t.go({ name: 'me' })); await P.waitForTimeout(300);
  await P.click('[data-act="cloudon"]'); await P.waitForTimeout(300);
  const code = await P.evaluate(() => document.querySelector('.codebox').textContent);
  await P.click('[data-act="cloudstart"]'); await P.waitForTimeout(1500);
  const Tb = await env.device(b, 8782, 800, 1280, errs);
  await T(Tb, () => window.__t.go({ name: 'me' })); await Tb.waitForTimeout(300);
  await Tb.click('[data-act="cloudjoin"]'); await Tb.waitForTimeout(300); await Tb.fill('#cr-code', code); await Tb.click('[data-act="crjoin"]'); await Tb.waitForTimeout(2500);
  const expected = byId(BOX.recipes);
  let d = diffRecords(expected, byId(await recs(Tb)), { ignore: IGNORE });
  ok(!(await isNew(P)) && !(await isNew(Tb)) && d.length === 0 && await hasPhoto(Tb, 'fx-web'), 'both on 2.6 through the new server, nobody moved yet: every field and the photo reach the tablet' + (d.length ? ': ' + d.slice(0, 3).join(' | ') : ''));
  const want = JSON.parse(JSON.stringify(expected));
  // the tablet (still 2.6) changes things and doesn't sync before it updates
  await edit(Tb, 'fx-tiktok', { notes: 'Tablet, before updating' });
  await T(Tb, () => window.__t.markMade('fx-web'));
  want['fx-tiktok'].notes = 'Tablet, before updating'; want['fx-web'].madeCount = (want['fx-web'].madeCount || 0) + 1;

  // ---------- 2. T-L1: the tablet updates; the cloud was written by 2.6 -> it holds ----------
  await swap(Tb, 8782, 'new');
  ok(await isNew(Tb), 'the tablet now runs this branch\'s build, with the same storage');
  const s0 = savesSv3();
  await run(Tb);
  let tx = await panel(Tb);
  ok(await T(Tb, () => window.__t.SY.hold) && /Waiting for your other devices to update/.test(tx) && savesSv3() === s0, 'T-L1: the updated tablet holds: shows "Waiting for your other devices to update", sends nothing');
  await shot(Tb, 'L1_hold');
  ok((await one(Tb, 'fx-tiktok')).notes === 'Tablet, before updating' && (await one(Tb, 'fx-web')).madeCount === want['fx-web'].madeCount, 'its unsent 2.6 edits stay on it (notes, and the Made it)');
  // the phone, still 2.6, keeps syncing as before, and changes the same notes (and a rating)
  await edit(P, 'fx-tiktok', { notes: 'Phone, still on 2.6' }); await edit(P, 'fx-shot', { rating: 5 });
  await run(P);
  ok(/Synced/.test(await panel(P)) && JSON.parse(env.store.text(env.latestPath())).recipes.find(r => r.id === 'fx-shot').rating === 5, 'the 2.6 phone keeps syncing normally while the tablet holds');
  await run(Tb); await run(Tb);
  const tk = await one(Tb, 'fx-tiktok');
  ok((await one(Tb, 'fx-shot')).rating === 5 && savesSv3() === s0, 'the holding tablet takes the phone\'s changes, still sends nothing');
  ok(tk._y && tk._y.alt && tk._y.alt.notes && [tk.notes, tk._y.alt.notes.v].sort().join('|') === ['Phone, still on 2.6', 'Tablet, before updating'].sort().join('|'), 'T-M10: notes changed on both while one waited: one shows, the other is kept for review (nothing lost) -> ' + tk.notes + ' / ' + (tk._y.alt.notes || {}).v);
  want['fx-shot'].rating = 5;

  // ---------- 3. T-L2, T-L3: the tablet moves while the phone is still 2.6 (Dave forgot it) ----------
  // idempotent recovery: the first "migrate" answer gets lost on the way back; the move still counts
  env.after = async (q, out, route) => { if (q.op === 'migrate') { env.after = null; await route.abort('connectionreset'); return 'handled'; } };
  await T(Tb, () => window.__t.go({ name: 'me' })); await Tb.waitForTimeout(300);
  await Tb.click('[data-act="syncmigrate"]'); await Tb.waitForTimeout(300); await Tb.click('#dlg-yes'); await Tb.waitForTimeout(1500);
  ok(env.marker(), 'the move marker was written even though its answer was lost');
  await run(Tb);
  let L = env.latest();
  ok(!(await T(Tb, () => window.__t.SY.hold)) && L.syncv === 3 && L.mig && savesSv3() > s0, 'idempotent: the next sync sees the person moved (the server says so), stops holding and writes the new format');
  await T(Tb, () => window.__t.go({ name: 'me' })); await Tb.waitForTimeout(300);
  await Tb.click('[data-act="syncmigrate"]').catch(() => {}); // the button is gone; pressing "migrate" again is harmless anyway
  const again = await T(Tb, async () => { const r = await fetch('https://yumyumtumtum.vercel.app/api/backup?op=migrate&dev=x&ver=2.7&sv=3', { method: 'POST', headers: { 'x-backup-key': window.__t.CLOUD.key, 'content-type': 'application/json' }, body: '{}' }); return r.json(); });
  ok(again.ok && again.already, 'migrating again is harmless ("already")');
  ok((await one(Tb, 'fx-web')).madeCount === want['fx-web'].madeCount && L.recipes.find(r => r.id === 'fx-web').madeCount === want['fx-web'].madeCount, 'the Made it from before the update counted once, in the cloud too');
  // the forgotten phone (2.6) edits and tries to sync: refused, nothing written, its own data untouched
  await edit(P, 'fx-blank', { notes: 'Phone while refused' });
  const before = JSON.stringify(await recs(P)), etag0 = env.store.etag(env.latestPath());
  await run(P);
  tx = await panel(P);
  ok(/needs to update/.test(tx) && env.store.etag(env.latestPath()) === etag0, 'T-L2: the old phone is refused with "This copy of YumYum needs to update", and the cloud copy is untouched');
  await shot(P, 'L2_refused');
  ok(JSON.stringify(await recs(P)) === before, 'its own recipes are unchanged by the refused sync (its edit is still there, unsent)');
  const noIf = await T(P, async () => { const r = await fetch('https://yumyumtumtum.vercel.app/api/backup?op=save', { method: 'POST', headers: { 'x-backup-key': window.__t.CLOUD.key, 'content-type': 'application/json' }, body: JSON.stringify({ app: 'yumyumtumtum', version: 2, recipes: [] }) }); return r.json(); });
  ok(noIf.needsUpdate && env.store.etag(env.latestPath()) === etag0, 'T-L3: an old app\'s unchecked save is refused too, nothing written');
  // meanwhile the tablet changes the same notes
  await edit(Tb, 'fx-blank', { notes: 'Tablet after moving' }); await run(Tb);

  // ---------- 4. the phone updates: its first run keeps the edits it couldn't send ----------
  await swap(P, 8781, 'new');
  await run(P); await run(Tb); await run(P);
  const fb = await one(P, 'fx-blank');
  ok(fb._y && fb._y.alt && fb._y.alt.notes && [fb.notes, fb._y.alt.notes.v].sort().join('|') === ['Phone while refused', 'Tablet after moving'].sort().join('|'), 'T-M10: the phone\'s edit from while it was refused is kept: one version shows, the other waits in Review -> ' + fb.notes + ' / ' + ((fb._y.alt || {}).notes || {}).v);
  ok(!(await T(P, () => window.__t.SY.hold)) && /Synced/.test(await panel(P)), 'the phone syncs on the new format (no hold: the person already moved)');
  await shot(P, 'L3_phone_updated');
  // resolve the earlier notes review on the tablet the way Dave would: keep what's showing
  const tkNotes = (await one(Tb, 'fx-tiktok')).notes; want['fx-tiktok'].notes = tkNotes;
  await T(Tb, () => window.__t.rvField('fx-tiktok', 'notes', false)); await run(Tb); await run(P);
  want['fx-blank'].notes = fb.notes;

  // ---------- 5. T-M15: every field, on both devices and in the cloud ----------
  for (const [name, p] of [['phone', P], ['tablet', Tb]]) {
    d = diffRecords(want, byId(await recs(p)), { ignore: IGNORE });
    ok(d.length === 0, 'T-M15 ' + name + ': every field of every recipe is what it should be (future fields included)' + (d.length ? ': ' + d.slice(0, 4).join(' | ') : ''));
    ok(await hasPhoto(p, 'fx-web'), name + ': the photo is there');
  }
  L = env.latest();
  d = diffRecords(want, byId(L.recipes), { ignore: IGNORE });
  ok(d.length === 0 && L.syncv === 3, 'the cloud copy holds the same fields' + (d.length ? ': ' + d.slice(0, 4).join(' | ') : ''));
  const rvc = async p => T(p, () => [window.__t.syncCounts().review, JSON.stringify((window.__t.Store.recipes.get('fx-web')._y.alt || {}).madeCount) + ' log:' + window.__t.SY.log.filter(x => /fx-web|Mexican|times made/i.test(x.t)).map(x => x.t).join(' / '), window.__t.list().filter(r => r._y && r._y.alt).map(r => r.id + ':' + Object.keys(r._y.alt).join('+')).join(','), Object.keys(window.__t.SY.rv).join(',')]);
  const rp = await rvc(P), rt = await rvc(Tb);
  ok(rp[0] === 1 && rt[0] === 1, 'one review item left on both (fx-blank notes), on purpose for the rollback drill -> phone ' + JSON.stringify(rp) + ' tablet ' + JSON.stringify(rt));

  // ---------- 6. T-R1: rollback drill (app and server together) and back again ----------
  env.server = 'old';
  await swap(P, 8781, 'old'); await swap(Tb, 8782, 'old');
  const e0 = errs.length;
  ok(!(await isNew(P)) && (await recs(P)).length === Object.keys(want).length && (await recs(Tb)).length === Object.keys(want).length, 'T-R1: the real 2.6 build opens storage the new sync wrote: every recipe is there');
  ok((await one(P, 'fx-web')).madeCount === want['fx-web'].madeCount && (await one(P, 'fx-blank'))._y.alt.notes, '2.6 shows the right Made it count, and the unresolved review (alt) is still stored');
  await run(P); await run(Tb);
  await edit(P, 'fx-web', { title: 'Renamed on 2.6 during the rollback' }); await T(P, () => window.__t.markMade('fx-shot'));
  await run(P); await run(Tb);
  const rw = await one(Tb, 'fx-web');
  ok(rw.title === 'Renamed on 2.6 during the rollback' && rw._y && rw._y.made, '2.6 syncs with the 2.6 server; its edits keep the new fields (_y) on the record');
  ok(errs.length === e0 && !/needs to update/.test(await panel(P)), 'no page errors on 2.6, and it isn\'t refused (the 2.6 server ignores the move marker)');
  want['fx-web'].title = 'Renamed on 2.6 during the rollback'; want['fx-shot'].madeCount = (want['fx-shot'].madeCount || 0) + 1;
  // back to the new app and server: nothing counted twice, the review comes back, the 2.6 edits stay
  env.server = 'new';
  await swap(P, 8781, 'new'); await swap(Tb, 8782, 'new');
  await run(P); await run(Tb); await run(P); await run(Tb);
  for (const [name, p] of [['phone', P], ['tablet', Tb]]) {
    d = diffRecords(want, byId(await recs(p)), { ignore: IGNORE });
    ok(d.length === 0, 'after re-upgrading, ' + name + ' has every field right (2.6 rename kept, Made it +1 counted once)' + (d.length ? ': ' + d.slice(0, 4).join(' | ') : ''));
    ok((await T(p, () => window.__t.syncCounts().review)) >= 1, name + ': the unresolved review is back');
  }
  L = env.latest();
  ok(L.syncv === 3 && L.recipes.find(r => r.id === 'fx-shot').madeCount === want['fx-shot'].madeCount, 'the cloud is on the new format again with the right counts');

  // ---------- 7. migration races: two new devices press "All my devices are updated" at the same moment ----------
  env.useStore(require('./lib/blobstore').makeStore());
  env.listen(8783, 'old'); env.listen(8784, 'new'); env.listen(8785, 'new');
  const O = await env.device(b, 8783, 390, 844, errs);
  await T(O, a => { a.forEach(r => window.__t.putRecipe(r)); Object.assign(window.__t.CLOUD, { on: true, key: 'YUM-RACE-RACE-RACE-RACE' }); }, [rec('o1', 'Old 1'), rec('o2', 'Old 2')]);
  await run(O);
  const A = await env.device(b, 8784, 390, 844, errs), B = await env.device(b, 8785, 800, 1280, errs);
  for (const [D, id] of [[A, 'a1'], [B, 'b1']]) await T(D, a => { window.__t.putRecipe(a.r); Object.assign(window.__t.CLOUD, { on: true, key: 'YUM-RACE-RACE-RACE-RACE' }); }, { r: rec(id, id) });
  await run(A); await run(B);
  ok(await T(A, () => window.__t.SY.hold) && await T(B, () => window.__t.SY.hold), 'two updated devices both hold (an old one wrote the cloud)');
  // the old device saves at the same moment as both new ones move
  await edit(O, 'o1', { notes: 'old, racing' });
  const mig = D => T(D, async () => { const t = window.__t; const r = await fetch('https://yumyumtumtum.vercel.app/api/backup?op=migrate&dev=' + t.SY.dev + '&ver=2.7&sv=3', { method: 'POST', headers: { 'x-backup-key': t.CLOUD.key, 'content-type': 'application/json' }, body: '{}' }); const j = await r.json(); if (j.ok) { t.SY.migrated = true; t.SY.hold = false; } return t.syncRun(true); });
  await Promise.all([mig(A), mig(B), run(O)]);
  await run(A); await run(B); await run(A);
  const raced = env.latest();
  const oNotes = raced.recipes.find(r => r.id === 'o1').notes;
  ok(['o1', 'o2', 'a1', 'b1'].every(id => raced.recipes.some(r => r.id === id)) && await T(A, () => window.__t.list().filter(r => !r.sample).length) === 4 && await T(B, () => window.__t.list().filter(r => !r.sample).length) === 4, 'migration race: both moves and the old save at once: every recipe ends up on both new devices and in the cloud');
  const oRefused = /needs to update/.test(await panel(O));
  ok(oNotes === 'old, racing' ? true : oRefused && (await one(O, 'o1')).notes === 'old, racing', 'the old device\'s save either landed before the move (and was kept) or was refused with its edit still on it -> ' + (oNotes === 'old, racing' ? 'landed' : 'refused, kept'));

  // ---------- 8. T-L4: one device only: the button moves it, no hold left ----------
  env.useStore(require('./lib/blobstore').makeStore());
  env.listen(8786, 'old');
  const S1 = await env.device(b, 8786, 390, 844, errs);
  await T(S1, a => { window.__t.putRecipe(a); Object.assign(window.__t.CLOUD, { on: true, key: 'YUM-SOLO-SOLO-SOLO-SOLO' }); }, rec('s1', 'Solo'));
  await run(S1); await swap(S1, 8786, 'new'); await run(S1);
  ok(await T(S1, () => window.__t.SY.hold), 'T-L4: a single updated device holds at first');
  await T(S1, () => window.__t.go({ name: 'me' })); await S1.waitForTimeout(300);
  await S1.click('[data-act="syncmigrate"]'); await S1.waitForTimeout(300); await S1.click('#dlg-yes'); await S1.waitForTimeout(2000);
  ok(!(await T(S1, () => window.__t.SY.hold)) && env.latest().syncv === 3 && /Synced/.test(await panel(S1)), 'it taps "All my devices are updated": moved, Synced, no hold left');

  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await b.close(); env.close();
  console.log(fails ? fails + ' FAILED' : 'All legacy harness checks passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
