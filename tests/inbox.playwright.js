// Batch 3, B3.4: the Recipe Inbox (AC-1.5.1 to 1.5.4, 1.5.6; Tier 1). Shares go through the real service worker
// (./share-in), the real api/video.js answers with a pretend Gemini, and a pretend recipe reader answers links.
// Checks: a share lands in the Inbox at once (also offline) with Open now; links are read by the reader, screenshots and
// videos by Gemini, one at a time; Ready saves with one tap and nothing is saved twice; Needs a look, Couldn't read,
// Link only; Gemini busy waits and tries up to 3 times, then Try again; a restart in the middle of a read carries on;
// Skip keeps it 30 days, then it goes with its files; Open now and Edit use the usual form; the screenshot rescue's kept
// form still takes a shared screenshot; the Yums tab and the tablet rail show the count; nothing is synced.
// node tests/inbox.playwright.js [scratch dir]   (Playwright + ffmpeg, about two minutes)
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs'), cp = require('child_process');
const R = path.join(__dirname, '..');
const SP = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'yyt-inbox-'));
const SRV = path.join(SP, 'srv'); fs.mkdirSync(SRV, { recursive: true });
{
  let s = fs.readFileSync(path.join(R, 'index.html'), 'utf8').split("location.protocol === 'https:'").join('true').split("'__test_host__'").join("'localhost'")
    .split('IB_RETRY = [20e3, 40e3, 60e3]').join('IB_RETRY = [400, 400, 400]'); // the waits between Gemini tries, short for the test
  const i = s.lastIndexOf('boot();');
  s = s.slice(0, i) + 'boot();\nwindow.__t = {getF: () => F, list, Store, go, cur, refresh, ib: () => INBOX, inboxPump, IB_RETRY, draftSave, IDB, putSettings};' + s.slice(i + 7);
  fs.writeFileSync(path.join(SRV, 'index.html'), s);
  fs.writeFileSync(path.join(SRV, 'sw.js'), fs.readFileSync(path.join(R, 'sw.js'), 'utf8').split("'__test_host__'").join("'localhost'"));
  fs.writeFileSync(path.join(SRV, 'manifest.webmanifest'), fs.readFileSync(path.join(R, 'manifest.webmanifest')));
  fs.mkdirSync(path.join(SRV, 'icons'), { recursive: true });
  ['icon-192.png', 'icon-512.png'].forEach(f => fs.copyFileSync(path.join(R, 'icons', f), path.join(SRV, 'icons', f)));
  cp.execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=duration=4:size=360x640:rate=24', '-c:v', 'libvpx', '-b:v', '300k', path.join(SP, 'clip.webm')]);
}
process.env.GEMINI_API_KEY = 'test-key-123';
const api = require(path.join(R, 'api/video.js'));
const G = { ups: new Map(), files: new Map(), n: 1, gen: 0, busy: 0, imageCalls: 0 };
const json = (o, st, h) => new Response(JSON.stringify(o), { status: st || 200, headers: Object.assign({ 'content-type': 'application/json' }, h || {}) });
const RECIPE = { isRecipe: true, title: 'Crack Chicken Penne', ingredients: ['1 lb penne', '## For the sauce', '8 oz cream cheese', '1 packet ranch seasoning', '1 cup shredded cheddar', '2 cups cooked chicken'],
  steps: ['Boil the penne until al dente, then drain.', 'Melt the cream cheese with the ranch.', 'Stir in the chicken and pasta, top with cheddar, and bake at 375°F for 15 minutes.'],
  notes: ['Rotisserie chicken saves time.'], equipment: ['Large pot'], totalTime: 35, servings: 6, cuisine: 'American', meals: ['Dinner'], guesses: [], language: '', creator: '@tia_lupe', app: 'instagram', photo: { pic: 0, box_2d: [0, 0, 0, 0] } };
