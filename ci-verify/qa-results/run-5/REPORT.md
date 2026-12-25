# YumYum 2.9.3: automated release-readiness report

Candidate `89176c069782431bf9efde7ae89941e62145f76f` (tree `e3b9c73a2942e48fded3c8e963a9480c59f9ce4a`), page SHA-256 `cc9963a873bcb2af953d75ac146fe046ef08a3260ec09a1bdc3bf2216a1230e9`. Generated 2026-12-25T20:28:42.812Z.

## Summary

| Layer | Result | Checks |
|---|---|---|
| Full regression, GitHub Actions run 6 (same commit) (reused, not rerun) | PASS | 31 offline suites, 2,319 checks; 31 browser suites, 1,169 checks; 100-run sync soak; no new layout findings. https://github.com/djvas1975/yumyumtumtum/actions/runs/51826395058 |
| Simulated (desktop Chromium, phone and tablet sizes) | NOT PASSED | 12 passed, 2 failed, 15 blocked, 0 not run |
| Android emulator (Chrome for Android) | PASS | 28 passed, 0 failed, 0 blocked, 1 not run |
| Physical Samsung | not tested by the bot | see the list below |

**Automated layers: not all passed. See the failures below; nothing here is a release recommendation.**

## Simulated (desktop Chromium, phone and tablet sizes)

- indexSha256: cc9963a873bcb2af953d75ac146fe046ef08a3260ec09a1bdc3bf2216a1230e9
- commit: 89176c069782431bf9efde7ae89941e62145f76f
- version: 2.9.3
- browser: desktop Chromium (Playwright) with phone/tablet emulation: not Android, not Samsung
- chromium: 153.0.8010.12

| Device | Check | Result |
|---|---|---|
| phone-light | isolated preview and version | FAIL: AssertionError [ERR_ASSERTION]: the page is wider than the screen: {"page":407,"layout":407,"screen":390} (phone-light-FAIL-isolated-preview-and-version.png) |
| phone-light | paste and save test recipe via UI | BLOCKED: needs: isolated preview and version |
| phone-light | 2x and half scale; ambiguous lines retained | BLOCKED: needs: paste and save test recipe via UI |
| phone-light | signed/cold temperature and paired units | BLOCKED: needs: paste and save test recipe via UI |
| phone-light | print at 2x: Standard and Large print | BLOCKED: needs: paste and save test recipe via UI |
| phone-light | three technique cards via recipe UI | BLOCKED: needs: isolated preview and version |
| phone-light | cooking mode, then landscape | BLOCKED: needs: three technique cards via recipe UI |
| phone-light | Gemini off: nothing sent; Read with Gemini is one item; on: reads by itself | BLOCKED: needs: isolated preview and version |
| phone-light | Me page fits the screen width | BLOCKED: needs: isolated preview and version |
| phone-light | no uncaught app errors | PASS |
| phone-dark | isolated preview and version | FAIL: AssertionError [ERR_ASSERTION]: the page is wider than the screen: {"page":407,"layout":407,"screen":390} (phone-dark-FAIL-isolated-preview-and-version.png) |
| phone-dark | paste and save test recipe via UI | BLOCKED: needs: isolated preview and version |
| phone-dark | 2x and half scale; ambiguous lines retained | BLOCKED: needs: paste and save test recipe via UI |
| phone-dark | signed/cold temperature and paired units | BLOCKED: needs: paste and save test recipe via UI |
| phone-dark | print at 2x: Standard and Large print | BLOCKED: needs: paste and save test recipe via UI |
| phone-dark | three technique cards via recipe UI | BLOCKED: needs: isolated preview and version |
| phone-dark | cooking mode, then landscape | BLOCKED: needs: three technique cards via recipe UI |
| phone-dark | Me page fits the screen width | BLOCKED: needs: isolated preview and version |
| phone-dark | no uncaught app errors | PASS |
| tablet | isolated preview and version | PASS |
| tablet | paste and save test recipe via UI | PASS |
| tablet | 2x and half scale; ambiguous lines retained | PASS |
| tablet | signed/cold temperature and paired units | PASS |
| tablet | print at 2x: Standard and Large print | PASS |
| tablet | three technique cards via recipe UI | PASS |
| tablet | cooking mode, then landscape | PASS |
| tablet | tablet: side rail | PASS |
| tablet | Me page fits the screen width | PASS |
| tablet | no uncaught app errors | PASS |

## Android emulator (Chrome for Android)

- indexSha256: cc9963a873bcb2af953d75ac146fe046ef08a3260ec09a1bdc3bf2216a1230e9
- commit: 89176c069782431bf9efde7ae89941e62145f76f
- version: 2.9.3
- android: 16 (API 36), sdk_gphone64_x86_64, build userdebug
- chrome: 133.0.6943.137
- network: wifi and mobile data off; only adb reverse to the loopback server

**Notes to look at** (not failures, but worth a human or ChatGPT look):
- emu-phone-light: Android print preview, standard: 1 page
- emu-phone-light: Android print preview, large: 1 page
- emu-phone-dark: Android print preview, standard: 1 page
- emu-phone-dark: Android print preview, large: 1 page
- emu-tablet: Android print preview, standard: 1 page
- emu-tablet: Android print preview, large: 1 page

| Device | Check | Result |
|---|---|---|
| emu-phone-light | isolated preview and version | PASS |
| emu-phone-light | paste and save test recipe via UI | PASS |
| emu-phone-light | 2x and half scale; ambiguous lines retained | PASS |
| emu-phone-light | signed/cold temperature and paired units | PASS |
| emu-phone-light | print at 2x: Standard and Large print | PASS |
| emu-phone-light | three technique cards via recipe UI | PASS |
| emu-phone-light | cooking mode, then landscape | PASS |
| emu-phone-light | Me page fits the screen width | PASS |
| emu-phone-light | no uncaught app errors | PASS |
| emu-phone-dark | isolated preview and version | PASS |
| emu-phone-dark | paste and save test recipe via UI | PASS |
| emu-phone-dark | 2x and half scale; ambiguous lines retained | PASS |
| emu-phone-dark | signed/cold temperature and paired units | PASS |
| emu-phone-dark | print at 2x: Standard and Large print | PASS |
| emu-phone-dark | three technique cards via recipe UI | PASS |
| emu-phone-dark | cooking mode, then landscape | PASS |
| emu-phone-dark | Me page fits the screen width | PASS |
| emu-phone-dark | no uncaught app errors | PASS |
| emu-tablet | isolated preview and version | PASS |
| emu-tablet | paste and save test recipe via UI | PASS |
| emu-tablet | 2x and half scale; ambiguous lines retained | PASS |
| emu-tablet | signed/cold temperature and paired units | PASS |
| emu-tablet | print at 2x: Standard and Large print | PASS |
| emu-tablet | three technique cards via recipe UI | PASS |
| emu-tablet | cooking mode, then landscape | PASS |
| emu-tablet | tablet: side rail | PASS |
| emu-tablet | Me page fits the screen width | PASS |
| emu-tablet | no uncaught app errors | PASS |
| emulator | Gemini consent checks | NOT RUN: need https on the page; covered in the simulated layer and by tests/inbox-safety.playwright.js |

## Physical Samsung only (not tested by the bot)

- Share > YumYum from TikTok, Instagram, Chrome and the gallery (the installed app's share target; previews are not installable on purpose)
- The installed app updating itself from 2.8.1 to 2.9.3 with your real recipes, photos and sync
- Samsung's own print screen and Save as PDF from the installed app
- Real Gemini reading a real screenshot (tests use a pretend answer)
- Your tablet's own screen and One UI settings (font size, display zoom)
