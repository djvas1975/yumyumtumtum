// First look: can the app be installed here, and what does the phone's Back button do on each screen? Writes lab.log and pictures.
'use strict';
const fs = require('node:fs'), path = require('node:path'); const A = require('./android.cjs'); const { sleep, sh, shq, adb, ui, tapXY, top, shot } = A;
const root = path.resolve(process.argv[2]), out = path.resolve(process.argv[3]); fs.mkdirSync(out, { recursive: true });
const log = (...a) => { const s = a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); console.log(s); fs.appendFileSync(path.join(out, 'lab.log'), s + '\n'); };
(async () => {
  const srv = await A.serve(root); adb('reverse', 'tcp:' + A.PORT, 'tcp:' + A.PORT);
  log('Android', sh('getprop ro.build.version.release'), 'Chrome', shq('dumpsys package com.android.chrome | grep -m1 versionName'), 'Play Store', shq('pm list packages com.android.vending') || 'none');
  sh('pm clear com.android.chrome'); try { sh('pm grant com.android.chrome android.permission.POST_NOTIFICATIONS'); } catch (e) {}
  sh('am set-debug-app --persistent com.android.chrome'); sh('echo "chrome --disable-fre --no-default-browser-check --no-first-run" > /data/local/tmp/chrome-command-line; chmod 644 /data/local/tmp/chrome-command-line');
  sh('am start -a android.intent.action.VIEW -d ' + A.URL0 + ' com.android.chrome'); let p = await A.page(60000); await sleep(3000);
  log('page', p.url, await p.ev(async () => ({ sw: !!(await navigator.serviceWorker.getRegistration()), man: !!document.querySelector('link[rel=manifest]'), prev: !!window.YYT_PREVIEW, w: innerWidth, h: innerHeight, dpr: devicePixelRatio, sa: matchMedia('(display-mode: standalone)').matches })));
  shot(path.join(out, '0-tab.png')); await sleep(4000);
  // Chrome's menu > Add to Home screen / Install app, then whatever it asks
  const find = (us, re) => us.find(u => re.test(u.text) || re.test(u.desc));
  let us = ui(), m = find(us, /^(Customize and control Google Chrome|More options)/i) || us.find(u => /menu_button$/.test(u.id)); log('menu button', m || us.map(u => u.text || u.desc).filter(Boolean)); if (m) tapXY(m.x, m.y); await sleep(1800); shot(path.join(out, '1-menu.png'));
  for (let i = 0; i < 10; i++) {
    us = ui(); log('screen', i, [...new Set(us.map(u => u.text || u.desc).filter(Boolean))].slice(0, 40)); shot(path.join(out, '2-step-' + i + '.png'));
    const cancel = us.find(u => /^Cancel$/.test(u.text)), dlg = cancel && us.filter(u => /^(Install|Add|Create)$/.test(u.text) && Math.abs(u.y - cancel.y) < 60)[0], pin = find(us, /^(Add to home screen|Add automatically)$/i);
    const b = dlg || (pin && !/chrome/.test(pin.pkg) && pin) || (i < 3 && find(us, /^Install$/)) || (i < 2 && find(us, /^Add to Home screen/i));
    if (dlg) log('dialog', us.filter(u => /chrome/.test(u.pkg) && u.id).map(u => u.id.split('/')[1] + '=' + u.text).slice(-14));
    if (!b) { await sleep(5000); if (i > 7) break; continue; } log('tap', b.text || b.desc, b.pkg, b.id); tapXY(b.x, b.y); await sleep(dlg ? 20000 : 5000);
  }
  log('installed as', shq('dumpsys shortcut | grep -oE "webapp_(display_mode|url|scope)=[^,}]*"').replace(/\n/g, ' '));
  // the app's icon on the phone's home screen: on the first page, or the one after it
  const icon = async () => { sh('input keyevent 3'); await sleep(1500); for (let i = 0; i < 3; i++) { const ic = find(ui(), /^YumYum$/); if (ic) return ic; sh('input swipe 900 1100 150 1100 200'); await sleep(1500); } return null; };
  const ic0 = await icon(); shot(path.join(out, '3-home.png')); log('icon', ic0 || 'not on the home screen'); if (!ic0) { srv.close(); process.exit(0); }
  const open = async () => { sh('am force-stop com.android.chrome'); await sleep(1000); const ic = await icon(); tapXY(ic.x, ic.y); const q = await A.page(45000); await sleep(2500); return q; };
  p = await open(); log('opened', top(), await p.ev(() => ({ sa: matchMedia('(display-mode: standalone)').matches, w: innerWidth, h: innerHeight, oh: outerHeight, dpr: devicePixelRatio, url: location.href, hist: history.length }))); shot(path.join(out, '4-app.png'));
  // where the page sits on the screen: one real tap on a sheet of glass
  const cal = async () => { await p.ev(() => { const d = document.createElement('div'); d.id = 'glass'; d.style.cssText = 'position:fixed;inset:0;z-index:2147483647'; d.addEventListener('pointerdown', e => { window.__g = [e.clientX, e.clientY]; }); d.addEventListener('click', e => { e.stopPropagation(); }); document.body.appendChild(d); }); tapXY(500, 1200); await sleep(700); const g = await p.ev(() => { document.querySelector('#glass').remove(); return window.__g; }), k = await p.ev(() => devicePixelRatio); return { k, dy: 1200 - g[1] * k, dx: 500 - g[0] * k }; };
  const C = await cal(); log('calibrated', C);
  const tap = async sel => { const r = await p.ev(s => { const e = [...document.querySelectorAll(s)].find(x => x.getClientRects().length); if (!e) return null; e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }, sel); if (!r) throw new Error('nothing to tap: ' + sel); await sleep(350); tapXY(r[0] * C.k + C.dx, r[1] * C.k + C.dy); await sleep(1100); };
  const state = async () => { const t = top(); if (!/chrome/i.test(t)) return { left: t }; return p.ev(() => ({ stack: __t.stack().join(' > '), sheet: !document.querySelector('#sheet').hidden && document.querySelector('#sheet').classList.contains('open'), modal: !document.querySelector('#modal').hidden, hist: history.length, st: history.state, y: Math.round(scrollY) })).catch(e => ({ err: e.message.slice(0, 120), top: t })); };
  const back = async () => { sh('input keyevent 4'); await sleep(1300); };
  const T = async (name, fn) => { try { p.close(); p = await open(); log('\n== ' + name); await fn(); log('   before', await state()); shot(path.join(out, 'b-' + name.replace(/\W+/g, '-') + '.png')); for (let i = 1; i <= 3; i++) { await back(); const s = await state(); log('   Back ' + i, s); if (s.left) break; } } catch (e) { log('   ERROR', e.message); shot(path.join(out, 'e-' + name.replace(/\W+/g, '-') + '.png')); } };
  log('cards', await p.ev(() => [...document.querySelectorAll('[data-open]')].slice(0, 3).map(e => e.outerHTML.slice(0, 140))));
  const card = '#view [data-open]';
  await T('a Yum from Home', async () => { await tap(card); });
  await T('a Yum from the Yums tab', async () => { await tap('#tabs [data-tab="yums"]'); await tap(card); });
  await T('a Yum from Search', async () => { await p.ev(() => __t.go({ name: 'search' })); await sleep(500); await tap(card); });
  await T('the menu on a Yum', async () => { await tap(card); await tap('[data-act="more"]'); });
  await T('Save a recipe over Home', async () => { await tap('[data-act="add"]'); });
  await T('cooking mode', async () => { await tap(card); await tap('[data-act="cookstart"]'); });
  await T('a Yum, its Back arrow, then another', async () => { await tap(card); await tap('.rbar [data-act="back"]'); await tap(card); });
  await T('a Yum, system Back, then another', async () => { await tap(card); await back(); await tap(card); });
  await T('the Yums tab', async () => { await tap('#tabs [data-tab="yums"]'); });
  await T('a Yum with no tap first (opened by the page)', async () => { await p.ev(() => __t.go({ name: 'recipe', id: __t.list()[0].id })); await sleep(600); });
  log('requests', srv.reqs.length, [...new Set(srv.reqs)].slice(0, 30)); srv.close(); process.exit(0);
})().catch(e => { log('FATAL', e.stack); shot(path.join(out, 'fatal.png')); process.exit(0); });
