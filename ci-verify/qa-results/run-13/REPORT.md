# YumYum 3.0.0.2: automated release-readiness report

Candidate `d2951ebb9d912ef85d10788eda267dfbda9d13c6` (tree `c5c56e90000508156c728b4e4ae0a6b225939cdf`), page SHA-256 `0cc3f9ed9e0f111af954c6e5c5e6b0bc103bca346bb403934f9c37097b498188`. Run: https://github.com/djvas1975/yumyumtumtum/actions/runs/52065745279 (full screenshots and PDFs are this run's artifacts, kept 30 days). Generated 2026-12-27T06:05:02.004Z.

## Verdict: **FAIL**

14 problems (also in BUGS.md):

- **test failed** · emulator/emu-phone-light/preview · locator.click: Timeout 30000ms exceeded. (screenshot emu-phone-light-FAIL-preview.png)
- **test blocked by an earlier failure** · emulator/emu-phone-light/paste · needs: preview
- **test blocked by an earlier failure** · emulator/emu-phone-light/scale · needs: paste
- **test blocked by an earlier failure** · emulator/emu-phone-light/temps · needs: paste
- **test blocked by an earlier failure** · emulator/emu-phone-light/print · needs: paste
- **test blocked by an earlier failure** · emulator/emu-phone-light/weight · needs: paste
- **test blocked by an earlier failure** · emulator/emu-phone-light/discover · needs: preview
- **test blocked by an earlier failure** · emulator/emu-phone-light/cards · needs: preview
- **test blocked by an earlier failure** · emulator/emu-phone-light/cooking · needs: cards
- **test blocked by an earlier failure** · emulator/emu-phone-light/gemoff · needs: preview
- **test blocked by an earlier failure** · emulator/emu-phone-light/mefits · needs: preview
- **evidence file missing or empty** · emulator/emu-phone-light-print-standard.png
- **evidence file missing or empty** · emulator/emu-phone-light-print-large.png
- **evidence file missing or empty** · emulator/emu-phone-light-scaled.png

All taps in both layers are simulated input (desktop: pointer events at the element's position; emulator: input sent through Chrome's DevTools protocol), not a real touchscreen.

## Summary

| Layer | Result | Checks |
|---|---|---|
| Simulated (desktop Chromium, phone and tablet sizes) | PASS | required: 54 passed (0 functional only), 0 failed, 0 blocked, 0 not run |
| Android emulator (Chrome for Android) | NOT PASSED | required: 30 passed (0 functional only), 1 failed, 10 blocked, 0 not run; advisory: 13 passed (0 functional only), 0 failed, 0 blocked, 0 not run |
| Self-check on 2.9.2 (must fail) | PASS | {"passed":23,"failed":9,"blocked":3,"notRun":0,"directTaps":1} |
| Physical Samsung | not tested by the bot | see the last section |

## Narrow screens (130% zoom): candidate vs the live 2.9.3

Page width in CSS pixels on each screen, measured without the preview-only tools (real app) and with them (preview). Wider than the screen means sideways scrolling.

| Screen width | Screen | Candidate real | Candidate preview | Baseline real | Same as baseline? |
|---|---|---|---|---|---|
| 300 | Home | 300 | 300 | 300 | fits |
| 300 | Me | 300 | 300 | 300 | fits |
| 300 | Recipe page | 300 | 300 | 342 ⚠ | fits |
| 320 | Home | 320 | 320 | 320 | fits |
| 320 | Me | 320 | 320 | 320 | fits |
| 320 | Recipe page | 320 | 320 | 342 ⚠ | fits |
| 360 | Home | 360 | 360 | 360 | fits |
| 360 | Me | 360 | 360 | 360 | fits |
| 360 | Recipe page | 360 | 360 | 360 | fits |

## Simulated (desktop Chromium, phone and tablet sizes)

