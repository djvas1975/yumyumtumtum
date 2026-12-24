// Regression tests for ChatGPT's QA of 0.5b v0.9 (commit 2e0160c), offline part: an open deletion conflict ("deleted on
// your other device, but it has changes from this device") must stay open, with the recipe kept, over repeated syncs and a
// rollback to 2.6 and back, until Dave answers Keep it or Delete. The app part (restarts, the real 2.6 build, the
// answers, and the confirmation messages) is tests/qa-v10.playwright.js. The checks marked * failed on 2e0160c.
// Run: node tests/qa-v10.test.js
const S = require('../lib/sync.js');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) { passes++; console.log('PASS ' + m); } else { fails++; console.log('FAIL ' + m); } };
const iso = ms => new Date(ms).toISOString();
const T0 = Date.parse('2026-12-23T12:00:00Z');
const clk = dev => ({ dev, w: 0, c: 0, off: 0 });
const deep = v => JSON.parse(JSON.stringify(v));
const rec = (id, extra) => Object.assign({ id, title: 'Recipe ' + id, notes: '', ingredients: ['x'], steps: ['y'], rating: 0, madeCount: 0, createdAt: iso(T0 - 9e8), updatedAt: iso(T0 - 9e8) }, extra || {});
const edit = (r, ch, h, at) => S.stampEdit(r, Object.assign({}, r, ch, { updatedAt: iso(at) }), h, at);
const FILL = Array.from({ length: 9 }, (_, i) => rec('f' + i)); // "an existing recipe and nine unrelated recipes"
const tms = v => (typeof v === 'number' ? v : Date.parse(v) || 0);
// 2.6's own rule (tools/app.html at 7780dc9, syncApply): a local copy is deleted when the delete's time is at or after
// its updatedAt (and the cloud has no newer copy)
const rule26Deletes = (L, goneAt) => !L || (!!goneAt && tms(goneAt) >= tms(L.updatedAt || L.createdAt)); // no copy left counts as deleted

// One sync on the device, the way the app does it: merge, apply, keep the open questions (the app's Review list keeps a
// "deleted there" item while the merge brings it back, and passes the open ones in as st.pend), save when something
// changed, and the saved copy becomes the base for the next sync.
function sync(dev, cloud, now) {
  const m = S.mergeBox(dev.base, { recipes: dev.local, collections: [], settings: {}, gone: dev.gone, gonev: dev.gonev },
    cloud, { known: dev.known, lastPull: dev.lastPull, held: dev.held || {}, keep: dev.keep || {}, pend: dev.pend || {} }, { hlc: dev.h, now });
  dev.local = m.recipes; dev.gone = Object.assign({}, m.gone); dev.gonev = Object.assign({}, m.gonev); dev.held = m.held || {};
  const pend = {}; m.reviews.forEach(x => { if (x.kind === 'del' && x.where === 'there') pend[x.id] = 1; }); dev.pend = pend;
  if (m.changed) { cloud = { recipes: deep(m.send), collections: [], settings: {}, gone: Object.assign({}, m.gone), gonev: Object.assign({}, m.gonev) }; dev.keep = {}; }
  dev.base = { recipes: Object.fromEntries(cloud.recipes.map(r => [r.id, deep(r)])), cols: {}, settings: {} };
  dev.known = cloud.recipes.map(r => r.id); dev.lastPull = now;
  return { m, cloud };
}
const has = (dev, id) => dev.local.find(r => r.id === id);
const asked = (m, id) => m.reviews.some(x => x.kind === 'del' && x.where === 'there' && x.id === id);

// the phone has V0 synced (with nine others), edits it without sending, then a delete of V0 arrives from another device
function start(marker, delOff) {
  const V0 = edit(rec('d1'), { notes: 'v0' }, clk('x'), T0);
  const all = [V0].concat(FILL);
  const dev = { h: clk('phone'), local: deep(all), gone: {}, gonev: {}, base: { recipes: Object.fromEntries(all.map(r => [r.id, deep(r)])), cols: {}, settings: {} }, known: all.map(r => r.id), lastPull: T0 + 1e3 };
  const mine = edit(V0, { notes: 'changed here, not sent yet' }, dev.h, T0 + 60e3);
  dev.local = dev.local.map(r => (r.id === 'd1' ? mine : r));
  const delAt = T0 + 120e3 + (delOff || 0); // the delete happens after the edit (on the deleting device's clock)
  const cloud = { recipes: deep(FILL), collections: [], settings: {}, gone: { 'r:d1': delAt }, gonev: marker === 'version' ? { 'r:d1': S.stampOf(V0) } : {} };
  return { dev, cloud, mine, delAt };
}

