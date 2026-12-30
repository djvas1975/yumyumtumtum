// What Dave's first real cookbook showed on his phone (Dec 27, 2026), kept as a test with a made-up book: a cover that is one
// picture inside a drawing was cut off, Convert on the cover offered to read a picture with no button for it, the paragraph
// about the dish was called a step, and the recipe's place in the book said "Start".
// Run after building: node tests/library-cover.playwright.js [scratch folder] [another index.html to compare]
const { chromium } = require('playwright');
const path = require('path'), http = require('http'), fs = require('fs'), { testCopy } = require('./lib/devices');
const R = path.join(__dirname, '..'), SP = process.argv[2] || fs.mkdtempSync(path.join(require('os').tmpdir(), 'yyt-cov-')); fs.mkdirSync(SP, { recursive: true });
const page = testCopy(fs.readFileSync(process.argv[3] || path.join(R, 'index.html'), 'utf8'), 'window.__t = {go, books, openBook, readerGo, addFiles, list, get RD(){ return RD; }, get CV(){ return CV; }, get F(){ return F; }};', true);
const MIME = { js: 'text/javascript', mjs: 'text/javascript', wasm: 'application/wasm', html: 'text/html' };
let fails = 0, n = 0; const ok = (c, m) => { n++; console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); r.end(page); return; } const f = path.join(R, decodeURIComponent(u)); if (/^\/vendor\//.test(u) && fs.existsSync(f)) { r.writeHead(200, { 'content-type': MIME[f.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); } else { r.writeHead(404); r.end(); } });
  await new Promise(r => srv.listen(8837, r)); const b = await chromium.launch(), errs = [];
  for (const [w, h, dev] of [[360, 780, 'phone'], [800, 1280, 'tablet']]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, serviceWorkers: 'block' }), p = await c.newPage(); p.setDefaultTimeout(12000); p.on('pageerror', e => errs.push(e.message));
    await c.route(u => u.hostname !== 'localhost', r => r.abort()); await p.goto('http://localhost:8837/'); await p.waitForTimeout(600);
    const T = (f, a) => p.evaluate(f, a), shot = k => p.screenshot({ path: path.join(SP, dev + '-' + k + '.png') });
    await T(() => window.__t.go({ name: 'books', tab: true })); await p.click('.roothead [data-act="bkadd"], .empty [data-act="bkadd"]'); await p.waitForTimeout(350);
    const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#sheet [data-act="bkpick"]')]); await fc.setFiles(path.join(__dirname, 'fixtures', 'books', 'sample-cover.epub')); await p.waitForFunction(() => window.__t.books().length === 1); await p.waitForTimeout(500);
    const at = async s => { await T(s => window.__t.RD ? window.__t.readerGo(s, 0) : window.__t.openBook(window.__t.books()[0].id, { s, f: 0 }), s); await p.waitForFunction(s => window.__t.RD && window.__t.RD.s === s && window.__t.RD.frame && window.__t.RD.frame.style.visibility !== 'hidden', s); await p.waitForTimeout(500); };
    for (const [s, k] of [[0, 'a cover drawn with a size'], [1, 'a cover drawn without one']]) {
      await at(s); await shot('cover' + s);
      const m = await T(() => { const R = window.__t.RD, d = R.frame.contentDocument, e = d.querySelector('img,svg'), q = e.getBoundingClientRect(); return { w: q.width, h: q.height, W: R.frame.clientWidth, H: R.frame.clientHeight, tag: e.localName, l: q.left, t: q.top }; });
      ok(Math.abs(m.w / m.h - 0.75) < 0.02 && m.l >= 0 && m.t >= 0 && m.l + m.w <= m.W + 1 && m.t + m.h <= m.H + 1 && (m.w > m.W * 0.7 || m.h > m.H * 0.7), dev + ': ' + k + ' shows whole and fills the screen -> ' + JSON.stringify(m));
    }
    await p.click('[data-act="rdconvert"]'); await p.waitForFunction(() => window.__t.CV && window.__t.CV.found && !window.__t.CV.busy); const s0 = await p.textContent('#sheet');
    ok(/no words, like a cover/.test(s0) && /turn to a page with a recipe/.test(s0) && !/can read the picture/.test(s0), dev + ': Convert on the cover says to turn to a recipe, and promises nothing it has no button for'); await shot('convert-cover');
    await p.click('#sheet [data-act="close"], #sheet .iconbtn'); await p.waitForTimeout(400);
    const use = async s => { await at(s); await p.click('[data-act="rdconvert"]'); await p.click('#sheet [data-act="cvuse"]'); await p.waitForSelector('#f-book'); await p.waitForTimeout(500); };
    await use(3); await shot('form');
    const f = await T(() => ({ card: document.querySelector('#f-book').textContent, notes: document.querySelector('#f-srcnotes').value, steps: document.querySelector('#f-steps').value, open: document.querySelectorAll('.bkl.open').length, url: document.querySelector('#f-url').offsetParent, boxes: ['#f-ing', '#f-steps', '#f-srcnotes'].map(q => { const e = document.querySelector(q); return e.scrollHeight - e.clientHeight; }), l: window.__t.F.book.ref.l }));
    ok(/^This is a cozy made-up stew\..*thirty minutes\.\n/.test(f.notes) && !/cozy/.test(f.steps) && f.open === 0 && /About the dish/.test(f.card), dev + ': the paragraph about the dish is in the notes, word for word, and the card says so');
    ok(/^about \d+% into the book$/.test(f.l) && !/Start/.test(f.card), dev + ': its place is "' + f.l + '", not Start');
    ok(f.url === null && f.boxes.every(x => x <= 2), dev + ': no link box, and the whole recipe shows without scrolling inside a box -> ' + f.boxes);
    await p.click('.bkl [data-k="skip"]'); ok(!/cozy/.test(await p.inputValue('#f-srcnotes')), dev + ': Leave out takes it back out of the notes');
    await p.click('.bkl [data-k="notes"]'); await p.click('#f-bkok'); await p.click('button:has-text("Yum it")'); await p.waitForFunction(() => window.__t.list().some(r => r.title === 'Sample Carrot Stew'));
    ok(true, dev + ': it saves'); await p.waitForTimeout(500);
    await use(4); const g = await T(() => window.__t.F.book.left.map(x => [x.w, x.to]));
    ok(JSON.stringify(g) === '[["step",""]]', dev + ': "Preheat the oven…" above the list is still asked about -> ' + JSON.stringify(g)); await c.close();
  }
  ok(!errs.length, 'no page errors ' + errs.join(' | ')); console.log('\n' + (fails ? fails + ' of ' + n + ' FAILED' : 'all ' + n + ' passed')); await b.close(); srv.close(); process.exit(fails ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.stack); process.exit(1); });
