// Old and new app side by side (Playwright): a "phone" running the real 2.6 build (index.html from commit 7780dc9) and
// a "tablet" running this branch's build, syncing through this branch's api/backup.js on the pretend store
// (tests/lib/blobstore.js). Every field of a full made-up recipe box (tests/fixtures/box-full.json) is checked on both,
// including fields a future version might add, before and after edits and a delete on each side.
// 0.5a: proves the branch changes nothing in sync and that mixed 2.6 + branch devices keep all data. 0.5b extends it with
// the migration, hold, gate, conflict and rollback cases (spec v0.4 section 6).
// Not in the quick list (needs Playwright's Chromium; about 40 seconds):
//     python3 tools/build.py https://djvas1975.github.io/yumyumtumtum/ && node tests/legacy-harness.playwright.js [scratch folder] [path to a 2.6 index.html]
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs'), cp = require('child_process');
const { makeStore } = require('./lib/blobstore');
const { diffRecords, diffValue, byId } = require('./lib/preserve');
const R = path.join(__dirname, '..');
const SP = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'yyt-legacy-'));
const OLD = process.argv[3] ? fs.readFileSync(process.argv[3], 'utf8') : cp.execFileSync('git', ['-C', R, 'show', '7780dc9:index.html'], { encoding: 'utf8', maxBuffer: 1 << 26 });
const BOX = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'box-full.json'), 'utf8'));

const HOOK = 'boot();\nwindow.__t = {list, putRecipe, delRecipe, putCol, delCol, Store, go, putSettings, now, cloudBackup, CLOUD, SYNC, IDB, refresh};';
function testCopy(src, swapHost) {
  let s = src.split("location.protocol === 'https:'").join('true');
  if (swapHost) s = s.split("'__test_host__'").join("'localhost'");
  const i = s.lastIndexOf('boot();');
  return s.slice(0, i) + HOOK + s.slice(i + 7);
}
const DIRS = { old: path.join(SP, 'old'), new: path.join(SP, 'new') };
fs.mkdirSync(DIRS.old, { recursive: true }); fs.mkdirSync(DIRS.new, { recursive: true });
fs.writeFileSync(path.join(DIRS.old, 'index.html'), testCopy(OLD, false));
fs.writeFileSync(path.join(DIRS.new, 'index.html'), testCopy(fs.readFileSync(path.join(R, 'index.html'), 'utf8'), true));
const isOld = /window\.YYT_PREVIEW/.test(OLD) === false;

