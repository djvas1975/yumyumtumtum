# YumYum 2.9.3: automated release-readiness report

Candidate `89176c069782431bf9efde7ae89941e62145f76f` (tree `e3b9c73a2942e48fded3c8e963a9480c59f9ce4a`), page SHA-256 `cc9963a873bcb2af953d75ac146fe046ef08a3260ec09a1bdc3bf2216a1230e9`. Generated 2026-12-25T20:42:54.927Z.

## Summary

| Layer | Result | Checks |
|---|---|---|
| Full regression, GitHub Actions run 6 (same commit) (reused, not rerun) | PASS | 31 offline suites, 2,319 checks; 31 browser suites, 1,169 checks; 100-run sync soak; no new layout findings. https://github.com/djvas1975/yumyumtumtum/actions/runs/51826395058 |
| Simulated (desktop Chromium, phone and tablet sizes) | PASS | 29 passed, 0 failed, 0 blocked, 0 not run |
| Android emulator (Chrome for Android) | PASS | 37 passed, 0 failed, 0 blocked, 1 not run |
| Physical Samsung | not tested by the bot | see the list below |

**Automated layers: all checks passed.**

## Simulated (desktop Chromium, phone and tablet sizes)

- indexSha256: cc9963a873bcb2af953d75ac146fe046ef08a3260ec09a1bdc3bf2216a1230e9
- commit: 89176c069782431bf9efde7ae89941e62145f76f
- version: 2.9.3
- browser: desktop Chromium (Playwright) with phone/tablet emulation: not Android, not Samsung
- chromium: 153.0.8010.12

**Notes to look at** (not failures, but worth a human or ChatGPT look):
- phone-light: Me page: only the preview-only pretend-cloud buttons (.pvtools) make the page 407 px wide on a 390 px screen; they don't exist in the real app (long labels don't wrap with wide fonts or bigger text)
- phone-light: tab "yums": a normal tap was refused 3 times (- <button data-nv="Cilantro" class="chip dashed">…</button> from <div id="app">…</div> subtree intercepts pointer events), tapped directly; screen in NOTE-phone-light-1.png; page 407 px wide on a 390 px screen, panned 17 px, sticking out: button.btn[data-act] "Other device: delete a recipe you changed" right 396 | button.btn[data-act] "Other device: add a photo it hasn't sent yet" right 407
- phone-light: Gemini switch: a normal tap was refused 3 times (- <section class="panel gempanel">…</section> intercepts pointer events), tapped directly; screen in NOTE-phone-light-2.png; page 407 px wide on a 390 px screen, panned 17 px, sticking out: button.btn[data-act] "Other device: delete a recipe you changed" right 396 | button.btn[data-act] "Other device: add a photo it hasn't sent yet" right 407
- phone-light: tab "yums": a normal tap was refused 3 times (- <div class="acts wrapacts">…</div> from <div id="app">…</div> subtree intercepts pointer events), tapped directly; screen in NOTE-phone-light-3.png; page 407 px wide on a 390 px screen, panned 17 px, sticking out: button.btn[data-act] "Other device: delete a recipe you changed" right 396 | button.btn[data-act] "Other device: add a photo it hasn't sent yet" right 407
- phone-light: Me page (after the Inbox was used): only the preview-only pretend-cloud buttons (.pvtools) make the page 407 px wide on a 390 px screen; they don't exist in the real app (long labels don't wrap with wide fonts or bigger text)
- phone-dark: Me page: only the preview-only pretend-cloud buttons (.pvtools) make the page 407 px wide on a 390 px screen; they don't exist in the real app (long labels don't wrap with wide fonts or bigger text)
- phone-dark: Me page (after the Inbox was used): only the preview-only pretend-cloud buttons (.pvtools) make the page 407 px wide on a 390 px screen; they don't exist in the real app (long labels don't wrap with wide fonts or bigger text)

| Device | Check | Result |
|---|---|---|
| phone-light | isolated preview and version | PASS |
| phone-light | paste and save test recipe via UI | PASS |
| phone-light | 2x and half scale; ambiguous lines retained | PASS |
| phone-light | signed/cold temperature and paired units | PASS |
| phone-light | print at 2x: Standard and Large print | PASS |
| phone-light | three technique cards via recipe UI | PASS |
| phone-light | cooking mode, then landscape | PASS |
| phone-light | Gemini off: nothing sent; Read with Gemini is one item; on: reads by itself | PASS |
| phone-light | Me page fits the screen width | PASS |
| phone-light | no uncaught app errors | PASS |
| phone-dark | isolated preview and version | PASS |
| phone-dark | paste and save test recipe via UI | PASS |
| phone-dark | 2x and half scale; ambiguous lines retained | PASS |
| phone-dark | signed/cold temperature and paired units | PASS |
| phone-dark | print at 2x: Standard and Large print | PASS |
| phone-dark | three technique cards via recipe UI | PASS |
| phone-dark | cooking mode, then landscape | PASS |
| phone-dark | Me page fits the screen width | PASS |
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
- emu-phone-big-text: Android print preview, standard: 1 page
- emu-phone-big-text: Android print preview, large: 1 page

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
| emu-phone-big-text | isolated preview and version | PASS |
| emu-phone-big-text | paste and save test recipe via UI | PASS |
| emu-phone-big-text | 2x and half scale; ambiguous lines retained | PASS |
| emu-phone-big-text | signed/cold temperature and paired units | PASS |
| emu-phone-big-text | print at 2x: Standard and Large print | PASS |
| emu-phone-big-text | three technique cards via recipe UI | PASS |
| emu-phone-big-text | cooking mode, then landscape | PASS |
| emu-phone-big-text | Me page fits the screen width | PASS |
| emu-phone-big-text | no uncaught app errors | PASS |
| emulator | Gemini consent checks | NOT RUN: need https on the page; covered in the simulated layer and by tests/inbox-safety.playwright.js |

## Physical Samsung only (not tested by the bot)

- Share > YumYum from TikTok, Instagram, Chrome and the gallery (the installed app's share target; previews are not installable on purpose)
- The installed app updating itself from 2.8.1 to 2.9.3 with your real recipes, photos and sync
- Samsung's own print screen and Save as PDF from the installed app
- Real Gemini reading a real screenshot (tests use a pretend answer)
- Your tablet's own screen and One UI settings (font size, display zoom)
