// The phone's Back button (3.1.1; Dave, Jan 1, 2027: "When viewing a Yum, pressing my Samsung phone's system Back button
// currently closes the app"): one press closes one thing, then goes back one screen, and only the first screen leaves YumYum.
// Made-up recipes only, nothing on the network. Not in the quick list:
//     node tests/back.playwright.js [scratch]
// Checks marked [fix] have to FAIL on 3.1.0.4, [stays] have to pass on it: YYT_INDEX=<the 3.1.0.4 index.html> node tests/back.playwright.js
// A real Back press on Android, in the installed app, is ci-verify/back (Chrome skips some steps that this browser doesn't).
const { chromium } = require('playwright'), { setup, rec, fold } = require('./lib/devices');
const env = setup({ sp: process.argv[2] }), PORT = 8851, ROOT = 'http://localhost:' + PORT + '/';
const tally = { fix: [0, 0], stays: [0, 0], now: [0, 0] }; let fails = 0; const OLD = !!process.env.YYT_INDEX;
const ok = (kind, c, m) => { tally[kind][c ? 0 : 1]++; if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + '[' + kind + '] ' + m); };
const PIC = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEklEQVR42mNk+M9QzwAEjDAGABEfAf+oKJJzAAAAAElFTkSuQmCC';
const ING = ['2 lb chicken thighs', '1 cup rice', '3 cloves garlic, minced', '1 onion, chopped', '2 cups chicken broth', '1 tsp salt', '2 tbsp butter', '1 cup corn', '1 lime', '1 tsp cumin'].concat(Array.from({ length: 16 }, (_, i) => (i + 1) + ' cups topping number ' + (i + 1)));
const STEPS = Array.from({ length: 16 }, (_, i) => 'Step number ' + (i + 1) + ': stir the pot, taste it, and add a little more salt if it needs it. Cook for 20 minutes.');
const NAMES = ['Chicken', 'Beef', 'Pork', 'Shrimp', 'Bean', 'Corn', 'Rice', 'Potato'], KINDS = ['Tacos', 'Soup', 'Bake', 'Stew', 'Salad'];
const ALL = Array.from({ length: 40 }, (_, i) => rec('y' + i, NAMES[i % 8] + ' ' + KINDS[i % 5] + ' ' + (i + 1), { servings: '4', time: i % 2 ? 25 : 70, photoUrl: PIC, ingredients: ING, steps: STEPS, fav: i % 3 === 0, createdAt: new Date(2026, 10, 1, 0, 0, i).toISOString(), notes: 'Crisp it.' }));
const SITES = require('../lib/quality').ACTIVE.slice(0, 20), DISHES = ['Lasagna', 'Chicken Curry', 'Beef Stew', 'Peach Cobbler', 'Fried Rice', 'Potato Soup', 'Meatballs', 'Stuffed Peppers', 'Tuna Casserole', 'Orange Chicken', 'Baked Ziti', 'Chili'];
const IDEAS = Array.from({ length: 36 }, (_, i) => ({ title: DISHES[i % 12] + ' No. ' + (i + 1), url: 'https://' + SITES[i % 20] + '/idea-' + (i + 1) + '/', source: SITES[i % 20], sourceName: 'Site ' + (i % 20 + 1), image: '', rating: { value: i % 2 ? 4.9 : 4.6, best: 5, count: 240, at: new Date().toISOString() } }));

