// Regression tests for the five release blockers ChatGPT's QA found in 0.5b v0.8 (commit a6eeff8), offline part:
// the server (blocker 1: migration protection, incl. interrupted and in-flight requests) and the sync engine (blockers 2
// and 3: edit versus delete, the mass-deletion and shrink thresholds). Blockers 4 and 5 (photo status, backup recovery)
// are app code: tests/qa-blockers.playwright.js. Each check failed on a6eeff8 and passes with the corrective patch.
// Run: node tests/qa-blockers.test.js
const path = require('path'), fs = require('fs'), Module = require('module'), crypto = require('crypto');
const { makeStore, call } = require('./lib/blobstore');
const S = require('../lib/sync.js');
const R = path.join(__dirname, '..');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) { passes++; console.log('PASS ' + m); } else { fails++; console.log('FAIL ' + m); } };

function loadBackup() {
  const file = path.join(R, 'api', 'backup.loaded-for-test.js');
  const m = new Module(file, module); m.filename = file; m.paths = Module._nodeModulePaths(path.dirname(file));
  m._compile(fs.readFileSync(path.join(R, 'api', 'backup.js'), 'utf8'), file);
  return m.exports;
}
const fresh = store => { const a = loadBackup(); a._setBlob(store); return a; };
process.env.BLOB_STORE_ID = 'store_test'; delete process.env.VERCEL_ENV;
const KEY = 'YUM-ABCD-EFGH-JKMN-PQRS';
const H = s => crypto.createHash('sha256').update(s).digest('hex');
const home = 'backup/u/' + H('yyt:' + KEY.replace(/^YUM/, '').replace(/[^0-9A-Z]/g, '')).slice(0, 32) + '/';
const LATEST = home + 'latest.json', MARK = home + 'migrated.json';
const hdr = { 'x-backup-key': KEY };
const legacyBox = (n, extra) => Object.assign({ app: 'yumyumtumtum', version: 2, recipes: Array.from({ length: n }, (_, i) => ({ id: 'r' + i, title: 'R' + i })) }, extra || {});
const newBox = (n, extra) => legacyBox(n, Object.assign({ syncv: 3, wid: 'w' + Math.random().toString(36).slice(2, 8), chain: [], by: { dev: 'phone', ver: '2.7' } }, extra || {}));
const isNew = store => { const t = store.text(LATEST); return !!t && JSON.parse(t).syncv === 3; };

