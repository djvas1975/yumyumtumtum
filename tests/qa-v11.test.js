// Regression tests for ChatGPT's QA of 0.5b v1.0 (commit df11fc6), offline part: a "Keep it" answers one delete and must
// outrank only that one. After a Keep, deleting the (unchanged) recipe again on purpose must delete it on every device,
// and the old Keep must not bring it back. A delete from a device that never saw the Keep brings it back there and asks.
// The app part (the real app on two devices, restarts) is tests/qa-v11.playwright.js. Checks marked * failed on df11fc6.
// Run: node tests/qa-v11.test.js
const S = require('../lib/sync.js');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) { passes++; console.log('PASS ' + m); } else { fails++; console.log('FAIL ' + m); } };
const iso = ms => new Date(ms).toISOString();
const T0 = Date.parse('2026-12-23T12:00:00Z');
const clk = (dev, off) => ({ dev, w: 0, c: 0, off: off || 0 });
const deep = v => JSON.parse(JSON.stringify(v));
const rec = (id, extra) => Object.assign({ id, title: 'Recipe ' + id, notes: '', ingredients: ['x'], steps: ['y'], rating: 0, madeCount: 0, createdAt: iso(T0 - 9e8), updatedAt: iso(T0 - 9e8) }, extra || {});
const edit = (r, ch, h, at) => S.stampEdit(r, Object.assign({}, r, ch, { updatedAt: iso(at) }), h, at);
const FILL = Array.from({ length: 11 }, (_, i) => rec('f' + i)); // 12 recipes in all, so one delete is never a held mass delete

// One sync on a device, the way the app does it (same as tests/qa-v10.test.js): merge, apply, the open "deleted there"
// questions go back in as st.pend, a save when something changed, and the saved copy is the next base.
function sync(dev, cloud, now) {
  const m = S.mergeBox(dev.base, { recipes: dev.local, collections: [], settings: {}, gone: dev.gone, gonev: dev.gonev },
    cloud, { known: dev.known, lastPull: dev.lastPull, held: dev.held || {}, keep: dev.keep || {}, pend: dev.pend || {} }, { hlc: dev.h, now });
  dev.local = m.recipes; dev.gone = Object.assign({}, m.gone); dev.gonev = Object.assign({}, m.gonev); dev.held = m.held || {};
  const pend = {}; m.reviews.forEach(x => { if (x.kind === 'del' && x.where === 'there') pend[x.id] = 1; }); dev.pend = pend;
  dev.rv = (dev.rv || []).concat(m.reviews.filter(x => x.kind === 'del' && x.where === 'here').map(x => x.id));
  if (m.changed) { cloud = { recipes: deep(m.send), collections: [], settings: {}, gone: Object.assign({}, m.gone), gonev: Object.assign({}, m.gonev) }; dev.keep = {}; }
  dev.base = { recipes: Object.fromEntries(cloud.recipes.map(r => [r.id, deep(r)])), cols: {}, settings: {} };
  dev.known = cloud.recipes.map(r => r.id); dev.lastPull = now;
  return { m, cloud };
}
const has = (dev, id) => dev.local.find(r => r.id === id);
const inCloud = (cloud, id) => cloud.recipes.some(r => r.id === id);
// a delete made on this device, the way the app's delRecipe does it (syncGone: the time, and the deleted version)
function del(dev, id, at) { const r = has(dev, id); dev.local = dev.local.filter(x => x.id !== id); dev.gone['r:' + id] = at; dev.gonev['r:' + id] = S.goneVersion(r); dev.pend = {}; }
const device = (name, all, off) => ({ h: clk(name, off), local: deep(all), gone: {}, gonev: {}, base: { recipes: Object.fromEntries(all.map(r => [r.id, deep(r)])), cols: {}, settings: {} }, known: all.map(r => r.id), lastPull: T0 + 1e3, rv: [] });

// The phone changes V0 (not sent); the tablet deletes V0 (a 2.6 delete, time only, or a 0.5b one); the phone keeps it;
// the tablet gets the kept recipe back. Returns both devices and the cloud, everything in sync.
function keptCase(marker, phoneOff, tabOff) {
  const V0 = edit(rec('k1'), { notes: 'v0' }, clk('x'), T0);
  const all = [V0].concat(FILL);
  const P = device('phone', all, phoneOff), Tb = device('tablet', all, tabOff);
  let cloud = { recipes: deep(all), collections: [], settings: {}, gone: {}, gonev: {} };
  P.local = P.local.map(r => (r.id === 'k1' ? edit(V0, { notes: 'changed on the phone' }, P.h, T0 + 60e3) : r));
  // the tablet deletes V0 at T0+120 s (its clock), and saves
  Tb.local = Tb.local.filter(x => x.id !== 'k1'); Tb.gone['r:k1'] = T0 + 120e3 + (tabOff || 0);
  if (marker === 'version') Tb.gonev['r:k1'] = S.goneVersion(V0);
  let r = sync(Tb, cloud, T0 + 130e3); cloud = r.cloud;
  r = sync(P, cloud, T0 + 180e3); cloud = r.cloud;                                   // kept and asked
  P.keep = { k1: 1 }; P.pend = {}; P.local = P.local.map(x => (x.id === 'k1' ? Object.assign({}, x, { _y: Object.assign({}, x._y, { kept: S.hlcNow(P.h, T0 + 200e3) }) }) : x)); // Keep it (the app's syncKept)
  r = sync(P, cloud, T0 + 210e3); cloud = r.cloud;
  r = sync(Tb, cloud, T0 + 240e3); cloud = r.cloud;                                  // the tablet takes it back
  r = sync(P, cloud, T0 + 250e3); cloud = r.cloud;
  return { P, Tb, cloud, ok0: !!has(P, 'k1') && !!has(Tb, 'k1') && inCloud(cloud, 'k1') && !Tb.rv.length };
}

