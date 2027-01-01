// Shared setup for the browser sync tests (Playwright): test copies of the app (this branch's build and, when asked,
// the real 2.6 build from commit 7780dc9), a local web server for each, and /api/backup answered by the real server
// code (this branch's api/backup.js or the 2.6 one in tests/fixtures/backup-2.6.js) on the pretend Blob store
// (tests/lib/blobstore.js). Nothing here reaches the internet: every other request gets an empty answer.
const path = require('path'), http = require('http'), fs = require('fs'), cp = require('child_process'), Module = require('module');
const { makeStore } = require('./blobstore');
const R = path.join(__dirname, '..', '..');

const HOOK_NEW = 'window.__t = {list, putRecipe, delRecipe, putCol, delCol, Store, go, cur, putSettings, now, syncRun, cloudBackup, syncStatus, syncCounts, CLOUD, SYNC, SY, YSync, IDB, refresh, markMade, rvAnswer, rvField, restoreData, localRev, saveSY, syncLoad, openHealth, cloudPanel}; window.__t.b2 = typeof holSet === "function" ? {holSet, holById, YFor} : null; window.__t.fy = typeof fyCtx === "function" ? {feedItems, guessCuisine, catsOf, DISC, redrawDiscover} : null; window.__t.ui = {toast, tmStart}; window.__t.form = () => F; window.__t.ib = () => typeof INBOX === "undefined" ? null : INBOX; window.__t.stack = () => stack.map(r => r.name + (r.id ? ":" + r.id : "") + (r.key ? ":" + r.key : "")); window.__t.nav = typeof navSync === "function" ? {NAV, navLayers, navDepth, navH, past: () => past.map(x => x.map(r => r.name + (r.id ? ":" + r.id : "")))} : null; window.__t.b3 = typeof B3_ACTS === "object" ? {SCALE, B3_ACTS, viewLine, unitsSys, printOpts, printPrefs, YPrint, gearLanes: typeof gearLanes === "function" ? gearLanes : null} : null; window.__ib = typeof INBOX !== "undefined" ? () => INBOX : null; window.__b3 = typeof dupScan === "function" ? {dupScan, dupInboxMark, YDup, YFor, dupHit} : null;';
const HOOK_OLD = 'window.__t = {list, putRecipe, delRecipe, putCol, delCol, Store, go, putSettings, now, cloudBackup, CLOUD, SYNC, IDB, refresh, markMade};';
function testCopy(src, hook, swapHost) {
  let s = src.split("location.protocol === 'https:'").join('true');
  if (swapHost) s = s.split("'__test_host__'").join("'localhost'"); // run like the real app, not as a preview
  const i = s.lastIndexOf('boot();');
  return s.slice(0, i) + 'boot();\n' + hook + s.slice(i + 7);
}
function loadBackup(src) {
  const file = path.join(R, 'api', 'backup.loaded-for-test-' + Math.random().toString(36).slice(2) + '.js');
  const m = new Module(file, module); m.filename = file; m.paths = Module._nodeModulePaths(path.dirname(file));
  m._compile(src, file);
  return m.exports;
}
const SRC = { new: fs.readFileSync(path.join(R, 'api', 'backup.js'), 'utf8'), old: fs.readFileSync(path.join(R, 'tests', 'fixtures', 'backup-2.6.js'), 'utf8') };

