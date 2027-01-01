// The phone's Back button in the installed app (Dave, Jan 1, 2027): real taps and real Back presses on Android, one press at a time.
//     node ci-verify/back/check.cjs <folder of a build> <results folder> <name> <pass|fail>
// Each check opens YumYum cold from its icon on the home screen, gets somewhere with real taps, then presses Back and says
// what has to be on the screen after every press ("left" = the phone's home screen). [fix] checks have to fail on 3.1.0.4,
// the build before the change; [stays] have to pass on both. Made-up recipes, no internet on the emulator.
'use strict';
const fs = require('node:fs'), path = require('node:path'); const A = require('./android.cjs'); const { PKG, sleep, sh, shq, adb, ui, tapXY, top, shot } = A;
const root = path.resolve(process.argv[2]), out = path.resolve(process.argv[3]), NAME = process.argv[4], EXPECT = process.argv[5] || 'pass'; fs.mkdirSync(out, { recursive: true });
const log = (...a) => { const s = a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); console.log(s); fs.appendFileSync(path.join(out, 'back.log'), s + '\n'); };
const R = []; let ENV = {};
const finish = code => { const n = (k, v) => R.filter(r => r.kind === k && r.ok === v).length, sum = { name: NAME, expect: EXPECT, env: ENV, fix: [n('fix', true), n('fix', false)], stays: [n('stays', true), n('stays', false)], checks: R };
  // the old build: every [fix] has to fail (else the check proves nothing) and every [stays] has to pass
  sum.ok = R.length > 15 && !sum.stays[1] && (EXPECT === 'pass' ? !sum.fix[1] && sum.fix[0] > 0 : !sum.fix[0] && sum.fix[1] > 0);
  fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(sum, null, 1)); log('\n[fix] ' + sum.fix.join(' passed, ') + ' failed · [stays] ' + sum.stays.join(' passed, ') + ' failed -> ' + (sum.ok ? 'as it should be' : 'NOT as it should be')); process.exit(code || 0); };
