// The backup server against a pretend store that follows Vercel Blob's documented rules (tests/lib/blobstore.js).
// Run: node tests/backup.contract.test.js
//
// Part A (must pass): the branch's api/backup.js answers every request exactly like the 2.6 one
//   (tests/fixtures/backup-2.6.js, copied from commit 7780dc9), store call for store call, for an Artistry session
//   and a YumYum session. 0.5a only adds the preview guard, so nothing else may change, Artistry least of all.
// Part B (KNOWN, documents 2.6 behavior that Milestone 0.5b changes): each check asserts what 2.6 does TODAY, so a
//   change in behavior shows up. When 0.5b lands, these flip into the new contract's checks. None of them is a pass
//   for safety; they are the evidence for spec v0.4 section 1.1 (E1-E5) and 1.2.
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
  const yumSteps = [
    { method: 'POST', query: { op: 'save', if: 'none', day: '2026-12-20', daily: '1' }, headers: { 'x-backup-key': YUM }, body: yb(2) },
    { query: { op: 'pull' }, headers: { 'x-backup-key': YUM } },
    { query: { op: 'pull', have: 'e2' }, headers: { 'x-backup-key': YUM } },
    { method: 'POST', query: { op: 'save', if: 'e2', day: '2026-12-20', daily: '1' }, headers: { 'x-backup-key': YUM }, body: yb(3) },
    { method: 'POST', query: { op: 'save', if: 'e2', day: '2026-12-20' }, headers: { 'x-backup-key': YUM }, body: yb(4) },
    { method: 'POST', query: { op: 'save', day: '2026-12-20' }, headers: { 'x-backup-key': YUM }, body: yb(5) },
    { method: 'POST', query: { op: 'photo', id: 'p-1' }, headers: { 'x-backup-key': YUM, 'x-photo-type': 'image/jpeg' }, body: Buffer.from('jpg') },
    { query: { op: 'info' }, headers: { 'x-backup-key': YUM } },
    { method: 'POST', query: { op: 'save', if: 'none' }, headers: { 'x-backup-key': YUM2 }, body: yb(1) },
    { query: { op: 'pull' }, headers: { 'x-backup-key': 'YUM-NOBODY-HAS-THIS-1234' } },
    { method: 'POST', query: { op: 'save' }, headers: { 'x-backup-key': YUM }, body: ab(1) }
  ];
  for (const [name, steps] of [['Artistry', artSteps], ['YumYum', yumSteps]]) {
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

  // ---------------- Part B: KNOWN 2.6 behavior (to change in 0.5b) ----------------
  // E2: two first saves at the same moment: the server checks, then writes with overwrite allowed, so one is lost
  {
    const store = makeStore({ atomic: true }); const api = fresh(SRC_NEW, store);
    const [x, y] = await Promise.all([
      call(api, { method: 'POST', query: { op: 'save', if: 'none' }, headers: { 'x-backup-key': YUM }, body: yb(1, { who: 'phone' }) }),
      call(api, { method: 'POST', query: { op: 'save', if: 'none' }, headers: { 'x-backup-key': YUM }, body: yb(2, { who: 'tablet' }) })
    ]);
    const k = Array.from(store.files.keys()).find(p => /latest\.json$/.test(p));
    known(x.body.ok === true && y.body.ok === true && JSON.parse(store.text(k)).who === 'tablet',
      'E2: two first saves at once both answer ok, and the phone\'s copy is overwritten (0.5b: storage create-only, one gets a conflict)');
  }
  // E1: the pre-check can't read the ETag (unknown) and the save goes on; storage's ifMatch still stops a stale write
  {
    const store = makeStore(); const api = fresh(SRC_NEW, store);
    const first = await call(api, { method: 'POST', query: { op: 'save', if: 'none' }, headers: { 'x-backup-key': YUM }, body: yb(1) });
    await call(api, { method: 'POST', query: { op: 'save', if: first.body.etag }, headers: { 'x-backup-key': YUM }, body: yb(2) });
    store.fail('head', 'unknown');
    const stale = await call(api, { method: 'POST', query: { op: 'save', if: first.body.etag }, headers: { 'x-backup-key': YUM }, body: yb(3) });
    known(stale.body.conflict === true && store.ops.filter(o => /ifMatch/.test(o)).length === 2,
      'E1: with the pre-check unknown, the save goes ahead to storage; ifMatch catches the stale copy (0.5b: no pre-check, unknown = not saved)');
  }
  // E3: a YumYum save without "if" (2.6's noIf retry) overwrites a newer copy
  {
    const store = makeStore(); const api = fresh(SRC_NEW, store);
    await call(api, { method: 'POST', query: { op: 'save', if: 'none' }, headers: { 'x-backup-key': YUM }, body: yb(5, { who: 'newer' }) });
    const r = await call(api, { method: 'POST', query: { op: 'save' }, headers: { 'x-backup-key': YUM }, body: yb(1, { who: 'older' }) });
    const k = Array.from(store.files.keys()).find(p => /latest\.json$/.test(p));
    known(r.body.ok === true && JSON.parse(store.text(k)).who === 'older', 'E3: a YumYum save with no check replaces a newer copy (0.5b: refused for YumYum, Artistry unchanged)');
  }
  // E5: the day's copy is rewritten when the server can't tell it exists; and the device picks the day name
  {
    const store = makeStore(); const api = fresh(SRC_NEW, store);
    await call(api, { method: 'POST', query: { op: 'save', if: 'none', day: '2026-12-20', daily: '1' }, headers: { 'x-backup-key': YUM }, body: yb(1, { who: 'morning' }) });
    const k = Array.from(store.files.keys()).find(p => /latest\.json$/.test(p));
    store.fail('head', 'unknown'); // the latest.json pre-check reads fine, so fail the day-copy check instead
    store.fail('head', 'unknown');
    const e = store.etag(k);
    const r = await call(api, { method: 'POST', query: { op: 'save', if: e, day: '2026-12-20', daily: '1' }, headers: { 'x-backup-key': YUM }, body: yb(2, { who: 'evening' }) });
    const day = Array.from(store.files.keys()).find(p => /days\/2026-12-20\.json$/.test(p));
    known(r.body.ok === true && JSON.parse(store.text(day)).who === 'evening', 'E5: the day\'s first snapshot is overwritten when its check is unknown (0.5b: create-only)');
    const f = await call(api, { method: 'POST', query: { op: 'save', if: store.etag(k), day: '2099-01-01', daily: '1' }, headers: { 'x-backup-key': YUM }, body: yb(3) });
    known(f.body.ok === true && store.files.has(Array.from(store.files.keys()).find(p => /2099-01-01/.test(p))), 'E5: a device with a wrong clock can write a far-future day file (0.5b: server date unless within a day)');
  }
  // E4: two new people at once: the family list is read, edited and written back unchecked, so one entry is lost
  {
    const store = makeStore({ atomic: false }); const api = fresh(SRC_NEW, store);
    await Promise.all([
      call(api, { method: 'POST', query: { op: 'save', if: 'none' }, headers: { 'x-backup-key': YUM }, body: yb(1) }),
      call(api, { method: 'POST', query: { op: 'save', if: 'none' }, headers: { 'x-backup-key': YUM2 }, body: yb(1) })
    ]);
    const people = JSON.parse(store.text('backup/_people.json')).people;
    known(people.length === 1, 'E4: two people starting at once leave one on the family list (0.5b: ifMatch with retry); their folders are both kept');
  }
  // 1.2: the write lands, the answer is lost, the SDK retries: the device is told "conflict" though its copy is in
  {
    const store = makeStore(); const api = fresh(SRC_NEW, store);
    const first = await call(api, { method: 'POST', query: { op: 'save', if: 'none' }, headers: { 'x-backup-key': YUM }, body: yb(1) });
    store.fail('put', 'landed-lost');
    const r = await call(api, { method: 'POST', query: { op: 'save', if: first.body.etag }, headers: { 'x-backup-key': YUM }, body: yb(2, { who: 'mine' }) });
    const k = Array.from(store.files.keys()).find(p => /latest\.json$/.test(p));
    known(r.body.conflict === true && JSON.parse(store.text(k)).who === 'mine', 'SDK retry: the save landed but the answer says conflict (0.5b: the device finds its own write id and counts it saved)');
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

  console.log(`${passes} passed (including KNOWN 2.6 behavior), ${fails} failed`);
  if (fails) { console.log('backup contract tests FAILED'); process.exit(1); }
  console.log('All backup contract tests passed');
})();