api._setFetch(async (url, o) => {
  o = o || {}; const u = new URL(url); const h = {}; Object.entries(o.headers || {}).forEach(([k, v]) => { h[k.toLowerCase()] = v; });
  if (u.pathname === '/upload/v1beta/files' && !u.searchParams.get('upload_id')) { const id = 'u' + G.n++; G.ups.set(id, { size: +h['x-goog-upload-header-content-length'], type: h['x-goog-upload-header-content-type'] }); return new Response('', { headers: { 'x-goog-upload-url': 'https://generativelanguage.googleapis.com/upload/v1beta/files?upload_id=' + id + '&upload_protocol=resumable', 'x-goog-upload-chunk-granularity': '8388608' } }); }
  const fm = u.pathname.match(/^\/v1beta\/(files\/\w+)$/);
  if (fm) { if (o.method === 'DELETE') { G.files.delete(fm[1]); return json({}); } const f = G.files.get(fm[1]); if (!f) return json({ error: { message: 'not found' } }, 404); f.polls = (f.polls || 0) + 1; if (f.polls >= 2) f.state = 'ACTIVE'; return json(f); }
  if (/:generateContent$/.test(u.pathname)) { G.gen++; return json({ candidates: [{ content: { parts: [{ text: JSON.stringify(RECIPE) }] }, finishReason: 'STOP' }] }); }
  return json({ error: { message: 'unexpected ' + url } }, 500);
});
async function serveApi(route) {
  const rq = route.request(); const u = new URL(rq.url());
  if (rq.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' } });
  if (u.searchParams.get('op') === 'image') { G.imageCalls++; if (G.busy > 0) { G.busy--; return route.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*', 'content-type': 'application/json' }, body: JSON.stringify({ ok: false, error: 'Gemini is busy right now. Try again in a minute.' }) }); } }
  const headers = Object.assign({}, rq.headers(), { origin: 'https://djvas1975.github.io' });
  let body = rq.postDataBuffer(); if (body && /json/.test(headers['content-type'] || '')) { try { body = JSON.parse(body.toString()); } catch (e) {} }
  const out = await new Promise(resolve => { const res = { h: {}, code: 200, setHeader(k, v) { this.h[k] = v; }, status(c) { this.code = c; return this; }, json(o) { this.h['Content-Type'] = 'application/json'; resolve({ status: this.code, headers: this.h, body: JSON.stringify(o) }); }, end(b) { resolve({ status: this.code, headers: this.h, body: b || '' }); }, send(b) { resolve({ status: this.code, headers: this.h, body: b }); } }; api({ method: rq.method(), query: Object.fromEntries(u.searchParams), headers, body: body || undefined }, res); });
  out.headers['Access-Control-Allow-Origin'] = '*';
  await route.fulfill({ status: out.status, headers: out.headers, body: out.body });
}
async function serveUpload(route) {
  const rq = route.request(); const u = new URL(rq.url()); const cors = { 'access-control-allow-origin': rq.headers().origin || '*', 'access-control-allow-headers': 'content-type,x-goog-upload-command,x-goog-upload-offset', 'access-control-allow-methods': 'POST, OPTIONS' };
  if (rq.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: cors });
  const up = G.ups.get(u.searchParams.get('upload_id'));
  const name = 'files/v' + G.n++; G.files.set(name, { name, uri: 'x', mimeType: up && up.type, state: 'PROCESSING' });
  await route.fulfill({ status: 200, headers: Object.assign({ 'content-type': 'application/json' }, cors), body: JSON.stringify({ file: G.files.get(name) }) });
}
// the pretend recipe reader: per link
const READS = {
  'https://www.tiktok.com/@cook/video/7404617088431557931': { ok: true, kind: 'recipe', title: 'Crispy Air Fryer Carnitas', ingredients: ['3 lb pork shoulder', '1 orange, juiced', '4 cloves garlic', '1 tsp cumin'], steps: ['Season the pork.', 'Pressure cook 60 minutes.', 'Shred and air fry until crisp.'], caption: 'carnitas', siteName: '' },
  'https://example.com/birria/': { ok: true, kind: 'recipe', title: 'Birria Tacos', ingredients: ['3 lb beef chuck', '4 dried guajillo chiles'], steps: [] },
  'https://www.facebook.com/share/r/1AbCdE/': { ok: false, error: "Facebook wouldn't share this post." },
  'https://example.com/pozole/': { ok: true, kind: 'recipe', title: 'Pozole Rojo', ingredients: ['2 lb pork', '1 can hominy'], steps: ['Simmer.', 'Serve.'] },
  'https://example.com/slow/': { ok: true, kind: 'recipe', title: 'Slow Read Chili', ingredients: ['1 lb beef', '1 can beans'], steps: ['Brown.', 'Simmer.'] }
};
let readDelay = 0, reads = 0;
async function serveReader(route) {
  const u = new URL(route.request().url()), url = u.searchParams.get('url'); reads++;
  if (readDelay) await new Promise(r => setTimeout(r, readDelay));
  const j = READS[url] || { ok: false, error: "Couldn't read that page." };
  await route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify(j) }).catch(() => {});
}
const srv = http.createServer((q, r) => {
  if (q.method === 'POST') { r.writeHead(405); r.end('405 Not Allowed'); return; }
  const f = path.join(SRV, q.url === '/' || q.url.startsWith('/?') ? 'index.html' : q.url.split('?')[0]);
  if (fs.existsSync(f) && fs.statSync(f).isFile()) { r.writeHead(200, { 'content-type': f.endsWith('.js') ? 'text/javascript' : f.endsWith('.webmanifest') ? 'application/manifest+json' : f.endsWith('.png') ? 'image/png' : 'text/html' }); r.end(fs.readFileSync(f)); } else { r.writeHead(404); r.end(); }
});
let fails = 0, n = 0; const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

