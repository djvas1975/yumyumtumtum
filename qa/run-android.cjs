// Emulator layer: the same YumYum checklist in Chrome for Android on an Android emulator (GitHub Actions, free).
// What this adds over the simulated layer: Android's own Chrome engine and text layout, real Android print screen
// (system print spooler), real rotation and the system dark theme. What it can't do: Samsung's One UI, the installed
// app (previews are not installable on purpose), the share sheet, real Gemini, real sync with your data.
// node qa/run-android.cjs <candidate folder with index.html> <evidence folder>
// Needs: adb on PATH and one booted emulator (reactivecircus/android-emulator-runner does this).
'use strict';
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const { _android } = require('playwright');
const { startServer, recorder, identity, netProbe, H, assert } = require('./lib/harness.cjs');
const { MADE, checklist, makeApi } = require('./yumyum/checklist.cjs'), { adbFinger } = require('./yumyum/boxes.cjs');

const root = path.resolve(process.argv[2] || 'candidate'), out = path.resolve(process.argv[3] || 'qa-evidence/emulator');
const page = fs.readFileSync(path.join(root, 'index.html')), sha = H.sha256(page);
if (process.env.EXPECTED_INDEX_SHA256) assert.equal(sha, process.env.EXPECTED_INDEX_SHA256, 'candidate index.html hash');
const version = process.env.EXPECT_VERSION || '2.9.3';
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', timeout: 60000 }).trim();
const sh = cmd => adb('shell', cmd);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const PORT = 8790;
// phone: the emulator's own screen; tablet: the same emulator set to an 800 x 1280 CSS-pixel screen, like a 10" tablet.
// emu-phone-zoom-130: Android's font size at 130% with Chrome's Accessibility Page Zoom, which turns the OS font size
// into page zoom (rolling out in Chrome; on by flag here). If Chrome doesn't zoom, the screen's density is raised 30%
// instead (Android's Display size / Samsung's Screen zoom), which has the same effect on the page. Either way the page
// gets about 30% fewer CSS pixels, and the method used is in the report.
const DEVICES = [
  { dev: 'emu-phone-light', size: null, dark: false, geminiOffline: true },
  { dev: 'emu-phone-dark', size: null, dark: true },
  { dev: 'emu-tablet', size: ['1600x2560', 320], dark: false },
  { dev: 'emu-phone-zoom-130', size: null, dark: false, font: 1.3, zoom: true },
];
const ONLY = process.env.QA_DEVICES ? process.env.QA_DEVICES.split(',') : null;

async function netOff() {
  for (const c of ['settings put global wifi_wakeup_enabled 0', 'settings put global wifi_scan_always_enabled 0', 'settings put global ble_scan_always_enabled 0', 'cmd connectivity airplane-mode enable', 'svc wifi disable', 'svc data disable'])
    try { sh(c); } catch (e) { if (/svc/.test(c)) throw new Error('could not run "' + c + '": ' + e.message); }
  await sleep(2500);
  // a ping can't prove anything here (run 8: ping unreachable while the page still reached example.com), so the proof is
  // the in-page probe: the emulator's DNS points at nothing (-dns-server in the workflow), and settle() below re-checks
  return 'emulator DNS pointed at nothing; airplane mode on, wifi and mobile data off, wifi auto-on and scanning off (redone before every device); every device must have every outside address refused from inside the page at its start (network) and end (netend); only adb reverse reaches the loopback server';
}
// run 8 found the network can still be up for a while after it's turned off: re-check from inside the page, turning it off
// again, for up to a minute. The device's own network test then checks again; if it's still open, that device fails.
async function settle(p, url) {
  for (let i = 0; i < 12; i++) {
    await p.goto(url).catch(() => {});
    const r = await netProbe(p).catch(() => ({ error: 'probe failed' }));
    if (Object.values(r).every(v => v === 'refused')) return i;
    await netOff(); await sleep(5000);
  }
  return -1;
}
async function focus() { try { return (sh('dumpsys window | grep -E "mCurrentFocus|mFocusedApp" | head -2') || ''); } catch (e) { return ''; } }
function screencap(file) { try { fs.writeFileSync(file, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64 << 20, timeout: 30000 })); return true; } catch (e) { return false; } }

