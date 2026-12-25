// Preview isolation with service workers ON (Playwright, real service workers on localhost). Run after building:
//     node tests/sw-preview.playwright.js [scratch folder]
// 1. A "preview address" that an earlier visit left with the 2.6 app's service worker, its caches, a shared picture
//    waiting in share-in, a saved recipe, and Artistry's own worker under /crafts/. The address then serves this
//    build: the YumYum worker and caches are removed, the saved recipe and Artistry's worker stay, nothing registers
//    again, and a share post reaches the server instead of YumYum.
// 2. The same leftover worker updating itself (page never reloaded): the new worker removes itself.
// 3. A fresh preview visit registers nothing.
// 4. The real app (placeholder swapped) next to the real 2.6 app: same worker behavior (takes over, a shared link
//    lands in ./?title=&url=, opens offline).
// About 40 seconds. Nothing leaves the machine: real-host calls are answered by stubs and counted.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), http = require('http'), cp = require('child_process');
const R = path.join(__dirname, '..');
const SP = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'yyt-swprev-'));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const git = f => cp.execFileSync('git', ['-C', R, 'show', '7780dc9:' + f], { maxBuffer: 1 << 26 });
const https = s => s.split("location.protocol === 'https:'").join('true');
const swap = s => s.split("'__test_host__'").join("'localhost'");
const BUILDS = {
  old: { 'index.html': https(git('index.html').toString()), 'sw.js': git('sw.js'), 'manifest.webmanifest': git('manifest.webmanifest') },
  preview: { 'index.html': https(fs.readFileSync(path.join(R, 'index.html'), 'utf8')), 'sw.js': fs.readFileSync(path.join(R, 'sw.js')), 'manifest.webmanifest': fs.readFileSync(path.join(R, 'manifest.webmanifest')) },
  real: { 'index.html': swap(https(fs.readFileSync(path.join(R, 'index.html'), 'utf8'))), 'sw.js': swap(fs.readFileSync(path.join(R, 'sw.js'), 'utf8')), 'manifest.webmanifest': fs.readFileSync(path.join(R, 'manifest.webmanifest')) }
};
const TYPE = f => /\.js$/.test(f) ? 'text/javascript' : /webmanifest$/.test(f) ? 'application/manifest+json' : /\.png$/.test(f) ? 'image/png' : /\.css$/.test(f) ? 'text/css' : /\.woff2$/.test(f) ? 'font/woff2' : 'text/html';
function server(port, pick) {
  const hits = [];
  const s = http.createServer((q, r) => {
    const u = q.url.split('?')[0]; hits.push(q.method + ' ' + u);
    if (q.method === 'POST') { r.writeHead(405, { 'content-type': 'text/plain' }); r.end('no share here'); return; }
    if (/^\/api\//.test(u)) { r.writeHead(404, { 'content-type': 'application/json' }); r.end('{"ok":false}'); return; }
    const name = u === '/' ? 'index.html' : u.slice(1).replace(/\/$/, '/index.html');
    const b = BUILDS[pick()];
    let body = b[name];
    if (body === undefined) { const f = path.join(R, name); if (!/\.\./.test(name) && fs.existsSync(f) && fs.statSync(f).isFile()) body = fs.readFileSync(f); }
    if (body === undefined) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'content-type': TYPE(name), 'cache-control': 'no-cache' }); r.end(body);
  });
  return { s, hits, listen: () => new Promise(o => s.listen(port, o)) };
}

