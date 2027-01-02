// Books layer: whole cookbooks through the real app, the way a person does it. Each made-up book (qa/books/make.cjs) is added,
// opened and read; every recipe is converted, compared with the right answer (qa/books/judge.cjs), saved and read back from
// its own page. One recipe a book also goes to the shopping list and through cooking mode, step by step.
// node qa/run-books.cjs <candidate folder> <evidence folder>
// Env: as run-sim.cjs, plus QA_BOOKS (some ids only), QA_SEED (numbers for the advisory "new numbers" books), QA_REAL (a folder
// of public-domain .epub files fetched before the network was blocked; advisory, checked by rules since there's no answer key).
'use strict';
const fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const { startServer, recorder, identity, netProbe, H, assert } = require('./lib/harness.cjs');
const { makeApi } = require('./yumyum/checklist.cjs');
const M = require('./books/make.cjs'), { judge, judgePic, n } = require('./books/judge.cjs'), person = require('./books/person.cjs');
const root = path.resolve(process.argv[2] || 'candidate'), out = path.resolve(process.argv[3] || 'qa-evidence/books');
const page = fs.readFileSync(path.join(root, 'index.html')), sha = H.sha256(page);
if (process.env.EXPECTED_INDEX_SHA256) assert.equal(sha, process.env.EXPECTED_INDEX_SHA256, 'candidate index.html hash');
const version = process.env.EXPECT_VERSION || '3.0.0.7', only = (process.env.QA_BOOKS || '').split(',').filter(Boolean), seed = +(process.env.QA_SEED || 1);
const NAMES = { network: 'network isolation verified before testing', open: 'the book is added and opens; its cover shows whole; Convert on a page with no recipe says so', convert: 'every recipe converts right, or asks', pictures: 'every recipe gets its own picture, or asks; never another recipe\'s (3.2)', saved: 'every saved recipe reads back the same from its own page', list: 'the shopping list gets the foods and nothing else', cook: 'cooking mode shows every step once, and only steps', errors: 'no uncaught app errors' };