- commit: d2951ebb9d912ef85d10788eda267dfbda9d13c6
- tree: c5c56e90000508156c728b4e4ae0a6b225939cdf
- indexSha256: 0cc3f9ed9e0f111af954c6e5c5e6b0bc103bca346bb403934f9c37097b498188
- version: 3.0.0.2
- runId: 52065745279
- browser: desktop Chromium (Playwright) with phone/tablet emulation: not Android, not Samsung
- input: taps are simulated pointer input at the element's position, not a finger
- hostsBlocked: the live app, its API and Gemini resolve only to this machine (127.0.0.1 / ::1)
- chromium: 153.0.8010.12
- outsideRequestsRefused: 1.1.1.1, djvas1975.github.io, example.com, fonts.googleapis.com, generativelanguage.googleapis.com

| Device | Test | Result |
|---|---|---|
| phone-light | network: network isolation verified before testing | PASS |
| phone-light | preview: isolated preview and version | PASS |
| phone-light | paste: paste and save test recipe via UI | PASS |
| phone-light | scale: 2x and half scale; ambiguous lines retained | PASS |
| phone-light | temps: signed/cold temperature and paired units | PASS |
| phone-light | print: print at 2x: Standard and Large print | PASS |
| phone-light | weight: Weight mode: exact, the recipe's own, and as written; grams and ounces; nothing saved changes (3.0) | PASS |
| phone-light | discover: Discover tab: only labelled examples that meet the rating rule, and no requests (3.0) | PASS |
| phone-light | cards: three technique cards via recipe UI | PASS |
| phone-light | cooking: cooking mode, then landscape | PASS |
| phone-light | gemini: Gemini off: nothing sent; Read with Gemini is one item; on: reads by itself | PASS |
| phone-light | mefits: Me page fits the screen width | PASS |
| phone-light | errors: no uncaught app errors | PASS |
| phone-light | netend: network still isolated at the end | PASS |
| phone-dark | network: network isolation verified before testing | PASS |
| phone-dark | preview: isolated preview and version | PASS |
| phone-dark | paste: paste and save test recipe via UI | PASS |
| phone-dark | scale: 2x and half scale; ambiguous lines retained | PASS |
| phone-dark | temps: signed/cold temperature and paired units | PASS |
| phone-dark | print: print at 2x: Standard and Large print | PASS |
| phone-dark | weight: Weight mode: exact, the recipe's own, and as written; grams and ounces; nothing saved changes (3.0) | PASS |
| phone-dark | discover: Discover tab: only labelled examples that meet the rating rule, and no requests (3.0) | PASS |
| phone-dark | cards: three technique cards via recipe UI | PASS |
| phone-dark | cooking: cooking mode, then landscape | PASS |
| phone-dark | mefits: Me page fits the screen width | PASS |
| phone-dark | errors: no uncaught app errors | PASS |
| phone-dark | netend: network still isolated at the end | PASS |
| tablet | network: network isolation verified before testing | PASS |
| tablet | preview: isolated preview and version | PASS |
| tablet | paste: paste and save test recipe via UI | PASS |
| tablet | scale: 2x and half scale; ambiguous lines retained | PASS |
| tablet | temps: signed/cold temperature and paired units | PASS |
| tablet | print: print at 2x: Standard and Large print | PASS |
| tablet | weight: Weight mode: exact, the recipe's own, and as written; grams and ounces; nothing saved changes (3.0) | PASS |
| tablet | discover: Discover tab: only labelled examples that meet the rating rule, and no requests (3.0) | PASS |
| tablet | cards: three technique cards via recipe UI | PASS |
| tablet | cooking: cooking mode, then landscape | PASS |
| tablet | rail: tablet: side rail | PASS |
| tablet | mefits: Me page fits the screen width | PASS |
| tablet | errors: no uncaught app errors | PASS |
| tablet | netend: network still isolated at the end | PASS |
| phone-zoom-130 | network: network isolation verified before testing | PASS |
| phone-zoom-130 | preview: isolated preview and version | PASS |
| phone-zoom-130 | paste: paste and save test recipe via UI | PASS |
| phone-zoom-130 | scale: 2x and half scale; ambiguous lines retained | PASS |
| phone-zoom-130 | temps: signed/cold temperature and paired units | PASS |
| phone-zoom-130 | print: print at 2x: Standard and Large print | PASS |
| phone-zoom-130 | weight: Weight mode: exact, the recipe's own, and as written; grams and ounces; nothing saved changes (3.0) | PASS |
| phone-zoom-130 | discover: Discover tab: only labelled examples that meet the rating rule, and no requests (3.0) | PASS |
| phone-zoom-130 | cards: three technique cards via recipe UI | PASS |
| phone-zoom-130 | cooking: cooking mode, then landscape | PASS |
| phone-zoom-130 | mefits: Me page fits the screen width | PASS |
| phone-zoom-130 | errors: no uncaught app errors | PASS |
| phone-zoom-130 | netend: network still isolated at the end | PASS |

