// "Part of this page" by touch: a person drags boxes on a cookbook page with a finger, and only the words inside are read
// (asked for in ChatGPT's review of 3.0.0.9). On the emulator the finger is Android's own (adb shell input swipe / motionevent:
// the touches go through Android's input system and Chrome's gesture handling, like a real one's). In the simulated layer they're
// touch events sent to Chromium. Every pointer event the page got is written to <device>-touch.json with what was read after it.
'use strict';
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process'), { H, assert } = require('../lib/harness.cjs'), person = require('../books/person.cjs');

// a one-page PDF with words at exact places (points, 612 x 792)
function pdfPage(words) {
  const c = words.map(t => 'BT /F1 ' + t.h + ' Tf 1 0 0 1 ' + t.x + ' ' + (792 - t.y) + ' Tm (' + t.s.replace(/[\\()]/g, '\\$&') + ') Tj ET').join('\n');
  const o = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Count 1/Kids[5 0 R]>>', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>', '<</Length ' + c.length + '>>\nstream\n' + c + '\nendstream', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Resources<</Font<</F1 3 0 R>>>>/Contents 4 0 R>>'];
  let s = '%PDF-1.4\n'; const at = o.map((x, i) => { const a = s.length; s += (i + 1) + ' 0 obj\n' + x + '\nendobj\n'; return a; }), x = s.length;
  return Buffer.from(s + 'xref\n0 6\n0000000000 65535 f \n' + at.map(a => String(a).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n' + x + '\n%%EOF', 'latin1');
}
const LINES = ['Ingredients', '1 1/2 cups rice', '2 cups water', '3 tbsp butter', 'Directions', '1. Cook the rice in the water for 12 minutes.', '2. Stir in the butter.'];
const WANT = { ing: LINES.slice(1, 4), steps: ['Cook the rice in the water for 12 minutes.', 'Stir in the butter.'] };
const BOOK = { name: 'touch-boxes.pdf', bytes: pdfPage([{ s: 'Touch Rice', x: 60, y: 60, h: 20 }].concat(LINES.map((s, i) => ({ s, x: 60, y: 100 + 26 * i, h: 12 }))).concat([{ s: 'Next week in the garden: plant 4 cups of seeds.', x: 60, y: 560, h: 12 }])) };
// the boxes, in points on the page. TOP ends under "Directions"; LOW starts over the first amount, so they share four lines
const ALL = [40, 30, 420, 276], LIST = [40, 30, 420, 190], STEPS = [40, 193, 420, 276], TOP = [40, 30, 420, 214], LOW = [40, 111, 420, 276];

// a finger in the simulated layer: touch events sent to Chromium
async function simFinger(p) {
  const cdp = await p.context().newCDPSession(p), send = (type, q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q.x, y: q.y }] : [] });
  return { how: 'touch events sent to Chromium', calibrate: async () => {}, drag: async (a, b, end) => { await send('touchStart', a); for (let i = 1; i <= 8; i++) { await send('touchMove', { x: a.x + (b.x - a.x) * i / 8, y: a.y + (b.y - a.y) * i / 8 }); await p.waitForTimeout(12); } await send(end === 'cancel' ? 'touchCancel' : 'touchEnd'); }, tap: async a => { await send('touchStart', a); await send('touchEnd'); } };
}
// Android's own finger. Where the page is on the glass is measured, not assumed: two taps on a clear sheet over the page say which
// point of the page each one hit (the address bar, zoom and rotation all move it)
function adbFinger(p, sh = c => execFileSync('adb', ['shell', c], { encoding: 'utf8', timeout: 60000 }).trim()) {
  let m = null; const px = q => [Math.round(m.ax + q.x * m.k), Math.round(m.ay + q.y * m.l)];
  return { how: 'Android\'s own input (adb shell input)', map: () => m,
    calibrate: async (o = {}) => {
      // a card of Chrome's own over the page would take the touches: say no to it, with a real tap on its button
      const [y1, y2] = o.at || [0.45, 0.7], card = o.card === false ? null : String(sh('uiautomator dump /sdcard/qa-ui.xml >/dev/null 2>&1; cat /sdcard/qa-ui.xml') || '').match(/text="No thanks"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/); if (card) { sh('input tap ' + Math.round((+card[1] + +card[3]) / 2) + ' ' + Math.round((+card[2] + +card[4]) / 2)); await p.waitForTimeout(1200); }
      const s = (sh('wm size').match(/Override size: (\d+)x(\d+)/) || sh('wm size').match(/(\d+)x(\d+)/)).slice(1).map(Number), wide = await p.evaluate(() => innerWidth > innerHeight), [W, Hh] = wide === s[0] > s[1] ? s : [s[1], s[0]], pts = [[Math.round(W * 0.4), Math.round(Hh * y1)], [Math.round(W * 0.7), Math.round(Hh * y2)]];
      await p.evaluate(() => { const d = document.createElement('div'); d.id = 'qa-glass'; d.style.cssText = 'position:fixed;inset:0;z-index:2147483647;touch-action:none'; window.__qaGlass = []; d.addEventListener('pointerdown', e => { e.stopPropagation(); window.__qaGlass.push([e.clientX, e.clientY]); }); ['pointerup', 'click', 'touchstart', 'touchend'].forEach(k => d.addEventListener(k, e => { e.stopPropagation(); if (e.cancelable) e.preventDefault(); }, { passive: false })); document.body.appendChild(d); });
      try { for (let i = 0; i < 2; i++) { sh('input tap ' + pts[i].join(' ')); await p.waitForFunction(k => window.__qaGlass.length > k, i, { timeout: 15000 }); } const g = await p.evaluate(() => window.__qaGlass); await p.waitForTimeout(350); const k = (pts[1][0] - pts[0][0]) / (g[1][0] - g[0][0]), l = (pts[1][1] - pts[0][1]) / (g[1][1] - g[0][1]); assert.ok(k > 0.5 && k < 8 && Math.abs(k - l) < 0.06 * k, 'the page isn\'t where the taps say: ' + JSON.stringify({ pts, g })); m = { k, l, ax: pts[0][0] - g[0][0] * k, ay: pts[0][1] - g[0][1] * l }; }
      finally { await p.evaluate(() => { const d = document.querySelector('#qa-glass'); if (d) d.remove(); }); }
    },
    drag: async (a, b, end) => { const [x0, y0] = px(a), [x1, y1] = px(b); if (end !== 'cancel') sh('input swipe ' + [x0, y0, x1, y1, 700].join(' ')); else sh('input motionevent DOWN ' + x0 + ' ' + y0 + '; input motionevent MOVE ' + Math.round((x0 + x1) / 2) + ' ' + Math.round((y0 + y1) / 2) + '; input motionevent MOVE ' + x1 + ' ' + y1 + '; input motionevent CANCEL ' + x1 + ' ' + y1); },
    tap: async a => sh('input tap ' + px(a).join(' ')) };
}

