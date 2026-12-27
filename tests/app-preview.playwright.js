// 0.5a preview mode on a phone-sized screen (Playwright): the real built app (no test edits) served at the real
// addresses and at preview addresses, with every request recorded. Also the Nov 7 magazine carnitas link and the
// manifest's orientation. Screenshots for the QA report go to the scratch folder.
// Not in the quick list (needs Playwright's Chromium; about 40 seconds):
//     python3 tools/build.py https://djvas1975.github.io/yumyumtumtum/ && node tests/app-preview.playwright.js [scratch folder]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), http = require('http');
const R = path.join(__dirname, '..');
const SP = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'yyt-preview-'));
fs.mkdirSync(SP, { recursive: true });
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

const REAL = ['https://djvas1975.github.io/yumyumtumtum/', 'https://yumyumtumtum.vercel.app/', 'https://yumyumtumtum-yumyumtumtum.vercel.app/', 'https://yumyumtumtum-git-main-yumyumtumtum.vercel.app/'];
const PREVIEWS = ['https://yumyumtumtum-git-redesign-05a-yumyumtumtum.vercel.app/', 'https://yumyumtumtum-k5ihtffz8-yumyumtumtum.vercel.app/', 'https://claude-artifact-copy.example.net/'];
const FILE = f => { const p = path.join(R, f); return fs.existsSync(p) && fs.statSync(p).isFile() ? fs.readFileSync(p) : null; };
const TYPE = f => f.endsWith('.js') ? 'text/javascript' : f.endsWith('.webmanifest') ? 'application/manifest+json' : f.endsWith('.png') ? 'image/png' : 'text/html';
const ideas = n => JSON.stringify({ ok: true, items: Array.from({ length: n }, (_, i) => ({ title: 'Test Idea ' + i, url: 'https://' + require('../lib/quality').ACTIVE[i] + '/idea-' + i + '/', image: '', rating: { value: 4.8, best: 5, count: 240, at: new Date().toISOString() }, source: 'example', sourceName: 'Example' })) });
const pre = (b, s) => s.indexOf(b) === 0;

// a local plain-http server for the localhost case (no test edits: localhost must come up as a preview)
const srv = http.createServer((q, r) => { const f = q.url === '/' || q.url.startsWith('/?') ? 'index.html' : q.url.split('?')[0].slice(1); const body = FILE(f); if (body) { r.writeHead(200, { 'content-type': TYPE(f) }); r.end(body); } else { r.writeHead(404); r.end(); } });