for (const [label, marker, pOff, tOff] of [['2.6 delete answered', 'legacy', 0, 0], ['0.5b delete answered', 'version', 0, 0],
  ['phone clock 2 h slow', 'legacy', -2 * 3600e3, 0], ['phone clock 2 h fast', 'legacy', 2 * 3600e3, 0], ['tablet clock 2 h fast', 'version', 0, 2 * 3600e3]]) {
  // ----- the phone (which kept it) deletes it again, unchanged -----
  {
    let { P, Tb, cloud, ok0 } = keptCase(marker, pOff, tOff);
    ok(ok0, 'setup (' + label + '): kept over the first delete, back on both, nothing to answer');
    del(P, 'k1', T0 + 3e5 + pOff);
    let r = sync(P, cloud, T0 + 3.1e5); cloud = r.cloud;
    ok(!has(P, 'k1') && !inCloud(cloud, 'k1') && cloud.gone['r:k1'], '1* (' + label + '): deleted again on the phone that kept it: it stays deleted there and in the cloud (the old Keep doesn\'t bring it back)');
    r = sync(Tb, cloud, T0 + 3.2e5); cloud = r.cloud;
    ok(!has(Tb, 'k1') && !r.m.reviews.length, '1* (' + label + '): the tablet gets the delete: gone there too, nothing to answer');
    for (let i = 0; i < 3; i++) { r = sync(P, cloud, T0 + 3.3e5 + i * 1e4); cloud = r.cloud; r = sync(Tb, cloud, T0 + 3.35e5 + i * 1e4); cloud = r.cloud; }
    ok(!has(P, 'k1') && !has(Tb, 'k1') && !inCloud(cloud, 'k1') && !P.rv.length && !Tb.rv.length, '1* (' + label + '): 3 more syncs on each: still gone everywhere, no questions');
  }
  // ----- the tablet (which made the first delete, then got it back) deletes it again -----
  {
    let { P, Tb, cloud } = keptCase(marker, pOff, tOff);
    del(Tb, 'k1', T0 + 3e5 + tOff);
    let r = sync(Tb, cloud, T0 + 3.1e5); cloud = r.cloud;
    ok(!has(Tb, 'k1') && !inCloud(cloud, 'k1'), '2* (' + label + '): deleted again on the tablet: it stays deleted there and in the cloud');
    r = sync(P, cloud, T0 + 3.2e5); cloud = r.cloud;
    ok(!has(P, 'k1') && !r.m.reviews.length, '2* (' + label + '): the phone that kept it gets this new delete: gone, nothing to answer');
  }
}

// ----- a later delete from a device that never saw the Keep: back on that device, and asked about (never silent) -----
{
  let { P, cloud } = keptCase('legacy', 0, 0);
  const V0 = edit(rec('k1'), { notes: 'v0' }, clk('x'), T0);
  // a third device synced long ago (it has V0 and never saw the Keep), deletes it after the Keep
  const C = device('old-tablet', [V0].concat(FILL), 0);
  del(C, 'k1', T0 + 4e5);
  let r = sync(C, cloud, T0 + 4.1e5); cloud = r.cloud;
  ok(!!has(C, 'k1') && C.rv.includes('k1') && inCloud(cloud, 'k1'), '3* a device that never saw the Keep deletes it: it comes back there and is asked about (not silently)');
  r = sync(P, cloud, T0 + 4.2e5); cloud = r.cloud;
  ok(!!has(P, 'k1'), '3: and it stays on the phone that kept it until that question is answered');
}

// ----- controls: what v1.0 got right still holds -----
{
  const { ok0 } = keptCase('legacy', 0, 0);
  ok(ok0, '4: Keep it still brings the recipe back on the device that deleted it, without asking');
  const V0 = edit(rec('k2'), { notes: 'v0' }, clk('x'), T0);
  const r0 = Object.assign({}, V0, { _y: Object.assign({}, V0._y, { kept: S.hlcNow(clk('p'), T0 + 5e3) }) });
  ok(S.goneVersion(r0) === r0._y.kept && S.goneVersion(V0) === S.stampOf(V0), '4: a delete of a kept recipe records the Keep as part of the deleted version; any other delete records the recipe\'s own version');
  // a plain delete of an untouched recipe, no Keep anywhere: applies as before
  const all = [V0].concat(FILL);
  const A = device('a', all), B = device('b', all);
  let cloud = { recipes: deep(all), collections: [], settings: {}, gone: {}, gonev: {} };
  del(A, 'k2', T0 + 6e4); let r = sync(A, cloud, T0 + 7e4); cloud = r.cloud; r = sync(B, cloud, T0 + 8e4);
  ok(!has(A, 'k2') && !has(B, 'k2') && !r.m.reviews.length, '4: a plain delete with no Keep in its past applies on both, nothing to answer');
}

console.log(passes + ' passed, ' + fails + ' failed');
console.log(fails ? 'SOME v1.1 CHECKS FAILED' : 'All v1.1 offline checks passed');
process.exit(fails ? 1 : 0);