process.env.BLOB_STORE_ID = 'store_test'; delete process.env.VERCEL_ENV;
const store = makeStore();
const api = require(path.join(R, 'api', 'backup.js')); api._setBlob(store);
async function serveApi(route) {
  const rq = route.request(); const u = new URL(rq.url());
  if (rq.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' } });
  const headers = Object.assign({}, rq.headers(), { origin: 'https://djvas1975.github.io' });
  let body = rq.postDataBuffer();
  if (body && /json/.test(headers['content-type'] || '')) { try { body = JSON.parse(body.toString()); } catch (e) {} }
  const out = await new Promise(resolve => {
    const res = { h: {}, code: 200, setHeader(k, v) { this.h[k] = v; }, status(c) { this.code = c; return this; }, json(o) { this.h['Content-Type'] = 'application/json'; resolve({ status: this.code, headers: this.h, body: JSON.stringify(o) }); }, send(b) { resolve({ status: this.code, headers: this.h, body: b }); }, end() { resolve({ status: this.code, headers: this.h, body: '' }); } };
    api({ method: rq.method(), query: Object.fromEntries(u.searchParams), headers, body: body || undefined }, res);
  });
  out.headers['Access-Control-Allow-Origin'] = '*';
  await route.fulfill({ status: out.status, headers: out.headers, body: out.body });
}
const servers = Object.entries({ old: 8781, new: 8782 }).map(([k, port]) => http.createServer((q, r) => {
  const f = path.join(DIRS[k], q.url === '/' || q.url.startsWith('/?') ? 'index.html' : q.url.split('?')[0]);
  if (fs.existsSync(f) && fs.statSync(f).isFile()) { r.writeHead(200, { 'content-type': 'text/html' }); r.end(fs.readFileSync(f)); } else { r.writeHead(404); r.end(); }
}).listen(port));

let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const IGNORE = ['updatedAt', 'photoKey', 'photoRef']; // sync stamps; the photo travels as photoRef and lands as photoKey (checked separately)

(async () => {
  ok(isOld, 'the "phone" copy is the real 2.6 build (no preview check in it)');
  const b = await chromium.launch();
  const errs = [];
  const device = async (port, w, h) => {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, serviceWorkers: 'block' });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(port + ': ' + e.message));
    await p.route(/vercel\.app\/api\/backup/, serveApi);
    await p.route(/fonts\.g|vercel\.app\/api\/(recipe|discover|cook|image|similar|video)|example\.com|tiktok\.com|youtube\.com/, r => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: '{"ok":true,"items":[]}' }));
    await p.goto('http://localhost:' + port + '/'); await p.waitForTimeout(900); return p;
  };
  const run = p => p.evaluate(() => window.__t.cloudBackup(true));
  const recs = p => p.evaluate(() => window.__t.list().filter(r => !r.sample).map(r => JSON.parse(JSON.stringify(r))));
  const cols = p => p.evaluate(() => Array.from(window.__t.Store.cols.values()).filter(c => !c.sample).map(c => JSON.parse(JSON.stringify(c))));
  const hasPhoto = (p, id) => p.evaluate(async id => { const r = window.__t.Store.recipes.get(id); const blob = r && r.photoKey && await window.__t.IDB.get('photos', r.photoKey); return !!(blob && blob.size); }, id);

  // ---------- the phone (2.6): the full made-up box ----------
  const P = await device(8781, 390, 844);
  await P.evaluate(async box => {
    const T = window.__t;
    const png = await (await fetch('data:image/png;base64,' + box.photoPng)).blob();
    await T.IDB.put('photos', png, 'p-fx-web');
    box.collections.forEach(c => T.putCol(c));
    box.recipes.forEach(r => T.putRecipe(r));
    T.putSettings(box.settings);
    T.go({ name: 'me' });
  }, BOX);
  await P.waitForTimeout(300);
  const expected = byId(BOX.recipes);
  ok(diffRecords(expected, byId(await recs(P)), { ignore: ['updatedAt'] }).length === 0, 'phone (2.6) holds every field of the box, future fields included');
  await P.click('[data-act="cloudon"]'); await P.waitForTimeout(300);
  const code = await P.evaluate(() => document.querySelector('.codebox').textContent);
  await P.click('[data-act="cloudstart"]'); await P.waitForTimeout(1500);

  // ---------- the tablet (branch build) connects with the same code ----------
  const Tb = await device(8782, 800, 1280);
  ok(await Tb.evaluate(() => window.YYT_PREVIEW === false && !document.documentElement.hasAttribute('data-preview')), 'tablet (branch copy on the test host) runs as the real app, not a preview');
  await Tb.evaluate(() => window.__t.go({ name: 'me' })); await Tb.waitForTimeout(300);
  await Tb.click('[data-act="cloudjoin"]'); await Tb.waitForTimeout(300);
  await Tb.fill('#cr-code', code);
  await Tb.click('[data-act="crjoin"]'); await Tb.waitForTimeout(2500);
  await run(Tb);
  let d = diffRecords(expected, byId(await recs(Tb)), { ignore: IGNORE });
  ok(d.length === 0, 'tablet (branch) got every field of every recipe from the 2.6 phone' + (d.length ? ': ' + d.slice(0, 4).join(' | ') : ''));
  ok(await hasPhoto(Tb, 'fx-web'), 'the photo came down to the tablet');
  d = diffRecords(byId(BOX.collections), byId(await cols(Tb)), { ignore: ['updatedAt'] });
  ok(d.length === 0, 'collections match on the tablet' + (d.length ? ': ' + d.join(' | ') : ''));
  const sTb = await Tb.evaluate(() => JSON.parse(JSON.stringify(window.__t.Store.settings)));
  const sd = []; diffValue({ name: BOX.settings.name, listView: BOX.settings.listView, pantry: BOX.settings.pantry, grocery: BOX.settings.grocery.map(g => g.name) },
    { name: sTb.name, listView: sTb.listView, pantry: { items: (sTb.pantry.items || []).map(x => ({ id: x.id, name: x.name, t: x.t })), basics: sTb.pantry.basics }, grocery: (sTb.grocery || []).map(g => g.name) }, 'settings', sd);
  ok(sd.length === 0, 'name, list view, kitchen and grocery list match on the tablet' + (sd.length ? ': ' + sd.join(' | ') : ''));

  // ---------- edits on both, a delete, a field from a "future" version ----------
  await Tb.evaluate(() => { const T = window.__t; const r = T.Store.recipes.get('fx-web'); T.putRecipe(Object.assign({}, r, { notes: 'Tablet note', x_future_tablet: { added: 'by a newer app' } })); T.delRecipe('fx-delete-me'); });
  await run(Tb); await run(P);
  await P.evaluate(() => { const T = window.__t; const r = T.Store.recipes.get('fx-shot'); T.putRecipe(Object.assign({}, r, { rating: 2 })); });
  await run(P); await run(Tb);
  // the 2.6 phone now edits the recipe the newer app added a field to: 2.6 must keep that field
  await P.evaluate(() => { const T = window.__t; const r = T.Store.recipes.get('fx-web'); T.putRecipe(Object.assign({}, r, { fav: false })); });
  await run(P); await run(Tb); await run(P);

  const want = JSON.parse(JSON.stringify(expected));
  delete want['fx-delete-me'];
  Object.assign(want['fx-web'], { notes: 'Tablet note', x_future_tablet: { added: 'by a newer app' }, fav: false });
  want['fx-shot'].rating = 2;
  for (const [name, p] of [['phone (2.6)', P], ['tablet (branch)', Tb]]) {
    d = diffRecords(want, byId(await recs(p)), { ignore: IGNORE });
    ok(d.length === 0, name + ': after edits on both and a delete, every field is what it should be' + (d.length ? ': ' + d.slice(0, 4).join(' | ') : ''));
    ok(await hasPhoto(p, 'fx-web'), name + ': photo still there');
  }
  ok(!(await recs(P)).some(r => r.id === 'fx-delete-me') && !(await recs(Tb)).some(r => r.id === 'fx-delete-me'), 'the recipe deleted on the tablet is gone from both');
  const L = JSON.parse(store.text(Array.from(store.files.keys()).find(k => /\/latest\.json$/.test(k))));
  d = diffRecords(want, byId(L.recipes), { ignore: IGNORE });
  ok(d.length === 0, 'the cloud copy holds the same fields' + (d.length ? ': ' + d.slice(0, 4).join(' | ') : ''));
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  console.log('store calls: ' + store.ops.length + ' (puts ' + store.ops.filter(o => /^put /.test(o)).length + ')');

  await b.close(); servers.forEach(s => s.close());
  console.log(fails ? fails + ' FAILED' : 'All legacy harness checks passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