(async () => {
  await new Promise(o => srv.listen(8796, o));
  const man = JSON.parse(fs.readFileSync(path.join(R, 'manifest.webmanifest'), 'utf8'));
  ok(man.orientation === 'any', 'manifest: orientation is "any" (the tablet can turn sideways)');
  ok(man.share_target && man.start_url === 'https://djvas1975.github.io/yumyumtumtum/', 'manifest: real app address and share target unchanged');

  const b = await chromium.launch();
  const open = async (base, opts) => {
    opts = opts || {};
    const c = await b.newContext({ viewport: opts.vp || { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: opts.scheme || 'light', serviceWorkers: 'block' });
    if (opts.cloudOn) await c.addInitScript(() => { try { localStorage.setItem('yyt-cloud-v1', JSON.stringify({ on: true, key: 'YUM-TEST-TEST-TEST-TEST', last: '', lastDay: '', lastRev: -1, lastCount: 0, err: '', sent: {} })); } catch (e) {} });
    const reqs = [], errs = [];
    await c.route('**/*', async route => {
      const u = route.request().url(); reqs.push(route.request().method() + ' ' + u);
      if (/\/api\/discover|\/api\/cook/.test(u)) return route.fulfill({ status: 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: ideas(12) });
      if (/\/api\//.test(u)) return route.fulfill({ status: 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: '{"ok":true,"items":[]}' });
      if (pre(base, u) && !/^http:\/\/localhost/.test(base)) { const f = u.slice(base.length).split('?')[0] || 'index.html'; const body = FILE(f); return body ? route.fulfill({ status: 200, headers: { 'content-type': TYPE(f) }, body }) : route.fulfill({ status: 404, body: '' }); }
      if (/^http:\/\/localhost:8796\//.test(u)) return route.continue();
      return route.fulfill({ status: 404, body: '' }); // fonts and anything else: nothing leaves the test
    });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto(base + (opts.query || '')); await p.waitForTimeout(opts.wait || 1500);
    return { p, c, reqs, errs };
  };
  const state = p => p.evaluate(() => ({ pv: window.YYT_PREVIEW, attr: document.documentElement.hasAttribute('data-preview'), manifest: !!document.querySelector('link[rel="manifest"]'), banner: getComputedStyle(document.body, '::before').content }));
  const gotoMe = async p => { await p.click('[data-tab="home"]'); await p.waitForTimeout(300); await p.click('.hbtn[data-go="me"]'); await p.waitForTimeout(500); };

  // ---------- real addresses: unchanged ----------
  for (const base of REAL) {
    const { p, c, reqs, errs } = await open(base);
    const s = await state(p);
    ok(s.pv === false && !s.attr && s.manifest && (s.banner === 'none' || s.banner === 'normal'), base + ': runs as the real app (manifest kept, no banner)');
    ok(!reqs.some(r => /\/api\/discover/.test(r)), base + ': Home searches nothing (3.0)');
    await p.click('[data-tab="discover"]'); await p.waitForTimeout(400); await p.click('[data-act="dtold"]'); await p.waitForTimeout(1500);
    ok(reqs.some(r => /https:\/\/yumyumtumtum\.vercel\.app\/api\/discover/.test(r)), base + ': Just for you asks the real API as before');
    await gotoMe(p);
    ok(await p.$('[data-act="cloudon"]') !== null && await p.$('[data-act="shareapp"]') !== null, base + ': Sync & backup and Share the app as before');
    if (base === REAL[0]) { await p.click('[data-tab="yums"]'); await p.waitForTimeout(500); ok(await p.$('.pvib') === null, base + ': no "Preview: try the Inbox" card in the real app (Batch 3)'); }
    ok(errs.length === 0, base + ': no page errors' + (errs.length ? ': ' + errs[0] : ''));
    await c.close();
  }

  // ---------- preview addresses: not installable, own API, sync off ----------
  for (const base of PREVIEWS.concat(['http://localhost:8796/'])) {
    const { p, c, reqs, errs } = await open(base, { cloudOn: true, wait: 4500 });
    const s = await state(p);
    ok(s.pv === true && s.attr && !s.manifest && /PREVIEW/.test(s.banner), base + ': runs as a preview (no manifest, banner on)');
    const origin = new URL(base).origin;
    await p.click('[data-tab="discover"]'); await p.waitForTimeout(400); if (await p.$('[data-act="dtold"]')) { await p.click('[data-act="dtold"]'); await p.waitForTimeout(1500); } // 3.0: the ideas moved off Home
    const api = reqs.filter(r => /\/api\//.test(r));
    // plain http (localhost) turns the reader features off by design, so it may make no API call at all
    ok((api.length > 0 || base.indexOf('http:') === 0) && api.every(r => r.split(' ')[1].indexOf(origin + '/api/') === 0), base + ': every API call goes to its own address (' + api.length + ')');
    ok(!reqs.some(r => /djvas1975\.github\.io|https:\/\/yumyumtumtum\.vercel\.app\//.test(r)), base + ': nothing sent to the real app or the real API');
    ok(!reqs.some(r => /\/api\/backup/.test(r)), base + ': no backup or sync request, even with sync "on" in this browser');
    await gotoMe(p);
    const panel = await p.$eval('#cloudp', el => el.textContent).catch(() => '');
    ok(/This is a preview/.test(panel) && /pretend cloud/.test(panel) && await p.$('[data-act="cloudjoin"]') === null && await p.$('[data-act="cloudcode"]') === null, base + ': Sync & backup says preview and pretend cloud, with no "I have a code" (a real code can\'t be typed in)');
    ok(await p.evaluate(() => window.__yytKey === undefined) && !/YUM-TEST-TEST-TEST-TEST/.test(await p.content()), base + ': a real-looking code saved in this browser isn\'t used or shown');
    ok(await p.$('[data-act="shareapp"]') === null, base + ': Share the app hidden');
    // 0.5b: the pretend cloud: Sync now, the other-device tools, hold and review screens, all without a network request
    const n0 = reqs.length;
    await p.click('[data-act="cloudon"]'); await p.waitForTimeout(1500);
    await p.click('[data-act="pvadd"]'); await p.waitForTimeout(300);
    await p.click('[data-act="cloudnow"]'); await p.waitForTimeout(1500);
    const pv1 = await p.$eval('#cloudp', el => el.textContent);
    // v0.9: a photo the pretend tablet hasn't sent: never "Synced" until it's here
    await p.click('[data-act="pvphoto"]'); await p.waitForTimeout(600);
    await p.click('[data-act="cloudnow"]'); await p.waitForTimeout(1500);
    const pvA = await p.$eval('#cloudp', el => el.textContent);
    await p.click('[data-act="pvphotosend"]'); await p.waitForTimeout(600);
    await p.click('[data-act="cloudnow"]'); await p.waitForTimeout(1800);
    const pvB = await p.$eval('#cloudp', el => el.textContent);
    ok(/Waiting for 1 photo your other device hasn.t sent yet/.test(pvA) && !/Synced/.test(pvA) && /Synced/.test(pvB), base + ': pretend cloud: a photo the other device hasn\'t sent shows as waiting, never Synced; once sent, Synced');
    // v1.0: changed here, then an old app deletes it: the question stays over repeated syncs until it's answered
    await p.click('[data-act="pvolddel"]'); await p.waitForTimeout(2200);
    for (let i = 0; i < 3; i++) { await p.click('[data-act="cloudnow"]'); await p.waitForTimeout(1300); }
    const pvC = await p.$eval('#cloudp', el => el.textContent);
    await p.click('[data-act="rvlist"]'); await p.waitForTimeout(600);
    const rvTxt = await p.evaluate(() => (document.querySelector('.sheet') || document.body).textContent);
    const yes = await p.$('[data-act="rvyes"][data-kind="delthere"]');
    if (yes) { await yes.click(); await p.waitForTimeout(400); }
    await p.evaluate(() => { const c = document.querySelector('[data-act="closesheet"]'); if (c) c.click(); }); await p.waitForTimeout(300);
    await p.click('[data-act="cloudnow"]'); await p.waitForTimeout(1500);
    const pvD = await p.$eval('#cloudp', el => el.textContent);
    ok(/1 thing to review/.test(pvC) && /only on this device until you answer in Review/.test(pvC) && !/Synced today/.test(pvC) && /deleted on your other device/i.test(rvTxt) && !!yes && /Synced/.test(pvD) && !/to review/.test(pvD), base + ': pretend cloud: an old app deletes a recipe changed here: after 3 Sync nows it\'s still asked about and Me says it\'s only on this device (not Synced); Keep it settles it (Synced)');
    await p.click('[data-act="pvconflict"]'); await p.waitForTimeout(600);
    await p.click('[data-act="cloudnow"]'); await p.waitForTimeout(1500);
    const pv2 = await p.$eval('#cloudp', el => el.textContent);
    await p.click('[data-act="pvmass"]'); await p.waitForTimeout(600);
    await p.click('[data-act="cloudnow"]'); await p.waitForTimeout(1500);
    const pv3 = await p.$eval('#cloudp', el => el.textContent);
    await p.click('[data-act="pvold"]'); await p.waitForTimeout(600);
    await p.click('[data-act="cloudnow"]'); await p.waitForTimeout(1500);
    const pv4 = await p.$eval('#cloudp', el => el.textContent);
    const later = reqs.slice(n0).filter(r => !/^GET http:\/\/localhost|\/api\/(discover|cook|recipe|image|similar)/.test(r) && !/^GET [^ ]*\.(png|jpg|webmanifest)/.test(r));
    ok(/Synced/.test(pv1) && /1 thing to review/.test(pv2) && /2 things to review/.test(pv3) && /Waiting for your other devices to update/.test(pv4), base + ': pretend cloud: Synced, then a conflict to review, then held deletions, then the hold screen');
    ok(!reqs.slice(n0).some(r => /\/api\/backup|djvas1975\.github\.io|https:\/\/yumyumtumtum\.vercel\.app\//.test(r)), base + ': none of that made a request to the real API or the real app (' + later.length + ' other requests)');
    // Batch 3: a preview can't take shares (no manifest), so Yums has a card that adds to the Inbox the way a share would
    if (base === PREVIEWS[0]) {
      await p.click('[data-tab="yums"]'); await p.waitForTimeout(500);
      ok(!!(await p.$('.pvib')) && /Preview: try the Inbox/.test(await p.$eval('.pvib', e => e.textContent)), base + ': Yums shows "Preview: try the Inbox" (sharing is off in a preview)');
      const n1 = reqs.length;
      await p.fill('#pvib-url', 'https://www.example.com/pv-birria/'); await p.click('[data-act="pvibadd"]'); await p.waitForTimeout(1500);
      ok(await p.$$eval('.ibitem', a => a.length) === 1 && /example\.com/.test(await p.$eval('.ibitem', e => e.textContent)), base + ': a pasted link goes in the Inbox');
      const rd = reqs.slice(n1).filter(r => /\/api\/recipe/.test(r));
      ok(rd.length > 0 && rd.every(r => r.split(' ')[1].indexOf(origin + '/api/recipe') === 0), base + ': and is read through the preview\'s own reader (' + rd.length + ')');
      await p.setInputFiles('#pvib-image', path.join(R, 'tests/fixtures/caption-shot.jpg')); await p.waitForTimeout(1200);
      ok(await p.$$eval('.ibitem', a => a.length) === 2 && /Screenshot/.test(await p.$eval('.ibitem', e => e.textContent)), base + ': a picked screenshot goes in the Inbox too');
      ok(reqs.slice(n1).every(r => !/djvas1975\.github\.io|https:\/\/yumyumtumtum\.vercel\.app\//.test(r)), base + ': nothing from the card goes to the real app or API');
    }
    ok(errs.length === 0, base + ': no page errors' + (errs.length ? ': ' + errs[0] : ''));
    await c.close();
  }

  // ---------- Nov 7 magazine carnitas link: imports once, a second open doesn't duplicate ----------
  {
    const base = REAL[0];
    const { p, c } = await open(base, { query: '?import=magazine-carnitas', wait: 2000 });
    const count = () => p.evaluate(() => new Promise(res => { const rq = indexedDB.open('yumyumtumtum'); rq.onsuccess = () => { const db = rq.result; const t = db.transaction('recipes').objectStore('recipes').getAll(); t.onsuccess = () => res(t.result.filter(r => r && r.id === 'r-magazine-instant-pot-carnitas-2026').length); t.onerror = () => res(-1); }; rq.onerror = () => res(-1); }));
    ok(await count() === 1, 'carnitas link: the magazine recipe is saved');
    await p.goto(base + '?import=magazine-carnitas'); await p.waitForTimeout(2000);
    ok(await count() === 1, 'carnitas link: opening it again doesn\'t make a second copy');
    await c.close();
  }

  // ---------- screenshots of the preview for the report (phone and tablet, light and dark) ----------
  const shots = [['preview-phone-home-light', { width: 390, height: 844 }, 'light', false], ['preview-phone-me-dark', { width: 390, height: 844 }, 'dark', true],
    ['preview-tablet-portrait', { width: 800, height: 1280 }, 'light', false], ['preview-tablet-landscape', { width: 1280, height: 800 }, 'light', false]];
  for (const [name, vp, scheme, me] of shots) {
    const { p, c } = await open(PREVIEWS[0], { vp, scheme, wait: 1800 });
    if (me) { await gotoMe(p); await p.evaluate(() => { const e = document.getElementById('cloudp'); if (e) e.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(300); }
    await p.screenshot({ path: path.join(SP, name + '.png') });
    await c.close();
  }
  await b.close(); srv.close();
  console.log('Screenshots in ' + SP);
  console.log(fails ? fails + ' FAILED' : 'All preview mode checks passed');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
