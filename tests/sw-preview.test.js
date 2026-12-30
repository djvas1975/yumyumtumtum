// The built sw.js on a real address and on preview addresses, run in a pretend service worker scope (node vm).
// Run after building: node tests/sw-preview.test.js
// Real address: the same handlers as 2.6 (install caches the shell, activate drops old yyt- copies, share-in posts are
// answered, pages and files are served) - compared handler for handler with the 2.6 sw.js from commit 7780dc9.
// Preview address: no fetch or notification handler at all (so no share and no offline copy), and on activate it removes
// only YumYum's own caches (yyt-, share-in) and unregisters itself; Artistry's bng- caches are left alone.
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const R = path.join(__dirname, '..');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) { passes++; console.log('PASS ' + m); } else { fails++; console.log('FAIL ' + m); } };

function scope(host, existingCaches) {
  const handlers = {}, deleted = [], opened = [];
  const store = new Map((existingCaches || []).map(k => [k, new Map()]));
  const state = { unregistered: false, skipped: false, claimed: false };
  const caches = {
    async keys() { return Array.from(store.keys()); },
    async delete(k) { deleted.push(k); return store.delete(k); },
    async open(k) { opened.push(k); if (!store.has(k)) store.set(k, new Map()); const m = store.get(k); return { async addAll() {}, async put(key, v) { m.set(String(key && key.url || key), v); }, async match(key) { return m.get(String(key && key.url || key)); } }; },
    async match() { return undefined; }
  };
  const self = {
    location: new URL('https://' + host + '/yumyumtumtum/sw.js'),
    registration: { scope: 'https://' + host + '/yumyumtumtum/', async unregister() { state.unregistered = true; return true; } },
    clients: { async claim() { state.claimed = true; }, async matchAll() { return []; }, async openWindow() {} },
    skipWaiting() { state.skipped = true; },
    addEventListener(t, f) { (handlers[t] = handlers[t] || []).push(f); }
  };
  const ctx = { self, caches, location: self.location, URL, URLSearchParams, Response, Request, fetch: async () => new Response('net'), console, Promise };
  return { ctx, handlers, deleted, opened, state, store };
}
async function fire(sc, type, extra) {
  const waits = []; let responded = null;
  const ev = Object.assign({ waitUntil(p) { waits.push(p); }, respondWith(p) { responded = p; } }, extra || {});
  (sc.handlers[type] || []).forEach(f => f(ev));
  await Promise.all(waits);
  return { responded, ev };
}
const shareReq = url => {
  const fd = new FormData(); fd.set('url', 'https://www.example.com/test-recipe/'); fd.set('title', 'Test');
  return new Request(url, { method: 'POST', body: fd });
};

