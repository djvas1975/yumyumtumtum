// What a person does with a cookbook in YumYum, as steps both layers use: run-books.cjs (desktop Chromium, whole books) and the
// checklist's 'cookbook' test (every phone and tablet, and Chrome on Android).
'use strict';
const path = require('node:path'), { H, assert } = require('../lib/harness.cjs'), { n } = require('./judge.cjs');
module.exports = function person(p, book, out, dev) {
    const ex = {}, shot = k => p.screenshot({ path: path.join(out, dev + '-' + k + '.png') }).catch(() => {});
    const nav = async t => { for (let i = 0; i < 6 && !(await p.locator('#tabs [data-tab="' + t + '"]').filter({ visible: true }).count()); i++) { await p.locator('[data-act="back"],[data-act="cookleave"]').filter({ visible: true }).first().click(); await p.waitForTimeout(250); } const b = p.locator('#tabs [data-tab="' + t + '"]').first(); if (await b.getAttribute('aria-current') !== 'page') await b.click(); await p.waitForTimeout(150); };
    const shelf = async () => { await nav('yums'); const s = p.locator('[data-act="segbooks"]'); if (await s.count()) await s.click(); };
    const words = () => p.evaluate(() => { const f = document.querySelector('.rd-flow'); return f && f.contentDocument ? f.contentDocument.body.textContent : ''; });
    const openBook = async () => { await shelf(); await p.locator('#shelf .bk-go').filter({ hasText: book.title || '' }).first().click(); await p.waitForFunction(() => { const f = document.querySelector('.rd-flow'); return (f && f.style.visibility !== 'hidden' && f.contentDocument && f.contentDocument.body) || document.querySelector('.rd-page canvas'); }, null, { timeout: 60000 }); };
    // straight to a chapter or page (the reader's own function, the one its contents list uses)
    // the slider at the bottom of the reader goes to any chapter (where each starts in the whole book) or page
    const goTo = async (at, n) => { const key = Math.random().toString(36).slice(2); await p.evaluate(({ v, key }) => { const s = document.querySelector('#rd-range'), f = document.querySelector('.rd-flow,.rd-page canvas'); if (f) f.dataset.qa = key; s.value = String(v); s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); }, { v: book.type === 'pdf' ? at : Math.min(999, Math.ceil(at / n * 1000) + (at ? 1 : 0)), key });
      await p.waitForTimeout(250); await p.waitForFunction(() => { const f = document.querySelector('.rd-flow'); return document.querySelector('.rd-page canvas') || (f && f.style.visibility !== 'hidden' && f.contentDocument && f.contentDocument.body); }); await p.waitForTimeout(book.type === 'pdf' ? 250 : 150); };
    const convert = async () => { await p.locator('[data-act="rdconvert"]').click(); await p.waitForFunction(() => { const s = document.querySelector('#sheet'); return s && !s.querySelector('.readst') && s.querySelector('[data-act="cvuse"],.empty'); }, null, { timeout: 60000 }); await p.waitForTimeout(100); };
    const form = () => p.evaluate(() => { const v = q => document.querySelector(q).value, l = q => v(q).split('\n').filter(x => x.trim()); return { title: v('#f-title'), ing: l('#f-ing'), steps: l('#f-steps'), notes: l('#f-srcnotes'), servings: v('#f-serv'), time: v('#f-time'), open: [...document.querySelectorAll('.bkl.open > p')].map(e => e.textContent), flags: [...document.querySelectorAll('.bkfrom ul li')].map(e => e.textContent) }; });
    // the picture on the form, by color, and the ones it offers (3.2). The looking up is done before the form opens, the cutting out just after
    const picture = async () => { await p.waitForFunction(() => !document.querySelector('#f-prev .spin') && (!document.querySelector('#f-bkpics') || !/found this picture/.test(document.querySelector('#f-bkpics').textContent) || document.querySelector('#f-prev img[data-ph]')), null, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(150);
      return p.evaluate(async () => { const col = async i => { if (!i) return null; const m = new Image(); m.src = i.src; await m.decode(); const c = document.createElement('canvas'); c.width = c.height = 24; const g = c.getContext('2d'); g.drawImage(m, m.naturalWidth * 0.36, m.naturalHeight * 0.3, m.naturalWidth * 0.28, m.naturalHeight * 0.4, 0, 0, 24, 24); const d = g.getImageData(0, 0, 24, 24).data, s = [0, 0, 0]; for (let k = 0; k < d.length; k += 4) for (let j = 0; j < 3; j++) s[j] += d[k + j] / 576; return s; }; const seen = []; for (const i of document.querySelectorAll('.bkpi img')) seen.push(await col(i)); return { on: await col(document.querySelector('#f-prev img[data-ph]')), seen, says: (document.querySelector('#f-bkpics .hint') || {}).textContent || '' }; }); };
    const save = async () => { // a person puts every open line in the notes and ticks the box; YumYum may also ask about a look-alike
      if (await p.locator('.bkl.open').count()) { for (let i = 0; i < 40 && await p.locator('.bkl.open').count(); i++) await p.locator('.bkl.open').first().locator('[data-k="notes"]').click(); }
      const k = p.locator('#f-bkok'); if (await k.count() && !(await k.isChecked())) await k.check();
      const f = await form(); await p.locator('.sh-foot button[type="submit"]').click();
      await p.waitForFunction(() => document.querySelector('.bkline') || document.querySelector('[data-dup="both"]'), null, { timeout: 15000 }); const d = p.locator('[data-dup="both"]'); if (await d.count()) { await d.first().click(); await p.locator('.bkline').waitFor(); }
      await p.waitForFunction(() => !document.querySelector('#f-ing')); await p.waitForTimeout(250); return f;
    };
    const saved = () => p.evaluate(() => { const t = (e, drop) => { const c = e.cloneNode(true); c.querySelectorAll(drop).forEach(x => x.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); }; return { title: document.querySelector('#view h1').textContent.trim(), ing: [...document.querySelectorAll('#sec-ing ul.ing > li')].map(e => t(e, 'button,small,svg')), steps: [...document.querySelectorAll('#sec-steps ol.steps > li')].map(e => t(e, '.tchips,.tipchip,button,svg,small,.num')) }; });
    // from the saved recipe's page: the shopping list and cooking mode; what goes wrong is kept for their own lines in the report
    async function extras(f) {
      const foods = f.ing.filter(x => !/^## /.test(x)), heads = f.ing.filter(x => /^## /.test(x)).map(x => n(x).toLowerCase()), steps = f.steps.filter(x => !/^## /.test(x)).map(n), junk = t => heads.includes(n(t).toLowerCase()) || /:$/.test(t) || /^(?:for (?:the )?|to )?(?:garnish|serve|sauce|toppings?)$|^(?:enjoy|directions|ingredients)/i.test(t);
      try {
        await p.locator('.cta-in [data-act="tolist"]').first().click(); await p.locator('#sheet .tlrow').first().waitFor(); await p.waitForTimeout(350); const rows = await p.locator('#sheet .tlrow').count(); assert.equal(rows, foods.length, 'the sheet shows ' + rows + ' foods, the recipe has ' + foods.length);
        for (let i = 0; i < 60; i++) { const b = p.locator('#sheet .tlrow[aria-pressed="false"]'); if (!(await b.count())) break; await b.first().click(); }
        await p.locator('#sheet [data-act="tladd"]').click(); await p.waitForTimeout(400); await nav('list'); const got = await p.locator('#glist .gtext b').allTextContents(), jk = got.filter(junk); assert.ok(got.length, 'nothing on the list'); assert.deepEqual(jk, [], 'not foods: ' + jk); await shot('3-list'); ex.list = 'ok';
      } catch (e) { ex.list = String(e.message || e).split('\n')[0]; await shot('LIST'); const x = p.locator('#sheet .sheet [data-act="closesheet"]'); if (await x.count()) await x.first().click().catch(() => {}); await p.waitForTimeout(400); }
      await cook(f);
    }
    // cooking mode, one tap at a time. Every run is written down in <device>-cooking.json: the steps the recipe has, the ones on the
    // screen, the saved recipe's own, and for every tap when it landed and which step was there before and after it
    const runs = [];
    async function cook(f) {
      const steps = f.steps.filter(x => !/^## /.test(x)).map(n), trace = ex.trace = { title: f.title, expected: f.steps.filter(x => !/^## /.test(x)).map(n), run: runs.length + 1, saved: null, seen: [], taps: [], diff: '' }; runs.push(trace);
      try {
        await nav('yums'); const s = p.locator('[data-act="segyums"]'); if (await s.count()) await s.first().click(); await p.locator('#view [data-open],#view [data-act="open"]').filter({ hasText: f.title }).first().click(); await p.locator('[data-act="cookstart"]').click(); await p.locator('.cm-body').waitFor();
        // where cooking mode is, from the screen and from what the app keeps: 'prep', 0, 1, ... or 'done'. The raw steps are read from the phone's own storage
        const state = () => p.evaluate(() => { const l = (document.querySelector('.cm-prog b') || {}).textContent || '', m = l.match(/^Step (\d+) of (\d+)/), t = document.querySelector('.cm-text'); let c = {}; try { c = JSON.parse(localStorage.getItem('yyt-cook-v1') || '{}'); } catch (e) {} return { at: m ? +m[1] - 1 : document.querySelector('.cm-fin') ? 'done' : 'prep', of: m ? +m[2] : 0, kept: c.step, id: c.id, text: t ? t.innerText : '', now: Math.round(performance.now()) }; });
        await p.evaluate(() => { if (window.__qaTaps) return; window.__qaTaps = []; document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-act="cooknext"]'); if (b) window.__qaTaps.push({ t: Math.round(performance.now()), label: b.textContent.trim() }); }, true); });
        let was = await state(); trace.id = was.id; trace.saved = await p.evaluate(id => new Promise(r => { const q = indexedDB.open('yumyumtumtum'); q.onerror = () => r(null); q.onsuccess = () => { try { const g = q.result.transaction('recipes').objectStore('recipes').get(id); g.onsuccess = () => { r(g.result ? { title: g.result.title, steps: g.result.steps } : null); q.result.close(); }; g.onerror = () => r(null); } catch (e) { r(null); } }; }), was.id);
        assert.equal(was.at === 'prep' || was.at === 0, true, 'cooking mode opened at ' + was.at + ', not at the start'); if (was.at === 0) { trace.seen.push(n(was.text)); await shot('4-cooking'); }
        for (let i = 0; i < 60 && was.at !== 'done'; i++) {
          const taps0 = await p.evaluate(() => window.__qaTaps.length); await p.locator('.cm-foot [data-act="cooknext"]').last().click();
          // the next screen has to be there before it's read; no fixed waits, so a slow phone only takes longer
          await p.waitForFunction(k => { const l = (document.querySelector('.cm-prog b') || {}).textContent || '', m = l.match(/^Step (\d+) of/), at = m ? String(+m[1] - 1) : document.querySelector('.cm-fin') ? 'done' : 'prep'; return at !== k; }, String(was.at), { timeout: 15000 }).catch(() => {});
          const is = await state(), taps = await p.evaluate(k => window.__qaTaps.slice(k), taps0), want = was.at === 'prep' ? 0 : was.at + 1 < was.of ? was.at + 1 : 'done'; trace.taps.push({ from: was.at, to: is.at, want, keptBefore: was.kept, keptAfter: is.kept, taps, before: was.now, after: is.now });
          assert.equal(taps.length, 1, 'one tap reached the button ' + taps.length + ' times, at ' + was.at); assert.equal(is.at, want, 'one tap went from ' + was.at + ' to ' + is.at + ', not ' + want); assert.equal(is.kept, is.at, 'the screen shows ' + is.at + ' but the app keeps ' + is.kept);
          if (typeof is.at === 'number') { trace.seen.push(n(is.text)); if (trace.seen.length === 1) await shot('4-cooking'); } was = is;
        }
        const seen = trace.seen; if (JSON.stringify(seen) !== JSON.stringify(steps)) { const k = Math.max(0, Array.from({ length: Math.max(seen.length, steps.length) }, (_, q) => q).findIndex(q => seen[q] !== steps[q])); trace.diff = 'step ' + (k + 1) + ': the recipe has ' + JSON.stringify(steps[k] || null) + ', the screen had ' + JSON.stringify(seen[k] || null) + ' (' + steps.length + ' steps, ' + seen.length + ' shown)'; }
        assert.ok(!trace.diff, 'the steps shown aren\'t the recipe\'s: ' + trace.diff); assert.ok(!seen.some(t => /^enjoy/i.test(t)), 'a screen for closing words'); await p.locator('[data-act="cookleave"],[data-act="cookdone"]').first().click(); await p.waitForTimeout(300); ex.cook = 'ok'; trace.ok = true;
      } catch (e) { ex.cook = trace.error = String(e.message || e).split('\n')[0]; await shot('COOK'); }
      try { require('node:fs').writeFileSync(path.join(out, dev + '-cooking.json'), JSON.stringify(runs, null, 1)); } catch (e) {}
      return ex.cook;
    }
    return { cook, nav, shelf, openBook, goTo, convert, form, picture, save, saved, extras, words, ex, shot };
};
