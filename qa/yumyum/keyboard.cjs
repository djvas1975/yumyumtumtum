// Saving a recipe with Android's on-screen keyboard (asked for in ChatGPT's review of 3.0.0.10). Emulator only: the simulated layer
// has no such keyboard. Every touch is Android's own (adb shell input tap / swipe), the keyboard is Android's own and on the screen,
// and the letters go through Android's input system to the focused box (adb shell input text). Not covered: tapping the
// keyboard's own keys, its suggestions, swipe typing, and Samsung's keyboard.
//   1. "open": the recipe is typed, then the form is dragged up and Yum it is tapped with the keyboard still open
//   2. "back": the same, but the keyboard is put away with Android's Back first; the form must still be there with everything in it
// Both are read back from the recipe page and, after the app is loaded again, from the phone's storage.
'use strict';
const fs = require('node:fs'), path = require('node:path'), { assert } = require('../lib/harness.cjs');
const RECIPES = {
  open: { title: 'Keyboard Open Rice', ing: ['1 1/2 cups rice', '3 cups water', '2 tbsp butter'], steps: ['Rinse the rice.', 'Simmer in the water for 15 minutes.', 'Stir in the butter.'] },
  back: { title: 'Keyboard Away Soup', ing: ['4 cups broth', '1 lb carrots', '1/4 tsp salt'], steps: ['Chop the carrots.', 'Simmer in the broth for 25 minutes.', 'Add the salt.'] },
};
// is Android's keyboard up? Android's own answer, and what the page can see of itself
const imeUp = s => /mInputShown=true/.test(s) || /mImeWindowVis=(?:0x)?3\b/.test(s);
const sees = p => p.evaluate(() => { const v = window.visualViewport; return { page: innerHeight, seen: Math.round(v.height * v.scale), top: Math.round(v.offsetTop) }; });
// is the middle of the element on the part of the page that shows, with nothing over it?
const onScreen = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(), v = window.visualViewport, x = r.left + r.width / 2, y = Math.min(r.top + r.height / 2, r.top + 40), t = document.elementFromPoint(x, y); return { x, y, ok: y > v.offsetTop + 8 && y < v.offsetTop + v.height - 12 && !!t && (t === e || e.contains(t)), top: v.offsetTop, h: v.height }; }, sel);