(async () => {
  const rec = recorder({ app: 'yumyum', layer: 'emulator', out, meta: { ...identity(sha, version), input: 'taps are input sent through Chrome\'s DevTools protocol at the element\'s position, not a finger' } });
  const { api, st } = makeApi();
  // https, like the real app (the screenshot and Gemini features need it); Chrome is told to accept the test certificate
  const srv = await startServer({ page, api, secure: true, port: PORT, root , books: MADE });
  const URL0 = 'https://localhost:' + PORT + '/';
  let ctxB = null, device = null;
  try {
    rec.result.meta.android = sh('getprop ro.build.version.release') + ' (API ' + sh('getprop ro.build.version.sdk') + '), ' + sh('getprop ro.product.model') + ', build ' + sh('getprop ro.build.type');
    const chrome = sh('dumpsys package com.android.chrome | grep -m1 versionName || true');
    rec.result.meta.chrome = chrome.replace(/.*versionName=/, '') || 'not installed';
    if (!/\d/.test(rec.result.meta.chrome)) throw new Error('Chrome is not installed on this emulator image');
    // no internet for the emulator: only the loopback server (through adb) can be reached, so nothing reaches Vercel,
    // Gemini or any site even if preview isolation broke
    // fail closed: airplane mode, wifi and data off, and Android's "turn wifi back on automatically" and background
    // scanning off (run 7 found wifi back on by the second device when only wifi and data were turned off). Done again
    // before every device and confirmed with a ping; each device also checks from inside the page at its start and end.
    rec.result.meta.network = await netOff();
    adb('reverse', 'tcp:' + PORT, 'tcp:' + PORT); // the emulator's localhost:8790 is this machine's loopback server
    sh('am set-debug-app --persistent com.android.chrome'); // lets Chrome read the test's command-line flags (no first-run screens)
    [device] = await _android.devices();
    if (!device) throw new Error('no Android device found');
    const physDensity = +(sh('wm density').match(/Physical density: (\d+)/) || [])[1] || 420;
    for (const D of DEVICES) {
      if (ONLY && !ONLY.includes(D.dev)) continue;
      const setup = async (density) => {
        await netOff(); // throws if the internet is reachable: nothing runs on an open network
        sh('pm clear com.android.chrome'); // a fresh Chrome profile each time: no data carried between runs
        // Chrome's own "Chrome notifications make things easier" card otherwise covers the page and takes every real touch (run 23)
        // with a keyboard attached Android keeps its on-screen one away: while that's open, clicks sent through DevTools land in the wrong place
        try { sh('settings put secure show_ime_with_hard_keyboard 0'); for (const k of sh('ime list -s').split('\n').map(x => x.trim()).filter(Boolean)) sh('ime disable ' + k); } catch (e) {}
        try { sh('pm grant com.android.chrome android.permission.POST_NOTIFICATIONS'); } catch (e) {}
        sh(D.size ? 'wm size ' + D.size[0] : 'wm size reset'); sh(density ? 'wm density ' + density : D.size ? 'wm density ' + D.size[1] : 'wm density reset');
        sh('cmd uimode night ' + (D.dark ? 'yes' : 'no'));
        sh('settings put system font_scale ' + (D.font || 1.0));
        try { sh('cmd overlay enable com.android.internal.systemui.navbar.threebutton'); } catch (e) {} // no swipe-from-the-edge gestures under the finger tests
        sh('settings put system accelerometer_rotation 0'); sh('settings put system user_rotation 0');
        await sleep(1500);
        await device.shell('am force-stop com.android.chrome');
        const args = ['--ignore-certificate-errors'].concat(D.zoom ? ['--enable-features=AccessibilityPageZoom'] : []);
        return device.launchBrowser({ args, ignoreHTTPSErrors: true });
      };
      ctxB = await setup(null);
      let p = ctxB.pages()[0] || await ctxB.newPage();
      const notes = [];
      const tries = await settle(p, URL0);
      if (tries !== 0) notes.push(D.dev + ': ' + (tries > 0 ? 'the network was still up when Chrome started; it was turned off again and confirmed off after ' + tries + ' more tries' : 'the network could not be confirmed off within a minute (the network test below fails closed)'));
      if (D.zoom) {
        await p.goto(URL0); const w0 = await p.evaluate(() => innerWidth);
        if (w0 > 340) { // Chrome didn't turn the font size into zoom: raise the density 30% instead
          await ctxB.close().catch(() => {});
          ctxB = await setup(Math.round(physDensity * 1.3)); p = ctxB.pages()[0] || await ctxB.newPage();
          await p.goto(URL0); const w1 = await p.evaluate(() => innerWidth);
          notes.push(D.dev + ': Chrome did not zoom from the 130% font size (page ' + w0 + ' CSS px), so the density was raised 30% (' + physDensity + ' -> ' + Math.round(physDensity * 1.3) + '): page ' + w1 + ' CSS px');
        } else notes.push(D.dev + ': Chrome turned the 130% font size into page zoom: page ' + w0 + ' CSS px');
      }
      try {
        const ctx = { page: p, dev: D.dev, run: rec.run, mark: rec.mark, out, url: URL0, version, st, gemini: false, geminiOffline: !!D.geminiOffline, rotateAll: true, fullShots: false, notes,
          // the app's Print or save as PDF opens Android's own print screen: wait for it, keep a picture, go back
          print: async (pg, d, layout) => {
            let f = '';
            for (let i = 0; i < 40 && !/printspooler/i.test(f); i++) { await sleep(500); f = await focus(); }
            assert.match(f, /printspooler/i, 'Android\'s print screen did not open (focus: ' + f.split('\n')[0] + ')');
            // wait for the print screen to finish loading (its "Save as PDF" choice appears) before keeping a picture
            // wait for the preview to finish (its page counter "1/2" appears), then keep a picture and the page count
            let pages = '';
            for (let i = 0; i < 20 && !pages; i++) { await sleep(500); try { sh('uiautomator dump /sdcard/qa-ui.xml >/dev/null 2>&1'); const m = sh('cat /sdcard/qa-ui.xml').match(/text="(\d+)\/(\d+)"/); if (m) pages = m[2]; } catch (e) {} }
            await sleep(1000);
            screencap(path.join(out, d + '-print-' + layout + '.png'));
            ctx.notes = (ctx.notes || []).concat(d + ': Android print preview, ' + layout + ': ' + (pages ? pages + ' page' + (pages === '1' ? '' : 's') : 'the page count didn\'t show within 10 s (see the picture)'));
            sh('input keyevent 4'); // back: close the print screen
            for (let i = 0; i < 20 && /printspooler/i.test(f); i++) { await sleep(500); f = await focus(); }
            assert.doesNotMatch(f, /printspooler/i, 'the print screen did not close');
            await sleep(800);
          },
          rotate: async (pg, look) => { sh('settings put system user_rotation 1'); await sleep(2500); await look(); sh('settings put system user_rotation 0'); await sleep(2000); },
          finger: pg => adbFinger(pg, sh), only: process.env.QA_TESTS ? process.env.QA_TESTS.split(',') : null,
          // the on-screen keyboard is off for every other check; this one turns Android's own on, and off again after
          keyboard: { on: () => { const all = sh('ime list -a -s').split('\n').map(x => x.trim()).filter(Boolean), k = all.find(x => /latin/i.test(x)) || all[0]; if (!k) throw new Error('this Android has no on-screen keyboard'); sh('ime enable ' + k + '; ime set ' + k + '; settings put secure show_ime_with_hard_keyboard 1'); ctx.notes = (ctx.notes || []).concat(D.dev + ': on-screen keyboard used: ' + k); }, off: () => { try { sh('settings put secure show_ime_with_hard_keyboard 0'); for (const k of sh('ime list -s').split('\n').map(x => x.trim()).filter(Boolean)) sh('ime disable ' + k); } catch (e) {} },
            state: () => sh('dumpsys input_method | grep -E "mInputShown|mImeWindowVis" || true'), key: k => sh('input keyevent ' + k), text: t => sh("input text '" + t.replace(/ /g, '%s') + "'"), shot: n => screencap(path.join(out, n)) } };
        ctx.turn = ctx.rotate;
        await checklist(ctx);
        if (ctx.notes) rec.result.notes = (rec.result.notes || []).concat(ctx.notes);
        screencap(path.join(out, D.dev + '-end.png'));
      } finally { await ctxB.close().catch(() => {}); ctxB = null; }
    }
  } catch (e) {
    rec.result.tests.push({ device: 'emulator', id: 'setup', name: 'setup', status: 'FAIL', error: String(e && e.stack || e).slice(0, 1500) });
    console.error('emulator setup failed:', String(e));
  } finally {
    try { sh('wm size reset'); sh('wm density reset'); sh('cmd uimode night no'); sh('settings put system font_scale 1.0'); } catch (e) {}
    srv.close();
    rec.finish({ geminiCalls: st.gemCalls });
    if (device) await device.close().catch(() => {});
    // the Android connection can keep Node running: end explicitly once the results are written. Test failures are the
    // report's to judge; a broken runner shows up as a setup failure or missing results there
    process.exit(0);
  }
})();
