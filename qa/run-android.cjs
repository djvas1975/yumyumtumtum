// Emulator layer: the same YumYum checklist in Chrome for Android on an Android emulator (GitHub Actions, free).
// What this adds over the simulated layer: Android's own Chrome engine and text layout, real Android print screen
// (system print spooler), real rotation and the system dark theme. What it can't do: Samsung's One UI, the installed
// app (previews are not installable on purpose), the share sheet, real Gemini, real sync with your data.
// node qa/run-android.cjs <candidate folder with index.html> <evidence folder>
// Needs: adb on PATH and one booted emulator (reactivecircus/android-emulator-runner does this).
'use strict';
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const { _android } = require('playwright');
const { startServer, recorder, H, assert } = require('./lib/harness.cjs');
const { checklist, makeApi } = require('./yumyum/checklist.cjs');

const root = path.resolve(process.argv[2] || 'candidate'), out = path.resolve(process.argv[3] || 'qa-evidence/emulator');
const page = fs.readFileSync(path.join(root, 'index.html')), sha = H.sha256(page);
if (process.env.EXPECTED_INDEX_SHA256) assert.equal(sha, process.env.EXPECTED_INDEX_SHA256, 'candidate index.html hash');
const version = process.env.EXPECT_VERSION || '2.9.3';
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', timeout: 60000 }).trim();
const sh = cmd => adb('shell', cmd);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const PORT = 8790;
// phone: the emulator's own screen; tablet: the same emulator set to an 800 x 1280 CSS-pixel screen, like a 10" tablet
const DEVICES = [
  { dev: 'emu-phone-light', size: null, dark: false },
  { dev: 'emu-phone-dark', size: null, dark: true },
  { dev: 'emu-tablet', size: ['1600x2560', 320], dark: false },
  // Android's own bigger text (Settings > Display > Font size), which Chrome follows: 130%
  { dev: 'emu-phone-big-text', size: null, dark: false, font: 1.3 },
];

async function focus() { try { return (sh('dumpsys window | grep -E "mCurrentFocus|mFocusedApp" | head -2') || ''); } catch (e) { return ''; } }
function screencap(file) { try { fs.writeFileSync(file, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 64 << 20, timeout: 30000 })); return true; } catch (e) { return false; } }

(async () => {
  const rec = recorder({ app: 'yumyum', layer: 'emulator', out, meta: { indexSha256: sha, commit: process.env.CANDIDATE_SHA || 'local', version } });
  const { api, st } = makeApi();
  const srv = await startServer({ page, api, secure: false, port: PORT });
  let ctxB = null, device = null;
  try {
    rec.result.meta.android = sh('getprop ro.build.version.release') + ' (API ' + sh('getprop ro.build.version.sdk') + '), ' + sh('getprop ro.product.model') + ', build ' + sh('getprop ro.build.type');
    const chrome = sh('dumpsys package com.android.chrome | grep -m1 versionName || true');
    rec.result.meta.chrome = chrome.replace(/.*versionName=/, '') || 'not installed';
    if (!/\d/.test(rec.result.meta.chrome)) throw new Error('Chrome is not installed on this emulator image');
    // no internet for the emulator: only the loopback server (through adb) can be reached, so nothing reaches Vercel,
    // Gemini or any site even if preview isolation broke
    try { sh('svc wifi disable'); sh('svc data disable'); rec.result.meta.network = 'wifi and mobile data off; only adb reverse to the loopback server'; } catch (e) { rec.result.meta.network = 'could not turn the network off: ' + e.message; }
    adb('reverse', 'tcp:' + PORT, 'tcp:' + PORT); // the emulator's localhost:8790 is this machine's loopback server
    sh('am set-debug-app --persistent com.android.chrome'); // lets Chrome read the test's command-line flags (no first-run screens)
    [device] = await _android.devices();
    if (!device) throw new Error('no Android device found');
    for (const D of DEVICES) {
      sh('pm clear com.android.chrome'); // a fresh Chrome profile each time: no data carried between runs
      sh(D.size ? 'wm size ' + D.size[0] : 'wm size reset'); sh(D.size ? 'wm density ' + D.size[1] : 'wm density reset');
      sh('cmd uimode night ' + (D.dark ? 'yes' : 'no'));
      sh('settings put system font_scale ' + (D.font || 1.0));
      sh('settings put system accelerometer_rotation 0'); sh('settings put system user_rotation 0');
      await sleep(1500);
      await device.shell('am force-stop com.android.chrome');
      ctxB = await device.launchBrowser();
      const p = ctxB.pages()[0] || await ctxB.newPage();
      try {
        const ctx = { page: p, dev: D.dev, run: rec.run, out, url: 'http://localhost:' + PORT + '/', version, st, gemini: false, rotateAll: true, fullShots: false,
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
          rotate: async (pg, look) => { sh('settings put system user_rotation 1'); await sleep(2500); await look(); sh('settings put system user_rotation 0'); await sleep(2000); } };
        await checklist(ctx);
        if (ctx.notes) rec.result.notes = (rec.result.notes || []).concat(ctx.notes);
        screencap(path.join(out, D.dev + '-end.png'));
      } finally { await ctxB.close().catch(() => {}); ctxB = null; }
    }
  } catch (e) {
    rec.result.tests.push({ device: 'emulator', name: 'setup', status: 'FAIL', error: String(e && e.stack || e).slice(0, 1500) });
    console.error('emulator setup failed:', String(e));
  } finally {
    try { sh('wm size reset'); sh('wm density reset'); sh('cmd uimode night no'); sh('settings put system font_scale 1.0'); } catch (e) {}
    srv.close();
    rec.skip('emulator', 'Gemini consent checks', 'need https on the page; covered in the simulated layer and by tests/inbox-safety.playwright.js');
    const r = rec.finish({ geminiCalls: st.gemCalls });
    if (device) await device.close().catch(() => {});
    // the Android connection can keep Node running: end explicitly once the results are written
    process.exit(r.summary.failed || r.summary.blocked ? 1 : 0);
  }
})();