(async () => {
  let aBuild = 'old';
  const A = server(8801, () => aBuild), B = server(8802, () => 'real'), C = server(8803, () => 'old');
  await A.listen(); await B.listen(); await C.listen();
  const b = await chromium.launch();
  const ctx = async () => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'allow' });
    // stubs match by host name (a shared link's address in a query string must not count); the real app and the real
    // API are counted in `outside`; Google Fonts (public font files every build loads) is stubbed and not counted
    const outside = [];
    await c.route(u => /github\.io$|^yumyumtumtum[a-z0-9-]*\.vercel\.app$|fonts\.g|example\.com$/.test(u.hostname), r => { const h = new URL(r.request().url()).hostname; if (/github\.io$|vercel\.app$/.test(h)) outside.push(r.request().url()); r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': /fonts/.test(h) ? 'text/css' : 'application/json' }, body: /fonts/.test(h) ? '' : '{"ok":true,"items":[]}' }); });
    return { c, outside };
  };
  const regs = p => p.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).map(r => new URL(r.scope).pathname).sort());
  const cacheKeys = p => p.evaluate(async () => (await caches.keys()).sort());
  const keepCount = p => p.evaluate(() => new Promise(res => { const rq = indexedDB.open('yumyumtumtum'); rq.onsuccess = () => { try { const t = rq.result.transaction('recipes').objectStore('recipes').get('sw-test-keep'); t.onsuccess = () => res(t.result ? 1 : 0); t.onerror = () => res(-1); } catch (e) { res(-2); } }; rq.onerror = () => res(-1); }));

  // ---------- 1. a preview address left with the 2.6 worker, then serving this build ----------
  {
    const { c, outside } = await ctx(); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('http://localhost:8801/'); await p.evaluate(() => navigator.serviceWorker.ready.then(() => 1));
    await p.reload(); await p.waitForTimeout(800);
    await p.evaluate(async () => {
      await navigator.serviceWorker.register('/crafts/sw.js', { scope: '/crafts/' });
      const sc = await caches.open('share-in'); await sc.put(new URL('./shared-image-0', location.href).href, new Response(new Blob(['x'], { type: 'image/png' })));
      await new Promise((res, rej) => { const rq = indexedDB.open('yumyumtumtum'); rq.onsuccess = () => { const tx = rq.result.transaction('recipes', 'readwrite'); tx.objectStore('recipes').put({ id: 'sw-test-keep', title: 'Keep me', ingredients: [], steps: [], updatedAt: new Date().toISOString() }); tx.oncomplete = res; tx.onerror = rej; }; rq.onerror = rej; });
    });
    await p.waitForTimeout(1500);
    const before = { regs: await regs(p), caches: await cacheKeys(p), ctl: await p.evaluate(() => !!navigator.serviceWorker.controller) };
    ok(before.ctl && before.regs.join() === '/,/crafts/' && before.caches.some(k => /^yyt-/.test(k)) && before.caches.includes('share-in') && before.caches.some(k => /^bng-/.test(k)),
      'set-up: the 2.6 worker runs the page, Artistry\'s worker, YumYum and Artistry caches and a shared picture are there (' + before.regs.join(' ') + ' | ' + before.caches.join(' ') + ')');
    ok(await keepCount(p) === 1, 'set-up: a recipe is saved at this address');

    aBuild = 'preview'; outside.length = 0;   // the 2.6 app called the real API above; from here on nothing may
    await p.reload(); await p.waitForTimeout(2500);
    await p.reload(); await p.waitForTimeout(2000);
    const after = { pv: await p.evaluate(() => window.YYT_PREVIEW), regs: await regs(p), caches: await cacheKeys(p), ctl: await p.evaluate(() => !!navigator.serviceWorker.controller) };
    ok(after.pv === true, 'the address now serves this build as a preview');
    ok(after.regs.join() === '/crafts/', 'YumYum\'s leftover worker is gone; Artistry\'s worker under /crafts/ is kept (' + after.regs.join(' ') + ')');
    ok(!after.ctl, 'no service worker runs the YumYum page any more');
    ok(!after.caches.some(k => /^yyt-/.test(k)) && !after.caches.includes('share-in') && after.caches.some(k => /^bng-/.test(k)), 'YumYum\'s caches and the waiting shared picture are gone; Artistry\'s cache is kept (' + after.caches.join(' ') + ')');
    ok(await keepCount(p) === 1, 'the recipe saved at this address is still there');
    await p.reload(); await p.waitForTimeout(1500);
    ok((await regs(p)).join() === '/crafts/', 'opening it again registers no YumYum worker');
    const n0 = A.hits.filter(h => h === 'POST /share-in').length;
    await p.evaluate(() => fetch('./share-in', { method: 'POST', body: (() => { const f = new FormData(); f.set('url', 'https://www.example.com/x/'); return f; })() }).catch(() => 0));
    await p.waitForTimeout(300);
    ok(A.hits.filter(h => h === 'POST /share-in').length === n0 + 1, 'a share post goes to the server, not to YumYum (nothing takes it in)');
    ok(outside.length === 0, 'nothing was sent to the real app, the real API or anywhere else (' + outside.length + ')');
    ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
    await c.close();
  }

  // ---------- 2. the leftover worker updates itself while an old page stays open ----------
  {
    aBuild = 'old';
    const { c } = await ctx(); const p = await c.newPage();
    await p.goto('http://localhost:8801/?fresh=2'); await p.evaluate(() => navigator.serviceWorker.ready.then(() => 1));
    await p.waitForTimeout(800);
    ok((await regs(p)).includes('/') , 'set-up: the 2.6 worker is registered again at the address');
    aBuild = 'preview';
    await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration('./'); await r.update(); });
    await p.waitForTimeout(2500);
    ok(!(await regs(p)).includes('/'), 'when it checks for an update, the new worker removes itself (the old page never reloaded)');
    ok(!(await cacheKeys(p)).some(k => /^yyt-/.test(k) || k === 'share-in'), 'and YumYum\'s caches are gone');
    await c.close();
  }

  // ---------- 3. a fresh preview visit ----------
  {
    aBuild = 'preview';
    const { c, outside } = await ctx(); const p = await c.newPage();
    await p.goto('http://localhost:8801/?fresh=3'); await p.waitForTimeout(2500);
    ok((await regs(p)).length === 0 && !(await cacheKeys(p)).some(k => /^yyt-/.test(k)), 'a fresh preview visit registers no worker and saves no offline copy');
    ok(await p.evaluate(() => !document.querySelector('link[rel="manifest"]')), 'and has no manifest (no share target)');
    ok(outside.length === 0, 'and sends nothing to the real app or API');
    await c.close();
  }

  // ---------- 4. the real app's worker, this build vs 2.6 ----------
  const real = {};
  for (const [name, port] of [['branch', 8802], ['2.6', 8803]]) {
    const { c } = await ctx(); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('http://localhost:' + port + '/'); await p.evaluate(() => navigator.serviceWorker.ready.then(() => 1));
    await p.reload(); await p.waitForTimeout(1000);
    const r = { pv: await p.evaluate(() => window.YYT_PREVIEW), ctl: await p.evaluate(() => !!navigator.serviceWorker.controller), regs: (await regs(p)).join(), yyt: (await cacheKeys(p)).filter(k => /^yyt-/.test(k)).length };
    await p.evaluate(() => { const f = document.createElement('form'); f.method = 'POST'; f.action = './share-in'; f.enctype = 'multipart/form-data'; f.id = 'fakeshare';
      [['title', 'Shared test'], ['url', 'https://www.example.com/shared-test/']].forEach(([k, v]) => { const i = document.createElement('input'); i.name = k; i.value = v; f.appendChild(i); }); document.body.appendChild(f); });
    await Promise.all([p.waitForNavigation(), p.evaluate(() => document.getElementById('fakeshare').submit())]);
    await p.waitForTimeout(1500);
    r.shareUrl = p.url().replace(/^http:\/\/localhost:\d+/, '');
    r.form = await p.evaluate(() => { const e = document.querySelector('#f-url'), t = document.querySelector('#f-title'); return e ? e.value + ' | ' + (t ? t.value : '') : ''; });
    // since Batch 3 (Decision 1) the page puts a shared link in the Inbox instead of opening the form; the worker's part
    // (taking the post, redirecting to ./?title=&url=) is what's compared with 2.6
    r.inbox = await p.evaluate(() => Array.from(document.querySelectorAll('.ibitem')).map(e => (e.querySelector('b') || {}).textContent + ' | ' + (e.querySelector('small') || {}).textContent).join());
    r.toast = await p.evaluate(() => (document.querySelector('#toast') || {}).textContent || '');
    await c.setOffline(true); await p.goto('http://localhost:' + port + '/'); await p.waitForTimeout(1500);
    r.offline = await p.evaluate(() => !!document.querySelector('#tabs') && document.querySelector('#tabs').children.length > 0);
    r.errs = errs.length;
    real[name] = r; await c.close();
  }
  for (const name of ['branch', '2.6']) {
    const r = real[name];
    ok(r.ctl && r.regs === '/' && r.yyt === 1, name + ': the worker takes over the page and saves one offline copy');
    ok(r.shareUrl === '/', name + ': a shared link (posted to ./share-in) is taken by the worker and the app opens (' + r.shareUrl + ')');
    if (name === '2.6') ok(r.form === 'https://www.example.com/shared-test/ | Shared test', name + ': it opens Save a recipe with the link and name (' + r.form + ')');
    else ok(/^Shared test \| example\.com/.test(r.inbox) && /Added to your Inbox/.test(r.toast) && !r.form, name + ': it lands in the Inbox with the link and name, "Added to your Inbox · Open now" (Batch 3, Decision 1) (' + r.inbox + ' / ' + r.toast + ')');
    ok(r.offline, name + ': opens with no connection');
  }
  ok(real.branch.pv === false, 'branch copy runs as the real app');
  const W = r => Object.assign({}, r, { pv: 0, errs: 0, form: 0, inbox: 0, toast: 0 }); // the worker's part only
  ok(JSON.stringify(W(real.branch)) === JSON.stringify(W(real['2.6'])), 'the real app\'s worker behaves exactly like 2.6\'s (takes over, one offline copy, takes the share, opens offline)');
  ok(real.branch.errs === 0 && real['2.6'].errs === 0, 'no page errors on either');

  await b.close(); [A, B, C].forEach(x => x.s.close());
  console.log(fails ? fails + ' FAILED' : 'All service worker preview checks passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
