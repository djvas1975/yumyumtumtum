# YumYum 2.9.3: automated release-readiness report

Candidate `89176c069782431bf9efde7ae89941e62145f76f` (tree `e3b9c73a2942e48fded3c8e963a9480c59f9ce4a`), page SHA-256 `cc9963a873bcb2af953d75ac146fe046ef08a3260ec09a1bdc3bf2216a1230e9`. Generated 2026-12-25T19:45:59.523Z.

## Summary

| Layer | Result | Checks |
|---|---|---|
| Full regression, GitHub Actions run 6 (same commit) (reused, not rerun) | PASS | 31 offline suites, 2,319 checks; 31 browser suites, 1,169 checks; 100-run sync soak; no new layout findings. https://github.com/djvas1975/yumyumtumtum/actions/runs/51826395058 |
| Simulated (desktop Chromium, phone and tablet sizes) | NOT PASSED | 25 passed, 1 failed, 0 blocked, 0 not run |
| Android emulator (Chrome for Android) | NOT PASSED | 7 passed, 8 failed, 12 blocked, 1 not run |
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
| phone-light | isolated preview and version | PASS |
| phone-light | paste and save test recipe via UI | PASS |
| phone-light | 2x and half scale; ambiguous lines retained | PASS |
| phone-light | signed/cold temperature and paired units | PASS |
| phone-light | print at 2x: Standard and Large print | PASS |
| phone-light | three technique cards via recipe UI | PASS |
| phone-light | cooking mode, then landscape | PASS |
| phone-light | Gemini off: nothing sent; Read with Gemini is one item; on: reads by itself | FAIL: locator.click: Timeout 30000ms exceeded. (phone-light-FAIL-Gemini-off-nothing-sent-Read-with-Gemini-is-one-item-.png) |
| phone-light | no uncaught app errors | PASS |
| phone-dark | isolated preview and version | PASS |
| phone-dark | paste and save test recipe via UI | PASS |
| phone-dark | 2x and half scale; ambiguous lines retained | PASS |
| phone-dark | signed/cold temperature and paired units | PASS |
| phone-dark | print at 2x: Standard and Large print | PASS |
| phone-dark | three technique cards via recipe UI | PASS |
| phone-dark | cooking mode, then landscape | PASS |
| phone-dark | no uncaught app errors | PASS |
| tablet | isolated preview and version | PASS |
| tablet | paste and save test recipe via UI | PASS |
| tablet | 2x and half scale; ambiguous lines retained | PASS |
| tablet | signed/cold temperature and paired units | PASS |
| tablet | print at 2x: Standard and Large print | PASS |
| tablet | three technique cards via recipe UI | PASS |
| tablet | cooking mode, then landscape | PASS |
| tablet | tablet: side rail | PASS |
| tablet | no uncaught app errors | PASS |

## Android emulator (Chrome for Android)

- indexSha256: cc9963a873bcb2af953d75ac146fe046ef08a3260ec09a1bdc3bf2216a1230e9
- commit: 89176c069782431bf9efde7ae89941e62145f76f
- version: 2.9.3
- android: 14 (API 34), sdk_gphone64_x86_64, build userdebug
- chrome: 113.0.5672.136
- network: wifi and mobile data off; only adb reverse to the loopback server

| Device | Check | Result |
|---|---|---|
| emu-phone-light | isolated preview and version | PASS |
| emu-phone-light | paste and save test recipe via UI | FAIL: locator.click: Timeout 30000ms exceeded. (emu-phone-light-FAIL-paste-and-save-test-recipe-via-UI.png) |
| emu-phone-light | 2x and half scale; ambiguous lines retained | BLOCKED: needs: paste and save test recipe via UI |
| emu-phone-light | signed/cold temperature and paired units | BLOCKED: needs: paste and save test recipe via UI |
| emu-phone-light | print at 2x: Standard and Large print | BLOCKED: needs: paste and save test recipe via UI |
| emu-phone-light | three technique cards via recipe UI | FAIL: locator.click: Timeout 30000ms exceeded. (emu-phone-light-FAIL-three-technique-cards-via-recipe-UI.png) |
| emu-phone-light | cooking mode, then landscape | BLOCKED: needs: three technique cards via recipe UI |
| emu-phone-light | tablet: side rail | FAIL: AssertionError [ERR_ASSERTION]: the tabs are not a side rail: {"x":0,"y":701.3333740234375,"width":412.19049072265625,"height":64} (emu-phone-light-FAIL-tablet-side-rail.png) |
| emu-phone-light | no uncaught app errors | PASS |
| emu-phone-dark | isolated preview and version | PASS |
| emu-phone-dark | paste and save test recipe via UI | FAIL: locator.click: Timeout 30000ms exceeded. (emu-phone-dark-FAIL-paste-and-save-test-recipe-via-UI.png) |
| emu-phone-dark | 2x and half scale; ambiguous lines retained | BLOCKED: needs: paste and save test recipe via UI |
| emu-phone-dark | signed/cold temperature and paired units | BLOCKED: needs: paste and save test recipe via UI |
| emu-phone-dark | print at 2x: Standard and Large print | BLOCKED: needs: paste and save test recipe via UI |
| emu-phone-dark | three technique cards via recipe UI | FAIL: locator.click: Timeout 30000ms exceeded. (emu-phone-dark-FAIL-three-technique-cards-via-recipe-UI.png) |
| emu-phone-dark | cooking mode, then landscape | BLOCKED: needs: three technique cards via recipe UI |
| emu-phone-dark | tablet: side rail | FAIL: AssertionError [ERR_ASSERTION]: the tabs are not a side rail: {"x":0,"y":701.3333740234375,"width":412.19049072265625,"height":64} (emu-phone-dark-FAIL-tablet-side-rail.png) |
| emu-phone-dark | no uncaught app errors | PASS |
| emu-tablet | isolated preview and version | PASS |
| emu-tablet | paste and save test recipe via UI | FAIL: locator.click: Timeout 30000ms exceeded. (emu-tablet-FAIL-paste-and-save-test-recipe-via-UI.png) |
| emu-tablet | 2x and half scale; ambiguous lines retained | BLOCKED: needs: paste and save test recipe via UI |
| emu-tablet | signed/cold temperature and paired units | BLOCKED: needs: paste and save test recipe via UI |
| emu-tablet | print at 2x: Standard and Large print | BLOCKED: needs: paste and save test recipe via UI |
| emu-tablet | three technique cards via recipe UI | FAIL: locator.click: Timeout 30000ms exceeded. (emu-tablet-FAIL-three-technique-cards-via-recipe-UI.png) |
| emu-tablet | cooking mode, then landscape | BLOCKED: needs: three technique cards via recipe UI |
| emu-tablet | tablet: side rail | PASS |
| emu-tablet | no uncaught app errors | PASS |
| emulator | Gemini consent checks | NOT RUN: need https on the page; covered in the simulated layer and by tests/inbox-safety.playwright.js |

## Physical Samsung only (not tested by the bot)

- Share > YumYum from TikTok, Instagram, Chrome and the gallery (the installed app's share target; previews are not installable on purpose)
- The installed app updating itself from 2.8.1 to 2.9.3 with your real recipes, photos and sync
- Samsung's own print screen and Save as PDF from the installed app
- Real Gemini reading a real screenshot (tests use a pretend answer)
- Your tablet's own screen and One UI settings (font size, display zoom)