## Android emulator (Chrome for Android)

- commit: d2951ebb9d912ef85d10788eda267dfbda9d13c6
- tree: c5c56e90000508156c728b4e4ae0a6b225939cdf
- indexSha256: 0cc3f9ed9e0f111af954c6e5c5e6b0bc103bca346bb403934f9c37097b498188
- version: 3.0.0.2
- runId: 52065745279
- input: taps are input sent through Chrome's DevTools protocol at the element's position, not a finger
- android: 16 (API 36), sdk_gphone64_x86_64, build userdebug
- chrome: 133.0.6943.137
- network: emulator DNS pointed at nothing; airplane mode on, wifi and mobile data off, wifi auto-on and scanning off (redone before every device); every device must have every outside address refused from inside the page at its start (network) and end (netend); only adb reverse reaches the loopback server

**Notes** (not failures):
- emu-phone-dark: Android print preview, standard: 1 page
- emu-phone-dark: Android print preview, large: 1 page
- emu-tablet: Android print preview, standard: 1 page
- emu-tablet: Android print preview, large: 1 page
- emu-phone-zoom-130: Chrome did not zoom from the 130% font size (page 412 CSS px), so the density was raised 30% (420 -> 546): page 317 CSS px
- emu-phone-zoom-130: Android print preview, standard: 1 page
- emu-phone-zoom-130: Android print preview, large: 1 page

