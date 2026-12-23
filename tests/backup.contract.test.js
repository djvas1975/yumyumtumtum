// The backup server against a pretend store that follows Vercel Blob's documented rules (tests/lib/blobstore.js).
// Run: node tests/backup.contract.test.js
//
// Part A (must pass): for Artistry the branch's api/backup.js answers every request exactly like the 2.6 one
//   (tests/fixtures/backup-2.6.js, copied from commit 7780dc9), store call for store call (spec v0.4 T-A1).
// Part B (0.5b, YumYum): the 2.6 weak spots E1-E5 and the SDK-retry case (spec v0.4 1.1, 1.2), which 0.5a recorded
//   as KNOWN, now each check the new contract (spec v0.4 2.1). Then the rest of 2.1: old-app gating, photos by
//   content hash, fail-closed answers.
const path = require('path'), fs = require('fs'), Module = require('module');
const { makeStore, call } = require('./lib/blobstore');
const R = path.join(__dirname, '..');

let fails = 0, passes = 0;
const ok = (c, m) => { if (c) { passes++; console.log('PASS ' + m); } else { fails++; console.log('FAIL ' + m); } };
const known = (c, m) => { if (c) { passes++; console.log('KNOWN ' + m); } else { fails++; console.log('FAIL (2.6 behavior changed) ' + m); } };

// load a copy of a backup.js source as if it sat in api/, with its own module state
function loadBackup(src) {
  const file = path.join(R, 'api', 'backup.loaded-for-test.js');
  const m = new Module(file, module); m.filename = file; m.paths = Module._nodeModulePaths(path.dirname(file));
  m._compile(src, file);
  return m.exports;
}
const SRC_26 = fs.readFileSync(path.join(__dirname, 'fixtures', 'backup-2.6.js'), 'utf8');
const SRC_NEW = fs.readFileSync(path.join(R, 'api', 'backup.js'), 'utf8');
const fresh = (src, store) => { const a = loadBackup(src); a._setBlob(store); return a; };

process.env.BLOB_STORE_ID = 'store_test';
delete process.env.VERCEL_ENV; // offline tests: no VERCEL_ENV, fake store swapped in

const YUM = 'YUM-ABCD-EFGH-JKMN-PQRS', YUM2 = 'YUM-TTTT-UUUU-VVVV-WWWW', ART = 'ART-ABCD-EFGH-JKMN-PQRS';
const yb = (n, extra) => Object.assign({ app: 'yumyumtumtum', version: 2, recipes: Array.from({ length: n }, (_, i) => ({ id: 'r' + i, title: 'R' + i })) }, extra || {});
const ab = n => ({ app: 'brushglue', pins: Array.from({ length: n }, (_, i) => ({ id: 'p' + i })) });

// a scripted session; returns the answers (without times) and the store's call log
async function session(src, steps) {
  const store = makeStore(); const api = fresh(src, store); const answers = [];
  for (const s of steps) {
    const out = await call(api, s);
    // times ("at", from the clock) differ run to run; everything else must match exactly
    let b = out.body; if (b && typeof b === 'object' && !Buffer.isBuffer(b)) b = JSON.parse(JSON.stringify(b, (k, v) => (k === 'at' ? 'TIME' : v)));
    answers.push({ status: out.status, body: Buffer.isBuffer(b) ? 'bytes:' + b.length : b });
  }
  return { answers, ops: store.ops.slice() };
}

