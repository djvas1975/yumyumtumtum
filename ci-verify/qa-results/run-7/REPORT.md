# YumYum 2.9.3: automated release-readiness report

Candidate `89176c069782431bf9efde7ae89941e62145f76f` (tree `e3b9c73a2942e48fded3c8e963a9480c59f9ce4a`), page SHA-256 `cc9963a873bcb2af953d75ac146fe046ef08a3260ec09a1bdc3bf2216a1230e9`. Run: https://github.com/djvas1975/yumyumtumtum/actions/runs/51853196209 (full screenshots and PDFs are this run's artifacts, kept 30 days). Generated 2026-12-25T21:59:42.947Z.

## Verdict: **FAIL**

24 problems (also in BUGS.md):

- **test failed** · emulator/emu-phone-dark/network · AssertionError [ERR_ASSERTION]: outside addresses were not refused: {"https://example.com/":"reached","https://djvas1975.github.io/yumyumtumtum/manifest.webmanifest":"reached","https://generativelanguage.googleapis.com/" (screenshot emu-phone-dark-FAIL-network.png)
- **test blocked by an earlier failure** · emulator/emu-phone-dark/preview · needs: network
- **test blocked by an earlier failure** · emulator/emu-phone-dark/paste · needs: network, preview
- **test blocked by an earlier failure** · emulator/emu-phone-dark/scale · needs: network, paste
- **test blocked by an earlier failure** · emulator/emu-phone-dark/temps · needs: network, paste
- **test blocked by an earlier failure** · emulator/emu-phone-dark/print · needs: network, paste
- **test blocked by an earlier failure** · emulator/emu-phone-dark/cards · needs: network, preview
- **test blocked by an earlier failure** · emulator/emu-phone-dark/cooking · needs: network, cards
- **test blocked by an earlier failure** · emulator/emu-phone-dark/mefits · needs: network, preview
- **test blocked by an earlier failure** · emulator/emu-phone-dark/errors · needs: network
- **test failed** · emulator/emu-tablet/network · AssertionError [ERR_ASSERTION]: outside addresses were not refused: {"https://example.com/":"reached","https://djvas1975.github.io/yumyumtumtum/manifest.webmanifest":"reached","https://generativelanguage.googleapis.com/" (screenshot emu-tablet-FAIL-network.png)
- **test blocked by an earlier failure** · emulator/emu-tablet/preview · needs: network
- **test blocked by an earlier failure** · emulator/emu-tablet/paste · needs: network, preview
- **test blocked by an earlier failure** · emulator/emu-tablet/scale · needs: network, paste
- **test blocked by an earlier failure** · emulator/emu-tablet/temps · needs: network, paste
- **test blocked by an earlier failure** · emulator/emu-tablet/print · needs: network, paste
- **test blocked by an earlier failure** · emulator/emu-tablet/cards · needs: network, preview
- **test blocked by an earlier failure** · emulator/emu-tablet/cooking · needs: network, cards
- **required test missing** · emulator/emu-tablet/rail
- **test blocked by an earlier failure** · emulator/emu-tablet/mefits · needs: network, preview
- **test blocked by an earlier failure** · emulator/emu-tablet/errors · needs: network
- **evidence file missing or empty** · emulator/emu-phone-dark-print-standard.png
- **evidence file missing or empty** · emulator/emu-tablet-print-standard.png
- **evidence file missing or empty** · emulator/emu-tablet-home.png

**Functional checks only** (a tap was refused, so the click was dispatched straight to the element; the app's behaviour was checked, a finger's tap was not):
- simulated/phone-light/gemini: tab "yums", Gemini switch, tab "yums"

All taps in both layers are simulated input (desktop: pointer events at the element's position; emulator: input sent through Chrome's DevTools protocol), not a real touchscreen.

**Advisory findings** (devices that don't decide this candidate's verdict; see why below):
- test failed · simulated/phone-zoom-130/paste · locator.click: Timeout 30000ms exceeded. (screenshot phone-zoom-130-FAIL-paste.png)
- test blocked by an earlier failure · simulated/phone-zoom-130/scale · needs: paste
- test blocked by an earlier failure · simulated/phone-zoom-130/temps · needs: paste
- test blocked by an earlier failure · simulated/phone-zoom-130/print · needs: paste
- test failed · simulated/phone-zoom-130/cards · locator.click: Timeout 30000ms exceeded. (screenshot phone-zoom-130-FAIL-cards.png)
- test blocked by an earlier failure · simulated/phone-zoom-130/cooking · needs: cards
- test failed · emulator/emu-phone-zoom-130/network · AssertionError [ERR_ASSERTION]: outside addresses were not refused: {"https://example.com/":"reached","https://djvas1975.github.io/yumyumtumtum/manifest.webmanifest":"reached","https://generativelanguage.googleapis.com/" (screenshot emu-phone-zoom-130-FAIL-network.png)
- test blocked by an earlier failure · emulator/emu-phone-zoom-130/preview · needs: network
- test blocked by an earlier failure · emulator/emu-phone-zoom-130/paste · needs: network, preview
- test blocked by an earlier failure · emulator/emu-phone-zoom-130/scale · needs: network, paste
- test blocked by an earlier failure · emulator/emu-phone-zoom-130/temps · needs: network, paste
- test blocked by an earlier failure · emulator/emu-phone-zoom-130/print · needs: network, paste
- test blocked by an earlier failure · emulator/emu-phone-zoom-130/cards · needs: network, preview
- test blocked by an earlier failure · emulator/emu-phone-zoom-130/cooking · needs: network, cards
- test blocked by an earlier failure · emulator/emu-phone-zoom-130/mefits · needs: network, preview
- test blocked by an earlier failure · emulator/emu-phone-zoom-130/errors · needs: network

_Why advisory:_ The 130% zoom devices were added on Dec 25, 2026, after 2.9.3 was frozen and conditionally approved. They are reported in full but do not decide this candidate's verdict; they become required from Batch 4, after M-3 (preview tool buttons) and M-4 (narrow screens) are fixed. The width probe compares each finding with the live 2.8.1, so a new problem can't hide as an old one.

## Summary

| Layer | Result | Checks |
|---|---|---|
| Full regression, GitHub Actions run 6 (same commit) (reused, not rerun) | PASS | 31 offline suites, 2,319 checks; 31 browser suites, 1,169 checks; 100-run sync soak; no new layout findings. https://github.com/djvas1975/yumyumtumtum/actions/runs/51826395058 |
| Simulated (desktop Chromium, phone and tablet sizes) | PASS | required: 32 passed (1 functional only), 0 failed, 0 blocked, 0 not run; advisory: 4 passed (0 functional only), 2 failed, 4 blocked, 0 not run |
| Android emulator (Chrome for Android) | NOT PASSED | required: 11 passed (0 functional only), 2 failed, 18 blocked, 0 not run; advisory: 0 passed (0 functional only), 1 failed, 9 blocked, 0 not run |
| Self-check on 2.9.2 (must fail) | PASS | {"passed":20,"failed":9,"blocked":3,"notRun":0,"directTaps":1} |
| Physical Samsung | not tested by the bot | see the last section |

## Narrow screens (130% zoom): candidate vs the live 2.8.1

Page width in CSS pixels on each screen, measured without the preview-only tools (real app) and with them (preview). Wider than the screen means sideways scrolling.

| Screen width | Screen | Candidate real | Candidate preview | Baseline real | Same as baseline? |
|---|---|---|---|---|---|
| 300 | Home | 300 | 300 | 300 | fits |
| 300 | Me | 300 | 407 | 300 | fits |
| 300 | Recipe page | 342 ⚠ | 342 | 342 ⚠ | yes, pre-existing |
| 320 | Home | 320 | 320 | 320 | fits |
| 320 | Me | 320 | 407 | 320 | fits |
| 320 | Recipe page | 342 ⚠ | 342 | 342 ⚠ | yes, pre-existing |
| 360 | Home | 360 | 360 | 360 | fits |
| 360 | Me | 360 | 407 | 360 | fits |
| 360 | Recipe page | 360 | 360 | 360 | fits |

Sticking out on the candidate: 300 px, Recipe page: button.btn "Collections" right 342; 320 px, Recipe page: button.btn "Collections" right 342

## Simulated (desktop Chromium, phone and tablet sizes)

- commit: 89176c069782431bf9efde7ae89941e62145f76f
- tree: e3b9c73a2942e48fded3c8e963a9480c59f9ce4a
- indexSha256: cc9963a873bcb2af953d75ac146fe046ef08a3260ec09a1bdc3bf2216a1230e9
- version: 2.9.3
- runId: 51853196209
- browser: desktop Chromium (Playwright) with phone/tablet emulation: not Android, not Samsung
- input: taps are simulated pointer input at the element's position, not a finger
- hostsBlocked: the live app, its API and Gemini resolve to 127.0.0.1 on this machine
- chromium: 153.0.8010.12
- outsideRequestsRefused: djvas1975.github.io, example.com, fonts.googleapis.com, generativelanguage.googleapis.com

**Notes** (not failures):
- phone-light: Me page: only the preview-only pretend-cloud buttons (.pvtools) make the page 407 px wide on a 390 px screen; they don't exist in the real app (long labels don't wrap with wide fonts or bigger text)
- phone-light: tab "yums": a normal tap was refused 3 times (- <button data-nv="Cilantro" class="chip dashed">…</button> from <div id="app">…</div> subtree intercepts pointer events), so the click was dispatched straight to the element (functional check only, not a verified tap); screen in NOTE-phone-light-1.png; page 407 px wide on a 390 px screen, panned 17 px, sticking out: button.btn[data-act] "Other device: delete a recipe you changed" right 396 / button.btn[data-act] "Other device: add a photo it hasn't sent yet" right 407
- phone-light: Gemini switch: a normal tap was refused 3 times (- <section class="panel gempanel">…</section> intercepts pointer events), so the click was dispatched straight to the element (functional check only, not a verified tap); screen in NOTE-phone-light-2.png; page 407 px wide on a 390 px screen, panned 17 px, sticking out: button.btn[data-act] "Other device: delete a recipe you changed" right 396 / button.btn[data-act] "Other device: add a photo it hasn't sent yet" right 407
- phone-light: tab "yums": a normal tap was refused 3 times (- <div class="acts wrapacts">…</div> from <div id="app">…</div> subtree intercepts pointer events), so the click was dispatched straight to the element (functional check only, not a verified tap); screen in NOTE-phone-light-3.png; page 407 px wide on a 390 px screen, panned 17 px, sticking out: button.btn[data-act] "Other device: delete a recipe you changed" right 396 / button.btn[data-act] "Other device: add a photo it hasn't sent yet" right 407
- phone-light: Me page (after the Inbox was used): only the preview-only pretend-cloud buttons (.pvtools) make the page 407 px wide on a 390 px screen; they don't exist in the real app (long labels don't wrap with wide fonts or bigger text)
- phone-dark: Me page: only the preview-only pretend-cloud buttons (.pvtools) make the page 407 px wide on a 390 px screen; they don't exist in the real app (long labels don't wrap with wide fonts or bigger text)
- phone-dark: Me page (after the Inbox was used): only the preview-only pretend-cloud buttons (.pvtools) make the page 407 px wide on a 390 px screen; they don't exist in the real app (long labels don't wrap with wide fonts or bigger text)
- phone-zoom-130: Me page: only the preview-only pretend-cloud buttons (.pvtools) make the page 407 px wide on a 300 px screen; they don't exist in the real app (long labels don't wrap with wide fonts or bigger text)
- phone-zoom-130: Me page (after the Inbox was used): only the preview-only pretend-cloud buttons (.pvtools) make the page 407 px wide on a 300 px screen; they don't exist in the real app (long labels don't wrap with wide fonts or bigger text)