async function boxes(ctx, addBook) {
  const { page: p, dev, out } = ctx, me = person(p, { title: 'touch', type: 'pdf' }, out, dev), f = ctx.finger ? ctx.finger(p) : await simFinger(p), log = { device: dev, input: f.how, runs: [] };
  const keep = () => fs.writeFileSync(path.join(out, dev + '-touch.json'), JSON.stringify(log, null, 1));
  await addBook(BOOK.name);
  await p.evaluate(() => { if (window.__qaPtr) return; window.__qaPtr = []; for (const k of ['pointerdown', 'pointerup', 'pointercancel']) document.addEventListener(k, e => { if (e.target.closest && e.target.closest('.cvpg')) window.__qaPtr.push([k, e.pointerType, e.isTrusted, Math.round(e.clientX), Math.round(e.clientY)]); }, true); });
  const settle = () => p.waitForFunction(() => { const s = document.querySelector('#sheet'); return s && !s.querySelector('.readst') && s.querySelector('.cvpg canvas'); }, null, { timeout: 30000 });
  const begin = async () => { if (!(await p.locator('[data-act="rdconvert"]').count())) await me.openBook(); await me.convert(); await p.locator('[data-act="cvhow"][data-k="part"]').click(); await settle(); await p.waitForTimeout(400); await see(); await f.calibrate(); };
  // the page's top part has to be on the screen, with nothing over it, before a finger goes there
  const see = async () => { for (let i = 0; i < 6; i++) { const ok = await p.evaluate(({ i, y }) => { const e = document.querySelector('.cvpg'); if (!e) return false; e.scrollIntoView({ block: i % 2 ? 'center' : 'start' }); const r = e.getBoundingClientRect(), k = r.width / 612, at = (a, b) => { const t = document.elementFromPoint(r.left + a * k, r.top + b * k); return !!(t && t.closest('.cvpg')); }; return at(40, 30) && at(420, y) && at(230, 150); }, { i, y: ALL[3] }); await p.waitForTimeout(250); if (ok) return; } throw new Error('the page to draw on isn\'t fully on the screen'); };
  const count = () => p.locator('.cvbox').count();
  const found = () => p.evaluate(() => [...document.querySelectorAll('#sheet [data-act="cvuse"] small')].map(e => e.textContent.replace(/\s+/g, ' ').trim()));
  const pull = async (what, [x0, y0, x1, y1], want, o = {}) => {
    await see(); const n0 = await p.evaluate(() => window.__qaPtr.length), g = await p.evaluate(() => { const r = document.querySelector('.cvpg').getBoundingClientRect(); return { x: r.left, y: r.top, k: r.width / 612 }; }), q = (x, y) => ({ x: g.x + x * g.k, y: g.y + y * g.k });
    if (o.tap) await f.tap(q(x0, y0)); else await f.drag(q(x0, y0), q(x1, y1), o.end);
    await p.waitForFunction(k => window.__qaPtr.slice(k).some(e => e[0] !== 'pointerdown'), n0, { timeout: 15000 }); await p.waitForTimeout(300); await settle(); await p.waitForTimeout(150);
    const ev = await p.evaluate(k => window.__qaPtr.slice(k), n0), run = { what, asked: [q(x0, y0), q(x1, y1)].map(v => [Math.round(v.x), Math.round(v.y)]), events: ev, boxes: await count(), found: await found() }; log.runs.push(run); keep();
    assert.ok(ev.length >= 2 && ev.every(e => e[1] === 'touch' && e[2] === true), what + ': not a real touch: ' + JSON.stringify(ev)); assert.equal(ev[ev.length - 1][0], o.end === 'cancel' ? 'pointercancel' : 'pointerup', what + ': how the touch ended');
    const d = ev[0], off = Math.hypot(d[3] - run.asked[0][0], d[4] - run.asked[0][1]); assert.ok(off <= 6, what + ': the finger landed ' + Math.round(off) + ' px away'); assert.equal(run.boxes, want, what + ': boxes on the page'); return run;
  };
  const FULL = /^3 ingredients · 2 steps/, reads = (r, re, w) => { assert.equal(r.found.length, 1, w + ': recipes found: ' + r.found); assert.match(r.found[0], re, w); };
  const finish = async what => { await p.locator('#sheet [data-act="cvuse"]').first().click(); await p.locator('#f-book').waitFor(); await p.waitForTimeout(500); const form = await me.form(); assert.deepEqual([form.ing, form.steps, form.open], [WANT.ing, WANT.steps, []], what + ': the form'); await me.save(); const s = await me.saved(); log.runs.push({ what: what + ': saved', saved: s }); keep(); const bare = l => l.map(x => x.replace(/^\d+\s*(?=[A-Z])/, '')); assert.deepEqual([s.ing.length, bare(s.steps)], [3, WANT.steps], what + ': saved directions'); WANT.ing.forEach((w, i) => assert.ok(s.ing[i].replace('1½', '1 1/2').includes(w), what + ': saved "' + s.ing[i] + '", the book has "' + w + '"')); await H.noOverflow(p); };

  // 1. one box, saved; a tap and a touch the phone takes back leave nothing
  await begin(); await pull('a tap', [200, 120, 200, 120], 0, { tap: true }); await pull('a cancelled touch', ALL, 0, { end: 'cancel' }); assert.deepEqual(await found(), [], 'nothing is read before there\'s a box');
  reads(await pull('one box', ALL, 1), FULL, 'one box'); await me.shot('touch-one'); await finish('one box');
  // 2. two boxes, removed one by one
  await begin(); reads(await pull('the list', LIST, 1), /^3 ingredients · 0 steps/, 'the list alone'); reads(await pull('then the directions', STEPS, 2), FULL, 'two boxes');
  await p.locator('[data-act="cvunbox"]').click(); await p.waitForTimeout(300); await settle(); assert.equal(await count(), 1, 'Remove box 2'); assert.match((await found())[0] || '', /^3 ingredients · 0 steps/, 'after Remove box 2'); await p.locator('[data-act="cvunbox"]').click(); await p.waitForTimeout(300); await settle(); assert.equal(await count(), 0, 'Remove box 1'); assert.deepEqual(await found(), [], 'after Remove box 1');
  // 3. two that overlap, both drawn from the bottom right to the top left; then a third one sideways; then upright again, and saved
  const rev = b => [b[2], b[3], b[0], b[1]]; await see(); await f.calibrate(); await pull('from the bottom right', rev(TOP), 1); reads(await pull('one that overlaps it', rev(LOW), 2), FULL, 'boxes that overlap'); await me.shot('touch-overlap');
  if (ctx.turn) await ctx.turn(p, async () => { await settle(); await p.waitForTimeout(500); assert.equal(await count(), 2, 'sideways: the boxes are still there'); await see(); await f.calibrate(); reads(await pull('a third box, sideways', ALL, 3), FULL, 'a third box over both, sideways'); await H.noOverflow(p); await me.shot('touch-landscape'); await p.locator('[data-act="cvunbox"]').click(); await p.waitForTimeout(300); });
  await settle(); await p.waitForTimeout(500); assert.equal(await count(), 2, 'upright again: two boxes'); assert.match((await found())[0] || '', FULL, 'upright again'); await finish('boxes that overlap');
  const list = await p.evaluate(() => [...document.querySelectorAll('#sec-ing ul.ing > li')].length); assert.equal(list, 3, 'each food once');
}
module.exports = { boxes, BOOK, WANT, adbFinger, pdfPage };