// ================= 1. the conflict stays open over repeated syncs =================
for (const [label, marker, off] of [['2.6 delete (time only)', 'legacy', 0], ['2.6 delete, its clock 2 h fast', 'legacy', 2 * 3600e3], ['2.6 delete, its clock 2 h slow', 'legacy', -2 * 3600e3], ['0.5b delete (version)', 'version', 0], ['0.5b delete, its clock 2 h fast', 'version', 2 * 3600e3]]) {
  let { dev, cloud, mine, delAt } = start(marker, off);
  let r = sync(dev, cloud, T0 + 180e3); cloud = r.cloud;
  ok(has(dev, 'd1') && has(dev, 'd1').notes === mine.notes && asked(r.m, 'd1'), '1 (' + label + '): first sync: the edited recipe is kept and asked about');
  let stays = true, askedAll = true, notSent = true;
  for (let i = 2; i <= 8; i++) {
    r = sync(dev, cloud, T0 + 180e3 + i * 60e3); cloud = r.cloud;
    if (!has(dev, 'd1') || has(dev, 'd1').notes !== mine.notes) stays = false;
    if (!asked(r.m, 'd1')) askedAll = false;
    if (cloud.recipes.some(x => x.id === 'd1')) notSent = false;
  }
  ok(stays, '1* (' + label + '): syncs 2 to 8 without an answer: the edited recipe is still here, unchanged');
  ok(askedAll, '1* (' + label + '): and the question comes back on every sync (it never disappears)');
  ok(notSent && cloud.gone['r:d1'], '1 (' + label + '): while it waits, nothing is decided for the other device (not sent back, the delete stays)');
  // ---- 2.6's rule after a rollback: the kept copy is newer than the delete, so 2.6 keeps it
  const kept = has(dev, 'd1');
  ok(!rule26Deletes(kept, delAt), '2* (' + label + '): after a rollback, 2.6\'s own rule keeps the copy (its updatedAt ' + (kept ? kept.updatedAt : 'none: the copy is gone') + ' is after the delete ' + iso(tms(delAt)) + ')');
  ok(!!kept && S.stampOf(kept) === S.stampOf(mine) && S.stampOf(kept, 'notes') === S.stampOf(mine, 'notes'), '2 (' + label + '): moving updatedAt doesn\'t change the recipe\'s version or field stamps (nothing counts as edited)');
}

// ================= 3. rollback to 2.6 and back =================
{
  let { dev, cloud, delAt } = start('legacy', 0);
  let r = sync(dev, cloud, T0 + 180e3); cloud = r.cloud;
  // 2.6 runs on this device: it keeps the copy (rule above) and sends its whole box, the delete marker included
  const kept = deep(has(dev, 'd1'));
  ok(!rule26Deletes(kept, delAt), '3*: on 2.6 the kept copy survives the 2.6 sync');
  cloud = { recipes: deep(FILL).concat([kept]), collections: [], settings: {}, gone: Object.assign({}, cloud.gone), gonev: Object.assign({}, cloud.gonev) };
  // back on 0.5b: the Review list (kept in this app's own storage, which 2.6 doesn't touch) still has the question
  r = sync(dev, cloud, T0 + 9e5); cloud = r.cloud;
  ok(has(dev, 'd1') && asked(r.m, 'd1'), '3*: back on 0.5b, the recipe is here and the question is still open');
  ok(cloud.recipes.some(x => x.id === 'd1') && cloud.gone['r:d1'], '3: the copy 2.6 sent stays in the cloud and the delete stays undecided');
  for (let i = 1; i <= 3; i++) { r = sync(dev, cloud, T0 + 9e5 + i * 6e4); cloud = r.cloud; }
  ok(has(dev, 'd1') && asked(r.m, 'd1'), '3*: and stays so over 3 more syncs');
  // control: a device with no open question, with the same untouched copies, applies the delete as before
  const m0 = S.mergeBox(null, { recipes: deep(cloud.recipes), collections: [], settings: {}, gone: {}, gonev: {} }, cloud, { known: cloud.recipes.map(x => x.id), lastPull: T0 + 9e5 }, { hlc: clk('other'), now: T0 + 1e6 });
  ok(m0.deleted.includes('d1') || !m0.recipes.some(x => x.id === 'd1'), '3: control: without an open question, a delete still applies as before');
}