// opts: { sp (scratch folder), old (true: also the 2.6 build), prev (true: also the 2.7.1 build), rel (true: also the 2.8.1 build), storeOpts }
function setup(opts) {
  opts = opts || {};
  const SP = opts.sp || fs.mkdtempSync(path.join(require('os').tmpdir(), 'yyt-dev-'));
  const dirs = { new: path.join(SP, 'new'), old: path.join(SP, 'old') };
  fs.mkdirSync(dirs.new, { recursive: true });
  // YYT_INDEX=<another build's index.html>: run the same checks on it (3.1: every check for a fix has to fail on the released build first)
  fs.writeFileSync(path.join(dirs.new, 'index.html'), testCopy(fs.readFileSync(process.env.YYT_INDEX || path.join(R, 'index.html'), 'utf8'), HOOK_NEW, true));
  if (opts.prev) { // the build live on main before Batch 2 (2.7.1, commit 616b986): mixed-version and rollback checks
    dirs.prev = path.join(SP, 'prev'); fs.mkdirSync(dirs.prev, { recursive: true });
    const PREV = cp.execFileSync('git', ['-C', R, 'show', '616b986:index.html'], { encoding: 'utf8', maxBuffer: 1 << 26 });
    fs.writeFileSync(path.join(dirs.prev, 'index.html'), testCopy(PREV, HOOK_NEW, true));
  }
  if (opts.rel) { // the Batch 2 release live on main (2.8.1, commit 96613b6): Batch 3's mixed-version and rollback checks
    dirs.rel = path.join(SP, 'rel'); fs.mkdirSync(dirs.rel, { recursive: true });
    const REL = cp.execFileSync('git', ['-C', R, 'show', '96613b6:index.html'], { encoding: 'utf8', maxBuffer: 1 << 26 });
    fs.writeFileSync(path.join(dirs.rel, 'index.html'), testCopy(REL, HOOK_NEW, true));
  }
  if (opts.old) {
    fs.mkdirSync(dirs.old, { recursive: true });
    const OLD = cp.execFileSync('git', ['-C', R, 'show', '7780dc9:index.html'], { encoding: 'utf8', maxBuffer: 1 << 26 });
    fs.writeFileSync(path.join(dirs.old, 'index.html'), testCopy(OLD, HOOK_OLD, false));
  }
  process.env.BLOB_STORE_ID = 'store_test'; delete process.env.VERCEL_ENV;
  const env = { SP, store: makeStore(opts.storeOpts), server: 'new', apis: {}, reqs: [], hold: null };
  env.api = which => { if (!env.apis[which]) { env.apis[which] = loadBackup(SRC[which]); } env.apis[which]._setBlob(env.store); return env.apis[which]; };
  env.useStore = st => { env.store = st; Object.values(env.apis).forEach(a => a._setBlob(st)); };
  // the web server: one origin per build ("port" = the device's storage, like a phone keeps its own)
  // the files of a port can be swapped (an "update" or a "rollback" keeps the device's storage)
  env.setBuild = (port, kind) => { env.builds[port] = kind; };
  env.builds = {};
  env.servers = [];
  env.listen = (port, kind) => { env.builds[port] = kind; const s = http.createServer((q, r) => {
    const k = env.builds[port];
    const f = path.join(dirs[k], q.url === '/' || q.url.startsWith('/?') ? 'index.html' : q.url.split('?')[0]);
    if (fs.existsSync(f) && fs.statSync(f).isFile()) { r.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' }); r.end(fs.readFileSync(f)); } else { r.writeHead(404); r.end(); }
  }).listen(port); env.servers.push(s); return s; };
  env.apiRoute = async route => {
    const rq = route.request(); const u = new URL(rq.url());
    if (rq.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' } });
    const q = Object.fromEntries(u.searchParams);
    env.reqs.push(rq.method() + ' ' + q.op + (q.sv ? ' sv' + q.sv : '') + (q.if ? ' if=' + q.if : ''));
    let hk = null;
    if (env.hook) { hk = await env.hook(q, rq, route); if (hk === 'handled') return; }
    const headers = Object.assign({}, rq.headers(), { origin: 'https://djvas1975.github.io' });
    let body = hk && hk.body ? hk.body : rq.postDataBuffer();
    if (body && /json/.test(headers['content-type'] || '')) { try { body = JSON.parse(body.toString()); } catch (e) {} }
    const api = env.api(env.server);
    const out = await new Promise(resolve => {
      const res = { h: {}, code: 200, setHeader(k, v) { this.h[k] = v; }, status(c) { this.code = c; return this; }, json(o) { this.h['Content-Type'] = 'application/json'; resolve({ status: this.code, headers: this.h, body: JSON.stringify(o) }); }, send(b) { resolve({ status: this.code, headers: this.h, body: b }); }, end() { resolve({ status: this.code, headers: this.h, body: '' }); } };
      Promise.resolve(api({ method: rq.method(), query: q, headers, body: body || undefined }, res)).catch(e => resolve({ status: 500, headers: {}, body: String(e) }));
    });
    out.headers['Access-Control-Allow-Origin'] = '*';
    if (env.after) { const h = await env.after(q, out, route); if (h === 'handled') return; }
    await route.fulfill({ status: out.status, headers: out.headers, body: out.body });
  };
  env.device = async (browser, port, w, h, errs, ctxOpts) => {
    const c = await browser.newContext(Object.assign({ viewport: { width: w, height: h }, deviceScaleFactor: 1.5, serviceWorkers: 'block' }, ctxOpts || {}));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(port + ': ' + e.message));
    await p.route(/vercel\.app\/api\/backup/, env.apiRoute);
    await p.route(/fonts\.g|vercel\.app\/api\/(recipe|discover|cook|image|similar|video)/, r => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: '{"ok":true,"items":[]}' }));
    await p.goto('http://localhost:' + port + '/'); await p.waitForTimeout(900);
    p.ctx = c;
    return p;
  };
  env.latestPath = () => Array.from(env.store.files.keys()).find(k => /^backup\/u\/[0-9a-f]+\/latest\.json$/.test(k));
  env.latest = () => { const k = env.latestPath(); return k ? JSON.parse(env.store.files.get(k).body.toString()) : null; };
  env.marker = () => Array.from(env.store.files.keys()).some(k => /\/migrated\.json$/.test(k));
  env.close = () => env.servers.forEach(s => s.close());
  return env;
}
// a recipe with every field the app uses, for tests
function rec(id, title, extra) {
  return Object.assign({ id, title, url: '', platform: 'none', source: '', meal: ['Dinner'], tags: [], collections: [], ingredients: ['1 cup ' + id], steps: ['Cook ' + id + '.'], srcNotes: [], equipment: [], notes: '', rating: 0, fav: false, madeCount: 0, sample: false, createdAt: new Date().toISOString() }, extra || {});
}
// 3.1: Serves and Units are two buttons on a recipe. Opens the one that holds this control, if it isn't open yet.
async function fold(p, sel) {
  if (await p.$(sel)) return;
  await p.click('.svfold[data-k="' + (/units|wt/.test(sel) ? 'units' : 'sv') + '"]'); await p.waitForSelector(sel, { timeout: 5000 });
}
module.exports = { setup, rec, testCopy, loadBackup, fold };