(async () => {
  const srv = await A.serve(root); adb('reverse', 'tcp:' + A.PORT, 'tcp:' + A.PORT);
  ENV = { android: sh('getprop ro.build.version.release'), browser: PKG + ' ' + shq('dumpsys package ' + PKG + ' | grep -m1 versionName').replace(/.*=/, '') }; log(NAME, ENV);
  sh('pm clear ' + PKG); try { sh('pm grant ' + PKG + ' android.permission.POST_NOTIFICATIONS'); } catch (e) {} shq('settings put secure show_ime_with_hard_keyboard 1');
  sh('am set-debug-app --persistent ' + PKG); sh('echo "chrome --disable-fre --no-default-browser-check --no-first-run" > /data/local/tmp/chrome-command-line; chmod 644 /data/local/tmp/chrome-command-line');
  sh('am start -a android.intent.action.VIEW -d ' + A.URL0 + ' ' + PKG); let p = null; for (let i = 0; i < 4 && !p; i++) { try { p = await A.page(40000); } catch (e) { log('opening again:', e.message.slice(0, 160)); shot(path.join(out, 'start-' + i + '.png')); sh('am start -a android.intent.action.VIEW -d ' + A.URL0 + ' ' + PKG); } } if (!p) { fs.writeFileSync(path.join(out, 'logcat.txt'), shq('logcat -d -v brief | grep -iE "chromium|DEBUG|libc |crash|signal|zygote" | tail -150')); throw new Error('YumYum never opened in the browser'); } await sleep(4000);
  // made-up recipes: enough to scroll, and with steps to cook from
  await p.ev(() => { __t.list().filter(r => r.sample).forEach(r => __t.delRecipe(r.id)); for (let i = 0; i < 24; i++) __t.putRecipe({ id: 'y' + i, title: ['Chicken', 'Beef', 'Pork', 'Bean'][i % 4] + ' ' + ['Tacos', 'Soup', 'Bake'][i % 3] + ' ' + (i + 1), url: '', platform: 'none', source: '', meal: ['Dinner'], tags: [], collections: [], ingredients: ['2 lb chicken', '1 cup rice', '1 onion, chopped', '1 tsp salt'], steps: ['Cook the chicken for 20 minutes.', 'Add the rice and the onion.', 'Salt it and serve.'], srcNotes: [], equipment: [], notes: 'Crisp it.', rating: 0, fav: i % 2 === 0, madeCount: 0, servings: '4', time: i % 2 ? 25 : 70, createdAt: new Date(2026, 10, 1, 0, 0, i).toISOString() }); });
  await sleep(3000);
  // ---------- installed the way a person does: YumYum's own Install button, Chrome's question, the phone's question ----------
  const find = (us, re) => us.find(u => re.test(u.text) || re.test(u.desc)); let us, done = false;
  for (let k = 0; k < 2 && !done; k++) {
    us = ui(); const m = find(us, /^(Customize and control|More options)/i) || us.find(u => /menu_button$/.test(u.id)); if (m) tapXY(m.x, m.y); await sleep(2000);
    for (let i = 0; i < 9; i++) {
      us = ui(); const cancel = us.find(u => /^Cancel$/.test(u.text)), dlg = cancel && us.filter(u => /^(Install|Add|Create)$/.test(u.text) && Math.abs(u.y - cancel.y) < 60)[0], pin = find(us, /^(Add to home screen|Add automatically)$/i);
      const b = dlg || (pin && !/chrom/.test(pin.pkg) && pin) || (i < 3 && find(us, /^Install$/)) || (i < 2 && find(us, /^Add to Home screen/i)) || (i < 4 && find(us, /^(Install app|Create shortcut)$/i));
      if (pin && !/chrom/.test(pin.pkg)) done = true; if (!b) { if (done) break; await sleep(4000); continue; } log('install: tapped', b.text || b.desc); if (PKG !== 'com.android.chrome') shot(path.join(out, 'install-' + k + i + '.png')); tapXY(b.x, b.y); await sleep(dlg ? 15000 : 4000); if (done) break;
    }
  }
  const icon = async () => { sh('input keyevent 3'); await sleep(1200); for (let i = 0; i < 3; i++) { const ic = find(ui(), /^YumYum$/); if (ic) return ic; sh('input swipe 900 1100 150 1100 200'); await sleep(1200); } return null; };
  const ic0 = await icon(); shot(path.join(out, 'home-screen.png')); const TAB = !ic0 && PKG !== 'com.android.chrome'; if (TAB) log('not installed here (this Chromium\'s own menus are different): the same checks in an ordinary browser tab');
  if (!ic0 && !TAB) { log('YumYum isn\'t on the home screen'); R.push({ kind: 'stays', ok: false, name: 'installed on the home screen' }); return finish(1); }
  const open = async () => { shq('am force-stop ' + PKG); await sleep(800); if (TAB) { sh('input keyevent 3'); await sleep(800); sh('am start -a android.intent.action.VIEW -d ' + A.URL0 + ' ' + PKG); } else { const ic = await icon(); tapXY(ic.x, ic.y); } const q = await A.page(60000); await sleep(1800); await q.ev(() => { const a = document.querySelector('#talarm:not([hidden]) .ta-stop'), f = document.querySelector('#sheet.open [data-act="closesheet"]'); if (a) a.click(); if (f) f.click(); }); await sleep(900); return q; };
  ENV.how = TAB ? 'a browser tab' : 'installed, from its icon';
  p = await open(); const sa = await p.ev(() => matchMedia('(display-mode: standalone)').matches); if (!TAB) { R.push({ kind: 'stays', ok: sa, name: 'opens from the home screen as an app, with no browser bar' }); log((sa ? 'PASS' : 'FAIL') + ' [stays] opens from the home screen as an app', top()); }
  // where the page sits on the screen: one real tap on a sheet of glass
  await p.ev(() => { const d = document.createElement('div'); d.id = 'glass'; d.style.cssText = 'position:fixed;inset:0;z-index:2147483647'; d.addEventListener('pointerdown', e => { window.__g = [e.clientX, e.clientY]; }); d.addEventListener('click', e => e.stopPropagation()); document.body.appendChild(d); }); tapXY(500, 1200); await sleep(700);
  const g = await p.ev(() => { document.querySelector('#glass').remove(); return window.__g.concat(devicePixelRatio); }), C = { k: g[2], dx: 500 - g[0] * g[2], dy: 1200 - g[1] * g[2] }; log('the page on the screen', C);
  // ---------- what a person does ----------
  const at = async (fn, arg) => { const r = await p.ev(fn, arg); if (!r) throw new Error('nothing to tap: ' + arg); return r; };
  const tap = async (sel, ms) => { const r = await at(s => { const e = [...document.querySelectorAll(s)].find(x => x.getClientRects().length); if (!e) return null; const b0 = e.getBoundingClientRect(); if (b0.top < 60 || b0.bottom > innerHeight - 60) { if (!e.closest('.tabbar,.cta-bar,.sh-foot,.cm-foot,.sh-head,header,#modal')) e.scrollIntoView({ block: 'center' }); } let b = e.getBoundingClientRect(); if (b.right > innerWidth - 8 || b.left < 8) { e.scrollIntoView({ block: 'nearest', inline: 'center' }); b = e.getBoundingClientRect(); } return [b.left + b.width / 2, b.top + b.height / 2]; }, sel); await sleep(300); tapXY(r[0] * C.k + C.dx, r[1] * C.k + C.dy); await sleep(ms || 1100); };
  const card = async () => { // a Yum's card in view, tapped where it is
    const spot = () => p.ev(() => { for (const e of document.querySelectorAll('#view [data-open]')) { const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height * .6; if (x < 20 || x > innerWidth - 20 || y < 90 || y > innerHeight - 110) continue; const h = document.elementFromPoint(x, y); if (h && e.contains(h) && !h.closest('[data-fav],[data-rate]')) return [x, y]; } return null; });
    let r = await spot(); if (!r) { await p.ev(() => document.querySelector('#view [data-open]').scrollIntoView({ block: 'center' })); await sleep(400); r = await spot(); } tapXY(r[0] * C.k + C.dx, r[1] * C.k + C.dy); await sleep(1100); };
  const scroll = y => p.ev(v => window.scrollTo(0, v), y).then(() => sleep(400)), type = t => { sh('input text "' + t.replace(/ /g, '%s') + '"'); return sleep(900); };
  const keyboard = () => /mInputShown=true/.test(shq('dumpsys input_method | grep -m1 mInputShown='));
  const see = async () => { const t = top(); if (!t.includes(PKG)) return { at: 'left' };
    return p.ev(() => { const on = s => { const e = document.querySelector(s); return !!e && !e.hidden && e.getBoundingClientRect().height > 0; }, c = __t.cur(), sh = document.querySelector('#sheet'), o = []; if (sh.classList.contains('open')) o.push(sh.querySelector('.sheet').getAttribute('aria-label') || 'sheet'); if (on('#tpanel')) o.push('timers'); if (on('#modal')) o.push('question'); if (on('#talarm')) o.push('alarm');
      const q = document.querySelector('#q'), ti = document.querySelector('#f-title'), to = document.querySelector('#toast.show'); return { at: [c.name].concat(o).join(' + '), y: Math.round(scrollY), q: q ? q.value + '|' + [...document.querySelectorAll('#schips .on')].map(e => e.textContent.trim()).join() : undefined, form: ti ? ti.value : undefined, toast: to ? to.textContent : undefined, nav: __t.nav(), hist: history.length }; }).catch(async e => { await sleep(1500); if (!top().includes(PKG)) return { at: 'left' }; return { at: 'no answer', why: e.message.slice(0, 120), page: await p.ev(() => [location.href, document.readyState, document.title, history.length, JSON.stringify(history.state)].join(' ')).catch(x => 'none: ' + x.message.slice(0, 80)) }; }); };
  let GESTURE = false; const back = async () => { if (GESTURE) sh('input swipe 2 1300 620 1300 180'); else sh('input keyevent 4'); await sleep(1300); };
  // name, how to get there, what's on the screen after each Back press; more = a last look at each state
  const T = async (kind, name, go, want, more) => {
    if (TAB && /in the background/.test(name)) return; if (process.env.BACK_ONLY && !new RegExp(process.env.BACK_ONLY).test(name)) return; const r = { kind, name, want, got: [] }; let before = null; const file = n => path.join(out, n + '-' + name.replace(/[^A-Za-z0-9]+/g, '-').slice(0, 60) + '.png');
    try { try { p.close(); } catch (e) {} p = await open(); await go(); before = await see(); r.before = before; if (EXPECT === 'pass') shot(file('before'));
      for (const w of want) { await back(); const s = await see(); r.got.push(s); if (s.at !== w) break; } r.ok = r.got.length === want.length && r.got.every((s, i) => s.at === want[i]); if (r.ok && more) { const m = await more(r.got, before); if (m) { r.ok = false; r.why = m; } } }
    catch (e) { r.ok = false; r.why = e.message.slice(0, 200); }
    if (!r.ok) shot(file('failed')); R.push(r); log((r.ok ? 'PASS' : 'FAIL') + ' [' + kind + '] ' + name + ': ' + (before ? before.at : '?') + ' -> ' + r.got.map(s => s.at).join(' -> ') + (r.ok ? '' : '   (wanted ' + want.join(' -> ') + (r.why ? '; ' + r.why : '') + ')')); if (!r.ok) log('      ', r.before, r.got); };
  await p.ev(() => { __t.tmStart(1000, 'Rice'); }); await sleep(2500); { const al = ui().find(u => /^Allow$/.test(u.text)); log('notifications:', al ? 'Allow' : 'not asked'); if (al) { tapXY(al.x, al.y); await sleep(1000); } await p.ev(() => { const a = document.querySelector('#talarm .ta-stop'); if (a) a.click(); }); }

  await T('stays', 'a Yum opened from Home', async () => { await card(); }, ['home', 'left']);
  await T('stays', 'a Yum opened from the Yums page, scrolled down', async () => { await tap('.tab[data-tab="yums"]'); await scroll(600); await card(); }, ['yums'], g => Math.abs(g[0].y - 600) < 4 ? '' : 'the Yums page is at ' + g[0].y + ', not 600');
  await T('fix', 'the same, all the way out', async () => { await tap('.tab[data-tab="yums"]'); await card(); }, ['yums', 'home', 'left']);
  await T('stays', 'the Back button on the screen, then the phone\'s', async () => { await card(); await tap('#view [data-act="back"]'); await card(); }, ['home', 'left']);
  await T('fix', 'the menu on a Yum', async () => { await card(); await tap('#view [data-act="more"]'); }, ['recipe', 'home', 'left']);
  await T('fix', 'Print, opened from the menu', async () => { await card(); await tap('#view [data-act="more"]'); await tap('#sheet [data-act="print"]', 1600); }, ['recipe', 'home', 'left']);
  await T('fix', 'Delete this recipe?', async () => { await card(); await tap('#view [data-act="more"]'); await tap('#sheet [data-act="delete"]', 1400); }, ['recipe', 'home']);
  await T('stays', 'the timers on a Yum', async () => { await card(); await tap('.hbtn[data-act="timers"]'); }, ['recipe', 'home', 'left']);
  await T('stays', 'menus closed with their own buttons leave no empty press', async () => { await card(); for (let i = 0; i < 2; i++) { await tap('#view [data-act="more"]'); await tap('#sheet .sh-foot [data-act="closesheet"]'); } await tap('.hbtn[data-act="timers"]'); await tap('[data-act="tclose"]', 1500); }, ['home', 'left']);
  let typed = null;
  await T('stays', 'Search: words, a filter and the spot are kept', async () => { await tap('.bigsearch .bs-main', 1500); await type('c'); await back(); typed = keyboard(); await tap('#schips [data-f="status:fav"]'); await scroll(300); await p.ev(() => { window.__q = 1; }); await card(); }, ['search', 'home'], g => typed ? 'Back didn\'t close the keyboard first' : g[0].q.startsWith('c|') && /Favorites/.test(g[0].q) && Math.abs(g[0].y - 300) < 4 ? '' : 'Search came back as ' + g[0].q + ' at ' + g[0].y);
  await T('fix', 'the Filters sheet in Search', async () => { await tap('.bigsearch .bs-main', 1500); await back(); await tap('[data-act="filters"]'); await tap('#sheet [data-ff="time:30"]'); }, ['search', 'home', 'left'], g => /30 min/.test(g[0].q) ? '' : 'the filter is gone: ' + g[0].q);
  await T('fix', 'Save a recipe, empty: the keyboard it opens, then the form', async () => { await tap('.hbtn[data-act="add"]', 3500); if (!keyboard()) throw new Error('the keyboard never came up'); }, ['home + Save a recipe', 'home', 'left']);
  const KB = [];
  await T('fix', 'Save a recipe, typing: the keyboard, then the form', async () => { await tap('.hbtn[data-act="add"]', 3500); await back(); await tap('#f-title', 2500); await type('Grandma Beans'); KB[0] = keyboard(); }, ['home + Save a recipe', 'home'], async g => { KB[1] = g[0].form; if (!KB[0]) return 'the keyboard never came up'; if (g[0].form !== 'Grandma Beans') return 'the form lost what was typed: ' + g[0].form; if (!/Closed without saving/.test(g[1].toast || '')) return 'no Undo'; shot(path.join(out, 'undo.png')); await tap('#toast-act', 1400); const s = await see(); return s.at === 'home + Save a recipe' && s.form === 'Grandma Beans' ? '' : 'Undo: ' + JSON.stringify(s); });
  await T('fix', 'the places in the bar, one by one', async () => { for (const t of ['yums', 'discover', 'list']) await tap('.tab[data-tab="' + t + '"]', 1400); }, ['discover', 'yums', 'home', 'left']);
  await T('fix', 'an idea\'s preview in Discover', async () => { await tap('.tab[data-tab="discover"]', 3000); await tap('#dtlist [data-dopen]', 1500); }, ['discover', 'home', 'left']);
  await T('fix', 'Yums, Favorites, a Yum, cooking', async () => { await tap('.tab[data-tab="yums"]'); await tap('#view [data-col="_fav"]'); await card(); await tap('.cta-bar [data-act="cookstart"]', 1500); }, ['recipe', 'col', 'yums', 'home', 'left']);
  // what Chrome skips: a screen the page opens by itself, before any tap or right after a Back press
  await T('fix', 'a Yum that opens by itself', async () => { await p.ev(() => __t.go({ name: 'recipe', id: 'y3' })); await sleep(700); }, ['home', 'left']);
  await T('fix', 'a Yum that opens by itself, with its menu opened by itself too', async () => { await p.ev(() => { __t.go({ name: 'recipe', id: 'y3' }); document.querySelector('#view [data-act="more"]').click(); }); await sleep(700); }, ['recipe', 'home', 'left']);
  await T('fix', 'a timer that goes off on a Yum right after a Back press', async () => { await card(); await tap('.hbtn[data-act="timers"]'); await back(); await p.ev(() => { __t.tmStart(1000, 'Rice'); }); await sleep(2200); }, ['recipe', 'home', 'left']);
  await T('fix', 'Android closed YumYum in the background on a Yum', async () => { await tap('.tab[data-tab="yums"]'); await card(); sh('input keyevent 3'); await sleep(1500); p.close(); shq('am kill ' + PKG); await sleep(1500); const ic = await icon(); tapXY(ic.x, ic.y); p = await A.page(60000); await sleep(3500); const s = await see(); if (s.at !== 'home') throw new Error('opened again on ' + s.at); }, ['left']);
  await T('fix', 'a menu that opens by itself on a Yum right after a Back press', async () => { await card(); await tap('#view [data-act="more"]'); await back(); await p.ev(() => document.querySelector('#view [data-act="more"]').click()); await sleep(700); }, ['recipe', 'home', 'left']);
  // the same with Android's Back gesture (a swipe from the edge)
  shq('cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.gestural'); await sleep(4000); GESTURE = true;
  await T('fix', 'Back gesture: the menu on a Yum', async () => { await card(); await tap('#view [data-act="more"]'); }, ['recipe', 'home', 'left']);
  await T('fix', 'Back gesture: the places in the bar', async () => { await tap('.tab[data-tab="yums"]'); await tap('.tab[data-tab="list"]'); }, ['yums', 'home', 'left']);
  srv.close(); finish(0);
})().catch(e => { log('FATAL', e.stack); shot(path.join(out, 'fatal.png')); R.push({ kind: 'stays', ok: false, name: 'ran to the end', why: e.message }); finish(1); });
