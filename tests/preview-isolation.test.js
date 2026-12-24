// 0.5a preview isolation, server side: api/backup.js refuses every request unless it runs in Vercel's production
// environment, before it reads the recovery code, the family list or the store. Run: node tests/preview-isolation.test.js
//
// Each case loads a fresh copy of api/backup.js, so module state (the fake store flag, the cached family list) can't
// leak between cases. "Touched the store" is checked two ways: the fake store records every call, and when no fake is
// swapped in, loading the real @vercel/blob SDK at all counts as a failure.
const path = require('path'), Module = require('module');
const R = path.join(__dirname, '..');
const API = path.join(R, 'api', 'backup.js');

let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL ' + m); } };

// any attempt to load the real SDK is recorded (and refused), so a missed guard can't reach a real store from here
let sdkLoads = 0;
const realLoad = Module._load;
Module._load = function (req) { if (req === '@vercel/blob') { sdkLoads++; throw new Error('test: the real @vercel/blob SDK must not load'); } return realLoad.apply(this, arguments); };

function freshApi() { delete require.cache[require.resolve(API)]; return require(API); }
function fakeStore(ops) {
  const rec = name => async (...a) => { ops.push(name + ' ' + (typeof a[0] === 'string' ? a[0] : JSON.stringify(a[0]))); return name === 'list' ? { blobs: [], hasMore: false } : null; };
  return { put: rec('put'), get: rec('get'), head: rec('head'), list: rec('list'), del: rec('del') };
}
function call(api, { method = 'GET', query = {}, headers = {}, body } = {}) {
  return new Promise(resolve => {
    const res = { code: 200, h: {}, setHeader(k, v) { this.h[k] = v; }, status(c) { this.code = c; return this; },
      json(o) { resolve({ status: this.code, body: o, headers: this.h }); }, send(b) { resolve({ status: this.code, body: b, headers: this.h }); }, end() { resolve({ status: this.code, body: null, headers: this.h }); } };
    Promise.resolve(api({ method, query, headers: Object.assign({ origin: 'https://djvas1975.github.io' }, headers), body }, res)).catch(e => resolve({ status: 'threw', body: String(e) }));
  });
}

const CODE = 'YUM-7KQ2-9ZTM-ABCD-EFGH', ART = 'ART-7KQ2-9ZTM-ABCD-EFGH';
const REQS = [
  ['save', { method: 'POST', query: { op: 'save', day: '2026-12-20', daily: '1' }, body: { app: 'yumyumtumtum', recipes: [] } }],
  ['save if=none', { method: 'POST', query: { op: 'save', if: 'none', day: '2026-12-20' }, body: { app: 'yumyumtumtum', recipes: [] } }],
  ['save if=etag', { method: 'POST', query: { op: 'save', if: 'e1', day: '2026-12-20' }, body: { app: 'yumyumtumtum', recipes: [] } }],
  ['save sv=3', { method: 'POST', query: { op: 'save', if: 'none', sv: '3' }, body: { app: 'yumyumtumtum', recipes: [] } }],
  ['pull', { query: { op: 'pull', have: 'e1' } }],
  ['photo up', { method: 'POST', query: { op: 'photo', id: 'p-1' }, headers: { 'x-photo-type': 'image/png' }, body: Buffer.from('png') }],
  ['photo down', { query: { op: 'photo', id: 'p-1' } }],
  ['info', { query: { op: 'info' } }],
  ['get latest', { query: { op: 'get', day: 'latest' } }],
  ['get day', { query: { op: 'get', day: '2026-12-19' } }],
  ['unknown op', { query: { op: 'nope' } }],
  ['no code', { query: { op: 'info' }, noKey: true }]
];