(async () => {
  // ---------------- Part A: identical behavior ----------------
  const artSteps = [
    { method: 'POST', query: { app: 'artistry', op: 'save', day: '2026-12-19', daily: '1' }, headers: { 'x-backup-key': ART }, body: ab(3) },
    { method: 'POST', query: { app: 'artistry', op: 'photo', id: 'p0_m1' }, headers: { 'x-backup-key': ART, 'x-photo-type': 'image/png' }, body: Buffer.from('pngbytes') },
    { method: 'POST', query: { app: 'artistry', op: 'save', day: '2026-12-20', daily: '1' }, headers: { 'x-backup-key': ART }, body: ab(4) },
    { method: 'POST', query: { app: 'artistry', op: 'save', day: '2026-12-20' }, headers: { 'x-backup-key': ART }, body: ab(5) },
    { query: { app: 'artistry', op: 'info' }, headers: { 'x-backup-key': ART } },
    { query: { app: 'artistry', op: 'get', day: 'latest' }, headers: { 'x-backup-key': ART } },
    { query: { app: 'artistry', op: 'get', day: '2026-12-19' }, headers: { 'x-backup-key': ART } },
    { query: { app: 'artistry', op: 'photo', id: 'p0_m1' }, headers: { 'x-backup-key': ART } },
    { query: { app: 'artistry', op: 'pull' }, headers: { 'x-backup-key': ART } },
    { query: { app: 'artistry', op: 'info' }, headers: { 'x-backup-key': 'ART-WRONG-CODE-1234-5678' } },
    { method: 'POST', query: { app: 'artistry', op: 'save' }, headers: { 'x-backup-key': ART }, body: yb(1) }
  ];
  for (const [name, steps] of [['Artistry', artSteps]]) {
    const a = await session(SRC_26, steps), b = await session(SRC_NEW, steps);
    ok(JSON.stringify(a.ops) === JSON.stringify(b.ops), `${name} session: identical store calls, 2.6 vs branch (${a.ops.length} calls)`);
    ok(JSON.stringify(a.answers) === JSON.stringify(b.answers), `${name} session: identical answers, 2.6 vs branch (${a.answers.length} requests)`);
  }
  // Artistry still saves without any check (spec v0.4 E3): it must keep working that way
  {
    const store = makeStore(); const api = fresh(SRC_NEW, store);
    await call(api, { method: 'POST', query: { app: 'artistry', op: 'save' }, headers: { 'x-backup-key': ART }, body: ab(1) });
    const r = await call(api, { method: 'POST', query: { app: 'artistry', op: 'save' }, headers: { 'x-backup-key': ART }, body: ab(2) });
    ok(r.body.ok === true && r.body.pins === 2, 'Artistry: an unchecked save over its own copy still works (branch)');
  }

  // ---------------- Part B: the 0.5b contract (YumYum) ----------------
  const crypto = require('crypto');
  const H = s => crypto.createHash('sha256').update(s).digest('hex');
  const yhome = code => 'backup/u/' + H('yyt:' + code.toUpperCase().replace(/^YUM/, '').replace(/[^0-9A-Z]/g, '')).slice(0, 32) + '/';
  const Y3 = (n, extra) => yb(n, Object.assign({ syncv: 3, wid: 'w' + Math.random().toString(36).slice(2, 8), by: { dev: 'phone', ver: '0.5b' } }, extra || {}));
  const q3 = o => Object.assign({ sv: '3' }, o);
  const latest = (store, code) => yhome(code) + 'latest.json';
  // E2: two first saves at the same moment: storage is create-only, so one wins and the other is told to pull and merge
  {
    const store = makeStore(); const api = fresh(SRC_NEW, store);
    const [x, y] = await Promise.all([
      call(api, { method: 'POST', query: q3({ op: 'save', if: 'none' }), headers: { 'x-backup-key': YUM }, body: Y3(1, { who: 'phone' }) }),
      call(api, { method: 'POST', query: q3({ op: 'save', if: 'none' }), headers: { 'x-backup-key': YUM }, body: Y3(2, { who: 'tablet' }) })
    ]);
    const okOne = [x, y].filter(r => r.body.ok === true), conf = [x, y].filter(r => r.body.conflict === true);
    const who = JSON.parse(store.text(latest(store, YUM))).who;
    ok(okOne.length === 1 && conf.length === 1 && conf[0].body.etag && who === (x.body.ok ? 'phone' : 'tablet'),
      'FIXED E2: two first saves at once: one is saved, the other gets a conflict with the new etag; nothing is overwritten');
  }
  // E1: no "is it the same?" read before the write; a stale save is stopped by storage itself
  {
    const store = makeStore(); const api = fresh(SRC_NEW, store);
    const first = await call(api, { method: 'POST', query: q3({ op: 'save', if: 'none' }), headers: { 'x-backup-key': YUM }, body: Y3(1) });
    const second = await call(api, { method: 'POST', query: q3({ op: 'save', if: first.body.etag }), headers: { 'x-backup-key': YUM }, body: Y3(2) });
    const n0 = store.ops.length;
    const stale = await call(api, { method: 'POST', query: q3({ op: 'save', if: first.body.etag }), headers: { 'x-backup-key': YUM }, body: Y3(3, { who: 'stale' }) });
    const opsStale = store.ops.slice(n0);
    ok(second.body.ok && stale.body.conflict === true && stale.body.etag === second.body.etag && opsStale[0].indexOf('put ' + latest(store, YUM) + ' ifMatch') === 0 && JSON.parse(store.text(latest(store, YUM))).who !== 'stale',
      'FIXED E1: the save goes straight to storage with ifMatch (no pre-check); a stale one is refused and told the current etag');
    store.fail('put', 'unknown');
    const unk = await call(api, { method: 'POST', query: q3({ op: 'save', if: second.body.etag }), headers: { 'x-backup-key': YUM }, body: Y3(4, { who: 'lost' }) });
    ok(unk.body.ok === false && unk.body.unknown === true && JSON.parse(store.text(latest(store, YUM))).who !== 'lost', 'FIXED E1: a storage error answers "unknown", never ok');
    store.fail('put', 'network'); store.fail('head', 'unknown');
    const unk2 = await call(api, { method: 'POST', query: q3({ op: 'save', if: second.body.etag }), headers: { 'x-backup-key': YUM }, body: Y3(4) });
    ok(unk2.body.unknown === true, 'fail closed: a failed write whose result can\'t be read back answers "unknown"');
    store.fail('put', 'precondition');
    const inc = await call(api, { method: 'POST', query: q3({ op: 'save', if: second.body.etag }), headers: { 'x-backup-key': YUM }, body: Y3(5) });
    ok(inc.body.conflict === true && inc.body.etag === '', 'storage says "changed" but reads back the same etag: conflict with etag "" (the device pulls fresh, never saves unchecked)');
  }
  // E3: a YumYum save with no "if": refused (old app: readable error; new app: 400), nothing written
  {
    const store = makeStore(); const api = fresh(SRC_NEW, store);
    await call(api, { method: 'POST', query: { op: 'save', if: 'none' }, headers: { 'x-backup-key': YUM }, body: yb(5, { who: 'newer' }) });
    const r = await call(api, { method: 'POST', query: { op: 'save' }, headers: { 'x-backup-key': YUM }, body: yb(1, { who: 'older' }) });
    ok(r.body.ok === false && !r.body.conflict && /update/.test(r.body.error) && JSON.parse(store.text(latest(store, YUM))).who === 'newer', 'FIXED E3: an old app\'s save with no check is refused with a readable message; the newer copy stays');
    const r3 = await call(api, { method: 'POST', query: q3({ op: 'save' }), headers: { 'x-backup-key': YUM }, body: Y3(1, { who: 'older' }) });
    ok(r3.status === 400 && r3.body.missingIf === true && JSON.parse(store.text(latest(store, YUM))).who === 'newer', 'FIXED E3: the new app can\'t save without "if" either (400)');
  }
  // E5: the day's copy is create-only and named by the server's date unless the device's is within a day
  {
    const store = makeStore(); const api = fresh(SRC_NEW, store);
    const today = new Date().toISOString().slice(0, 10);
    const a = await call(api, { method: 'POST', query: q3({ op: 'save', if: 'none', day: today, daily: '1' }), headers: { 'x-backup-key': YUM }, body: Y3(1, { who: 'morning' }) });
    store.fail('head', 'unknown'); store.fail('head', 'unknown');
    const b = await call(api, { method: 'POST', query: q3({ op: 'save', if: a.body.etag, day: today, daily: '1' }), headers: { 'x-backup-key': YUM }, body: Y3(2, { who: 'evening' }) });
    const day = yhome(YUM) + 'days/' + today + '.json';
    ok(a.body.daily === true && b.body.ok === true && b.body.daily === false && JSON.parse(store.text(day)).who === 'morning', 'FIXED E5: the day\'s first copy is never overwritten, even when a check can\'t be read');
    store.clearFails(); // the injected failures were for b's checks only
    const f = await call(api, { method: 'POST', query: q3({ op: 'save', if: b.body.etag, day: '2099-01-01', daily: '1' }), headers: { 'x-backup-key': YUM2 }, body: Y3(3) });
    const g = await call(api, { method: 'POST', query: q3({ op: 'save', if: 'none', day: '2099-01-01', daily: '1' }), headers: { 'x-backup-key': YUM2 }, body: Y3(3) });
    ok(!Array.from(store.files.keys()).some(p => /2099-01-01/.test(p)) && store.files.has(yhome(YUM2) + 'days/' + today + '.json') && g.body.daily === true && f.body.ok === false,
      'FIXED E5: a device with a wrong clock can\'t name the day: the server\'s date is used');
  }
  // E4: two people starting at once: the family list is written with ifMatch and retried, so both stay listed
  {
    const store = makeStore(); const api = fresh(SRC_NEW, store);
    const [x, y] = await Promise.all([
      call(api, { method: 'POST', query: q3({ op: 'save', if: 'none' }), headers: { 'x-backup-key': YUM }, body: Y3(1) }),
      call(api, { method: 'POST', query: q3({ op: 'save', if: 'none' }), headers: { 'x-backup-key': YUM2 }, body: Y3(1) })
    ]);
    const people = JSON.parse(store.text('backup/_people.json')).people;
    ok(x.body.ok && y.body.ok && people.length === 2, 'FIXED E4: two people starting at once are both on the family list');
  }
  // SDK retry: the write lands, the answer is lost, the retry is refused; the server never says ok, and the copy carries
  // the device's write id, so the device finds it on its next pull (client tests)
  {
    const store = makeStore(); const api = fresh(SRC_NEW, store);
    const first = await call(api, { method: 'POST', query: q3({ op: 'save', if: 'none' }), headers: { 'x-backup-key': YUM }, body: Y3(1) });
    store.fail('put', 'landed-lost');
    const r = await call(api, { method: 'POST', query: q3({ op: 'save', if: first.body.etag }), headers: { 'x-backup-key': YUM }, body: Y3(2, { wid: 'wMINE' }) });
    const saved = JSON.parse(store.text(latest(store, YUM)));
    ok(r.body.ok === false && r.body.conflict === true && r.body.etag === store.etag(latest(store, YUM)) && saved.wid === 'wMINE', 'SDK retry: answered as a conflict (not ok) and the landed copy carries the device\'s write id');
  }
  // every answer carries the server's time; a save echoes the write id
  {
    const store = makeStore(); const api = fresh(SRC_NEW, store);
    const s1 = await call(api, { method: 'POST', query: q3({ op: 'save', if: 'none' }), headers: { 'x-backup-key': YUM }, body: Y3(1, { wid: 'wECHO' }) });
    const p1 = await call(api, { query: q3({ op: 'pull' }), headers: { 'x-backup-key': YUM } });
    const p2 = await call(api, { query: q3({ op: 'pull', have: s1.body.etag }), headers: { 'x-backup-key': YUM } });
    ok(s1.body.wid === 'wECHO' && [s1, p1, p2].every(r => /^\d{4}-\d\d-\d\dT/.test(r.body.at)) && p2.body.same, 'server time on every answer, the write id echoed');
    const bad = await call(api, { method: 'POST', query: q3({ op: 'save', if: s1.body.etag }), headers: { 'x-backup-key': YUM }, body: yb(1) });
    ok(bad.status === 400, 'the new app\'s save must carry its sync details (syncv 3 and a write id)');
  }
  // old apps: work before the person moves over (same storage-checked saves), refused after
  {
    const store = makeStore(); const api = fresh(SRC_NEW, store);
    const o1 = await call(api, { method: 'POST', query: { op: 'save', if: 'none' }, headers: { 'x-backup-key': YUM }, body: yb(2) });
    const o2 = await call(api, { query: { op: 'pull' }, headers: { 'x-backup-key': YUM } });
    const n0 = store.ops.length;
    const o3 = await call(api, { method: 'POST', query: { op: 'save', if: o1.body.etag }, headers: { 'x-backup-key': YUM }, body: yb(3) });
    const o3ops = store.ops.slice(n0);
    ok(o1.body.ok && o2.body.backup && o3.body.ok && o3ops.filter(x => /latest\.json/.test(x))[0].indexOf('put ' + latest(store, YUM) + ' ifMatch') === 0, 'old app before the move: pull and checked saves work (ifMatch, no pre-check)');
    const nh = await call(api, { query: q3({ op: 'pull' }), headers: { 'x-backup-key': YUM } });
    ok(nh.body.backup && nh.body.migrated === false, 'the new app pulling a copy the old app wrote is told the person hasn\'t moved yet (it holds)');
    const nh2 = await call(api, { query: q3({ op: 'pull', have: nh.body.etag, hold: '1' }), headers: { 'x-backup-key': YUM } });
    ok(nh2.body.same && nh2.body.migrated === false, 'while holding, an unchanged copy (nothing downloaded) still says whether the person moved');
    const m = await call(api, { method: 'POST', query: q3({ op: 'migrate', dev: 'phone', ver: '0.5b' }), headers: { 'x-backup-key': YUM } });
    const m2 = await call(api, { method: 'POST', query: q3({ op: 'migrate', dev: 'tablet', ver: '0.5b' }), headers: { 'x-backup-key': YUM } });
    const before = store.etag(latest(store, YUM));
    const after = await Promise.all([
      call(api, { query: { op: 'pull' }, headers: { 'x-backup-key': YUM } }),
      call(api, { method: 'POST', query: { op: 'save', if: before }, headers: { 'x-backup-key': YUM }, body: yb(9) }),
      call(api, { method: 'POST', query: { op: 'photo', id: 'p-x' }, headers: { 'x-backup-key': YUM }, body: Buffer.from('x') }),
      call(api, { query: { op: 'info' }, headers: { 'x-backup-key': YUM } }),
      call(api, { query: { op: 'get', day: 'latest' }, headers: { 'x-backup-key': YUM } })
    ]);
    ok(m.body.migrated && m2.body.migrated && m2.body.already && after.every(r => r.body && r.body.needsUpdate === true && /update/.test(r.body.error)) && store.etag(latest(store, YUM)) === before && !store.files.has(yhome(YUM) + 'photos/p-x'),
      'after the move: an old app is refused (pull, save, photo, info, restore) with "needs to update", and nothing is written');
    const n3 = await call(api, { query: q3({ op: 'pull' }), headers: { 'x-backup-key': YUM } });
    const i3 = await call(api, { query: q3({ op: 'info' }), headers: { 'x-backup-key': YUM } });
    ok(n3.body.ok && n3.body.backup && n3.body.migrated === true && i3.body.migrated === true, 'the new app keeps working, and its pull and info say the person has moved');
    const n4 = await call(api, { query: q3({ op: 'pull', have: n3.body.etag, hold: '1' }), headers: { 'x-backup-key': YUM } });
    ok(n4.body.same && n4.body.migrated === true, 'a holding device\'s next check learns the person moved, with nothing downloaded');
    store.fail('head', 'unknown');
    const unread = await call(api, { method: 'POST', query: { op: 'save', if: before }, headers: { 'x-backup-key': YUM2 }, body: yb(1) });
    ok(unread.body.ok === false && unread.body.unknown === true, 'fail closed: when the move marker can\'t be read, an old app gets "try again later", not a save');
  }
  // a person whose first copy comes from the new app: old copies of the app are refused from the start
  {
    const store = makeStore(); const api = fresh(SRC_NEW, store);
    await call(api, { method: 'POST', query: q3({ op: 'save', if: 'none' }), headers: { 'x-backup-key': YUM }, body: Y3(1) });
    const old = await call(api, { query: { op: 'pull' }, headers: { 'x-backup-key': YUM } });
    ok(old.body.needsUpdate === true && store.files.has(yhome(YUM) + 'migrated.json'), 'a person\'s first copy from the new app also writes the move marker; an old app is refused');
  }
  // photos: create-only, counted only when the bytes hash the same
  {
    const store = makeStore(); const api = fresh(SRC_NEW, store);
    const bytes = Buffer.from('jpeg-bytes-1'), other = Buffer.from('jpeg-bytes-2');
    const p1 = await call(api, { method: 'POST', query: q3({ op: 'photo', id: 'p-a' }), headers: { 'x-backup-key': YUM, 'x-photo-type': 'image/jpeg' }, body: bytes });
    const p2 = await call(api, { method: 'POST', query: q3({ op: 'photo', id: 'p-a' }), headers: { 'x-backup-key': YUM, 'x-photo-type': 'image/jpeg' }, body: bytes });
    const p3 = await call(api, { method: 'POST', query: q3({ op: 'photo', id: 'p-a' }), headers: { 'x-backup-key': YUM, 'x-photo-type': 'image/jpeg' }, body: other });
    ok(p1.body.ok && p1.body.hash === H(bytes) && p2.body.ok && p2.body.existed && p2.body.hash === H(bytes) && p3.body.ok === false && p3.body.photoMismatch && store.text(yhome(YUM) + 'photos/p-a') === 'jpeg-bytes-1',
      'photos: create-only; the same bytes again count as there (same sha256); different bytes under the same name are refused, the original kept');
    const sameSize = Buffer.from('jpeg-bytes-9');
    const p4 = await call(api, { method: 'POST', query: q3({ op: 'photo', id: 'p-a' }), headers: { 'x-backup-key': YUM }, body: sameSize });
    ok(p4.body.photoMismatch === true && sameSize.length === bytes.length, 'photos: same size but different bytes is NOT counted as there (content hash, not size)');
    store.fail('put', 'landed-lost');
    const p5 = await call(api, { method: 'POST', query: q3({ op: 'photo', id: 'p-b' }), headers: { 'x-backup-key': YUM }, body: bytes });
    ok(p5.body.ok && p5.body.existed && p5.body.hash === H(bytes), 'photos: a send whose answer was lost is confirmed by its content');
    const c1 = await call(api, { query: q3({ op: 'photocheck', id: 'p-a' }), headers: { 'x-backup-key': YUM } });
    const c2 = await call(api, { query: q3({ op: 'photocheck', id: 'p-none' }), headers: { 'x-backup-key': YUM } });
    ok(c1.body.ok && c1.body.hash === H(bytes) && c1.body.size === bytes.length && c2.body.missing === true, 'photocheck: the hash of a photo in the cloud, or "missing"');
    store.fail('put', 'unknown'); store.fail('get', 'unknown');
    const p6 = await call(api, { method: 'POST', query: q3({ op: 'photo', id: 'p-c' }), headers: { 'x-backup-key': YUM }, body: bytes });
    ok(p6.body.unknown === true, 'photos: a failed send that can\'t be checked answers "unknown"');
  }
  // Artistry is untouched: its people list and saves are still the 2.6 ones (Part A compares every call)
  {
    const store = makeStore(); const api = fresh(SRC_NEW, store);
    const a = await call(api, { method: 'POST', query: { app: 'artistry', op: 'save' }, headers: { 'x-backup-key': ART }, body: ab(1) });
    ok(a.body.ok && !store.ops.some(o => /createOnly|migrated/.test(o)), 'Artistry: no create-only writes, no move marker');
  }

  // non-atomic store mode works as a harness for 0.5b (two conditional writes can both pass the check)
  {
    const store = makeStore({ atomic: false });
    await store.put('x', 'a', { allowOverwrite: true });
    const e = '"' + store.etag('x') + '"';
    const both = await Promise.allSettled([store.put('x', 'b', { ifMatch: e }), store.put('x', 'c', { ifMatch: e })]);
    ok(both.every(s => s.status === 'fulfilled'), 'harness: with atomic:false two writes on the same ETag both pass (used by 0.5b lost-write tests)');
    const s2 = makeStore();
    await s2.put('x', 'a', { allowOverwrite: true });
    const e2 = '"' + s2.etag('x') + '"';
    const both2 = await Promise.allSettled([s2.put('x', 'b', { ifMatch: e2 }), s2.put('x', 'c', { ifMatch: e2 })]);
    ok(both2.filter(s => s.status === 'fulfilled').length === 1, 'harness: with the documented (atomic) rules only one of them passes');
    let threw = null; try { await s2.put('x', 'd', {}); } catch (e3) { threw = e3.name; }
    ok(threw === 'BlobError', 'harness: a put with no overwrite on an existing blob fails (documented default)');
  }

  console.log(`${passes} passed, ${fails} failed`);
  if (fails) { console.log('backup contract tests FAILED'); process.exit(1); }
  console.log('All backup contract tests passed');
})();