| Device | Test | Result |
|---|---|---|
| phone-light | network: network isolation verified before testing | PASS |
| phone-light | preview: isolated preview and version | PASS |
| phone-light | paste: paste and save test recipe via UI | PASS |
| phone-light | scale: 2x and half scale; ambiguous lines retained | PASS |
| phone-light | temps: signed/cold temperature and paired units | PASS |
| phone-light | print: print at 2x: Standard and Large print | PASS |
| phone-light | cards: three technique cards via recipe UI | PASS |
| phone-light | cooking: cooking mode, then landscape | PASS |
| phone-light | gemini: Gemini off: nothing sent; Read with Gemini is one item; on: reads by itself | PASS (functional only) |
| phone-light | mefits: Me page fits the screen width | PASS |
| phone-light | errors: no uncaught app errors | PASS |
| phone-dark | network: network isolation verified before testing | PASS |
| phone-dark | preview: isolated preview and version | PASS |
| phone-dark | paste: paste and save test recipe via UI | PASS |
| phone-dark | scale: 2x and half scale; ambiguous lines retained | PASS |
| phone-dark | temps: signed/cold temperature and paired units | PASS |
| phone-dark | print: print at 2x: Standard and Large print | PASS |
| phone-dark | cards: three technique cards via recipe UI | PASS |
| phone-dark | cooking: cooking mode, then landscape | PASS |
| phone-dark | mefits: Me page fits the screen width | PASS |
| phone-dark | errors: no uncaught app errors | PASS |
| tablet | network: network isolation verified before testing | PASS |
| tablet | preview: isolated preview and version | PASS |
| tablet | paste: paste and save test recipe via UI | PASS |
| tablet | scale: 2x and half scale; ambiguous lines retained | PASS |
| tablet | temps: signed/cold temperature and paired units | PASS |
| tablet | print: print at 2x: Standard and Large print | PASS |
| tablet | cards: three technique cards via recipe UI | PASS |
| tablet | cooking: cooking mode, then landscape | PASS |
| tablet | rail: tablet: side rail | PASS |
| tablet | mefits: Me page fits the screen width | PASS |
| tablet | errors: no uncaught app errors | PASS |
| phone-zoom-130 (advisory) | network: network isolation verified before testing | PASS |
| phone-zoom-130 (advisory) | preview: isolated preview and version | PASS |
| phone-zoom-130 (advisory) | paste: paste and save test recipe via UI | FAIL: locator.click: Timeout 30000ms exceeded. |
| phone-zoom-130 (advisory) | scale: 2x and half scale; ambiguous lines retained | BLOCKED: needs: paste |
| phone-zoom-130 (advisory) | temps: signed/cold temperature and paired units | BLOCKED: needs: paste |
| phone-zoom-130 (advisory) | print: print at 2x: Standard and Large print | BLOCKED: needs: paste |
| phone-zoom-130 (advisory) | cards: three technique cards via recipe UI | FAIL: locator.click: Timeout 30000ms exceeded. |
| phone-zoom-130 (advisory) | cooking: cooking mode, then landscape | BLOCKED: needs: cards |
| phone-zoom-130 (advisory) | mefits: Me page fits the screen width | PASS |
| phone-zoom-130 (advisory) | errors: no uncaught app errors | PASS |

