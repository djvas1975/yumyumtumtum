// The installed app on an Android emulator, driven the way a person does: real taps and the phone's own Back button, sent
// through Android (adb shell input), never through the page. The page is only read, over Chrome's DevTools socket.
// The app is served from this machine (adb reverse), made-up recipes only, no internet on the emulator.
'use strict';
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), { execFileSync } = require('node:child_process');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', timeout: 90000, maxBuffer: 64 << 20 }).trim();
const sh = c => adb('shell', c), shq = c => { try { return sh(c); } catch (e) { return 'ERR ' + String(e.message).slice(0, 200); } };
const PORT = 8790, URL0 = 'http://localhost:' + PORT + '/';
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', webmanifest: 'application/manifest+json', png: 'image/png', json: 'application/json', css: 'text/css' };
const PKG = process.env.BACK_PKG || 'com.android.chrome';
const HOOK = 'window.__t={list,putRecipe,delRecipe,Store,go,cur,refresh,tmStart,stack:()=>stack.map(r=>r.name+(r.id?":"+r.id:"")+(r.key?":"+r.key:"")),nav:()=>typeof navSync==="function"?{h:navH(),d:navDepth(),cw:!!NAV.cw,act:NAV.act}:null};';

// made-up ideas for Discover, on approved sites with a good enough rating
function ideas(root) {
  const sites = require(path.join(path.resolve(root), 'lib/quality.js')).ACTIVE.slice(0, 12), D = ['Lasagna', 'Chicken Curry', 'Beef Stew', 'Peach Cobbler', 'Fried Rice', 'Potato Soup', 'Meatballs', 'Stuffed Peppers', 'Tuna Casserole', 'Orange Chicken', 'Baked Ziti', 'Chili'];
  return D.map((t, i) => ({ title: t, url: 'https://' + sites[i % sites.length] + '/made-up-' + i + '/', source: sites[i % sites.length], sourceName: 'Site ' + (i + 1), image: '', rating: { value: 4.8, best: 5, count: 240, at: new Date().toISOString() } }));
}
// the candidate's own files, as the real app (the same swap the repo's tests use: localhost counts as a real address)
function serve(root) {
  const reqs = [];
  const srv = http.createServer((q, r) => {
    const u = new URL(q.url, URL0); reqs.push(q.method + ' ' + u.pathname);
    if (u.pathname.startsWith('/api/')) { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(JSON.stringify({ ok: true, items: u.pathname === '/api/discover' ? ideas(root) : [] })); }
    const f = path.join(root, u.pathname === '/' ? 'index.html' : path.normalize(u.pathname).replace(/^(\.\.[/\\])+/, ''));
    if (!f.startsWith(root) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end(); }
    let b = fs.readFileSync(f);
    if (/index\.html$|sw\.js$/.test(f)) { let s = b.toString('utf8').split("'__test_host__'").join("'localhost'"); if (/html$/.test(f)) { s = s.split("location.protocol === 'https:'").join('true').split("PREVIEW ? location.origin : 'https://yumyumtumtum.vercel.app'").join('location.origin'); const i = s.lastIndexOf('boot();'); s = s.slice(0, i) + 'boot();\n' + HOOK + s.slice(i + 7); } b = Buffer.from(s); }
    r.writeHead(200, { 'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(b);
  });
  return new Promise(ok => srv.listen(PORT, '127.0.0.1', () => ok({ reqs, close: () => srv.close() })));
}

// Chrome's DevTools, read only (Node's own WebSocket)
async function targets() { try { return await (await fetch('http://127.0.0.1:9333/json/list')).json(); } catch (e) { return []; } }
async function page(ms = 30000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    shq('true'); try { adb('forward', 'tcp:9333', 'localabstract:chrome_devtools_remote'); } catch (e) {}
    for (const t of (await targets()).filter(t => t.type === 'page' && t.url.startsWith(URL0))) {
      try {
        const ws = new WebSocket(t.webSocketDebuggerUrl.replace(/ws:\/\/[^/]+/, 'ws://127.0.0.1:9333')); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; setTimeout(no, 5000); });
        let id = 0; const wait = new Map(); ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
        const send = (method, params) => new Promise((ok, no) => { const n = ++id; wait.set(n, ok); setTimeout(() => no(new Error(method + ' timed out')), 15000); ws.send(JSON.stringify({ id: n, method, params })); });
        const ev = async (fn, arg) => { const r = await send('Runtime.evaluate', { expression: '(' + fn + ')(' + JSON.stringify(arg === undefined ? null : arg) + ')', awaitPromise: true, returnByValue: true }); if (r.error || r.result.exceptionDetails) throw new Error(JSON.stringify(r.error || r.result.exceptionDetails).slice(0, 500)); return r.result.result.value; };
        if (await ev(() => !!window.__t && document.visibilityState === 'visible').catch(() => false)) return { ev, send, close: () => ws.close(), url: t.url };
        ws.close();
      } catch (e) {}
    }
    await sleep(700);
  }
  throw new Error('the app\'s page didn\'t show up in ' + ms / 1000 + ' s: ' + JSON.stringify((await targets()).map(t => t.url)));
}
const top = () => shq('dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity" | head -1').replace(/^.*?u0 /, '').replace(/ t\d+.*$/, '');
const shot = f => { try { fs.writeFileSync(f, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64 << 20, timeout: 30000 })); } catch (e) {} };
function ui() { shq('rm -f /sdcard/qa-ui.xml; uiautomator dump /sdcard/qa-ui.xml'); const x = shq('cat /sdcard/qa-ui.xml'); return [...x.matchAll(/<node [^>]*>/g)].map(m => { const g = k => (m[0].match(new RegExp(' ' + k + '="([^"]*)"')) || [])[1] || '', b = g('bounds').match(/\d+/g) || [0, 0, 0, 0]; return { text: g('text'), desc: g('content-desc'), id: g('resource-id'), pkg: g('package'), x: (+b[0] + +b[2]) / 2, y: (+b[1] + +b[3]) / 2 }; }); }
const tapXY = (x, y) => sh('input tap ' + Math.round(x) + ' ' + Math.round(y));
module.exports = { PKG, sleep, adb, sh, shq, serve, page, top, shot, ui, tapXY, PORT, URL0 };