(async () => {
  process.env.BLOB_STORE_ID = 'store_test_not_real';
  const envs = [['preview', 'preview'], ['development', 'development'], ['', 'empty'], ['Production', 'Production (wrong case)'], ['prod', 'prod']];
  // 1. VERCEL_ENV set to anything but "production": refused, with or without a fake store, whatever the app, code or op
  for (const [val, label] of envs) {
    for (const withFake of [false, true]) {
      for (const app of ['yumyumtumtum', 'artistry']) {
        for (const [name, r] of REQS) {
          process.env.VERCEL_ENV = val; const ops = []; sdkLoads = 0;
          const api = freshApi(); if (withFake) api._setBlob(fakeStore(ops));
          const q = Object.assign({}, r.query, app === 'artistry' ? { app } : {});
          const headers = Object.assign({}, r.headers, r.noKey ? {} : { 'x-backup-key': app === 'artistry' ? ART : CODE });
          const out = await call(api, { method: r.method, query: q, headers, body: r.body });
          ok(out.status === 403 && out.body && out.body.previewBlocked === true && out.body.ok === false,
            `${label}${withFake ? ' + fake store' : ''}, ${app}, ${name}: refused (got ${out.status} ${JSON.stringify(out.body).slice(0, 80)})`);
          ok(ops.length === 0 && sdkLoads === 0, `${label}${withFake ? ' + fake store' : ''}, ${app}, ${name}: store never touched (ops ${ops.length}, sdk loads ${sdkLoads})`);
          ok(out.headers['Cache-Control'] === 'private, no-store', `${label}, ${app}, ${name}: answer not cached`);
        }
      }
    }
  }
  // 2. VERCEL_ENV not set at all and no fake store (a deployment without system variables): refused, fails closed
  delete process.env.VERCEL_ENV;
  for (const [name, r] of REQS) {
    const api = freshApi(); sdkLoads = 0;
    const out = await call(api, { method: r.method, query: r.query, headers: Object.assign({}, r.headers, { 'x-backup-key': CODE }), body: r.body });
    ok(out.status === 403 && out.body.previewBlocked && out.body.env === 'unset' && sdkLoads === 0, `VERCEL_ENV unset, no fake: ${name} refused without loading the SDK`);
  }
  // 3. a preflight (OPTIONS) still answers as before, so browsers get a clean refusal on the real request
  process.env.VERCEL_ENV = 'preview';
  { const api = freshApi(); const out = await call(api, { method: 'OPTIONS', headers: { origin: 'https://djvas1975.github.io' } }); ok(out.status === 204, 'preview: OPTIONS preflight unchanged (204)'); }
  // 4. sanity: production still works exactly as before (fake store, a first save and a pull)
  process.env.VERCEL_ENV = 'production';
  {
    const files = new Map(); let n = 0;
    const fake = {
      async put(p, body, o) { if (o.ifMatch && (!files.has(p) || '"' + files.get(p).etag + '"' !== o.ifMatch)) throw Object.assign(new Error('Precondition failed'), { name: 'BlobPreconditionFailedError' }); const etag = 'e' + (++n); files.set(p, { body: Buffer.from(String(body)), etag }); return { pathname: p, etag: '"' + etag + '"' }; },
      async get(p) { const f = files.get(p); if (!f) return null; return { statusCode: 200, stream: new Response(f.body).body, blob: { etag: '"' + f.etag + '"' } }; },
      async head(p) { const f = files.get(p); if (!f) throw Object.assign(new Error('not found'), { name: 'BlobNotFoundError' }); return { etag: '"' + f.etag + '"' }; },
      async list() { return { blobs: [], hasMore: false }; }, async del() {}
    };
    const api = freshApi(); api._setBlob(fake);
    const s = await call(api, { method: 'POST', query: { op: 'save', if: 'none', day: '2026-12-20' }, headers: { 'x-backup-key': CODE }, body: { app: 'yumyumtumtum', recipes: [{ id: 'a', title: 'A' }] } });
    ok(s.body && s.body.ok === true && s.body.etag, 'production + fake store: a save still works');
    const p = await call(api, { query: { op: 'pull' }, headers: { 'x-backup-key': CODE } });
    ok(p.body && p.body.ok === true && p.body.backup && p.body.backup.recipes.length === 1, 'production + fake store: a pull still works');
  }
  // 5. a fake store can't open the door on Vercel: VERCEL_ENV=preview + fake was covered in 1; here the reverse check
  //    that a production deployment with no fake goes past the guard (it then needs the real SDK, which this test refuses)
  process.env.VERCEL_ENV = 'production'; sdkLoads = 0;
  { const api = freshApi(); const out = await call(api, { query: { op: 'info' }, headers: { 'x-backup-key': CODE } }); ok(sdkLoads > 0 && out.body && out.body.previewBlocked !== true, 'production without a fake goes past the guard to the store (real SDK asked for)'); }

  Module._load = realLoad;
  console.log(`${passes} passed, ${fails} failed`);
  if (fails) { console.log('preview isolation tests FAILED'); process.exit(1); }
  console.log('All preview isolation tests passed');
})();
