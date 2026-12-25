// Corrective patch 2.9.1 (Dec 24, 2026, after ChatGPT's QA of Batch 3): the Inbox never loses a share, and Gemini waits
// for Dave's first-use choice.
// Part A (durability): no limit on how many items (the old 60-item eviction is gone); a share's files are copied and read
// back before the shared originals go; the app killed in the middle of an import, a save or a delete finishes or undoes
// it on the next opening; a copy or a list write that fails (or a copy that comes back empty) leaves the share in Save a
// recipe instead of losing it; a save whose recipe can't be confirmed on the phone keeps the item; Skip's 30 days still
// apply only to skipped items; Chrome is asked to keep the storage.
// Part B (Gemini first use): a screenshot or video waits as "Not read yet" until Dave answers; Read with Gemini reads one;
// "Ask me each time" keeps them waiting; Me has the switch; on reads them by itself, off stops it; links never use Gemini;
// a shared screenshot joining a waiting form asks too; Edit on one not read opens the form waiting for a tap.
// node tests/inbox-safety.playwright.js [scratch dir]   (Playwright, about a minute)
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs'), cp = require('child_process');
const R = path.join(__dirname, '..');
const SP = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'yyt-ibsafe-'));
const SRV = path.join(SP, 'srv'); fs.mkdirSync(SRV, { recursive: true });
{
  let s = fs.readFileSync(path.join(R, 'index.html'), 'utf8').split("location.protocol === 'https:'").join('true').split("'__test_host__'").join("'localhost'")
    .split('IB_RETRY = [20e3, 40e3, 60e3]').join('IB_RETRY = [2500, 2500, 2500]').split('IB_GAP = 4000').join('IB_GAP = 200');
  const i = s.lastIndexOf('boot();');
  // test only: a script kept in localStorage runs once just before boot (to make a step hang or fail, like a killed app or a full phone)
  s = s.slice(0, i) + "try { const h = localStorage.getItem('__hook'); if (h) { localStorage.removeItem('__hook'); eval(h); } } catch (e) { console.log('hook', e); }\nboot();\nwindow.__t = {getF: () => F, list, Store, go, cur, refresh, ib: () => INBOX, IDB, putSettings, gemChoice, gemSet, draftSave, ev: h => eval(h)};" + s.slice(i + 7);
  fs.writeFileSync(path.join(SRV, 'index.html'), s);
  fs.writeFileSync(path.join(SRV, 'sw.js'), fs.readFileSync(path.join(R, 'sw.js'), 'utf8').split("'__test_host__'").join("'localhost'"));
  fs.writeFileSync(path.join(SRV, 'manifest.webmanifest'), fs.readFileSync(path.join(R, 'manifest.webmanifest')));
  fs.mkdirSync(path.join(SRV, 'icons'), { recursive: true });
  ['icon-192.png', 'icon-512.png'].forEach(f => fs.copyFileSync(path.join(R, 'icons', f), path.join(SRV, 'icons', f)));
  cp.execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=duration=2:size=240x426:rate=12', '-c:v', 'libvpx', '-b:v', '200k', path.join(SP, 'clip.webm')]);
}
const SHOT = path.join(R, 'tests/fixtures/caption-shot.jpg'), SHOT_BYTES = fs.statSync(SHOT).size;
const RECIPE = { isRecipe: true, title: 'Crack Chicken Penne', ingredients: ['1 lb penne', '8 oz cream cheese', '1 packet ranch seasoning'], steps: ['Boil the penne.', 'Stir in the rest.'],
  notes: [], equipment: [], totalTime: 30, servings: 4, cuisine: 'American', meals: ['Dinner'], guesses: [], language: '', creator: '@tia_lupe', app: 'instagram', photo: null };