| Device | Test | Result |
|---|---|---|
| emu-phone-light | network: network isolation verified before testing | PASS |
| emu-phone-light | preview: isolated preview and version | FAIL: locator.click: Timeout 30000ms exceeded. |
| emu-phone-light | paste: paste and save test recipe via UI | BLOCKED: needs: preview |
| emu-phone-light | scale: 2x and half scale; ambiguous lines retained | BLOCKED: needs: paste |
| emu-phone-light | temps: signed/cold temperature and paired units | BLOCKED: needs: paste |
| emu-phone-light | print: print at 2x: Standard and Large print | BLOCKED: needs: paste |
| emu-phone-light | weight: Weight mode: exact, the recipe's own, and as written; grams and ounces; nothing saved changes (3.0) | BLOCKED: needs: paste |
| emu-phone-light | discover: Discover tab: only labelled examples that meet the rating rule, and no requests (3.0) | BLOCKED: needs: preview |
| emu-phone-light | cards: three technique cards via recipe UI | BLOCKED: needs: preview |
| emu-phone-light | cooking: cooking mode, then landscape | BLOCKED: needs: cards |
| emu-phone-light | gemoff: Gemini with no network: nothing is sent (switch off, Read with Gemini, switch on) and it says it waits for a connection | BLOCKED: needs: preview |
| emu-phone-light | mefits: Me page fits the screen width | BLOCKED: needs: preview |
| emu-phone-light | errors: no uncaught app errors | PASS |
| emu-phone-light | netend: network still isolated at the end | PASS |
| emu-phone-dark | network: network isolation verified before testing | PASS |
| emu-phone-dark | preview: isolated preview and version | PASS |
| emu-phone-dark | paste: paste and save test recipe via UI | PASS |
| emu-phone-dark | scale: 2x and half scale; ambiguous lines retained | PASS |
| emu-phone-dark | temps: signed/cold temperature and paired units | PASS |
| emu-phone-dark | print: print at 2x: Standard and Large print | PASS |
| emu-phone-dark | weight: Weight mode: exact, the recipe's own, and as written; grams and ounces; nothing saved changes (3.0) | PASS |
| emu-phone-dark | discover: Discover tab: only labelled examples that meet the rating rule, and no requests (3.0) | PASS |
| emu-phone-dark | cards: three technique cards via recipe UI | PASS |
| emu-phone-dark | cooking: cooking mode, then landscape | PASS |
| emu-phone-dark | mefits: Me page fits the screen width | PASS |
| emu-phone-dark | errors: no uncaught app errors | PASS |
| emu-phone-dark | netend: network still isolated at the end | PASS |
| emu-tablet | network: network isolation verified before testing | PASS |
| emu-tablet | preview: isolated preview and version | PASS |
| emu-tablet | paste: paste and save test recipe via UI | PASS |
| emu-tablet | scale: 2x and half scale; ambiguous lines retained | PASS |
| emu-tablet | temps: signed/cold temperature and paired units | PASS |
| emu-tablet | print: print at 2x: Standard and Large print | PASS |
| emu-tablet | weight: Weight mode: exact, the recipe's own, and as written; grams and ounces; nothing saved changes (3.0) | PASS |
| emu-tablet | discover: Discover tab: only labelled examples that meet the rating rule, and no requests (3.0) | PASS |
| emu-tablet | cards: three technique cards via recipe UI | PASS |
| emu-tablet | cooking: cooking mode, then landscape | PASS |
| emu-tablet | rail: tablet: side rail | PASS |
| emu-tablet | mefits: Me page fits the screen width | PASS |
| emu-tablet | errors: no uncaught app errors | PASS |
| emu-tablet | netend: network still isolated at the end | PASS |
| emu-phone-zoom-130 (advisory) | network: network isolation verified before testing | PASS |
| emu-phone-zoom-130 (advisory) | preview: isolated preview and version | PASS |
| emu-phone-zoom-130 (advisory) | paste: paste and save test recipe via UI | PASS |
| emu-phone-zoom-130 (advisory) | scale: 2x and half scale; ambiguous lines retained | PASS |
| emu-phone-zoom-130 (advisory) | temps: signed/cold temperature and paired units | PASS |
| emu-phone-zoom-130 (advisory) | print: print at 2x: Standard and Large print | PASS |
| emu-phone-zoom-130 (advisory) | weight: Weight mode: exact, the recipe's own, and as written; grams and ounces; nothing saved changes (3.0) | PASS |
| emu-phone-zoom-130 (advisory) | discover: Discover tab: only labelled examples that meet the rating rule, and no requests (3.0) | PASS |
| emu-phone-zoom-130 (advisory) | cards: three technique cards via recipe UI | PASS |
| emu-phone-zoom-130 (advisory) | cooking: cooking mode, then landscape | PASS |
| emu-phone-zoom-130 (advisory) | mefits: Me page fits the screen width | PASS |
| emu-phone-zoom-130 (advisory) | errors: no uncaught app errors | PASS |
| emu-phone-zoom-130 (advisory) | netend: network still isolated at the end | PASS |

## Physical Samsung only (not tested by the bot)

- Share > YumYum from TikTok, Instagram, Chrome and the gallery (the installed app's share target; previews are not installable on purpose)
- The installed app updating itself from 2.9.3 to 3.0 with your real recipes, photos and sync
- Samsung's own print screen and Save as PDF from the installed app
- Real Gemini reading a real screenshot (tests use a pretend answer)
- Your tablet's own screen and One UI settings (font size, screen zoom)