## Android emulator (Chrome for Android)

- commit: 89176c069782431bf9efde7ae89941e62145f76f
- tree: e3b9c73a2942e48fded3c8e963a9480c59f9ce4a
- indexSha256: cc9963a873bcb2af953d75ac146fe046ef08a3260ec09a1bdc3bf2216a1230e9
- version: 2.9.3
- runId: 51853196209
- input: taps are input sent through Chrome's DevTools protocol at the element's position, not a finger
- android: 16 (API 36), sdk_gphone64_x86_64, build userdebug
- chrome: 133.0.6943.137
- network: wifi and mobile data off; ping 8.8.8.8 unreachable; every device also checks from inside the page before testing; only adb reverse reaches the loopback server

**Notes** (not failures):
- emu-phone-light: Android print preview, standard: 1 page
- emu-phone-light: Android print preview, large: 1 page
- emu-phone-zoom-130: Chrome did not zoom from the 130% font size (page 412 CSS px), so the density was raised 30% (420 -> 546): page 317 CSS px

| Device | Test | Result |
|---|---|---|
| emu-phone-light | network: network isolation verified before testing | PASS |
| emu-phone-light | preview: isolated preview and version | PASS |
| emu-phone-light | paste: paste and save test recipe via UI | PASS |
| emu-phone-light | scale: 2x and half scale; ambiguous lines retained | PASS |
| emu-phone-light | temps: signed/cold temperature and paired units | PASS |
| emu-phone-light | print: print at 2x: Standard and Large print | PASS |
| emu-phone-light | cards: three technique cards via recipe UI | PASS |
| emu-phone-light | cooking: cooking mode, then landscape | PASS |
| emu-phone-light | gemini: Gemini off: nothing sent; Read with Gemini is one item; on: reads by itself | PASS |
| emu-phone-light | mefits: Me page fits the screen width | PASS |
| emu-phone-light | errors: no uncaught app errors | PASS |
| emu-phone-dark | network: network isolation verified before testing | FAIL: AssertionError [ERR_ASSERTION]: outside addresses were not refused: {"https://example.com/":"reached","https://djvas1975.github.io/yumyumtumtum/manifest.webmani |
| emu-phone-dark | preview: isolated preview and version | BLOCKED: needs: network |
| emu-phone-dark | paste: paste and save test recipe via UI | BLOCKED: needs: network, preview |
| emu-phone-dark | scale: 2x and half scale; ambiguous lines retained | BLOCKED: needs: network, paste |
| emu-phone-dark | temps: signed/cold temperature and paired units | BLOCKED: needs: network, paste |
| emu-phone-dark | print: print at 2x: Standard and Large print | BLOCKED: needs: network, paste |
| emu-phone-dark | cards: three technique cards via recipe UI | BLOCKED: needs: network, preview |
| emu-phone-dark | cooking: cooking mode, then landscape | BLOCKED: needs: network, cards |
| emu-phone-dark | mefits: Me page fits the screen width | BLOCKED: needs: network, preview |
| emu-phone-dark | errors: no uncaught app errors | BLOCKED: needs: network |
| emu-tablet | network: network isolation verified before testing | FAIL: AssertionError [ERR_ASSERTION]: outside addresses were not refused: {"https://example.com/":"reached","https://djvas1975.github.io/yumyumtumtum/manifest.webmani |
| emu-tablet | preview: isolated preview and version | BLOCKED: needs: network |
| emu-tablet | paste: paste and save test recipe via UI | BLOCKED: needs: network, preview |
| emu-tablet | scale: 2x and half scale; ambiguous lines retained | BLOCKED: needs: network, paste |
| emu-tablet | temps: signed/cold temperature and paired units | BLOCKED: needs: network, paste |
| emu-tablet | print: print at 2x: Standard and Large print | BLOCKED: needs: network, paste |
| emu-tablet | cards: three technique cards via recipe UI | BLOCKED: needs: network, preview |
| emu-tablet | cooking: cooking mode, then landscape | BLOCKED: needs: network, cards |
| emu-tablet | mefits: Me page fits the screen width | BLOCKED: needs: network, preview |
| emu-tablet | errors: no uncaught app errors | BLOCKED: needs: network |
| emu-phone-zoom-130 (advisory) | network: network isolation verified before testing | FAIL: AssertionError [ERR_ASSERTION]: outside addresses were not refused: {"https://example.com/":"reached","https://djvas1975.github.io/yumyumtumtum/manifest.webmani |
| emu-phone-zoom-130 (advisory) | preview: isolated preview and version | BLOCKED: needs: network |
| emu-phone-zoom-130 (advisory) | paste: paste and save test recipe via UI | BLOCKED: needs: network, preview |
| emu-phone-zoom-130 (advisory) | scale: 2x and half scale; ambiguous lines retained | BLOCKED: needs: network, paste |
| emu-phone-zoom-130 (advisory) | temps: signed/cold temperature and paired units | BLOCKED: needs: network, paste |
| emu-phone-zoom-130 (advisory) | print: print at 2x: Standard and Large print | BLOCKED: needs: network, paste |
| emu-phone-zoom-130 (advisory) | cards: three technique cards via recipe UI | BLOCKED: needs: network, preview |
| emu-phone-zoom-130 (advisory) | cooking: cooking mode, then landscape | BLOCKED: needs: network, cards |
| emu-phone-zoom-130 (advisory) | mefits: Me page fits the screen width | BLOCKED: needs: network, preview |
| emu-phone-zoom-130 (advisory) | errors: no uncaught app errors | BLOCKED: needs: network |

## Physical Samsung only (not tested by the bot)

- Share > YumYum from TikTok, Instagram, Chrome and the gallery (the installed app's share target; previews are not installable on purpose)
- The installed app updating itself from 2.8.1 to 2.9.3 with your real recipes, photos and sync
- Samsung's own print screen and Save as PDF from the installed app
- Real Gemini reading a real screenshot (tests use a pretend answer)
- Your tablet's own screen and One UI settings (font size, screen zoom)