// ================= 4. Dave answers =================
{
  // Keep it: the recipe goes up, the delete is dropped, and no question is left
  let { dev, cloud } = start('legacy', 0);
  let r = sync(dev, cloud, T0 + 180e3); cloud = r.cloud;
  r = sync(dev, cloud, T0 + 240e3); cloud = r.cloud;
  dev.keep = { d1: 1 }; dev.pend = {};
  r = sync(dev, cloud, T0 + 300e3); cloud = r.cloud;
  ok(cloud.recipes.some(x => x.id === 'd1' && x.notes === 'changed here, not sent yet') && !cloud.gone['r:d1'] && !asked(r.m, 'd1'), '4* Keep it: the edited recipe goes to the cloud, the delete is dropped, nothing left to answer');
  for (let i = 1; i <= 3; i++) { r = sync(dev, cloud, T0 + 300e3 + i * 6e4); cloud = r.cloud; }
  ok(has(dev, 'd1') && cloud.recipes.some(x => x.id === 'd1') && !r.m.reviews.length, '4 Keep it: it stays, and no question comes back');
  // the other device (the one that deleted it) gets it back without being asked again
  const kept = cloud.recipes.find(x => x.id === 'd1');
  const other = { h: clk('tablet'), local: deep(FILL), gone: { 'r:d1': T0 + 120e3 }, gonev: {}, base: { recipes: Object.fromEntries(FILL.map(r => [r.id, deep(r)])), cols: {}, settings: {} }, known: FILL.map(r => r.id), lastPull: T0 + 130e3 };
  const ro = sync(other, cloud, T0 + 5e5);
  ok(has(other, 'd1') && has(other, 'd1').notes === kept.notes, '4 Keep it: the device that deleted it gets the kept recipe back');
  ok(!rule26Deletes(kept, T0 + 120e3), '4 Keep it: a 2.6 device would take it too (newer than its delete)');
  void ro;
}
{
  // Keep it on a phone whose clock is 2 hours slow: the keep still counts as after the delete, on the other device too
  let { dev, cloud } = start('legacy', 0);
  dev.h.off = -2 * 3600e3;
  let r = sync(dev, cloud, T0 + 180e3); cloud = r.cloud;
  dev.keep = { d1: 1 }; dev.pend = {};
  r = sync(dev, cloud, T0 + 300e3); cloud = r.cloud;
  const kept = cloud.recipes.find(x => x.id === 'd1');
  ok(kept && String(kept._y && kept._y.kept) > S.hlcNow({ dev: 'legacy', w: 0, c: 0, off: 0 }, T0 + 120e3).slice(0, 13), '4* Keep it, phone clock 2 h slow: the keep is stamped after the delete it answers');
  const other = { h: clk('tablet'), local: deep(FILL), gone: { 'r:d1': T0 + 120e3 }, gonev: {}, base: { recipes: Object.fromEntries(FILL.map(x => [x.id, deep(x)])), cols: {}, settings: {} }, known: FILL.map(x => x.id), lastPull: T0 + 130e3 };
  const ro = sync(other, cloud, T0 + 5e5);
  ok(has(other, 'd1') && !ro.m.reviews.length && !ro.cloud.gone['r:d1'], '4* Keep it, phone clock 2 h slow: the device that deleted it takes it back without asking, and its delete is dropped');
}
{
  // a held mass deletion answered "Keep them": the device that deleted them takes them back (not deleted again)
  const rs = Array.from({ length: 10 }, (_, i) => rec('m' + i));
  const dev = { h: clk('phone'), local: deep(rs), gone: {}, gonev: {}, base: { recipes: Object.fromEntries(rs.map(x => [x.id, deep(x)])), cols: {}, settings: {} }, known: rs.map(x => x.id), lastPull: T0 };
  const gone = {}; rs.slice(0, 4).forEach(x => { gone['r:' + x.id] = T0 + 1e3; });
  let cloud = { recipes: deep(rs.slice(4)), collections: [], settings: {}, gone, gonev: {} };
  let r = sync(dev, cloud, T0 + 2e3); cloud = r.cloud;
  ok(!!r.m.mass && dev.local.length === 10, '4: 4 of 10 deleted elsewhere at once: held here');
  dev.keep = Object.fromEntries(rs.slice(0, 4).map(x => [x.id, 1])); dev.held = {};
  r = sync(dev, cloud, T0 + 3e3); cloud = r.cloud;
  const other = { h: clk('tablet'), local: deep(rs.slice(4)), gone: Object.assign({}, gone), gonev: {}, base: { recipes: Object.fromEntries(rs.slice(4).map(x => [x.id, deep(x)])), cols: {}, settings: {} }, known: rs.slice(4).map(x => x.id), lastPull: T0 + 1500 };
  const ro = sync(other, cloud, T0 + 4e3);
  ok(other.local.length === 10 && ro.cloud.recipes.length === 10, '4* "Keep them": the device that deleted them takes all 4 back, and its next save keeps them');
}
{
  // Delete: gone here, stays gone everywhere, no question left
  let { dev, cloud } = start('legacy', 0);
  let r = sync(dev, cloud, T0 + 180e3); cloud = r.cloud;
  const cur = has(dev, 'd1');
  dev.local = dev.local.filter(x => x.id !== 'd1'); dev.gone['r:d1'] = T0 + 240e3; dev.gonev['r:d1'] = S.goneVersion(cur); dev.pend = {};
  for (let i = 0; i < 4; i++) { r = sync(dev, cloud, T0 + 300e3 + i * 6e4); cloud = r.cloud; }
  ok(!has(dev, 'd1') && !cloud.recipes.some(x => x.id === 'd1') && cloud.gone['r:d1'] && !r.m.reviews.length, '4 Delete: gone here and in the cloud, the delete kept, nothing left to answer');
}