(async () => {
  env.listen(PORT, 'new'); const b = await chromium.launch(), errs = [];
  // saved, and really in the phone's storage: a page that's left at once can lose the last save (run 18 on GitHub did, on a slow machine)
  const store = (p, rs) => p.evaluate(async rs => { rs.forEach(r => window.__t.putRecipe(r)); for (let k = 0; k < 200; k++) { const all = await Promise.all(rs.map(r => window.__t.IDB.get('recipes', r.id))); if (all.every((x, i) => x && x.title === rs[i].title && JSON.stringify(x.tags) === JSON.stringify(rs[i].tags))) return; await new Promise(z => setTimeout(z, 25)); } throw new Error('the recipes were never stored'); }, rs);
  const dev = async (w, h, o) => {
    const p = await env.device(b, PORT, w, h, errs, Object.assign({ hasTouch: true }, o)); p.setDefaultTimeout(6000); await p.evaluate(() => window.__t.list().filter(r => r.sample).forEach(r => window.__t.delRecipe(r.id))); await store(p, ALL); await p.waitForTimeout(300);
    await p.route(/vercel\.app\/api\/discover/, r => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify({ ok: true, items: IDEAS }) }));
    await fresh(p); return p;
  };
  // opened from the home screen: whatever was on the phone before is one step behind it
  const fresh = async (p, q) => { await p.goto(ROOT + 'the-phones-home-screen'); if (OLD) await p.evaluate(() => localStorage.removeItem('yyt-draft-v1')); await p.goto(ROOT + (q || '')); await p.waitForFunction(() => window.__t && window.__t.list().length > 30, null, { timeout: 20000 }); await p.waitForTimeout(350); };
  const back = async p => { await p.goBack({ waitUntil: 'commit', timeout: 4000 }).catch(() => {}); await p.waitForTimeout(450); };
  const see = p => p.evaluate(() => {
    if (!window.__t) return location.pathname === '/' ? { out: false, at: 'YumYum, still loading' } : { out: true, at: 'out' };
    const on = s => { const e = document.querySelector(s); return !!e && !e.hidden && e.getBoundingClientRect().height > 0; }, c = window.__t.cur(), sh = document.querySelector('#sheet .sheet');
    return { out: false, at: c.name + (c.id ? ':' + c.id : '') + (c.key ? ':' + c.key : ''), y: Math.round(scrollY), sheet: document.querySelector('#sheet').classList.contains('open') ? sh.getAttribute('aria-label') : '', modal: on('#modal'), timers: on('#tpanel'), alarm: on('#talarm'), paste: on('#cpprompt'), cmp: !!document.querySelector('#cmp') };
  });
  const over = s => [s.sheet && 'sheet ' + s.sheet, s.modal && 'question', s.timers && 'timers', s.alarm && 'alarm', s.paste && 'paste card', s.cmp && 'compare'].filter(Boolean).join(' + ') || 'nothing over it', say = s => s.out ? 'left YumYum' : s.at + ' at ' + s.y + ', ' + over(s);
  const clear = s => !s.out && !s.sheet && !s.modal && !s.timers && !s.alarm && !s.paste && !s.cmp;
  const tap = async (p, sel, ms) => { await p.locator(sel).first().click(); await p.waitForTimeout(ms || 450); };
  const scroll = async (p, y) => { await p.evaluate(v => window.scrollTo(0, v), y); await p.waitForTimeout(150); };
  const again = [];
  // a Yum's card that's in view, tapped where a finger would (by place, so the page doesn't scroll by itself); with none in view, scroll to one first
  const tapCard = async p => {
    const spot = () => p.evaluate(() => { for (const e of document.querySelectorAll('#view [data-open]')) { const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * .6; if (x < 20 || x > innerWidth - 20 || y < 80 || y > innerHeight - 90) continue; const h = document.elementFromPoint(x, y); if (h && e.contains(h) && !h.closest('[data-fav],[data-rate]')) return { x, y, id: e.dataset.open }; } return null; });
    let c = await spot(); if (!c) { await p.evaluate(() => document.querySelector('#view [data-open]').scrollIntoView({ block: 'center' })); await p.waitForTimeout(200); c = await spot(); }
    await p.mouse.click(c.x, c.y); await p.waitForTimeout(450);
    // the list can be drawn again by a sync (about 2.6 seconds after opening) in the middle of a tap; a person taps again. Counted, and said at the end.
    const at = () => p.evaluate(() => window.__t.cur().name); if (!/^(?:recipe|cookmode)$/.test(await at())) { again.push(say(await see(p))); c = await spot(); await p.mouse.click(c.x, c.y); await p.waitForTimeout(450); }
    return c.id;
  };
  let p, s, t, id;
  // each part starts YumYum again; on the old build a part can stop early because YumYum was left
  const part = async (what, fn) => { try { await fn(); } catch (e) { ok('fix', false, what + ': stopped -> ' + String(e.message).split('\n').slice(0, 3).join(' ').slice(0, 260) + ' | ' + say(await see(p).catch(() => ({ out: true })))); } };

  // ---------- 1. viewing a Yum ----------
  p = await dev(390, 844);
  for (const [what, go] of [['Home', async () => {}], ['the Yums page', async () => tap(p, '.tab[data-tab="yums"]')], ['Search', async () => tap(p, '.bigsearch .bs-main')]]) {
    await part('a Yum and Back', async () => { await fresh(p); await go(); await scroll(p, 420); const from = await see(p); id = await tapCard(p); s = await see(p); await back(p); t = await see(p);
    ok('stays', s.at === 'recipe:' + id && t.at === from.at && clear(t), 'a Yum opened from ' + what + ': Back returns there -> ' + say(t)); ok('stays', Math.abs(t.y - from.y) < 3, 'and to the same spot -> ' + from.y + ', ' + t.y); });
  }
  // the button on the screen does the same thing
  await part('the Back button on the screen', async () => { await fresh(p); await tap(p, '.tab[data-tab="yums"]'); await scroll(p, 420); id = await tapCard(p); await tap(p, '#view [data-act="back"]'); await p.waitForTimeout(600); s = await see(p); ok('stays', s.at === 'yums' && Math.abs(s.y - 420) < 3, 'the Back button on the screen still returns to the Yums page, same spot -> ' + say(s));
  await back(p); s = await see(p); ok('fix', s.at === 'home', 'then the phone\'s Back goes to Home (no empty press) -> ' + say(s)); await back(p); s = await see(p); ok('fix', s.out, 'and from Home it leaves YumYum -> ' + say(s)); });

  // ---------- 2. on top of a Yum: one press, one thing ----------
  const onYum = async () => { await fresh(p); id = await tapCard(p); };
  const TOPS = [
    ['the ⋯ menu', async () => tap(p, '#view [data-act="more"]')],
    ['Print (from the menu)', async () => { await tap(p, '#view [data-act="more"]'); await tap(p, '#sheet [data-act="print"]', 800); }],
    ['Collections (from the menu)', async () => { await tap(p, '#view [data-act="more"]'); await tap(p, '#sheet [data-act="addto"]', 800); }],
    ['Holidays (from the menu)', async () => { await tap(p, '#view [data-act="more"]'); await tap(p, '#sheet [data-act="holtags"]', 800); }],
    ['Edit recipe, nothing changed', async () => { await tap(p, '#view [data-act="more"]'); await tap(p, '#sheet [data-act="edit"]', 800); }],
    ['Add to list', async () => tap(p, '.cta-bar [data-act="tolist"]')],
    ['“Delete this recipe?”', async () => { await tap(p, '#view [data-act="more"]'); await tap(p, '#sheet [data-act="delete"]', 600); }]];
  for (const [what, open] of TOPS) {
    await part('on top of a Yum', async () => { await onYum(); await scroll(p, 260); await open(); s = await see(p); await back(p); t = await see(p);
    ok('fix', !clear(s) && t.at === 'recipe:' + id && clear(t), what + ': Back closes only that -> ' + over(s) + ', then ' + say(t)); await p.waitForTimeout(500); await back(p); t = await see(p); ok('fix', t.at === 'home' && clear(t), 'the next Back returns to Home -> ' + say(t)); });
  }
  await part('delete', async () => { ok('stays', await p.evaluate(x => window.__t.Store.recipes.has(x), id), 'and Back on “Delete this recipe?” deleted nothing'); });
  await part('timers', async () => { await onYum(); await tap(p, '.hbtn[data-act="timers"]'); s = await see(p); await back(p); t = await see(p); ok('stays', s.timers && t.at === 'recipe:' + id && clear(t), 'the timers: Back closes them -> ' + say(t)); await back(p); ok('stays', (await see(p)).at === 'home', 'the next Back returns to Home'); });
  // closed on the screen instead: nothing is left behind for Back to get stuck on
  await part('closed on the screen', async () => { await onYum(); for (let i = 0; i < 3; i++) { await tap(p, '#view [data-act="more"]'); await tap(p, '#sheet .sh-foot [data-act="closesheet"]', 500); } await tap(p, '.hbtn[data-act="timers"]'); await tap(p, '[data-act="tclose"]', 900); s = await see(p); await back(p); t = await see(p);
  ok('stays', s.at === 'recipe:' + id && clear(s) && t.at === 'home', 'menus and timers closed with their own buttons: one Back still returns to Home -> ' + say(t)); await back(p); ok('stays', (await see(p)).out, 'and the next one leaves'); });

  // ---------- 3. over Home and the other places ----------
  for (const [what, tab, open] of [['Save a recipe, still empty', 'home', '.hbtn[data-act="add"]'], ['the timers', 'cook', '[data-act="timers"]'], ['the list\'s ⋯ menu', 'list', '[data-act="listmenu"]'], ['a new collection\'s name', 'yums', '[data-act="newcol"]'], ['Discover\'s filters', 'discover', '[data-act="dtquality"]']]) {
    await part('over a place', async () => { await fresh(p); if (tab !== 'home') await tap(p, '.tab[data-tab="' + tab + '"]'); await tap(p, open, 600); s = await see(p); await back(p); t = await see(p); if (!clear(t) && !t.out) { await back(p); t = await see(p); }
    ok(what === 'the timers' ? 'stays' : 'fix', !clear(s) && t.at === tab && clear(t), what + ': Back closes it and stays on ' + tab + ' -> ' + over(s) + ', then ' + say(t)); });
  }

  // ---------- 4. Search keeps its words, filters and place ----------
  const found = () => p.evaluate(() => ({ q: document.querySelector('#q').value, n: document.querySelector('#rescount').textContent, sort: document.querySelector('#sortlbl').textContent, on: Array.from(document.querySelectorAll('#schips .on')).map(e => e.textContent.trim()).join(), first: (document.querySelector('#results [data-open]') || { dataset: {} }).dataset.open }));
  await part('Search', async () => { await fresh(p); await tap(p, '.bigsearch .bs-main'); await p.fill('#q', 'c'); await tap(p, '#schips [data-f="status:fav"]'); await tap(p, '[data-act="sort"]'); await tap(p, '[data-sort="az"]', 600);
  await scroll(p, 300); s = await found(); const y0 = (await see(p)).y; id = await tapCard(p); await back(p); t = await found(); ok('stays', JSON.stringify(s) === JSON.stringify(t) && /Favorites/.test(t.on), 'a Yum from Search and Back: the same words, filters, order and results -> ' + JSON.stringify(t)); ok('stays', Math.abs((await see(p)).y - y0) < 3, 'at the same spot -> ' + y0);
  await tap(p, '[data-act="filters"]'); await tap(p, '#sheet [data-ff="time:30"]'); await back(p); s = await see(p); t = await found(); ok('fix', s.at === 'search' && clear(s) && /30 min/.test(t.on), 'the Filters sheet: Back closes it, keeps what was picked, and stays in Search -> ' + say(s) + ', ' + t.on); await back(p); ok('fix', (await see(p)).at === 'home', 'the next Back returns to Home'); });

  await part('a second Search', async () => { await store(p, [Object.assign({}, ALL[39], { tags: ['weeknight'] })]); await fresh(p); await tap(p, '.bigsearch .bs-main'); await p.fill('#q', 'potato'); await p.waitForTimeout(200); const a = await found(); id = await tapCard(p); await tap(p, '#view [data-tagq]', 600); const m = await found(); await back(p); await back(p); t = await found();
    ok('fix', a.q === 'potato' && m.q === 'weeknight' && JSON.stringify(t) === JSON.stringify(a), 'Search, a Yum, its tag (another Search), Back, Back: the first search again -> ' + JSON.stringify([m.q, t.q, t.n])); });
  // Discover: a filter, a place, an idea's preview
  await part('Discover', async () => { await fresh(p); await tap(p, '.tab[data-tab="discover"]', 1200); await tap(p, '[data-act="dtquality"]'); await tap(p, '#sheet [data-g="stars"][data-v="4.7"]'); await back(p); s = await see(p); const disc = () => p.evaluate(() => ({ n: document.querySelectorAll('#dtlist [data-dopen]').length, first: (document.querySelector('#dtlist [data-dopen]') || { textContent: '' }).textContent.slice(0, 30) })); const d0 = await disc();
  ok('fix', s.at === 'discover' && clear(s) && d0.n > 5, 'Discover\'s Quality sheet: Back closes it and keeps what was picked -> ' + say(s) + ', ' + d0.n + ' ideas'); if (s.out) for (let i = 0; i < 3; i++) ok('fix', false, 'left YumYum'); else {
    await scroll(p, 500); const dy = (await see(p)).y; await p.evaluate(() => { const e = Array.from(document.querySelectorAll('#dtlist [data-dopen]')).find(x => { const r = x.getBoundingClientRect(); return r.top > 90 && r.bottom < innerHeight - 100; }); e.dataset.tapme = '1'; }); await tap(p, '[data-tapme]', 700); s = await see(p); await back(p); t = await see(p); const d1 = await disc();
    ok('fix', !!s.sheet && t.at === 'discover' && clear(t) && Math.abs(t.y - dy) < 3 && JSON.stringify(d0) === JSON.stringify(d1), 'an idea\'s preview: Back closes it, the same ideas at the same spot -> ' + over(s) + ', then ' + say(t));
    id = 'y0'; await tap(p, '.tab[data-tab="yums"]'); await back(p); t = await see(p); const d2 = await disc(); ok('fix', t.at === 'discover' && Math.abs(t.y - dy) < 3 && JSON.stringify(d0) === JSON.stringify(d2), 'another place and Back: Discover as it was left -> ' + say(t) + ', ' + d2.n + ' ideas');
    await p.fill('#dtq', 'lasagna'); await p.press('#dtq', 'Enter'); await p.waitForTimeout(900); s = await see(p); await back(p); t = await see(p); ok('fix', s.at === 'discover:q:lasagna' && t.at === 'discover' && (await disc()).n === d0.n, 'a search in Discover and Back: its ideas again -> ' + say(s) + ', then ' + say(t)); } });

  // ---------- 5. the places in the bar ----------
  await part('the places in the bar', async () => { await fresh(p); await scroll(p, 200); await tap(p, '.tab[data-tab="yums"]'); await scroll(p, 500); for (const x of ['discover', 'list', 'cook']) await tap(p, '.tab[data-tab="' + x + '"]'); const trail = []; for (let i = 0; i < 5; i++) { await back(p); trail.push(await see(p)); }
  ok('fix', trail.map(x => x.at).join() === 'list,discover,yums,home,out', 'Home, Yums, Discover, List, Cook: Back goes through them in order, then leaves -> ' + trail.map(x => x.at).join()); ok('fix', trail[2] && trail[2].at === 'yums' && Math.abs(trail[2].y - 500) < 3 && Math.abs((trail[3] || {}).y - 200) < 3, 'each at the spot it was left -> ' + trail.map(x => x.y).join()); });
  await part('two places', async () => { await fresh(p); for (const x of ['yums', 'list', 'yums', 'list', 'yums']) await tap(p, '.tab[data-tab="' + x + '"]', 250); const tr2 = []; for (let i = 0; i < 3; i++) { await back(p); tr2.push((await see(p)).at); } ok('fix', tr2.join() === 'list,home,out', 'going back and forth between two places doesn\'t pile up -> ' + tr2.join()); });
  await part('Home', async () => { await fresh(p); await tap(p, '.tab[data-tab="yums"]'); await tap(p, '.tab[data-tab="list"]'); await tap(p, '.tab[data-tab="home"]', 900); await back(p); s = await see(p); ok('stays', s.out, 'Home from the bar is the last stop: Back leaves -> ' + say(s)); });
  // a deep trail: a category, a Yum in it, cooking
  await part('a deep trail', async () => { await fresh(p); await tap(p, '.tab[data-tab="yums"]'); await tap(p, '#view [data-col="_fav"]'); await scroll(p, 260); const cy = (await see(p)).y; id = await tapCard(p); await tap(p, '.cta-bar [data-act="cookstart"]', 600); const deep = [await see(p)]; for (let i = 0; i < 5; i++) { await back(p); deep.push(await see(p)); }
  ok('fix', deep.map(x => x.at).join() === ['cookmode:' + id, 'recipe:' + id, 'col:_fav', 'yums', 'home', 'out'].join(), 'Yums, Favorites, a Yum, cooking: Back one at a time -> ' + deep.map(x => x.at).join()); ok('stays', Math.abs(deep[2].y - cy) < 3, 'Favorites at the same spot -> ' + cy + ', ' + deep[2].y); });

  // ---------- 6. cooking mode ----------
  const cookTo = async n => { for (let i = 0; i < 40; i++) { if (await p.$('#cmnote')) return; const x = await p.$('.cm-foot [data-act="cooknext"]'); if (!x) return; await x.click(); await p.waitForTimeout(60); } };
  await part('cooking', async () => { await onYum(); await tap(p, '.cta-bar [data-act="cookstart"]', 500); await cookTo(); await p.fill('#cmnote', 'less salt next time'); await back(p); s = await see(p); ok('stays', s.at === 'recipe:' + id, 'Finished cooking, Back: the Yum -> ' + say(s)); await tap(p, '.cta-bar [data-act="cookstart"], .cta-bar [data-act="cookresume"]', 600); await cookTo();
  ok('now', OLD || await p.evaluate(() => (document.querySelector('#cmnote') || {}).value) === 'less salt next time', 'the note that was typed is there at the end of the next round'); });
  await part('Continue cooking', async () => { await fresh(p); await scroll(p, 180); const hy = (await see(p)).y; const cont = await p.$('[data-act="cookresume"]'); if (cont) { await cont.scrollIntoViewIfNeeded(); const y1 = (await see(p)).y; await cont.click(); await p.waitForTimeout(600); await tap(p, '[data-act="cookleave"]', 700); s = await see(p); await back(p); t = await see(p); ok('fix', /^recipe/.test(s.at) && t.at === 'home' && Math.abs(t.y - y1) < 3, 'Continue cooking from Home, closed with its X, then Back: Home at the same spot -> ' + y1 + ', ' + say(t)); } else ok('now', false, 'Continue cooking isn\'t on Home'); });

  // ---------- 7. a form with something typed in it ----------
  await part('a typed form', async () => { await fresh(p); await tap(p, '.hbtn[data-act="add"]', 600); await p.fill('#f-title', 'Grandma Style Beans'); await p.fill('#f-ing', '2 cups beans\n1 onion'); await p.fill('#f-tag', 'beans'); await p.evaluate(() => { document.querySelector('#sheet .sh-body').scrollTop = 200; }); await back(p); s = await see(p);
  ok('fix', s.at === 'home' && clear(s), 'Save a recipe with something typed: Back closes the form, not YumYum -> ' + say(s)); if (!s.out) {
    const un = await p.$('#toast.show #toast-act'); ok('fix', !!un && /Closed without saving/.test(await p.textContent('#toast')), 'and says so, with Undo'); if (un) { await un.click(); await p.waitForTimeout(500); }
    const f = () => p.evaluate(() => { const v = x => (document.querySelector(x) || {}).value; return { t: v('#f-title'), i: v('#f-ing'), tags: (document.querySelector('#f-tags') || { textContent: '' }).textContent, y: (document.querySelector('#sheet .sh-body') || {}).scrollTop }; });
    const g = await f(); ok('fix', g.t === 'Grandma Style Beans' && g.i === '2 cups beans\n1 onion' && /beans/.test(g.tags) && Math.abs(g.y - 200) < 3, 'Undo: everything typed is there, in the same spot -> ' + JSON.stringify(g));
    await tap(p, '#sheet .sh-foot [type="submit"]', 900).catch(() => {}); s = await see(p); ok('fix', /^recipe:/.test(s.at) && await p.evaluate(() => window.__t.cur() && window.__t.Store.recipes.get(window.__t.cur().id).tags.join() === 'beans'), 'and it still saves -> ' + say(s)); await back(p); ok('fix', (await see(p)).at === 'home', 'Back from the new Yum: Home');
  } else for (let i = 0; i < 4; i++) ok('fix', false, 'left YumYum with the form open'); });
  await part('not undone', async () => { await fresh(p); await tap(p, '.hbtn[data-act="add"]', 600); await p.fill('#f-title', 'Not Keeping This'); await back(p); await p.waitForTimeout(5600); ok('now', OLD || await p.evaluate(() => !localStorage.getItem('yyt-draft-v1') && !document.querySelector('#toast.show')), 'not undone: a few seconds later it\'s gone, like the X');
  await fresh(p); s = await see(p); ok('now', s.out || clear(s), 'and it doesn\'t come back when YumYum is opened again -> ' + say(s)); });
  await part("the form's X", async () => { await fresh(p); await tap(p, '.hbtn[data-act="add"]', 600); await p.fill('#f-title', 'Closed With X'); await tap(p, '#sheet .sh-head [data-act="closesheet"]', 900); s = await see(p); ok('stays', s.at === 'home' && clear(s) && !await p.$('#toast.show'), 'the form\'s X works as before'); await back(p); ok('stays', (await see(p)).out, 'and the next Back leaves from Home'); });
  // a recipe that looks like one you have
  await part('looks like one you have', async () => { await fresh(p); await tap(p, '.hbtn[data-act="add"]', 600); const like = ALL[0]; await p.fill('#f-title', like.title); await p.fill('#f-ing', like.ingredients.join('\n')); await p.fill('#f-steps', like.steps.join('\n')); await tap(p, '#sheet .sh-foot [type="submit"]', 500); s = await see(p); await p.click('#modal [data-dup="compare"]'); await p.waitForTimeout(200); await back(p); t = await see(p);
  ok('now', OLD || (s.modal && t.modal && !await p.$('#modal .cmpdlg')), '“Looks like one you have”, Compare: Back returns to the question'); if (!OLD) { await back(p); t = await see(p); ok('now', !t.modal && /Save a recipe/.test(t.sheet) && await p.inputValue('#f-title') === like.title, 'Back again: the form, as typed -> ' + say(t)); } });

  // ---------- 8. things YumYum opens by itself (Chrome would skip their steps, so they don't add any) ----------
  if (!OLD) {
    await p.ctx.close(); p = await dev(390, 844); // a new phone: the browser keeps 50 steps at most, and the count has to mean something here
    const nav = () => p.evaluate(() => ({ h: window.__t.nav.navH(), d: window.__t.nav.navDepth(), cw: !!window.__t.nav.NAV.cw, n: history.length })); const quiet = () => p.keyboard.press('Escape').then(() => p.waitForTimeout(350)); // Escape is what CloseWatcher hears here, Back on Android
    await fresh(p); let n0 = await nav(); await p.evaluate(() => window.__t.go({ name: 'recipe', id: 'y3' })); await p.waitForTimeout(300); let n = await nav(); ok('now', n.n === n0.n && n.d === 1 && n.cw, 'a Yum YumYum opened by itself adds no step Chrome would skip; it listens for Back instead -> ' + JSON.stringify(n)); await quiet(); s = await see(p); ok('now', s.at === 'home', 'and Back returns to Home -> ' + say(s)); n = await nav(); ok('now', n.d === 0 && !n.cw, 'then it stops listening, so the next Back leaves');
    await p.evaluate(() => window.__t.go({ name: 'recipe', id: 'y3' })); await p.waitForTimeout(200); await p.mouse.click(200, 500); await p.waitForTimeout(300); n = await nav(); ok('now', n.h === n.d && n.h >= 1 && !n.cw, 'after the first tap it\'s an ordinary step -> ' + JSON.stringify(n));
    await fresh(p, '?go=timers'); s = await see(p); await quiet(); t = await see(p); ok('now', s.timers && t.at === 'home' && clear(t), 'the Timers shortcut: Back closes them'); await fresh(p, '?go=list'); n = await nav(); ok('now', n.d === 0 && (await see(p)).at === 'list', 'the Grocery list shortcut is a first screen: Back leaves, as before');
    // an alarm that goes off on a Yum
    await onYum(); await p.evaluate(() => { const t = window.__t.ui.tmStart(1000, 'Rice'); }); await p.waitForTimeout(1700); s = await see(p); await back(p); t = await see(p); ok('now', s.alarm && !t.alarm && t.at === 'recipe:' + id, 'a timer going off: Back stops it and stays on the Yum -> ' + say(t)); await back(p); ok('now', (await see(p)).at === 'home', 'the next Back returns to Home');
    // Back, then the page opens something: still one press each
    await onYum(); await tap(p, '#view [data-act="more"]'); await back(p); await p.evaluate(() => window.__t.ui.tmStart(1000, 'Beans')); await p.waitForTimeout(1700); n = await nav(); ok('now', n.cw && n.h === 1 && n.d === 2, 'an alarm right after a Back press adds no step either -> ' + JSON.stringify(n)); await quiet(); await back(p); ok('now', (await see(p)).at === 'home', 'Back, Back: the alarm, then Home');
  }

  // ---------- 9. a reload in the middle (Android closing YumYum in the background), and Forward ----------
  await part('a reload', async () => { await fresh(p); await tap(p, '.tab[data-tab="yums"]'); id = await tapCard(p); await tap(p, '#view [data-act="more"]'); await p.reload(); await p.waitForTimeout(1500); s = await see(p); await back(p); t = await see(p); ok('fix', s.at === 'home' && t.out, 'YumYum starts again on Home: no empty Back presses are left over -> ' + say(s) + ', then ' + say(t)); });
  await part('opened again over its old steps', async () => { await fresh(p); await tap(p, '.tab[data-tab="yums"]'); await tapCard(p); await p.goto(ROOT); await p.waitForTimeout(1800); const n = await p.evaluate(() => navigation.currentEntry.index); await back(p); s = await see(p); ok('fix', s.out, 'opened again over the steps of a run Android ended: one Back leaves -> step ' + n + ', ' + say(s)); });
  await part('Forward', async () => { await onYum(); await back(p); await p.goForward().catch(() => {}); await p.waitForTimeout(900); s = await see(p); ok('stays', s.at === 'home' && clear(s), 'Forward (a computer\'s browser) opens nothing by itself -> ' + say(s)); await back(p); ok('fix', (await see(p)).out, 'and Back leaves'); }); await p.ctx.close();

  // ---------- 10. a tablet: from a Yum to another place in the side menu and back ----------
  await part('a tablet', async () => { p = await dev(753, 1205); await onYum(); await fold(p, '[data-sv="2"]'); await tap(p, '[data-sv="2"]', 400); await p.evaluate(() => { const L = document.querySelector('[data-sy]'); L.scrollTop = 200; window.scrollTo(0, 700); }); await p.waitForTimeout(250);
  const spot = () => p.evaluate(() => { const L = document.querySelector('[data-sy]'); return L ? { y: Math.round(scrollY), l: Math.round(L.scrollTop), first: document.querySelector('#sec-ing .ing li').textContent.trim().slice(0, 5) } : null; }); s = await spot(); await tap(p, '.tab[data-tab="list"]'); await back(p); t = await see(p); const u = await spot();
  ok('fix', t.at === 'recipe:' + id && !!u && Math.abs(u.y - s.y) < 4 && Math.abs(u.l - s.l) < 4, 'tablet, a Yum, then List in the side menu: Back returns to the Yum, both columns where they were -> ' + JSON.stringify([s, u])); ok('fix', !!u && /^4/.test(u.first) && u.first === s.first, 'still at 2× -> ' + (u && u.first)); await back(p); ok('fix', (await see(p)).at === 'home', 'the next Back: Home'); }); await p.ctx.close();

  await b.close(); env.close();
  ok('stays', !errs.length, 'no page errors' + (errs.length ? ' -> ' + errs.slice(0, 3).join(' | ') : ''));
  if (again.length) console.log('taps repeated: ' + again.join(' | '));
  console.log('[fix] ' + tally.fix.join(' passed, ') + ' failed · [stays] ' + tally.stays.join(' passed, ') + ' failed · [now] ' + tally.now.join(' passed, ') + ' failed'); console.log(fails ? fails + ' FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