const G = { image: 0, start: 0, make: 0, busy: false, delay: 0 };
const J = (route, o) => route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'content-type': 'application/json' }, body: JSON.stringify(o) });
async function serveVideo(route) {
  const rq = route.request(), u = new URL(rq.url()), op = u.searchParams.get('op');
  if (rq.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS' } });
  if (op === 'image') { G.image++; if (G.delay) await new Promise(r => setTimeout(r, G.delay)); if (G.busy) return J(route, { ok: false, error: 'Gemini is busy right now. Try again in a minute.' }); return J(route, { ok: true, recipe: RECIPE, model: 'pretend' }); }
  if (op === 'start') { G.start++; return J(route, { ok: false, error: 'Gemini is busy right now. Try again in a minute.' }); }
  if (op === 'make') { G.make++; return J(route, { ok: true, recipe: RECIPE, model: 'pretend' }); }
  return J(route, { ok: false, error: 'not used' });
}
const READS = { 'https://example.com/pozole/': { ok: true, kind: 'recipe', title: 'Pozole Rojo', ingredients: ['2 lb pork', '1 can hominy'], steps: ['Simmer.', 'Serve.'] } };
async function serveReader(route) { const url = new URL(route.request().url()).searchParams.get('url'); return J(route, READS[url] || { ok: false, error: "Couldn't read that page." }); }
const srv = http.createServer((q, r) => {
  if (q.method === 'POST') { r.writeHead(405); r.end('405 Not Allowed'); return; }
  const f = path.join(SRV, q.url === '/' || q.url.startsWith('/?') ? 'index.html' : q.url.split('?')[0]);
  if (fs.existsSync(f) && fs.statSync(f).isFile()) { r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.webmanifest') ? 'application/manifest+json' : f.endsWith('.png') ? 'image/png' : 'text/html' }); r.end(fs.readFileSync(f)); } else { r.writeHead(404); r.end(); }
});
let fails = 0, n = 0; const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const PORT = 8794, HOME = 'http://localhost:' + PORT + '/';

// hooks (run in the page before boot; IDB and the rest of the app exist by then)
const HANG_IMPORT = "{ const put = Cache.prototype.put; Cache.prototype.put = function(k, v){ const u = typeof k === 'string' ? k : k.url; if (/\\/inbox-/.test(u)) return new Promise(() => {}); return put.call(this, k, v); }; }";
const FAIL_IMPORT = "{ const put = Cache.prototype.put; Cache.prototype.put = function(k, v){ const u = typeof k === 'string' ? k : k.url; if (/\\/inbox-/.test(u)) return Promise.reject(new DOMException('full', 'QuotaExceededError')); return put.call(this, k, v); }; }";
const EMPTY_IMPORT = "{ const put = Cache.prototype.put; Cache.prototype.put = function(k, v){ const u = typeof k === 'string' ? k : k.url; if (/\\/inbox-/.test(u)) return put.call(this, k, new Response(new Blob([]), {headers: {'content-type': 'image/jpeg'}})); return put.call(this, k, v); }; }";
const FAIL_META = "{ const ps = IDB.putStrict; IDB.putStrict = (s, v, k) => s === 'meta' && k === 'inbox' ? Promise.reject(new Error('disk')) : ps(s, v, k); }";
// a save killed before the recipe reaches the phone: every recipe write hangs
const HANG_RECIPE = "{ const rq = IDB.req.bind(IDB); IDB.req = (s, m, fn, o) => s === 'recipes' && m === 'readwrite' && window.__block ? new Promise(() => {}) : rq(s, m, fn, o); }";
// a save killed right after the recipe is on the phone: list writes hang from then on
const HANG_AFTER_RECIPE = "{ const rq = IDB.req.bind(IDB); IDB.req = (s, m, fn, o) => { if (s === 'meta' && m === 'readwrite' && window.__hangMeta) return new Promise(() => {}); const p = rq(s, m, fn, o); if (s === 'recipes' && m === 'readwrite' && o && o.durability === 'strict' && window.__arm) p.then(() => { window.__hangMeta = true; }); return p; }; }";
const FAIL_RECIPE_CHECK = "{ const ps = IDB.putStrict; IDB.putStrict = (s, v, k) => s === 'recipes' ? Promise.reject(new Error('disk')) : ps(s, v, k); }";

(async () => {
  await new Promise(o => srv.listen(PORT, o));
  const b = await chromium.launch();
  const errs = [];
  const ctxFor = async (opts) => {
    opts = opts || {};
    const c = await b.newContext({ viewport: { width: 390, height: 844 } });
    await c.route(/yumyumtumtum\.vercel\.app\/api\/video/, serveVideo);
    await c.route(/yumyumtumtum\.vercel\.app\/api\/recipe/, serveReader);
    await c.route(/fonts\.g|vercel\.app\/api\/(discover|cook|image|similar|backup)/, r => J(r, { ok: true, items: [] }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto(HOME); await p.waitForTimeout(500);
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await p.evaluate(g => { if (g) localStorage.setItem('yyt-gemini-v1', g); }, opts.gem || '');
    await p.reload(); await p.waitForTimeout(800);
    await p.evaluate(() => window.__t.putSettings({ name: 'Dave' }));
    return { c, p };
  };
  // a share through the real service worker; hook = a script that runs once before that opening's boot
  const share = async (p, fields, file, hook) => {
    if (hook) await p.evaluate(h => localStorage.setItem('__hook', h), hook);
    await p.evaluate(f => {
      const form = document.createElement('form'); form.method = 'POST'; form.enctype = 'multipart/form-data'; form.action = './share-in'; form.id = 'fakeshare';
      Object.entries(f).forEach(([k, v]) => { const i = document.createElement('input'); i.name = k; i.value = v; form.appendChild(i); });
      const fi = document.createElement('input'); fi.type = 'file'; fi.name = 'media'; fi.id = 'fakefile'; form.appendChild(fi);
      document.body.appendChild(form);
    }, Object.assign({ title: '', text: '', url: '' }, fields));
    if (file) await p.setInputFiles('#fakefile', file);
    await Promise.all([p.waitForNavigation(), p.evaluate(() => document.getElementById('fakeshare').submit())]);
    await p.waitForTimeout(1000);
  };
  // kill the page (no clean-up runs) and open YumYum again in the same browser profile
  const killAndOpen = async (c, p, hook) => {
    await p.close({ runBeforeUnload: false });
    const q = await c.newPage(); q.on('pageerror', e => errs.push(e.message));
    if (hook) { await q.goto(HOME + '?blank=1'); await q.evaluate(h => localStorage.setItem('__hook', h), hook); }
    await q.goto(HOME); await q.waitForTimeout(1200);
    await q.evaluate(() => window.__t.go({ name: 'yums' })); await q.waitForTimeout(300);
    return q;
  };
  const items = p => p.evaluate(() => window.__t.ib().map(x => ({ id: x.id, kind: x.kind, state: x.state, n: x.n, slots: x.slots || null, saving: x.saving || null, deleting: !!x.deleting, skipped: x.skipped || 0, msg: x.msg, title: x.title, go: !!x.go })));
  const stored = p => p.evaluate(() => window.__t.IDB.get('meta', 'inbox').then(a => (a || []).map(x => ({ id: x.id, state: x.state, n: x.n, saving: x.saving || null, deleting: !!x.deleting }))));
  const fileSize = (p, key) => p.evaluate(async k => { const r = await (await caches.open('share-in')).match(new URL(k, location.href).href); return r ? (await r.blob()).size : -1; }, key);
  const recipes = p => p.evaluate(() => window.__t.list().filter(r => !r.sample).map(r => ({ id: r.id, title: r.title })));
  const recipesOnDisk = p => p.evaluate(() => window.__t.IDB.all('recipes').then(a => a.filter(r => !r.sample).map(r => r.title)));
  const toastText = p => p.$eval('#toast', e => e.textContent).catch(() => '');
  const waitState = (p, id, st, ms) => p.waitForFunction(([i, s]) => { const x = window.__t.ib().find(y => y.id === i); return x && x.state === s; }, [id, st], { timeout: ms || 10000 }).then(() => true, () => false);

  // ================= Part A: nothing is lost =================
  // ---- A1. no 60-item limit: 70 waiting things plus new shares, every one kept with its files ----
  let { c, p } = await ctxFor({ gem: 'ask' });
  await p.evaluate(async () => {
    const T = window.__t, cache = await caches.open('share-in'), a = [];
    for (let i = 0; i < 70; i++) {
      const id = 'ibold' + i, img = i % 10 === 0;
      a.push({ id, at: Date.now() - (100 - i) * 864e5, kind: img ? 'image' : 'link', url: img ? '' : 'https://example.com/old-' + i + '/', title: 'Old share ' + i, text: '', n: img ? 1 : 0, state: img ? 'ask' : 'failed', msg: 'old', tries: 0 });
      if (img) await cache.put(new URL('./inbox-' + id + '-0', location.href).href, new Response(new Blob(['x'.repeat(500 + i)]), { headers: { 'content-type': 'image/jpeg' } }));
    }
    await T.IDB.put('meta', a, 'inbox');
  });
  await p.reload(); await p.waitForTimeout(900);
  ok((await items(p)).length === 70, 'A1: 70 waiting things load (no limit) -> ' + (await items(p)).length);
  await share(p, { text: 'https://example.com/pozole/' });
  await share(p, {}, SHOT);
  let it = await items(p);
  ok(it.length === 72 && it.filter(x => /^ibold/.test(x.id)).length === 70, 'A1: two more shares make 72; none of the 70 older ones was dropped -> ' + it.length);
  const oldFiles = await Promise.all([0, 10, 20, 30, 40, 50, 60].map(i => fileSize(p, './inbox-ibold' + i + '-0')));
  ok(oldFiles.every((s, k) => s === 500 + k * 10), 'A1: the older screenshots\' files are all still there -> ' + oldFiles.join(','));
  ok((await stored(p)).length === 72, 'A1: the phone\'s stored list has all 72');
  const s1 = it[0];
  ok(s1.kind === 'image' && s1.n === 1 && await fileSize(p, './inbox-' + s1.id + '-0') === SHOT_BYTES && await fileSize(p, './shared-image-0') === -1, 'A1: the new screenshot was copied whole (same size), and only then the shared original removed');
  ok(await p.evaluate(() => !!localStorage.getItem('yyt-persist-ask')), 'A1: Chrome was asked to keep YumYum\'s storage (navigator.storage.persist)');
  await c.close();

  // ---- A2. killed in the middle of an import: the next opening finishes it ----
  ({ c, p } = await ctxFor({ gem: 'ask' }));
  await share(p, {}, SHOT, HANG_IMPORT);
  let st = await stored(p);
  ok(st.length === 1 && st[0].state === 'importing', 'A2: the item is on the phone, marked importing, before any file is copied -> ' + JSON.stringify(st));
  ok(await fileSize(p, './shared-image-0') === SHOT_BYTES, 'A2: the shared original is still there while the copy is unfinished');
  p = await killAndOpen(c, p);
  it = await items(p);
  ok(it.length === 1 && it[0].state === 'ask' && it[0].n === 1 && !it[0].slots, 'A2: after the restart it is finished: one screenshot, waiting -> ' + JSON.stringify(it[0]));
  ok(await fileSize(p, './inbox-' + it[0].id + '-0') === SHOT_BYTES && await fileSize(p, './shared-image-0') === -1, 'A2: the copy is whole and the original went only after that');
  ok((await stored(p))[0].state === 'ask', 'A2: and that is what the phone stores');
  // ---- A3. killed in the middle, and the shared file is gone too: kept, says so ----
  await share(p, {}, SHOT, HANG_IMPORT);
  await p.evaluate(async () => (await caches.open('share-in')).delete(new URL('./shared-image-0', location.href).href));
  p = await killAndOpen(c, p);
  it = await items(p);
  const lost = it.find(x => x.state === 'failed');
  ok(it.length === 2 && lost && /file is gone\. Please share it again/.test(lost.msg), 'A3: an import whose file vanished is kept as Couldn\'t read with "share it again", not removed -> ' + JSON.stringify(lost));
  await p.evaluate(() => window.__t.go({ name: 'inbox' })); await p.waitForTimeout(400);
  ok(/Couldn't read/.test(await p.$eval('.ibitem[data-ibid="' + lost.id + '"]', e => e.textContent)) && !!(await p.$('.ibitem[data-ibid="' + lost.id + '"] [data-act="ibdel"]')) && !(await p.$('.ibitem[data-ibid="' + lost.id + '"] [data-act="ibretry"]')), 'A3: it shows in the Inbox as Couldn\'t read, with Delete (nothing to try again)');
  // ---- A4. killed, then the next opening is a new screenshot share: the new one keeps its own file ----
  await share(p, {}, SHOT, HANG_IMPORT);
  const hung = (await items(p))[0].id;
  await p.close({ runBeforeUnload: false });
  p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(HOME); await p.waitForTimeout(900);
  // that opening already recovered it (the slot was still there); now share again and check the newest is separate
  it = await items(p);
  ok(it.find(x => x.id === hung).state === 'ask', 'A4: the interrupted one was finished from its own file');
  await share(p, {}, path.join(SP, 'clip.webm'));
  it = await items(p);
  ok(it[0].kind === 'video' && it[0].n === 1 && it.find(x => x.id === hung).n === 1 && it.length === 4, 'A4: a later video share is its own item; nothing mixed up');
  await c.close();

  // ---- A5-A7. when the Inbox can't keep a share safely, it opens in Save a recipe (nothing lost) ----
  for (const [hook, what] of [[FAIL_IMPORT, 'the copy fails (phone full)'], [EMPTY_IMPORT, 'the copy comes back empty'], [FAIL_META, 'the list can\'t be written']]) {
    ({ c, p } = await ctxFor({ gem: 'ask' }));
    await share(p, {}, SHOT, hook);
    const F = await p.evaluate(() => { const F = window.__t.getF(); return F ? { vf: F.vf && F.vf.stage, pics: F.vf && F.vf.images ? F.vf.images.length : 0, size: F.vf && F.vf.images && F.vf.images[0] ? F.vf.images[0].size : 0 } : null; });
    ok(F && F.vf === 'ask' && F.pics === 1 && F.size === SHOT_BYTES, 'A5-7: ' + what + ': the screenshot opens in Save a recipe, whole -> ' + JSON.stringify(F));
    ok((await items(p)).length === 0 && (await stored(p)).length === 0, 'A5-7: ' + what + ': no half item left in the Inbox');
    ok(/Couldn't keep that in your Inbox/.test(await toastText(p)), 'A5-7: ' + what + ': it says why');
    ok(G.image === 0, 'A5-7: ' + what + ': Gemini waits for a tap in the form too (no choice made)');
    await c.close();
  }

  // ---- A8. a save killed before the recipe is on the phone: the item stays, nothing half done ----
  ({ c, p } = await ctxFor({ gem: 'ask' }));
  await share(p, { text: 'https://example.com/pozole/' });
  let lid = (await items(p))[0].id;
  ok(await waitState(p, lid, 'ready'), 'A8: a link read -> Ready');
  await p.evaluate(h => window.__t.ev(h), HANG_RECIPE);
  await p.evaluate(() => { window.__block = true; });
  await p.click('.ibitem [data-act="ibsave"]'); await p.waitForTimeout(700);
  st = await stored(p);
  ok(st.length === 1 && typeof st[0].saving === 'string', 'A8: the item says on the phone which recipe it is becoming, before the recipe is written -> ' + JSON.stringify(st));
  p = await killAndOpen(c, p);
  it = await items(p);
  ok(it.length === 1 && it[0].state === 'ready' && !it[0].saving, 'A8: after the restart the item is still there, Ready, with nothing half done -> ' + JSON.stringify(it));
  ok(!(await recipes(p)).some(r => r.title === 'Pozole Rojo'), 'A8: and no recipe was half saved');
  await p.click('.ibitem [data-act="ibsave"]'); await p.waitForTimeout(900);
  ok((await recipes(p)).filter(r => r.title === 'Pozole Rojo').length === 1 && (await items(p)).length === 0, 'A8: saving again works, once');
  // ---- A9. a save killed after the recipe is on the phone: the next opening only cleans up (no second copy) ----
  await share(p, {}, SHOT);
  const iid = (await items(p))[0].id;
  await p.click('.ibitem [data-act="ibgem"]');
  ok(await waitState(p, iid, 'ready'), 'A9: a screenshot read with Gemini -> Ready ' + JSON.stringify(await items(p)));
  await p.evaluate(h => window.__t.ev(h), HANG_AFTER_RECIPE);
  await p.evaluate(() => { window.__arm = true; });
  await p.click('.ibitem [data-act="ibsave"]'); await p.waitForTimeout(800);
  st = await stored(p);
  ok(st.length === 1 && typeof st[0].saving === 'string' && !st[0].deleting, 'A9: killed with the recipe written and the item not yet removed -> ' + JSON.stringify(st));
  const onDisk = await recipesOnDisk(p);
  ok(onDisk.filter(t => t === 'Crack Chicken Penne').length === 1, 'A9: the recipe is on the phone');
  p = await killAndOpen(c, p);
  ok((await items(p)).length === 0 && (await stored(p)).length === 0, 'A9: after the restart the item is gone (it was saved)');
  ok((await recipes(p)).filter(r => r.title === 'Crack Chicken Penne').length === 1, 'A9: one copy of the recipe, not two');
  ok(await fileSize(p, './inbox-' + iid + '-0') === -1, 'A9: its file was cleaned up');
  // ---- A10. a save that can't be confirmed: the item stays (and says so) ----
  await share(p, {}, SHOT);
  const cid = (await items(p))[0].id;
  await p.click('.ibitem [data-act="ibgem"]'); await waitState(p, cid, 'ready');
  await p.evaluate(h => window.__t.ev(h), FAIL_RECIPE_CHECK);
  await p.click('.ibitem [data-act="ibsave"], .ibitem [data-act="ibsave1"]'); // the same recipe again: Keep both
  await p.waitForFunction(() => !window.__t.ib().some(x => x.saving), null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(200);
  it = await items(p);
  ok(it.length === 1 && it[0].id === cid && !it[0].saving && await fileSize(p, './inbox-' + cid + '-0') === SHOT_BYTES, 'A10: a recipe write that can\'t be confirmed keeps the item and its file -> ' + JSON.stringify(it) + ' ' + await toastText(p) + ' ' + JSON.stringify(await recipes(p)));
  ok(/Couldn't confirm it's saved on this phone, so it's still in your Inbox too/.test(await toastText(p)), 'A10: it says so');
  await c.close();

  // ---- A11. a delete or a 30-day Skip cut off is finished; nothing else old goes by itself ----
  ({ c, p } = await ctxFor({ gem: 'ask' }));
  await p.evaluate(async () => {
    const T = window.__t, cache = await caches.open('share-in'), d = 864e5;
    const put = id => cache.put(new URL('./inbox-' + id + '-0', location.href).href, new Response(new Blob(['abc']), { headers: { 'content-type': 'image/jpeg' } }));
    await put('ibdel'); await put('ibskipold'); await put('ibkeepold'); await put('ibskipnew');
    await T.IDB.put('meta', [
      { id: 'ibdel', at: Date.now(), kind: 'image', title: 'Being deleted', n: 1, state: 'ask', deleting: true },
      { id: 'ibskipold', at: Date.now() - 40 * d, kind: 'image', title: 'Skipped 31 days ago', n: 1, state: 'ask', skipped: Date.now() - 31 * d },
      { id: 'ibskipnew', at: Date.now() - 40 * d, kind: 'image', title: 'Skipped 2 days ago', n: 1, state: 'ask', skipped: Date.now() - 2 * d },
      { id: 'ibkeepold', at: Date.now() - 200 * d, kind: 'image', title: 'Shared 200 days ago, never skipped', n: 1, state: 'ask' },
      { id: 'iblinkold', at: Date.now() - 200 * d, kind: 'link', url: 'https://example.com/a/', title: 'Old link', n: 0, state: 'failed', msg: 'x' },
      { id: 'ibsaving', at: Date.now(), kind: 'link', url: 'https://example.com/b/', title: 'Was being saved', n: 0, state: 'ready', saving: 'r-not-there' }
    ], 'inbox');
  });
  await p.reload(); await p.waitForTimeout(900);
  it = await items(p);
  const ids = it.map(x => x.id).sort().join(',');
  ok(ids === 'ibkeepold,iblinkold,ibsaving,ibskipnew', 'A11: a cut-off delete and a skipped item past 30 days are finished; old ones never skipped stay -> ' + ids);
  ok(await fileSize(p, './inbox-ibdel-0') === -1 && await fileSize(p, './inbox-ibskipold-0') === -1 && await fileSize(p, './inbox-ibkeepold-0') === 3 && await fileSize(p, './inbox-ibskipnew-0') === 3, 'A11: only those two lost their files');
  ok(!it.find(x => x.id === 'ibsaving').saving, 'A11: a save whose recipe never got written is simply undone');
  ok(!/IB_MAX/.test(fs.readFileSync(path.join(R, 'tools/app/64-inbox.js'), 'utf8')), 'A11: the code has no item limit any more');
  await c.close();

  // ================= Part B: Gemini first use =================
  ({ c, p } = await ctxFor({}));
  ok(await p.evaluate(() => window.__t.gemChoice()) === '', 'B1: a phone that hasn\'t answered yet');
  const g0 = G.image;
  await share(p, {}, SHOT);
  await p.waitForTimeout(1500);
  it = await items(p);
  ok(it[0].state === 'ask' && G.image === g0, 'B1: a shared screenshot waits as Not read yet; Gemini isn\'t called -> ' + it[0].state);
  let sec = await p.$eval('.ibsec', e => e.textContent);
  ok(/Not read yet/.test(sec) && /Read with Gemini/.test(sec), 'B1: the item says Not read yet, with Read with Gemini');
  ok(/Read shared screenshots and videos with Gemini\?/.test(sec) && /Google may use what’s sent on the free tier/.test(sec) && /Links never go to Gemini/.test(sec), 'B1: the one-time question explains what is sent where');
  ok(/Yes, read them for me/.test(sec) && /Ask me each time/.test(sec), 'B1: with Yes, read them for me and Ask me each time');
  await p.screenshot({ path: path.join(SP, 'b1-ask.png') });
  const askBtn = await p.$eval('.gemask [data-v="ask"]', e => { const r = e.getBoundingClientRect(); return [r.width, r.height]; });
  ok(askBtn[1] >= 44, 'B1: its buttons are 44 px tall -> ' + askBtn.join('x'));
  // Read with Gemini on one: only that one is read; the question stays unanswered
  await share(p, {}, SHOT);
  it = await items(p);
  await p.click('.ibitem[data-ibid="' + it[1].id + '"] [data-act="ibgem"]');
  ok(await waitState(p, it[1].id, 'ready'), 'B2: Read with Gemini reads that one -> Ready');
  await p.waitForTimeout(500);
  ok(G.image === g0 + 1 && (await items(p)).find(x => x.id === it[0].id).state === 'ask', 'B2: one Gemini call; the other still waits');
  ok(await p.evaluate(() => window.__t.gemChoice()) === '', 'B2: reading one doesn\'t answer the question for all');
  // Edit on one not read: the form opens with the picture, waiting for a tap
  await p.click('.ibitem[data-ibid="' + it[0].id + '"] [data-act="ibopen"]'); await p.waitForTimeout(900);
  let vf = await p.evaluate(() => { const F = window.__t.getF(); return F && F.vf ? { st: F.vf.stage, n: (F.vf.images || []).length } : null; });
  ok(vf && vf.st === 'ask' && vf.n === 1 && G.image === g0 + 1, 'B3: Edit opens the form with the screenshot, waiting for a tap -> ' + JSON.stringify(vf));
  await p.$eval('#f-vf', e => e.scrollIntoView({ block: 'center' })); await p.screenshot({ path: path.join(SP, 'b3-form-ask.png') });
  ok(/Read this screenshot with Gemini\?/.test(await p.$eval('#f-vf', e => e.textContent)) && !!(await p.$('[data-act="vf-askgo"]')) && !!(await p.$('[data-act="vf-askalways"]')), 'B3: the form asks, with Read it with Gemini and Always read shared ones');
  await p.click('[data-act="vf-askgo"]'); await p.waitForTimeout(1500);
  ok(G.image === g0 + 2 && await p.inputValue('#f-title') === 'Crack Chicken Penne', 'B3: Read it with Gemini fills the form (one call)');
  await p.evaluate(() => document.querySelector('[data-act="closesheet"]').click()); await p.waitForTimeout(500);
  const dlg = await p.$('#modal [data-ok]'); if (dlg) { await dlg.click(); await p.waitForTimeout(400); }
  // Ask me each time
  await p.evaluate(() => window.__t.go({ name: 'yums' })); await p.waitForTimeout(400);
  await p.click('.gemask [data-v="ask"]'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => window.__t.gemChoice()) === 'ask' && !(await p.$('.gemask')), 'B4: Ask me each time is kept, and the question goes away');
  await share(p, {}, SHOT); await p.waitForTimeout(1200);
  ok((await items(p))[0].state === 'ask' && G.image === g0 + 2, 'B4: the next screenshot waits too, with no question');
  // after a restart, still waiting (nothing reads it by itself)
  await p.reload(); await p.waitForTimeout(2200);
  ok((await items(p)).filter(x => x.state === 'ask').length >= 2 && G.image === g0 + 2, 'B4: after a restart they still wait');
  // Me: the switch
  await p.evaluate(() => window.__t.go({ name: 'me' })); await p.waitForTimeout(500);
  const me = await p.$eval('.gempanel', e => e.textContent);
  ok(/Gemini and your shares/.test(me) && /Read shared screenshots and videos automatically/.test(me) && /Google may use/.test(me) && !(await p.$eval('input[data-gemauto]', e => e.checked)), 'B5: Me has Gemini and your shares, the reason, and the switch (off)');
  await p.$eval('.gempanel', e => e.scrollIntoView({ block: 'center' })); await p.waitForTimeout(200); await p.screenshot({ path: path.join(SP, 'b5-me.png'), fullPage: false });
  const sw = await p.$eval('.gemsw', e => e.getBoundingClientRect().height);
  ok(sw >= 44, 'B5: the switch row is at least 44 px tall -> ' + sw);
  const waiting = (await items(p)).filter(x => x.state === 'ask').length;
  await p.check('input[data-gemauto]'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => window.__t.gemChoice()) === 'auto', 'B5: turning it on saves auto');
  await p.waitForFunction(() => !window.__t.ib().some(x => x.state === 'ask' || x.state === 'wait' || x.state === 'reading'), null, { timeout: 15000 }).catch(() => {});
  ok(G.image === g0 + 2 + waiting && (await items(p)).filter(x => x.kind === 'image').every(x => x.state === 'ready'), 'B5: the waiting ones are read by themselves -> ' + (G.image - g0 - 2) + ' of ' + waiting);
  const g5 = G.image;
  await share(p, {}, SHOT);
  ok(await waitState(p, (await items(p))[0].id, 'ready') && G.image === g5 + 1, 'B6: with it on, a new screenshot is read by itself');
  // off again: a video waits; nothing is uploaded
  await p.evaluate(() => window.__t.go({ name: 'me' })); await p.waitForTimeout(400);
  await p.uncheck('input[data-gemauto]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => window.__t.gemChoice()) === 'ask', 'B7: turning it off saves ask');
  await share(p, {}, path.join(SP, 'clip.webm')); await p.waitForTimeout(1500);
  it = await items(p);
  ok(it[0].kind === 'video' && it[0].state === 'ask' && G.start === 0, 'B7: a shared video waits; nothing goes to Gemini');
  // links never use Gemini, whatever the choice
  const gl = G.image + G.start + G.make;
  await share(p, { text: 'https://example.com/pozole/' });
  ok(await waitState(p, (await items(p))[0].id, 'ready') && G.image + G.start + G.make === gl, 'B8: a link is read by the recipe reader, never Gemini');
  // Inbox page line
  await p.evaluate(() => window.__t.go({ name: 'inbox' })); await p.waitForTimeout(400);
  ok(/Shared screenshots and videos wait for your tap before Gemini reads them/.test(await p.$eval('.ibgemline', e => e.textContent)) && !!(await p.$('.ibgemline [data-go="me"]')), 'B9: the Inbox page says how it\'s set, with Change in Me');
  await c.close();

  // ---- B10. a shared screenshot joining a waiting form asks first too (no choice made) ----
  ({ c, p } = await ctxFor({}));
  await p.evaluate(() => { document.querySelector('[data-act="add"]').click(); }); await p.waitForTimeout(500);
  await p.fill('#f-url', 'https://www.instagram.com/reel/DfLcvZ0o6o6/'); await p.dispatchEvent('#f-url', 'input'); await p.waitForTimeout(300);
  await p.evaluate(() => window.__t.draftSave());
  const g10 = G.image;
  await share(p, {}, SHOT); await p.waitForTimeout(800);
  vf = await p.evaluate(() => { const F = window.__t.getF(); return F ? { st: F.vf && F.vf.stage, n: F.vf && F.vf.images ? F.vf.images.length : 0, url: document.querySelector('#f-url').value } : null; });
  ok(vf && vf.st === 'ask' && vf.n === 1 && vf.url === 'https://www.instagram.com/reel/DfLcvZ0o6o6/' && G.image === g10 && (await items(p)).length === 0, 'B10: a screenshot shared into a waiting form lands there and waits for a tap -> ' + JSON.stringify(vf));
  await p.click('[data-act="vf-askalways"]'); await p.waitForTimeout(1500);
  ok(G.image === g10 + 1 && await p.evaluate(() => window.__t.gemChoice()) === 'auto' && await p.inputValue('#f-title') === 'Crack Chicken Penne', 'B10: Always read shared ones reads it and turns automatic reading on');
  await c.close();

  // ---- B11. dark mode: the question, a waiting item and the Me switch ----
  {
    const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' });
    await c2.route(/yumyumtumtum\.vercel\.app\/api\/video/, serveVideo); await c2.route(/yumyumtumtum\.vercel\.app\/api\/recipe/, serveReader);
    await c2.route(/fonts\.g|vercel\.app\/api\/(discover|cook|image|similar|backup)/, r => J(r, { ok: true, items: [] }));
    const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message));
    await q.goto(HOME); await q.waitForTimeout(500); await q.evaluate(() => navigator.serviceWorker.ready.then(() => true)); await q.reload(); await q.waitForTimeout(800);
    await q.evaluate(() => window.__t.putSettings({ name: 'Dave' }));
    await share(q, {}, SHOT);
    await q.screenshot({ path: path.join(SP, 'b11-dark-yums.png') });
    const bg = await q.$eval('.gemask', e => getComputedStyle(e).backgroundColor), fg = await q.$eval('.gemask p', e => getComputedStyle(e).color);
    ok(bg !== fg && !/255, 255, 255/.test(bg), 'B11: dark mode: the question card is dark with light text -> ' + bg + ' / ' + fg);
    await q.evaluate(() => window.__t.go({ name: 'me' })); await q.waitForTimeout(400);
    await q.$eval('.gempanel', e => e.scrollIntoView({ block: 'center' })); await q.screenshot({ path: path.join(SP, 'b11-dark-me.png') });
    await c2.close();
  }

  // ================= Part C (2.9.2): Gemini off pauses retries; Try again is one item; true status =================
  ({ c, p } = await ctxFor({ gem: 'auto' }));
  G.busy = true; let gc = G.image;
  await share(p, {}, SHOT);
  const r1 = (await items(p))[0].id;
  await p.waitForFunction(i => { const x = window.__t.ib().find(y => y.id === i); return x && x.state === 'wait' && x.tries === 1; }, r1, { timeout: 8000 }).catch(() => {});
  it = await items(p);
  ok(it[0].state === 'wait' && G.image === gc + 1 && /Waiting for Gemini/.test(await p.$eval('.ibitem[data-ibid="' + r1 + '"]', e => e.textContent)), 'C1: Gemini busy -> a retry is scheduled ("Waiting for Gemini")');
  await p.evaluate(() => window.__t.gemSet('ask')); await p.waitForTimeout(300);
  it = await items(p);
  ok(it[0].state === 'ask' && !it[0].go && it[0].n === 1, 'C1: turning automatic reading off pauses the scheduled retry -> ' + JSON.stringify(it[0]));
  await p.waitForTimeout(3500);
  const card1 = await p.$eval('.ibitem[data-ibid="' + r1 + '"]', e => e.textContent);
  ok(G.image === gc + 1, 'C1: no retry goes to Gemini after it\'s off (still ' + (G.image - gc) + ' call)');
  ok(/Not read yet/.test(card1) && /Paused: automatic reading is off/.test(card1) && !!(await p.$('.ibitem[data-ibid="' + r1 + '"] [data-act="ibgem"]')), 'C1: it says Not read yet and Paused, with Read with Gemini');
  // C2: Read with Gemini while Gemini stays busy: its own retries run, then "Gemini is busy"; Try again reads only that one
  await share(p, {}, SHOT);
  const r2 = (await items(p))[0].id;
  ok((await items(p))[0].state === 'ask', 'C2: a second screenshot waits (automatic reading is off)');
  gc = G.image;
  await p.click('.ibitem[data-ibid="' + r1 + '"] [data-act="ibgem"]');
  await p.waitForFunction(i => { const x = window.__t.ib().find(y => y.id === i); return x && x.state === 'busy'; }, r1, { timeout: 15000 }).catch(() => {});
  it = await items(p);
  ok(it.find(x => x.id === r1).state === 'busy' && G.image === gc + 4 && it.find(x => x.id === r2).state === 'ask', 'C2: the tapped one tried 4 times, then says Gemini is busy; the other was never sent (' + (G.image - gc) + ' calls)');
  G.busy = false; gc = G.image;
  await p.click('.ibitem[data-ibid="' + r1 + '"] [data-act="ibretry"]');
  ok(await waitState(p, r1, 'ready'), 'C2: Try again reads it -> Ready');
  await p.waitForTimeout(1200);
  it = await items(p);
  ok(G.image === gc + 1 && it.find(x => x.id === r2).state === 'ask' && !it.find(x => x.id === r2).go && await p.evaluate(() => window.__t.gemChoice()) === 'ask', 'C2: Try again sent that one item only; the other still waits and the setting is unchanged');
  // C3: turned off while one is being read: that call finishes; if Gemini was busy it waits, no retry
  G.busy = true; G.delay = 1500; gc = G.image;
  await p.evaluate(() => window.__t.gemSet('auto'));
  await p.waitForFunction(i => { const x = window.__t.ib().find(y => y.id === i); return x && x.state === 'reading'; }, r2, { timeout: 8000 }).catch(() => {});
  await p.evaluate(() => window.__t.gemSet('ask'));
  await p.waitForFunction(i => { const x = window.__t.ib().find(y => y.id === i); return x && x.state !== 'reading'; }, r2, { timeout: 8000 }).catch(() => {});
  await p.waitForTimeout(3500);
  it = await items(p);
  const x2 = it.find(x => x.id === r2);
  ok(x2.state === 'ask' && /automatic reading is off/.test(x2.msg) && G.image === gc + 1, 'C3: the read already under way finished once; busy -> it waits as Not read yet, no retry -> ' + JSON.stringify({ st: x2.state, msg: x2.msg, calls: G.image - gc }));
  G.busy = false; G.delay = 0;
  // C4: after a restart with automatic reading off, a retry that was scheduled stays paused, and says so
  await p.evaluate(async () => { const a = await window.__t.IDB.get('meta', 'inbox'); a.forEach(x => { if (x.kind === 'image' && x.state === 'ask') { x.state = 'wait'; x.tries = 1; x.nextAt = Date.now() + 1000; } }); await window.__t.IDB.put('meta', a, 'inbox'); });
  gc = G.image;
  await p.reload(); await p.waitForTimeout(3500);
  await p.evaluate(() => window.__t.go({ name: 'inbox' })); await p.waitForTimeout(400);
  it = await items(p);
  ok(it.filter(x => x.kind === 'image' && x.state !== 'ready').every(x => x.state === 'ask' && !x.tries) && G.image === gc, 'C4: after a restart a scheduled retry stays paused while automatic reading is off (no calls)');
  ok(/Not read yet/.test(await p.$eval('.ibitem[data-ibid="' + r2 + '"]', e => e.textContent)) && !/Waiting/.test(await p.$eval('.ibitem[data-ibid="' + r2 + '"]', e => e.textContent)), 'C4: its card says Not read yet, never Waiting');
  await c.close();

  ok(!errs.length, 'no page errors -> ' + errs.slice(0, 3).join(' | '));
  await b.close(); srv.close();
  console.log((fails ? 'FAILED ' : 'All ') + n + ' checks, ' + (n - fails) + ' passed, ' + fails + ' failed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