(async () => {
  // ================= blocker 1: migration protection =================
  // 1a. the marker write fails during the new app's first save: nothing new-format is written, an old app can't get any
  {
    const store = makeStore(), api = fresh(store);
    store.fail('put', 'unknown', 'migrated.json');
    const s = await call(api, { method: 'POST', query: { op: 'save', if: 'none', sv: '3' }, headers: hdr, body: newBox(3) });
    ok(!s.body.ok && !isNew(store), '1a: the move marker can\'t be written during the first new-format save -> not ok, and no new-format copy is written (got ' + JSON.stringify({ ok: s.body.ok, unknown: s.body.unknown }) + ')');
    const p = await call(api, { query: { op: 'pull' }, headers: hdr });
    ok(!(p.body.backup && p.body.backup.syncv === 3), '1a: an old app pulling afterwards never receives new-format data');
    const e0 = store.etag(LATEST);
    const o = await call(api, { method: 'POST', query: { op: 'save', if: p.body.etag || 'none' }, headers: hdr, body: legacyBox(1, { who: 'old app' }) });
    ok(!isNew(store) || store.etag(LATEST) === e0, '1a: and can\'t overwrite new-format data');
  }
  // 1b. a new-format save over an old app's copy, with no marker yet and the marker write failing: nothing written
  {
    const store = makeStore(), api = fresh(store);
    const o = await call(api, { method: 'POST', query: { op: 'save', if: 'none' }, headers: hdr, body: legacyBox(2) });
    store.fail('put', 'unknown', 'migrated.json');
    const s = await call(api, { method: 'POST', query: { op: 'save', if: o.body.etag, sv: '3' }, headers: hdr, body: newBox(3) });
    ok(!s.body.ok && !isNew(store), '1b: new-format data is never written before the move marker is confirmed (marker write failed -> not ok, nothing written)');
    const s2 = await call(api, { method: 'POST', query: { op: 'save', if: o.body.etag, sv: '3' }, headers: hdr, body: newBox(3) });
    ok(s2.body.ok && isNew(store) && store.files.has(MARK), '1b: on the next try the marker is written first, then the copy');
  }
  // 1c. the marker can't be read: fail closed (no new-format write)
  {
    const store = makeStore(), api = fresh(store);
    const o = await call(api, { method: 'POST', query: { op: 'save', if: 'none' }, headers: hdr, body: legacyBox(2) });
    store.fail('head', 'unknown', 'migrated.json');
    const s = await call(api, { method: 'POST', query: { op: 'save', if: o.body.etag, sv: '3' }, headers: hdr, body: newBox(3) });
    ok(!s.body.ok && s.body.unknown && !isNew(store), '1c: the move marker can\'t be read -> "unknown", nothing written');
  }
  // 1d. an old app's pull passes the marker check, pauses, the person moves and saves new-format data, the pull resumes
  {
    const store = makeStore(), api = fresh(store);
    const o = await call(api, { method: 'POST', query: { op: 'save', if: 'none' }, headers: hdr, body: legacyBox(2) });
    const h = store.hold('get', 'latest.json');
    const pull = call(api, { query: { op: 'pull' }, headers: hdr });
    await h.reached;
    await call(api, { method: 'POST', query: { op: 'migrate', sv: '3', dev: 'tab', ver: '2.7' }, headers: hdr });
    const n = await call(api, { method: 'POST', query: { op: 'save', if: o.body.etag, sv: '3' }, headers: hdr, body: newBox(4) });
    h.release();
    const p = await pull;
    ok(n.body.ok && isNew(store) && !(p.body.backup && p.body.backup.syncv === 3) && p.body.needsUpdate === true, '1d: an old app\'s pull that was in flight when the person moved gets "needs to update", not the new-format data');
  }
  // 1e. the same for an old app's restore ("Bring back an older copy" -> get latest)
  {
    const store = makeStore(), api = fresh(store);
    const o = await call(api, { method: 'POST', query: { op: 'save', if: 'none' }, headers: hdr, body: legacyBox(2) });
    const h = store.hold('get', 'latest.json');
    const get = call(api, { query: { op: 'get', day: 'latest' }, headers: hdr });
    await h.reached;
    await call(api, { method: 'POST', query: { op: 'save', if: o.body.etag, sv: '3' }, headers: hdr, body: newBox(4) });
    h.release();
    const g = await get;
    const body = typeof g.body === 'string' ? (() => { try { return JSON.parse(g.body); } catch (e) { return null; } })() : g.body;
    ok(!(body && body.syncv === 3) && body && body.needsUpdate === true, '1e: an old app\'s restore in flight when the person moved gets "needs to update", not the new-format data');
  }
  // 1f. an old app's save passes the marker check, pauses before writing, the person moves: told to update, nothing overwritten
  {
    const store = makeStore(), api = fresh(store);
    const o = await call(api, { method: 'POST', query: { op: 'save', if: 'none' }, headers: hdr, body: legacyBox(2) });
    const h = store.hold('put', 'latest.json');
    const save = call(api, { method: 'POST', query: { op: 'save', if: o.body.etag }, headers: hdr, body: legacyBox(1, { who: 'old app' }) });
    await h.reached;
    // the hold is used up by the old app's put, so the new app's own put goes through
    const n = await call(api, { method: 'POST', query: { op: 'save', if: o.body.etag, sv: '3' }, headers: hdr, body: newBox(4) });
    h.release();
    const sv = await save;
    ok(n.body.ok && isNew(store) && JSON.parse(store.text(LATEST)).who !== 'old app' && sv.body.needsUpdate === true && !sv.body.etag, '1f: an old app\'s save in flight when the person moved is told to update (no new etag handed out), and the new-format copy stays');
  }

  // ================= blocker 2: edit versus delete =================
  const iso = ms => new Date(ms).toISOString();
  const T0 = Date.parse('2026-12-23T12:00:00Z');
  const clk = dev => ({ dev, w: 0, c: 0, off: 0 });
  const deep = v => JSON.parse(JSON.stringify(v));
  const rec = (id, extra) => Object.assign({ id, title: 'Recipe ' + id, notes: '', ingredients: ['x'], steps: ['y'], rating: 0, madeCount: 0, createdAt: iso(T0 - 9e8), updatedAt: iso(T0 - 9e8) }, extra || {});
  const edit = (r, ch, h, at) => S.stampEdit(r, Object.assign({}, r, ch, { updatedAt: iso(at) }), h, at);
  const FILL = Array.from({ length: 9 }, (_, i) => rec('f' + i));
  const box = (recs, gone, gonev) => ({ recipes: recs.concat(FILL), collections: [], settings: {}, gone: gone || {}, gonev: gonev || {} });
  const baseOf = recs => ({ recipes: Object.fromEntries(recs.concat(FILL).map(r => [r.id, deep(r)])), cols: {}, settings: {} });
  // what a delete on a6eeff8 recorded (the time of the delete), and what it records now (the deleted version)
  const goneTime = (h, at) => S.hlcNow(h, at);
  const goneVer = r => (S.goneVersion ? S.goneVersion(r) : null);

  for (const [skewName, phoneOff] of [['same clocks', 0], ['phone clock 2 h fast', 2 * 3600e3], ['phone clock 2 h slow', -2 * 3600e3]]) {
    // V0 synced on both. Direction A: the tablet edits (not sent yet), then the phone deletes V0 a little later.
    const V0 = edit(rec('d1'), { notes: 'v0' }, clk('x'), T0);
    const ph = clk('phone'), tb = clk('tablet');
    const tabEdit = edit(V0, { notes: 'tablet edit, not sent yet' }, tb, T0 + 60e3);
    const markerNow = goneVer(V0) || goneTime(Object.assign(ph, { w: 0 }), T0 + 120e3 + phoneOff);
    const markerOld = goneTime(clk('phone'), T0 + 120e3 + phoneOff);      // the way a6eeff8 marked it
    for (const [label, marker] of [['version marker', markerNow], ['time marker (as a6eeff8 wrote)', markerOld]]) {
      const mA = S.mergeBox(baseOf([V0]), box([tabEdit]), box([], { 'r:d1': T0 + 120e3 + phoneOff }, { 'r:d1': marker }), { known: ['d1'] }, { hlc: tb, now: T0 + 180e3 });
      ok(mA.recipes.some(r => r.id === 'd1' && r.notes === 'tablet edit, not sent yet') && mA.reviews.some(x => x.kind === 'del' && x.id === 'd1') && !mA.deleted.includes('d1'),
        '2A (' + skewName + ', ' + label + '): deleted on the phone after the tablet\'s unsent edit: the edit is kept and asked about, never silently deleted');
    }
    // Direction B: the tablet edits and syncs; the phone (which hadn't pulled) deletes the version it had (V0) later.
    const phoneDel = { gone: { 'r:d1': T0 + 120e3 + phoneOff }, gonev: { 'r:d1': goneVer(V0) || goneTime(clk('phone'), T0 + 120e3 + phoneOff) } };
    const mB = S.mergeBox(baseOf([V0]), { recipes: FILL, collections: [], settings: {}, gone: phoneDel.gone, gonev: phoneDel.gonev }, box([tabEdit]), { known: ['d1'] }, { hlc: ph, now: T0 + 180e3 });
    ok(mB.recipes.some(r => r.id === 'd1' && r.notes === 'tablet edit, not sent yet') && mB.restored.includes('d1'), '2B (' + skewName + '): the phone deleted an older version than the cloud\'s: the tablet\'s edit comes back (asked about), the delete doesn\'t win');
    // and an untouched copy is still deleted (no false alarm)
    const mC = S.mergeBox(baseOf([V0]), box([deep(V0)]), box([], { 'r:d1': T0 + 120e3 + phoneOff }, { 'r:d1': goneVer(V0) || markerOld }), { known: ['d1'] }, { hlc: tb, now: T0 + 180e3 });
    ok(!mC.recipes.some(r => r.id === 'd1') && mC.deleted.includes('d1') && !mC.reviews.length, '2C (' + skewName + '): deleted on the phone, untouched on the tablet: the delete applies, nothing to review');
  }
  ok(typeof S.goneVersion === 'function' && S.goneVersion(edit(rec('z'), { notes: 'a' }, clk('q'), T0)) === S.stampOf(edit(rec('z'), { notes: 'a' }, clk('q'), T0)), '2: a delete records the deleted recipe\'s own version (S.goneVersion), not the time of the delete');

  // ================= blocker 3: mass-deletion and shrink thresholds (more than 10, or more than 20%) =================
  const massCase = (total, deleted) => {
    const rs = Array.from({ length: total }, (_, i) => rec('m' + i));
    const gone = {}, gonev = {}; rs.slice(0, deleted).forEach(r => { gone['r:' + r.id] = T0; gonev['r:' + r.id] = S.stampOf(r); });
    const base = { recipes: Object.fromEntries(rs.map(r => [r.id, r])), cols: {}, settings: {} };
    const m = S.mergeBox(base, { recipes: rs, collections: [], settings: {}, gone: {}, gonev: {} }, { recipes: rs.slice(deleted), collections: [], settings: {}, gone, gonev }, { known: rs.map(r => r.id) }, { hlc: clk('t'), now: T0 + 1e3 });
    return !!m.mass;
  };
  for (const [total, del, held] of [[5, 2, true], [5, 1, false], [3, 1, true], [1, 1, true], [10, 2, false], [10, 3, true], [9, 2, true], [100, 10, false], [100, 11, true], [50, 10, false], [50, 11, true], [4, 1, true]]) {
    ok(massCase(total, del) === held, '3: ' + del + ' of ' + total + ' deleted elsewhere at once (' + Math.round(del / total * 100) + '%) -> ' + (held ? 'held for review' : 'applied'));
  }
  for (const [cloudN, sendN, block] of [[5, 3, true], [5, 4, false], [10, 8, false], [10, 7, true], [100, 90, false], [100, 89, true], [3, 2, true]]) {
    const ids = n => Array.from({ length: n }, (_, i) => 's' + i);
    ok(S.shrinkCheck(ids(sendN), ids(cloudN), {}).block === block, '3: a send of ' + sendN + ' over a cloud copy of ' + cloudN + ' (none deleted here) -> ' + (block ? 'blocked' : 'allowed'));
  }
  ok(!S.shrinkCheck(['s0', 's1', 's2'], ['s0', 's1', 's2', 's3', 's4'], { 'r:s3': 1, 'r:s4': 1 }).block, '3: the same smaller send is allowed when the missing ones were deleted here');

  console.log(passes + ' passed, ' + fails + ' failed');
  console.log(fails ? 'QA blocker tests FAILED' : 'All QA blocker tests passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