(async () => {
  const NEW = fs.readFileSync(path.join(R, 'sw.js'), 'utf8');
  const OLD = cp.execFileSync('git', ['-C', R, 'show', '7780dc9:sw.js'], { encoding: 'utf8' });
  ok(/const REAL_HOSTS = \[/.test(NEW) && /'__test_host__'/.test(NEW), 'built sw.js has the address check (and the test placeholder)');

  // the production part is the 2.6 worker, unchanged: strip the version and the 0.5a lines, compare the rest
  const core = s => s.replace(/const VERSION = 'yyt-[^']*';/, "const VERSION = 'yyt-X';")
    .replace(/\/\/ 0\.5a:[\s\S]*?\/\/ everything below is the real app's service worker, unchanged; a preview never adds these handlers\nif \(!PREVIEW\) \{\n/, '')
    .replace(/  \/\/ the Library's reader \(3\.0\)[\s\S]*?    return;\n  \}\n/, '') // 3.0: the one addition, for vendor/ only
    .replace(/\n\}\n$/, '\n');
  ok(core(NEW) === core(OLD), 'the real app\'s worker code is byte-for-byte the 2.6 worker (version and 0.5a block aside)');

  { // 3.0: the reader's files are kept apart from the app's own copies, so an app update doesn't throw them away
    const sc = scope('djvas1975.github.io', ['yyt-old', 'yylib-1']); let net = 0; sc.ctx.fetch = async () => { net++; return new Response('lib'); };
    vm.runInNewContext(NEW, sc.ctx); const u = 'https://djvas1975.github.io/yumyumtumtum/vendor/r1/pdf/pdf.min.mjs';
    for (let i = 0; i < 2; i++) { const r = await fire(sc, 'fetch', { request: new Request(u) }); await (await r.responded).clone().text(); }
    await fire(sc, 'activate');
    ok(net === 1 && sc.store.has('yylib-1') && !sc.store.has('yyt-old'), 'the reader\'s files are fetched once, answered from the phone after that, and kept through an app update');
  }
  // ---------- real addresses ----------
  for (const host of ['djvas1975.github.io', 'yumyumtumtum.vercel.app', 'yumyumtumtum-yumyumtumtum.vercel.app', 'yumyumtumtum-git-main-yumyumtumtum.vercel.app']) {
    for (const [name, src] of [['branch', NEW], ['2.6', OLD]]) {
      const sc = scope(host, ['yyt-old', 'share-in', 'bng-art']);
      vm.runInNewContext(src, sc.ctx);
      const types = Object.keys(sc.handlers).sort().join(',');
      if (name === 'branch') sc._types = types;
      ok(types === 'activate,fetch,install,notificationclick', `${host} (${name}): install, activate, fetch and notification handlers (${types})`);
      await fire(sc, 'install');
      ok(sc.opened.some(k => /^yyt-/.test(k)) && sc.state.skipped, `${host} (${name}): install saves the app shell`);
      await fire(sc, 'activate');
      ok(sc.deleted.join() === 'yyt-old' && sc.state.claimed && !sc.state.unregistered, `${host} (${name}): activate drops only the old yyt- copy and takes over`);
      const sh = await fire(sc, 'fetch', { request: shareReq('https://' + host + '/yumyumtumtum/share-in') });
      const res = sh.responded && await sh.responded;
      ok(res && res.status === 303 && /\?title=Test&url=/.test(res.headers.get('location') || ''), `${host} (${name}): a shared link is answered (303 to ./?title=&url=)`);
      const nav = await fire(sc, 'fetch', { request: Object.assign(new Request('https://' + host + '/yumyumtumtum/'), {}) });
      ok(nav.responded !== null, `${host} (${name}): app files are served by the worker (offline copy)`);
    }
  }

  // ---------- preview addresses ----------
  for (const host of ['yumyumtumtum-git-redesign-05a-yumyumtumtum.vercel.app', 'yumyumtumtum-k5ihtffz8-yumyumtumtum.vercel.app', 'localhost', 'claude-artifact-copy.example.net']) {
    const sc = scope(host, ['yyt-20261121-193943', 'yyt-older', 'share-in', 'bng-4301b807d2b7']);
    vm.runInNewContext(NEW, sc.ctx);
    ok(Object.keys(sc.handlers).sort().join(',') === 'activate,install', `${host}: only install and activate (no fetch or notification handler, so no share and no offline copy)`);
    await fire(sc, 'install');
    ok(sc.state.skipped && sc.opened.length === 0, `${host}: install saves nothing`);
    await fire(sc, 'activate');
    ok(sc.deleted.sort().join() === 'share-in,yyt-20261121-193943,yyt-older' && sc.store.has('bng-4301b807d2b7'), `${host}: activate removes only YumYum's caches (Artistry's kept)`);
    ok(sc.state.unregistered && !sc.state.claimed, `${host}: it unregisters itself and never takes over the page`);
    const sh = await fire(sc, 'fetch', { request: shareReq('https://' + host + '/share-in') });
    ok(sh.responded === null, `${host}: a share post is not answered by YumYum`);
  }
  // the test copy (placeholder swapped) runs as the real app on localhost, as the browser tests expect
  {
    const sc = scope('localhost'); vm.runInNewContext(NEW.split("'__test_host__'").join("'localhost'"), sc.ctx);
    ok(Object.keys(sc.handlers).sort().join(',') === 'activate,fetch,install,notificationclick', 'test copy on localhost: runs as the real app\'s worker');
  }
  console.log(`${passes} passed, ${fails} failed`);
  console.log(fails ? 'service worker tests FAILED' : 'All service worker tests passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