(async () => {
  const rec = recorder({ app: 'yumyum', layer: 'books', out, meta: { ...identity(sha, version), browser: 'desktop Chromium (Playwright) at phone size: not Android, not Samsung', seed } }), log = [];
  const { api } = makeApi(), srv = await startServer({ page, api, secure: true, root });
  let browser;
  try {
    browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
    const jobs = []; const want = id => !only.length || only.includes(id);
    for (const s of seed ? [0, seed] : [0]) { for (const id of Object.keys(M.EPUBS)) if (want(id + (s ? '-new' : ''))) jobs.push({ dev: id + (s ? '-new' : ''), book: M.epub(id, s) }); for (const id of Object.keys(M.PDFS)) if (want(id + (s ? '-new' : ''))) jobs.push({ dev: id + (s ? '-new' : ''), book: await M.pdf(id, s, browser) }); }
    if (process.env.QA_REAL && fs.existsSync(process.env.QA_REAL)) for (const f of fs.readdirSync(process.env.QA_REAL).filter(f => /\.epub$/.test(f)).sort()) { const dev = 'real-' + f.replace(/\.epub$/, ''); if (want(dev)) jobs.push({ dev, book: { id: dev, title: '', file: f, type: 'epub', bytes: fs.readFileSync(path.join(process.env.QA_REAL, f)), real: true, style: 'A real public-domain cookbook' } }); }
    // a few books at a time, each in a browser of its own
    const go = async () => { for (let j; (j = jobs.shift());) await one(j.dev, j.book); }; await Promise.all(Array.from({ length: +process.env.QA_AT_ONCE || 3 }, go));
  } catch (e) { rec.result.tests.push({ device: 'runner', id: 'setup', name: 'setup', status: 'FAIL', error: String(e && e.stack || e).slice(0, 1500) }); }
  finally { if (browser) await browser.close(); srv.close(); fs.writeFileSync(path.join(out, 'recipes.json'), JSON.stringify(log, null, 1)); rec.finish({ recipes: { converted: log.length, right: log.filter(x => !x.wrong.length && !x.asked.length).length, asked: log.filter(x => !x.wrong.length && x.asked.length).length, wrong: log.filter(x => x.wrong.length).length } }); console.log(JSON.stringify(rec.result.recipes)); }

  async function one(dev, book) {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, colorScheme: 'dark', locale: 'en-US', serviceWorkers: 'block', ignoreHTTPSErrors: true });
    await c.route('**/*', r => r.request().url().startsWith(srv.url) ? r.continue() : r.abort('blockedbyclient'));
    const p = await c.newPage(), errs = []; p.setDefaultTimeout(20000); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    const T = (id, fn, needs) => rec.run(dev, p, id, NAMES[id], fn, needs), shot = k => p.screenshot({ path: path.join(out, dev + '-' + k + '.png') }).catch(() => {});
    const { shelf, openBook, goTo, convert, form, picture, save, saved, extras, words, ex } = person(p, book, out, dev);
    const bad = [], badSaved = [], pics = { right: 0, asked: [], wrong: [] }, has32 = /^3\.(?:[2-9]|\d\d)/.test(version) || !!process.env.QA_PICTURES; // QA_PICTURES=1: the self-check runs the picture check on 3.1.1.4, where it has to fail
    let kept = [];
    try {
      if (!await T('network', async () => { await p.goto(srv.url); await p.waitForFunction(() => document.querySelector('#tabs .tab')); const r = await netProbe(p); assert.deepEqual(Object.entries(r).filter(([, v]) => v !== 'refused'), []); })) return;
      await T('open', async () => {
        await shelf(); await p.locator('.empty [data-act="bkadd"]').click(); const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.locator('[data-act="bkpick"]').click()]);
        await fc.setFiles({ name: book.file, mimeType: book.type === 'pdf' ? 'application/pdf' : 'application/epub+zip', buffer: book.bytes }); await p.locator('#shelf .bk').first().waitFor({ timeout: 90000 }); await p.locator('.bkbusy').waitFor({ state: 'hidden', timeout: 90000 }).catch(() => {});
        if (book.title) await H.match(p, '#shelf', new RegExp(book.title)); await openBook(); await goTo(0, 1); await shot('1-first-page');
        if (book.cover) {
          const m = await p.evaluate(() => { const d = document.querySelector('.rd-flow').contentDocument, i = d.querySelector('img,svg'), r = i.getBoundingClientRect(), f = document.querySelector('.rd-flow'); return { w: r.width, h: r.height, l: r.left, W: f.clientWidth, H: f.clientHeight }; });
          assert.ok(Math.abs(m.w / m.h - 0.75) < 0.03 && m.l >= -1 && m.l + m.w <= m.W + 1 && m.h <= m.H + 1 && m.w > m.W * 0.5, 'the cover is cut off or tiny: ' + JSON.stringify(m));
          await convert(); await H.match(p, '#sheet', /cover|no recipe|turn to a page/i); await p.locator('#sheet .sheet [data-act="closesheet"]').first().click(); await p.waitForTimeout(350);
        }
      }, ['network']);
      await T('convert', async () => {
        const spine = book.where ? book.where[book.where.length - 1].at + 1 : 0, plan = book.real ? (await realPlan()) : book.where.flatMap(w => w.recipes.map((r, i) => ({ at: w.at, r, i, of: w.recipes.length })));
        for (const x of plan) {
          const who = x.r ? x.r.title : 'page ' + x.at + ' #' + x.i; if (!(await p.locator('[data-act="rdconvert"]').count())) await openBook(); await goTo(x.at, x.n || spine); const text = x.r ? '' : await words(); await convert();
          const names = await p.locator('#sheet [data-act="cvuse"] b').allTextContents(), at = x.r ? names.findIndex(t => n(t).toLowerCase() === n(x.r.title).toLowerCase()) : x.i;
          if (x.r && names.length !== x.of) bad.push({ who, wrong: ['found ' + names.length + ' recipes on the page, the book has ' + x.of + ' (' + names.join(', ') + ')'], asked: [] });
          if (at < 0) { log.push({ dev, who, wrong: ['not found'], asked: [] }); bad.push({ who, wrong: ['not found; YumYum offers: ' + (names.join(', ') || 'nothing')], asked: [] }); await p.screenshot({ path: path.join(out, dev + '-MISS.png') }); await p.locator('#sheet .sheet [data-act="closesheet"]').first().click(); await p.waitForTimeout(350); continue; }
          await p.locator('#sheet [data-act="cvuse"]').nth(at).click(); await p.locator('#f-book').waitFor(); await p.waitForTimeout(60);
          const got = await form(), v = x.r ? judge(x.r, got, book.o) : rules(got, text); log.push({ dev, who, ...v }); if (v.wrong.length) { bad.push({ who, ...v }); if (bad.length < 4) await shot('WRONG-' + who.replace(/\W+/g, '-').slice(0, 30)); }
          if (x.r && has32) { const q = judgePic(x.r, book.o, await picture(), M); if (q.wrong) { pics.wrong.push(who + ' ' + q.wrong); if (pics.wrong.length < 3) await shot('PICTURE-' + who.replace(/\W+/g, '-').slice(0, 30)); } else if (q.asked) pics.asked.push(who); else pics.right++; if (kept.length === 0) await shot('5-picture'); }
          const f = await save(), s = await saved(), strip = l => l.map(n).filter(Boolean);
          if (JSON.stringify(strip(f.ing)) !== JSON.stringify(strip(s.ing))) badSaved.push(who + ': ingredients on its page differ: ' + strip(f.ing).find((a, i) => a !== strip(s.ing)[i]) + ' / ' + strip(s.ing).find((a, i) => a !== strip(f.ing)[i]));
          if (JSON.stringify(strip(f.steps)) !== JSON.stringify(strip(s.steps))) badSaved.push(who + ': directions on its page differ: ' + strip(f.steps).find((a, i) => a !== strip(s.steps)[i]) + ' / ' + strip(s.steps).find((a, i) => a !== strip(f.steps)[i]));
          kept.push({ x, f }); if (kept.length === 1) await shot('2-saved');
          // the list and cooking mode, on the first recipe (it has a heading over an item with no amount, and closing words)
          if (kept.length === 1) await extras(f);
        }
        assert.equal(bad.length, 0, bad.length + ' of ' + plan.length + ' went wrong: ' + bad.map(b => b.who + ': ' + b.wrong.join('; ')).join(' || '));
      }, ['open']);
      if (has32 && book.where) { (rec.result.pictures = rec.result.pictures || {})[dev] = { right: pics.right, asked: pics.asked, wrong: pics.wrong }; await T('pictures', async () => { assert.deepEqual(pics.wrong, []); assert.ok(book.o.loose || pics.right >= kept.length * 0.8, 'only ' + pics.right + ' of ' + kept.length + ' got their picture without asking: ' + pics.asked); }, ['open']); }
      await T('saved', async () => { assert.ok(kept.length, 'nothing was saved'); assert.deepEqual(badSaved, []); }, ['open']);
      if (ex.list) await T('list', async () => { if (ex.list !== 'ok') throw new Error(ex.list); }, ['open']);
      if (ex.cook) await T('cook', async () => { if (ex.cook !== 'ok') throw new Error(ex.cook); }, ['open']);
      await T('errors', async () => assert.deepEqual(errs, []));
    } finally { await c.close(); }

    // real books: a spread of recipes across the book
    async function realPlan() {
      const all = []; for (let k = 4; k < 96 && all.length < 20; k += 3) { await goTo(k, 100); await convert(); const c = await p.locator('#sheet [data-act="cvuse"]').count(); if (c) all.push({ at: k, n: 100, i: Math.floor(c / 2) }); await p.locator('#sheet .sheet [data-act="closesheet"]').first().click(); await p.waitForTimeout(350); }
      assert.ok(all.length >= 5, 'recipes found in only ' + all.length + ' places in a real cookbook'); rec.result.notes = (rec.result.notes || []).concat(dev + ': ' + all.length + ' recipes from different places in the book converted and saved'); return all;
    }
  }
  // no answer key for a real book, so: every word is the book's, and nothing is obviously in the wrong place
  function rules(got, text) {
    const wrong = [], sq = s => String(s).toLowerCase().replace(/(\d)\s*([.,\/\u2044\u2013-])\s*(?=\d)/g, (m, a, c) => a + ({ '.': 'point', ',': 'comma', '/': 'over', '\u2044': 'over' }[c] || 'to')).replace(/(\d)\s+(?=\d)/g, '$1gap').replace(/[^\p{L}\p{N}]+/gu, ''), all = sq(text), lines = got.ing.concat(got.steps, got.notes).map(x => x.replace(/^## /, ''));
    lines.forEach(l => { if (sq(l) && all.indexOf(sq(l)) < 0) wrong.push('not in the book: "' + l.slice(0, 80) + '"'); });
    if (!got.title) { if (!got.flags.length) wrong.push('no name, and nothing said'); } else if (all.indexOf(sq(got.title)) < 0) wrong.push('the name isn\'t in the book: ' + got.title);
    got.ing.forEach(l => { if (!/^## /.test(l) && /:$/.test(l)) wrong.push('a heading listed as an ingredient: "' + l + '"'); });
    got.steps.forEach(l => { if (/^(?:enjoy|bon app[ée]tit)[.!]*$/i.test(l)) wrong.push('closing words as a step: "' + l + '"'); });
    if (!got.steps.length && !got.flags.length && !got.open.length) wrong.push('no directions, and nothing said');
    return { wrong, asked: got.open };
  }
})();