// ================= 5. settled by the other device while it waits =================
{
  let { dev, cloud } = start('legacy', 0);
  let r = sync(dev, cloud, T0 + 180e3); cloud = r.cloud;
  // the other device changes its mind: it brings the recipe back with a new edit, and the delete is dropped
  const back = edit(rec('d1', { notes: 'v0' }), { notes: 'brought back on the other device' }, clk('tablet'), T0 + 4e5);
  cloud = { recipes: deep(FILL).concat([back]), collections: [], settings: {}, gone: {}, gonev: {} };
  r = sync(dev, cloud, T0 + 5e5); cloud = r.cloud;
  ok(has(dev, 'd1') && !asked(r.m, 'd1'), '5: brought back on the other device while it waited: the recipe is kept and the question is settled');
}

// ================= 6. a kept copy that 2.6 changed is still read as 2.6's change =================
{
  const V0 = edit(rec('d2'), { notes: 'v0' }, clk('x'), T0);
  const legacyChanged = Object.assign({}, V0, { notes: 'changed on 2.6', updatedAt: iso(T0 + 50e3) }); // _y.at no longer matches
  const kp = S.keepPast || (x => x);
  const k = kp(legacyChanged, T0 + 120e3, T0 + 180e3);
  ok(tms(k.updatedAt) > T0 + 120e3 && S.stampOf(k) === S.stampOf(legacyChanged) && S.stampOf(k, 'notes') === S.stampOf(legacyChanged, 'notes'), '6: a copy 2.6 changed keeps 2.6\'s edit time as its version when moved past the delete');
  ok(!!S.keepPast && kp(k, T0 + 120e3, T0 + 2e5) === k, '6: moving it is done once (a copy already newer than the delete is left alone)');
}

console.log(passes + ' passed, ' + fails + ' failed');
console.log(fails ? 'SOME v1.0 CHECKS FAILED' : 'All v1.0 offline checks passed');
process.exit(fails ? 1 : 0);