(async () => {
  await new Promise(o => srv.listen(8792, o));
  const b = await chromium.launch();
  const errs = [];
  const ctxFor = async (w, h, dark) => {
    const c = await b.newContext({ viewport: { width: w || 390, height: h || 844 }, colorScheme: dark ? 'dark' : 'light' });
    await c.route(/yumyumtumtum\.vercel\.app\/api\/video/, serveApi);
    await c.route(/generativelanguage\.googleapis\.com\/upload\//, serveUpload);
    await c.route(/yumyumtumtum\.vercel\.app\/api\/recipe/, serveReader);
    await c.route(/fonts\.g|vercel\.app\/api\/(discover|cook|image|similar|backup)/, r => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: '{"ok":true,"items":[]}' }));
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto('http://localhost:8792/'); await p.waitForTimeout(500);
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await p.evaluate(() => localStorage.setItem('yyt-gemini-v1', 'auto')); // this phone said yes to automatic reading (the first-use choice is tested in inbox-safety.playwright.js)
    await p.reload(); await p.waitForTimeout(900);
    await p.evaluate(() => { window.__t.putSettings({ name: 'Dave' }); window.__t.IB_RETRY[0] = 400; window.__t.IB_RETRY[1] = 400; window.__t.IB_RETRY[2] = 400; });
    return { c, p };
  };
  const share = async (p, fields, file, field) => {
    await p.evaluate(f => {
      const form = document.createElement('form'); form.method = 'POST'; form.enctype = 'multipart/form-data'; form.action = './share-in'; form.id = 'fakeshare';
      Object.entries(f).forEach(([k, v]) => { if (k === '__field') return; const i = document.createElement('input'); i.name = k; i.value = v; form.appendChild(i); });
      const fi = document.createElement('input'); fi.type = 'file'; fi.name = f.__field || 'media'; fi.id = 'fakefile'; form.appendChild(fi);
      document.body.appendChild(form);
    }, Object.assign({ title: '', text: '', url: '' }, fields, field ? { __field: field } : {}));
    if (file) await p.setInputFiles('#fakefile', file);
    await Promise.all([p.waitForNavigation(), p.evaluate(() => document.getElementById('fakeshare').submit())]);
    await p.waitForTimeout(900);
    await p.evaluate(() => { window.__t.IB_RETRY[0] = 400; window.__t.IB_RETRY[1] = 400; window.__t.IB_RETRY[2] = 400; });
  };
  const items = p => p.evaluate(() => window.__t.ib().map(x => ({ id: x.id, kind: x.kind, state: x.state, title: x.title, n: x.n, skipped: x.skipped || 0, msg: x.msg, tries: x.tries || 0 })));
  const waitState = (p, st, ms) => p.waitForFunction(s => { const a = window.__t.ib(); return a.length && a[0].state === s; }, st, { timeout: ms || 15000 }).then(() => true, () => false);
  const recipes = p => p.evaluate(() => window.__t.list().filter(r => !r.sample).map(r => ({ id: r.id, title: r.title, platform: r.platform, ing: (r.ingredients || []).length, steps: (r.steps || []).length, found: r.found, ai: r.aiFill && r.aiFill.src, src: r.source, url: r.url })));
  const cached = (p, key) => p.evaluate(async k => !!(await (await caches.open('share-in')).match(new URL(k, location.href).href)), key);
  const toastText = p => p.$eval('#toast', e => e.textContent).catch(() => '');

  // ---- 1. a shared link: Inbox first, read by the reader, one tap to save ----
  let { c, p } = await ctxFor();
  ok(await p.evaluate(() => !!navigator.serviceWorker.controller), 'the service worker runs the app');
  const n0 = (await recipes(p)).length;
  await share(p, { text: 'Crispy carnitas https://www.tiktok.com/@cook/video/7404617088431557931' });
  let it = await items(p);
  ok(it.length === 1 && it[0].kind === 'link' && it[0].title === 'Crispy carnitas', 'a shared link becomes an Inbox item at once -> ' + JSON.stringify(it[0]));
  ok(await p.evaluate(() => window.__t.cur().name) === 'yums' && !!(await p.$('.ibsec')), 'it opens Yums with the Inbox on top');
  ok(/Added to your Inbox/.test(await toastText(p)) && /Open now/.test(await toastText(p)), 'the message says Added to your Inbox · Open now');
  ok(!(await p.evaluate(() => window.__t.getF())), 'no form opens by itself');
  ok(await waitState(p, 'ready'), 'the reader reads it in the background -> Ready');
  await p.waitForTimeout(300);
  ok(/Ready/.test(await p.$eval('.ibitem', e => e.textContent)) && /TikTok · 4 ingredients, 3 steps/.test(await p.$eval('.ibitem', e => e.textContent)), 'it shows Ready, the app and the counts');
  ok((await p.$eval('#hbadge', e => !e.hidden && e.textContent)) === '1', 'the Inbox button on top shows 1 (3.0)');
  ok((await recipes(p)).length === n0, 'nothing is saved yet');
  await p.screenshot({ path: path.join(SP, '1-ready.png') });
  await p.click('.ibitem [data-act="ibsave"]'); await p.dblclick('.ibitem [data-act="ibsave"]').catch(() => {}); await p.waitForTimeout(800);
  let rs = await recipes(p);
  const carn = rs.filter(r => r.title === 'Crispy Air Fryer Carnitas');
  ok(carn.length === 1 && carn[0].ing === 4 && carn[0].steps === 3 && carn[0].platform === 'tiktok' && carn[0].found === 'inbox', 'Save files it once, with its ingredients and steps -> ' + JSON.stringify(carn));
  ok((await items(p)).length === 0 && (await p.$eval('#hbadge', e => e.hidden)), 'the Inbox and the badge are empty again');
  // the same link twice: one item
  await share(p, { text: 'https://example.com/pozole/' });
  await share(p, { text: 'Pozole! https://example.com/pozole/' });
  ok((await items(p)).filter(x => x.kind === 'link').length === 1 && /already in your Inbox/.test(await toastText(p)), 'the same link shared twice stays one item');
  await waitState(p, 'ready');

  // ---- 2. Needs a look and Couldn't read ----
  await share(p, { text: 'https://example.com/birria/' });
  ok(await waitState(p, 'needs'), 'a recipe with no steps: Needs a look');
  it = await items(p);
  ok(/No steps written/.test(it[0].msg), 'it says what is missing -> ' + it[0].msg);
  const acts = await p.$$eval('.ibitem:first-of-type .ibacts button', a => a.map(e => e.textContent.trim()));
  ok(acts.join('|') === 'Edit|Save anyway|Skip', 'Needs a look: Edit, Save anyway, Skip -> ' + acts.join(', '));
  await share(p, { text: 'https://www.facebook.com/share/r/1AbCdE/' });
  ok(await waitState(p, 'failed'), 'a post that can\'t be read: Couldn\'t read');
  const fa = await p.$$eval('.ibitem:first-of-type .ibacts button', a => a.map(e => e.textContent.trim()));
  ok(fa.join('|') === 'Screenshot|Paste|Skip' && /Facebook wouldn't share this post/.test((await items(p))[0].msg), 'Couldn\'t read: Screenshot, Paste, Skip, with the reason');
  // Paste opens the form with the link
  await p.click('.ibitem:first-of-type [data-act="ibpaste"]'); await p.waitForTimeout(700);
  ok(await p.inputValue('#f-url') === 'https://www.facebook.com/share/r/1AbCdE/' && await p.evaluate(() => document.activeElement && document.activeElement.id === 'f-paste'), 'Paste opens the form with the link and the paste box ready');
  await p.evaluate(() => document.querySelector('[data-act="closesheet"]').click()); await p.waitForTimeout(500);
  ok((await items(p)).some(x => x.state === 'failed'), 'closing the form without saving keeps the item');

  // ---- 3. Skip, Skipped, Put back ----
  const fid = (await items(p)).find(x => x.state === 'failed').id;
  await p.evaluate(id => window.__t.go({ name: 'inbox' }), fid); await p.waitForTimeout(500);
  await p.click('.ibitem[data-ibid="' + fid + '"] [data-act="ibskip"]'); await p.waitForTimeout(500);
  ok((await items(p)).find(x => x.id === fid).skipped > 0 && !(await p.$('.wrap > .ibitem[data-ibid="' + fid + '"]')), 'Skip hides it');
  ok(/Skipped · 1/.test(await p.$eval('.ibskipped summary', e => e.textContent)), 'the Inbox page has Skipped · 1');
  await p.click('.ibskipped summary'); await p.waitForTimeout(200);
  await p.click('.ibskipped [data-act="ibback"]'); await p.waitForTimeout(400);
  ok(!(await items(p)).find(x => x.id === fid).skipped, 'Put back brings it back');
  await p.click('.ibitem[data-ibid="' + fid + '"] [data-act="ibskip"]'); await p.waitForTimeout(400);

  // ---- 4. a shared screenshot: Gemini reads it by itself; files kept per item; Edit uses the form ----
  const g0 = G.imageCalls;
  await share(p, {}, path.join(R, 'tests/fixtures/caption-shot.jpg'), 'media');
  it = await items(p);
  ok(it[0].kind === 'image' && it[0].n === 1, 'a shared screenshot becomes an Inbox item');
  ok(!(await cached(p, './shared-image-0')) && await cached(p, './inbox-' + it[0].id + '-0'), 'its picture is kept for that item (not the share slot)');
  ok(await waitState(p, 'ready', 20000), 'Gemini reads it by itself -> Ready');
  ok(G.imageCalls === g0 + 1, 'one Gemini call');
  await p.waitForTimeout(300);
  ok(/Screenshot · @tia_lupe on Instagram · 5 ingredients, 3 steps/.test(await p.$eval('.ibitem:first-of-type', e => e.textContent)), 'it shows who posted it and the counts');
  const sid = it[0].id;
  await p.click('.ibitem[data-ibid="' + sid + '"] [data-act="ibopen"]'); await p.waitForTimeout(900);
  ok(await p.evaluate(() => { const F = window.__t.getF(); return !!(F && F.filled && F.inboxId); }) && (await p.inputValue('#f-ing')).split('\n').length === 6 && await p.inputValue('#f-title') === 'Crack Chicken Penne', 'Edit opens the form already filled in from the screenshot (with Undo)');
  ok(G.imageCalls === g0 + 1, 'Edit doesn\'t ask Gemini again');
  await p.click('button[form="edform"]'); await p.waitForTimeout(900);
  rs = await recipes(p);
  ok(rs.filter(r => r.title === 'Crack Chicken Penne' && r.ai === 'image').length === 1, 'saving the form files it (Gemini read it from a picture)');
  ok(!(await items(p)).find(x => x.id === sid) && !(await cached(p, './inbox-' + sid + '-0')), 'the item and its picture leave the Inbox');

  // ---- 5. Gemini busy: waits and tries again, up to 3 times, then Try again ----
  G.busy = 2;
  const g1 = G.imageCalls;
  await share(p, {}, path.join(R, 'tests/fixtures/caption-shot.jpg'), 'media');
  ok(await waitState(p, 'ready', 20000) && G.imageCalls === g1 + 3, 'busy twice: it waits, tries again, and gets it -> ' + (G.imageCalls - g1) + ' calls');
  const busyOk = (await items(p))[0].id;
  G.busy = 9;
  const g2 = G.imageCalls;
  await share(p, {}, path.join(R, 'tests/fixtures/caption-shot.jpg'), 'media');
  ok(await waitState(p, 'busy', 20000) && G.imageCalls === g2 + 4, 'busy every time: 4 tries, then it stops -> ' + (G.imageCalls - g2) + ' calls');
  ok(/Gemini is busy/.test(await p.$eval('.ibitem:first-of-type', e => e.textContent)) && !!(await p.$('.ibitem:first-of-type [data-act="ibretry"]')), 'it says Gemini is busy, with Try again');
  G.busy = 0;
  await p.click('.ibitem:first-of-type [data-act="ibretry"]');
  ok(await waitState(p, 'ready', 20000), 'Try again reads it');
  // the same recipe as one already saved (B3.5): the item says so and offers Compare and Keep both instead of Save
  const shotId = (await items(p))[0].id, shotSel = '.ibitem[data-ibid="' + shotId + '"]';
  ok(/Looks like one you have/.test(await p.$eval(shotSel, e => e.textContent)) && !!(await p.$(shotSel + ' [data-act="ibcompare"]')) && !!(await p.$(shotSel + ' [data-act="ibsave1"]')) && !(await p.$(shotSel + ' [data-act="ibsave"]')),
    'a screenshot of a recipe already saved says Looks like one you have, with Compare and Keep both (no plain Save)');
  await p.click(shotSel + ' [data-act="ibsave1"]'); await p.waitForTimeout(800);
  rs = await recipes(p);
  ok(rs.filter(r => r.title === 'Crack Chicken Penne' && r.ai === 'image' && r.src === '@tia_lupe').length === 2, 'Keep both saves it in one tap, with Gemini\'s note and who posted it');
  ok(await p.evaluate(() => { const a = window.__t.list().filter(r => r.title === 'Crack Chicken Penne').sort((x, y) => (y.createdAt || '').localeCompare(x.createdAt || '')); return a.length === 2 && Array.isArray(a[0].notDup) && a[0].notDup.indexOf(a[1].id) >= 0 && !a[1].notDup; }),
    'the new one remembers it isn\'t a duplicate of the first (notDup), and the first is unchanged');
  await p.click('.ibitem[data-ibid="' + busyOk + '"] [data-act="ibskip"]').catch(() => {}); await p.waitForTimeout(300);

  // ---- 6. Open now: straight to the usual form, as before; saving there empties the item ----
  await share(p, { text: 'Chili https://example.com/slow/' });
  const tt = await toastText(p);
  await p.click('#toast button'); await p.waitForTimeout(900);
  if (!(await p.evaluate(() => !!window.__t.getF()))) console.log('DEBUG toast was: ' + tt + ' | items ' + JSON.stringify(await items(p)));
  ok(await p.inputValue('#f-url') === 'https://example.com/slow/' && /^(Chili|Slow Read Chili)$/.test(await p.inputValue('#f-title')), 'Open now opens Save a recipe with the link and the name (the reader\'s name once it has read it, as before) -> ' + await p.inputValue('#f-title'));
  await p.waitForTimeout(800);
  await p.click('button[form="edform"]'); await p.waitForTimeout(900);
  ok((await recipes(p)).some(r => r.url === 'https://example.com/slow/') && !(await items(p)).some(x => x.title === 'Chili' || x.title === 'Slow Read Chili'), 'saving from Open now files it and the item leaves the Inbox');

  // ---- 7. a restart in the middle of a read carries on ----
  readDelay = 4000;
  await share(p, { text: 'https://example.com/pozole-2/' });
  READS['https://example.com/pozole-2/'] = READS['https://example.com/pozole/'];
  await p.waitForTimeout(600);
  ok((await items(p))[0].state === 'reading', 'reading…');
  readDelay = 0;
  await p.reload(); await p.waitForTimeout(800);
  ok(await waitState(p, 'ready', 15000), 'after a restart in the middle of a read, it reads again and gets it');

  // ---- 8. offline: Link only; saved as a link; read once back online ----
  await c.setOffline(true);
  await share(p, { text: 'https://www.tiktok.com/@cook/video/7404617088431557931' });
  it = await items(p);
  ok(it[0].kind === 'link' && it[0].state === 'wait', 'offline: the share is still added at once');
  ok(/Link only/.test(await p.$eval('.ibitem:first-of-type', e => e.textContent)) && /reads it when you're online/.test(await p.$eval('.ibitem:first-of-type', e => e.textContent)), 'it shows Link only, read when online');
  await share(p, { text: 'https://example.com/birria-2/' });
  READS['https://example.com/birria-2/'] = READS['https://example.com/pozole/'];
  const offId = (await items(p))[1].id;
  await p.click('.ibitem[data-ibid="' + offId + '"] [data-act="ibsave"]'); await p.waitForTimeout(700);
  // the same link was saved earlier, so it asks first (B3.5): Already in My Yums, Open it / Save another copy / Skip
  ok(/Already in My Yums/.test(await p.$eval('#modal', e => e.textContent).catch(() => '')) && !!(await p.$('#modal [data-dup="both"]')), 'the same link as a saved recipe asks first: Already in My Yums');
  await p.click('#modal [data-dup="both"]'); await p.waitForTimeout(700);
  ok((await recipes(p)).filter(r => r.url === 'https://www.tiktok.com/@cook/video/7404617088431557931').length === 2, 'Save another copy saves it as a link (Get it later on the recipe page)');
  await c.setOffline(false); await p.evaluate(() => window.dispatchEvent(new Event('online')));
  ok(await waitState(p, 'ready', 15000), 'back online, the waiting link is read by itself');

  // ---- 9. a video ----
  await share(p, {}, path.join(SP, 'clip.webm'), 'media');
  it = await items(p);
  ok(it[0].kind === 'video' && it[0].n === 1, 'a shared video becomes an Inbox item');
  ok(await waitState(p, 'ready', 30000), 'Gemini gets the video and reads it -> Ready');
  const vid = (await items(p))[0].id;
  // the pretend Gemini writes the same Crack Chicken Penne again, so it's marked as one you have: Keep both saves it
  ok(/Looks like one you have/.test(await p.$eval('.ibitem[data-ibid="' + vid + '"]', e => e.textContent)), 'the video\'s recipe matches one saved earlier: Looks like one you have');
  await p.click('.ibitem[data-ibid="' + vid + '"] [data-act="ibsave1"]'); await p.waitForTimeout(800);
  ok((await recipes(p)).some(r => r.ai === 'file'), 'Save keeps "Gemini wrote this from the video"');

  // ---- 10. the screenshot rescue: a form waiting for a screenshot still takes it ----
  await p.evaluate(() => { document.querySelector('[data-act="add"]').click(); }); await p.waitForTimeout(500);
  await p.fill('#f-url', 'https://www.instagram.com/reel/DfLcvZ0o6o6/'); await p.dispatchEvent('#f-url', 'input'); await p.waitForTimeout(300);
  await p.evaluate(() => window.__t.draftSave());
  const before = (await items(p)).length;
  await share(p, {}, path.join(R, 'tests/fixtures/caption-shot.jpg'), 'media');
  ok(await p.evaluate(() => { const F = window.__t.getF(); return !!F; }) && (await items(p)).length === before && await p.inputValue('#f-url') === 'https://www.instagram.com/reel/DfLcvZ0o6o6/', 'a kept form waiting for a screenshot gets it, not the Inbox');
  await p.evaluate(() => document.querySelector('[data-act="closesheet"]').click()); await p.waitForTimeout(500);

  // ---- 11. 30 days skipped: gone with its files; nothing synced ----
  await p.evaluate(async () => { const a = window.__t.ib(); const x = a.find(y => y.skipped); x.skipped = Date.now() - 31 * 864e5; await window.__t.IDB.put('meta', JSON.parse(JSON.stringify(a)), 'inbox'); });
  const skippedId = (await items(p)).find(x => x.skipped).id;
  await p.reload(); await p.waitForTimeout(900);
  ok(!(await items(p)).find(x => x.id === skippedId), 'after 30 days in Skipped it goes');
  ok(await p.evaluate(() => !('inbox' in window.__t.Store.settings)), 'the Inbox isn\'t part of the synced settings');
  ok(!errs.length, 'no page errors on the phone' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await p.evaluate(() => window.__t.go({ name: 'yums' })); await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(SP, '2-yums-inbox.png'), fullPage: true });
  await c.close();

  // ---- 12. tablet: the rail's Inbox with its count; dark ----
  ({ c, p } = await ctxFor(1280, 800, true));
  await share(p, { text: 'https://example.com/pozole/' }); await waitState(p, 'ready');
  ok(await p.$eval('[data-tab="inbox"]', e => getComputedStyle(e).display !== 'none') && (await p.$eval('#ibadge', e => !e.hidden && e.textContent)) === '1', 'tablet: the rail has Inbox with its count');
  await p.click('[data-tab="inbox"]'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => window.__t.cur().name) === 'inbox' && (await p.$$('.ibitem')).length === 1, 'the rail\'s Inbox opens the Inbox page');
  const small = await p.$$eval('.ibacts button', a => a.map(e => Math.round(e.getBoundingClientRect().height)).filter(x => x < 44));
  ok(small.length === 0, 'Inbox buttons take a 44 px tap');
  await p.screenshot({ path: path.join(SP, '3-tablet-dark.png') });
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  await c.close();
  await b.close(); srv.close();
  console.log(fails ? '\n' + fails + ' failed' : '\n' + n + ' passed, 0 failed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