async function keyboard(ctx, addOpen) {
  const { page: p, dev, out, url } = ctx, K = ctx.keyboard, f = ctx.finger(p), log = { device: dev, input: 'Android\'s own touches, on-screen keyboard and key input', runs: [] };
  const keep = () => fs.writeFileSync(path.join(out, dev + '-keyboard.json'), JSON.stringify(log, null, 1));
  const until = async (fn, what, ms = 15000) => { const t = Date.now(); for (;;) { const r = await fn(); if (r) return r; if (Date.now() - t > ms) throw new Error(what); await p.waitForTimeout(250); } };
  const up = () => imeUp(K.state()), shown = async w => { await until(up, w + ': the on-screen keyboard didn\'t open'); return until(async () => { const v = await sees(p); return v.page - v.seen > 120 ? v : null; }, w + ': the keyboard is open but the page doesn\'t show it'); };
  // where the page is on the glass is measured once, before the keyboard opens. After that only what the page says about itself moves it:
  // with the keyboard up, Chrome slides the page under the glass by visualViewport.offsetTop
  const q = async at => { const v = await sees(p); return { x: at.x, y: at.y - v.top }; };
  // a real touch in the middle of an element, checked by what the page got
  const touch = async (sel, w) => { const at = await onScreen(p, sel); assert.ok(at && at.ok, w + ' can\'t be reached: ' + JSON.stringify(at)); await p.evaluate(() => { window.__kbHit = null; document.addEventListener('pointerdown', e => { window.__kbHit = { trusted: e.isTrusted, type: e.pointerType, el: (e.target.closest('[id],button') || e.target) }; }, { capture: true, once: true }); }); run.taps = (run.taps || []).concat([[w, Math.round(at.x), Math.round(at.y), Math.round(at.top), Math.round(at.h)]]); await f.tap(await q(at)); const hit = await until(() => p.evaluate(sel => { const h = window.__kbHit; if (!h) return null; const e = document.querySelector(sel); return { trusted: h.trusted, type: h.type, right: !e || e === h.el || e.contains(h.el) }; }, sel), w + ': the touch never reached the page'); assert.deepEqual([hit.trusted, hit.type, hit.right], [true, 'touch', true], w + ': not a real touch on it'); };
  // drag the form up inside the part above the keyboard, as a person looks for a box or a button below
  const bring = async (sel, w, n = 14) => { for (let i = 0; i <= n; i++) { const at = await onScreen(p, sel); if (at && at.ok) return i; if (i === n) break; const v = await sees(p), a = v.top + v.seen * 0.72, b = v.top + v.seen * 0.3, dn = at && at.y < v.top + 8; const x = await p.evaluate(() => document.querySelector('#edform').getBoundingClientRect().left + 8); await f.drag({ x, y: (dn ? b : a) - v.top }, { x, y: (dn ? a : b) - v.top }); await p.waitForTimeout(500); } throw new Error(w + ' can\'t be reached by scrolling: ' + JSON.stringify(await onScreen(p, sel))); };
  // the button at the bottom of the form, with the keyboard up: Chrome may have slid it into view with the box being typed in. If not, the
  // form is dragged, then its heading (the form's own scrolling doesn't pass on to the page). How it was reached is kept
  const reach = async sel => { const at = async () => (await onScreen(p, sel) || {}).ok; if (await at()) return 'in view'; for (let i = 0; i < 4; i++) { try { await bring(sel, 'Yum it', 1); return 'the form dragged up'; } catch (e) {} } for (let i = 0; i < 3; i++) { const h = await p.evaluate(() => { const r = document.querySelector('#sheet .sh-head').getBoundingClientRect(); return { x: r.left + 60, y: r.top + r.height / 2, v: visualViewport.offsetTop }; }); if (h.y - h.v > 90) await f.drag({ x: h.x, y: h.y - h.v }, { x: h.x, y: 10 }); else { const v = await sees(p); await f.drag({ x: h.x, y: v.seen * 0.7 }, { x: h.x, y: v.seen * 0.2 }); } await p.waitForTimeout(600); if (await at()) return 'the form\'s heading dragged up'; } return ''; };
  const type = async (sel, lines, w) => { await bring(sel, w); await touch(sel, w); await shown(w); await p.waitForTimeout(400); assert.equal(await p.evaluate(() => '#' + document.activeElement.id), sel, w + ': the box has the cursor'); for (let i = 0; i < lines.length; i++) { if (i) K.key(66); K.text(lines[i]); } await until(async () => (await p.inputValue(sel)) === lines.join('\n'), w + ' typed', 20000).catch(async () => assert.equal(await p.inputValue(sel), lines.join('\n'), w + ': what was typed')); };
  let run = {};
  K.on();
  try {
    for (const how of ['open', 'back']) {
      const r = RECIPES[how]; run = { how, title: r.title }; log.runs.push(run); keep();
      assert.equal(up(), false, 'the keyboard is open before the form is'); await f.calibrate(); await addOpen(); await p.locator('#f-title').waitFor(); await p.waitForTimeout(1200); run.opened = [up(), await sees(p)]; // the form puts the cursor in the name by itself, so the keyboard may be up already
     
      await type('#f-title', [r.title], 'Recipe name'); await type('#f-ing', r.ing, 'Ingredients'); await type('#f-steps', r.steps, 'Directions'); run.typing = await sees(p); K.shot(dev + '-keyboard-' + how + '.png'); keep();
      if (how === 'back') { K.key(4); await until(() => !up(), 'Back didn\'t put the keyboard away'); await until(async () => { const v = await sees(p); return v.page - v.seen <= 120; }, 'the page is still short after Back'); run.after = []; for (let i = 0; i < 6; i++) { await p.waitForTimeout(400); run.after.push([up(), (await sees(p)).seen]); } keep(); K.shot(dev + '-keyboard-back-away.png'); assert.ok(!run.after[5][0], 'the keyboard came back by itself after Back: ' + JSON.stringify(run.after));
        assert.deepEqual(await p.evaluate(() => { const f = document.querySelector('#edform'); return f ? ['#f-title', '#f-ing', '#f-steps'].map(s => document.querySelector(s).value) : 'the form closed'; }), [r.title, r.ing.join('\n'), r.steps.join('\n')], 'after Back the form is still there, with everything in it'); }
      run.reached = how === 'open' ? await reach('button[form="edform"]') : (await bring('button[form="edform"]', 'Yum it', 0), 'in view');
      // on a phone it has to be reachable with the keyboard up; on a tablet a person may have to put the keyboard away first, and that's said
      if (!run.reached) { K.shot(dev + '-keyboard-open-hidden.png'); assert.ok(ctx.w >= 768, 'Yum it can\'t be reached with the keyboard open'); run.reached = 'not with the keyboard open: put away with Back first'; ctx.notes = (ctx.notes || []).concat(dev + ': Yum it stayed under the open keyboard; saved after Back'); K.key(4); await until(() => !up(), 'Back didn\'t put the keyboard away'); await p.waitForTimeout(1500); }
      run.before = await sees(p); run.keyboard = up(); keep(); assert.equal(run.keyboard, how === 'open' && !/^not/.test(run.reached), 'the keyboard when Yum it is tapped'); K.shot(dev + '-keyboard-' + how + '-save.png');
      await touch('button[form="edform"]', 'Yum it');
      await p.locator('#sec-ing').waitFor({ timeout: 20000 }); await until(() => !up(), 'the keyboard stayed open on the recipe page'); await p.waitForTimeout(500);
      const page = await p.evaluate(() => ({ title: document.querySelector('#view h1').textContent.trim(), text: document.querySelector('#view').innerText.replace(/\s+/g, ' ') })); assert.equal(page.title, r.title, 'the recipe page\'s name'); for (const s of r.steps.concat(r.ing.map(x => x.replace(/^[\d /]+\w+ /, '')))) assert.ok(page.text.includes(s), 'on the recipe page: ' + s);
      await p.goto(url); await p.waitForFunction(() => document.querySelector('#tabs .tab'), null, { timeout: 30000 });
      run.stored = await p.evaluate(t => new Promise((res, rej) => { const q = indexedDB.open('yumyumtumtum'); q.onerror = () => rej(q.error); q.onsuccess = () => { const a = q.result.transaction('recipes').objectStore('recipes').getAll(); a.onsuccess = () => { q.result.close(); res(a.result.filter(r => r.title === t).map(r => ({ title: r.title, ing: r.ingredients, steps: r.steps }))); }; }; }), r.title); keep();
      assert.deepEqual(run.stored, [r], 'saved once, exactly as typed, and still there after the app is opened again');
    }
  } catch (e) { K.shot(dev + '-keyboard-FAIL.png'); try { run.fail = { up: up(), page: await sees(p), save: await onScreen(p, 'button[form="edform"]') }; } catch (x) {} throw e; } finally { K.off(); keep(); }
}
module.exports = { keyboard, imeUp, RECIPES };
