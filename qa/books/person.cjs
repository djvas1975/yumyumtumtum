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
      try {
        await nav('yums'); const s = p.locator('[data-act="segyums"]'); if (await s.count()) await s.first().click(); await p.locator('#view [data-open],#view [data-act="open"]').filter({ hasText: f.title }).first().click(); await p.locator('[data-act="cookstart"]').click(); await p.locator('.cm-body').waitFor(); const seen = [];
        for (let i = 0; i < 40; i++) { if (await p.locator('.cm-text').count()) { seen.push(n(await p.locator('.cm-text').innerText())); if (seen.length === 1) await shot('4-cooking'); } if (await p.locator('.cm-fin').count()) break; await p.locator('.cm-foot [data-act="cooknext"]').last().click(); await p.waitForTimeout(120); }
        assert.deepEqual(seen, steps, 'the steps shown aren\'t the recipe\'s'); assert.ok(!seen.some(t => /^enjoy/i.test(t)), 'a screen for closing words'); await p.locator('[data-act="cookleave"],[data-act="cookdone"]').first().click(); await p.waitForTimeout(300); ex.cook = 'ok';
      } catch (e) { ex.cook = String(e.message || e).split('\n')[0]; await shot('COOK'); }
    }
    return { nav, shelf, openBook, goTo, convert, form, save, saved, extras, words, ex, shot };
};
