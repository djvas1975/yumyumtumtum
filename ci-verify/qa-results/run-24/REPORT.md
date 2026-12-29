# YumYum 3.0.0.10: automated release-readiness report

Candidate `334c3b33f545db33fe00b0e035701600cec080d8` (tree `66a957ba6df873ae30fde4fb370ef98c0012a949`), page SHA-256 `40dcb82aa65cfa5761e283a6399bcf9643b92b26c97d65944bdc2b8c3ba68a73`. Run: https://github.com/djvas1975/yumyumtumtum/actions/runs/52479696614 (full screenshots and PDFs are this run's artifacts, kept 30 days). Generated 2026-12-29T08:43:32.276Z.

## Verdict: **FAIL**

18 problems (also in BUGS.md):

- **test failed** · emulator/emu-phone-light/paste · locator.click: Timeout 30000ms exceeded. (screenshot emu-phone-light-FAIL-paste.png)
- **test blocked by an earlier failure** · emulator/emu-phone-light/scale · needs: paste
- **test blocked by an earlier failure** · emulator/emu-phone-light/temps · needs: paste
- **test blocked by an earlier failure** · emulator/emu-phone-light/print · needs: paste
- **test blocked by an earlier failure** · emulator/emu-phone-light/weight · needs: paste
- **test failed** · emulator/emu-phone-dark/paste · locator.click: Timeout 30000ms exceeded. (screenshot emu-phone-dark-FAIL-paste.png)
- **test blocked by an earlier failure** · emulator/emu-phone-dark/scale · needs: paste
- **test blocked by an earlier failure** · emulator/emu-phone-dark/temps · needs: paste
- **test blocked by an earlier failure** · emulator/emu-phone-dark/print · needs: paste
- **test blocked by an earlier failure** · emulator/emu-phone-dark/weight · needs: paste
- **test failed** · emulator/emu-phone-dark/cards · locator.click: Timeout 30000ms exceeded. (screenshot emu-phone-dark-FAIL-cards.png)
- **test blocked by an earlier failure** · emulator/emu-phone-dark/cooking · needs: cards
- **test failed** · emulator/emu-phone-zoom-130/cards · locator.click: Timeout 30000ms exceeded. (screenshot emu-phone-zoom-130-FAIL-cards.png)
- **test blocked by an earlier failure** · emulator/emu-phone-zoom-130/cooking · needs: cards
- **evidence file missing or empty** · emulator/emu-phone-light-print-standard.png
- **evidence file missing or empty** · emulator/emu-phone-light-print-large.png
- **evidence file missing or empty** · emulator/emu-phone-dark-print-standard.png
- **evidence file missing or empty** · emulator/emu-phone-light-scaled.png

All taps in both layers are simulated input (desktop: pointer events at the element's position; emulator: input sent through Chrome's DevTools protocol), not a real touchscreen.

## Summary

| Layer | Result | Checks |
|---|---|---|
| Simulated (desktop Chromium, phone and tablet sizes) | PASS | required: 66 passed (0 functional only), 0 failed, 0 blocked, 0 not run |
| Android emulator (Chrome for Android) | NOT PASSED | required: 52 passed (0 functional only), 4 failed, 10 blocked, 0 not run |
| Whole cookbooks (made-up books with an answer key, in 13 layouts) | PASS | required: 91 passed (0 functional only), 0 failed, 0 blocked, 0 not run; advisory: 105 passed (0 functional only), 0 failed, 0 blocked, 0 not run |
| Self-check on 2.9.2 (must fail) | PASS | {"passed":23,"failed":9,"blocked":3,"notRun":0,"directTaps":1} |
| Book tester on 3.0.0.9 (must fail) | PASS | {"passed":12,"failed":2,"blocked":0,"notRun":0,"directTaps":0} |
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

- commit: 334c3b33f545db33fe00b0e035701600cec080d8
- tree: 66a957ba6df873ae30fde4fb370ef98c0012a949
- indexSha256: 40dcb82aa65cfa5761e283a6399bcf9643b92b26c97d65944bdc2b8c3ba68a73
- version: 3.0.0.10
- runId: 52479696614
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
| phone-light | discover: Discover tab: only recipes that meet the rating rule show, whatever the finder answers, each with its rating, count and site (3.0) | PASS |
| phone-light | library: Library: an EPUB and a PDF open, turn pages, and a recipe converts with its book and page; a hostile page can't run anything (3.0) | PASS |
| phone-light | cookbook: A whole cookbook the way a person uses it: cover, Convert, every line compared with the answer, save, shopping list, cooking mode (3.0) | PASS |
| phone-light | boxes: Part of this page by touch: one box, two, overlapping, drawn backwards, cancelled, removed, sideways; the saved amounts and directions are the book's (3.0) | PASS |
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
| phone-dark | discover: Discover tab: only recipes that meet the rating rule show, whatever the finder answers, each with its rating, count and site (3.0) | PASS |
| phone-dark | library: Library: an EPUB and a PDF open, turn pages, and a recipe converts with its book and page; a hostile page can't run anything (3.0) | PASS |
| phone-dark | cookbook: A whole cookbook the way a person uses it: cover, Convert, every line compared with the answer, save, shopping list, cooking mode (3.0) | PASS |
| phone-dark | boxes: Part of this page by touch: one box, two, overlapping, drawn backwards, cancelled, removed, sideways; the saved amounts and directions are the book's (3.0) | PASS |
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
| tablet | discover: Discover tab: only recipes that meet the rating rule show, whatever the finder answers, each with its rating, count and site (3.0) | PASS |
| tablet | library: Library: an EPUB and a PDF open, turn pages, and a recipe converts with its book and page; a hostile page can't run anything (3.0) | PASS |
| tablet | cookbook: A whole cookbook the way a person uses it: cover, Convert, every line compared with the answer, save, shopping list, cooking mode (3.0) | PASS |
| tablet | boxes: Part of this page by touch: one box, two, overlapping, drawn backwards, cancelled, removed, sideways; the saved amounts and directions are the book's (3.0) | PASS |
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
| phone-zoom-130 | discover: Discover tab: only recipes that meet the rating rule show, whatever the finder answers, each with its rating, count and site (3.0) | PASS |
| phone-zoom-130 | library: Library: an EPUB and a PDF open, turn pages, and a recipe converts with its book and page; a hostile page can't run anything (3.0) | PASS |
| phone-zoom-130 | cookbook: A whole cookbook the way a person uses it: cover, Convert, every line compared with the answer, save, shopping list, cooking mode (3.0) | PASS |
| phone-zoom-130 | boxes: Part of this page by touch: one box, two, overlapping, drawn backwards, cancelled, removed, sideways; the saved amounts and directions are the book's (3.0) | PASS |
| phone-zoom-130 | cards: three technique cards via recipe UI | PASS |
| phone-zoom-130 | cooking: cooking mode, then landscape | PASS |
| phone-zoom-130 | mefits: Me page fits the screen width | PASS |
| phone-zoom-130 | errors: no uncaught app errors | PASS |
| phone-zoom-130 | netend: network still isolated at the end | PASS |

## Android emulator (Chrome for Android)

- commit: 334c3b33f545db33fe00b0e035701600cec080d8
- tree: 66a957ba6df873ae30fde4fb370ef98c0012a949
- indexSha256: 40dcb82aa65cfa5761e283a6399bcf9643b92b26c97d65944bdc2b8c3ba68a73
- version: 3.0.0.10
- runId: 52479696614
- input: taps are input sent through Chrome's DevTools protocol at the element's position, not a finger
- android: 16 (API 36), sdk_gphone64_x86_64, build userdebug
- chrome: 133.0.6943.137
- network: emulator DNS pointed at nothing; airplane mode on, wifi and mobile data off, wifi auto-on and scanning off (redone before every device); every device must have every outside address refused from inside the page at its start (network) and end (netend); only adb reverse reaches the loopback server

**Notes** (not failures):
- emu-tablet: Android print preview, standard: 1 page
- emu-tablet: Android print preview, large: 1 page
- emu-phone-zoom-130: Chrome did not zoom from the 130% font size (page 412 CSS px), so the density was raised 30% (420 -> 546): page 317 CSS px
- emu-phone-zoom-130: Android print preview, standard: 1 page
- emu-phone-zoom-130: Android print preview, large: 1 page

| Device | Test | Result |
|---|---|---|
| emu-phone-light | network: network isolation verified before testing | PASS |
| emu-phone-light | preview: isolated preview and version | PASS |
| emu-phone-light | paste: paste and save test recipe via UI | FAIL: locator.click: Timeout 30000ms exceeded. |
| emu-phone-light | scale: 2x and half scale; ambiguous lines retained | BLOCKED: needs: paste |
| emu-phone-light | temps: signed/cold temperature and paired units | BLOCKED: needs: paste |
| emu-phone-light | print: print at 2x: Standard and Large print | BLOCKED: needs: paste |
| emu-phone-light | weight: Weight mode: exact, the recipe's own, and as written; grams and ounces; nothing saved changes (3.0) | BLOCKED: needs: paste |
| emu-phone-light | discover: Discover tab: only recipes that meet the rating rule show, whatever the finder answers, each with its rating, count and site (3.0) | PASS |
| emu-phone-light | library: Library: an EPUB and a PDF open, turn pages, and a recipe converts with its book and page; a hostile page can't run anything (3.0) | PASS |
| emu-phone-light | cookbook: A whole cookbook the way a person uses it: cover, Convert, every line compared with the answer, save, shopping list, cooking mode (3.0) | PASS |
| emu-phone-light | boxes: Part of this page by touch: one box, two, overlapping, drawn backwards, cancelled, removed, sideways; the saved amounts and directions are the book's (3.0) | PASS |
| emu-phone-light | cards: three technique cards via recipe UI | PASS |
| emu-phone-light | cooking: cooking mode, then landscape | PASS |
| emu-phone-light | gemoff: Gemini with no network: nothing is sent (switch off, Read with Gemini, switch on) and it says it waits for a connection | PASS |
| emu-phone-light | mefits: Me page fits the screen width | PASS |
| emu-phone-light | errors: no uncaught app errors | PASS |
| emu-phone-light | netend: network still isolated at the end | PASS |
| emu-phone-dark | network: network isolation verified before testing | PASS |
| emu-phone-dark | preview: isolated preview and version | PASS |
| emu-phone-dark | paste: paste and save test recipe via UI | FAIL: locator.click: Timeout 30000ms exceeded. |
| emu-phone-dark | scale: 2x and half scale; ambiguous lines retained | BLOCKED: needs: paste |
| emu-phone-dark | temps: signed/cold temperature and paired units | BLOCKED: needs: paste |
| emu-phone-dark | print: print at 2x: Standard and Large print | BLOCKED: needs: paste |
| emu-phone-dark | weight: Weight mode: exact, the recipe's own, and as written; grams and ounces; nothing saved changes (3.0) | BLOCKED: needs: paste |
| emu-phone-dark | discover: Discover tab: only recipes that meet the rating rule show, whatever the finder answers, each with its rating, count and site (3.0) | PASS |
| emu-phone-dark | library: Library: an EPUB and a PDF open, turn pages, and a recipe converts with its book and page; a hostile page can't run anything (3.0) | PASS |
| emu-phone-dark | cookbook: A whole cookbook the way a person uses it: cover, Convert, every line compared with the answer, save, shopping list, cooking mode (3.0) | PASS |
| emu-phone-dark | boxes: Part of this page by touch: one box, two, overlapping, drawn backwards, cancelled, removed, sideways; the saved amounts and directions are the book's (3.0) | PASS |
| emu-phone-dark | cards: three technique cards via recipe UI | FAIL: locator.click: Timeout 30000ms exceeded. |
| emu-phone-dark | cooking: cooking mode, then landscape | BLOCKED: needs: cards |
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
| emu-tablet | discover: Discover tab: only recipes that meet the rating rule show, whatever the finder answers, each with its rating, count and site (3.0) | PASS |
| emu-tablet | library: Library: an EPUB and a PDF open, turn pages, and a recipe converts with its book and page; a hostile page can't run anything (3.0) | PASS |
| emu-tablet | cookbook: A whole cookbook the way a person uses it: cover, Convert, every line compared with the answer, save, shopping list, cooking mode (3.0) | PASS |
| emu-tablet | boxes: Part of this page by touch: one box, two, overlapping, drawn backwards, cancelled, removed, sideways; the saved amounts and directions are the book's (3.0) | PASS |
| emu-tablet | cards: three technique cards via recipe UI | PASS |
| emu-tablet | cooking: cooking mode, then landscape | PASS |
| emu-tablet | rail: tablet: side rail | PASS |
| emu-tablet | mefits: Me page fits the screen width | PASS |
| emu-tablet | errors: no uncaught app errors | PASS |
| emu-tablet | netend: network still isolated at the end | PASS |
| emu-phone-zoom-130 | network: network isolation verified before testing | PASS |
| emu-phone-zoom-130 | preview: isolated preview and version | PASS |
| emu-phone-zoom-130 | paste: paste and save test recipe via UI | PASS |
| emu-phone-zoom-130 | scale: 2x and half scale; ambiguous lines retained | PASS |
| emu-phone-zoom-130 | temps: signed/cold temperature and paired units | PASS |
| emu-phone-zoom-130 | print: print at 2x: Standard and Large print | PASS |
| emu-phone-zoom-130 | weight: Weight mode: exact, the recipe's own, and as written; grams and ounces; nothing saved changes (3.0) | PASS |
| emu-phone-zoom-130 | discover: Discover tab: only recipes that meet the rating rule show, whatever the finder answers, each with its rating, count and site (3.0) | PASS |
| emu-phone-zoom-130 | library: Library: an EPUB and a PDF open, turn pages, and a recipe converts with its book and page; a hostile page can't run anything (3.0) | PASS |
| emu-phone-zoom-130 | cookbook: A whole cookbook the way a person uses it: cover, Convert, every line compared with the answer, save, shopping list, cooking mode (3.0) | PASS |
| emu-phone-zoom-130 | boxes: Part of this page by touch: one box, two, overlapping, drawn backwards, cancelled, removed, sideways; the saved amounts and directions are the book's (3.0) | PASS |
| emu-phone-zoom-130 | cards: three technique cards via recipe UI | FAIL: locator.click: Timeout 30000ms exceeded. |
| emu-phone-zoom-130 | cooking: cooking mode, then landscape | BLOCKED: needs: cards |
| emu-phone-zoom-130 | mefits: Me page fits the screen width | PASS |
| emu-phone-zoom-130 | errors: no uncaught app errors | PASS |
| emu-phone-zoom-130 | netend: network still isolated at the end | PASS |

## Whole cookbooks (made-up books with an answer key, in 13 layouts)

- commit: 334c3b33f545db33fe00b0e035701600cec080d8
- tree: 66a957ba6df873ae30fde4fb370ef98c0012a949
- indexSha256: 40dcb82aa65cfa5761e283a6399bcf9643b92b26c97d65944bdc2b8c3ba68a73
- version: 3.0.0.10
- runId: 52479696614
- browser: desktop Chromium (Playwright) at phone size: not Android, not Samsung
- seed: 24

**394 recipes converted: 283 right with no questions, 111 where YumYum asked about a line, 0 wrong.**

**Notes** (not failures):
- real-boston: 20 recipes from different places in the book converted and saved
- real-chinese: 10 recipes from different places in the book converted and saved

| Device | Test | Result |
|---|---|---|
| epub-lists | network: network isolation verified before testing | PASS |
| epub-lists | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| epub-lists | convert: every recipe converts right, or asks | PASS |
| epub-lists | saved: every saved recipe reads back the same from its own page | PASS |
| epub-lists | list: the shopping list gets the foods and nothing else | PASS |
| epub-lists | cook: cooking mode shows every step once, and only steps | PASS |
| epub-lists | errors: no uncaught app errors | PASS |
| epub-paragraphs | network: network isolation verified before testing | PASS |
| epub-paragraphs | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| epub-paragraphs | convert: every recipe converts right, or asks | PASS |
| epub-paragraphs | saved: every saved recipe reads back the same from its own page | PASS |
| epub-paragraphs | list: the shopping list gets the foods and nothing else | PASS |
| epub-paragraphs | cook: cooking mode shows every step once, and only steps | PASS |
| epub-paragraphs | errors: no uncaught app errors | PASS |
| epub-plain | network: network isolation verified before testing | PASS |
| epub-plain | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| epub-plain | convert: every recipe converts right, or asks | PASS |
| epub-plain | saved: every saved recipe reads back the same from its own page | PASS |
| epub-plain | list: the shopping list gets the foods and nothing else | PASS |
| epub-plain | cook: cooking mode shows every step once, and only steps | PASS |
| epub-plain | errors: no uncaught app errors | PASS |
| epub-linebreaks | network: network isolation verified before testing | PASS |
| epub-linebreaks | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| epub-linebreaks | convert: every recipe converts right, or asks | PASS |
| epub-linebreaks | saved: every saved recipe reads back the same from its own page | PASS |
| epub-linebreaks | list: the shopping list gets the foods and nothing else | PASS |
| epub-linebreaks | cook: cooking mode shows every step once, and only steps | PASS |
| epub-linebreaks | errors: no uncaught app errors | PASS |
| epub-table | network: network isolation verified before testing | PASS |
| epub-table | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| epub-table | convert: every recipe converts right, or asks | PASS |
| epub-table | saved: every saved recipe reads back the same from its own page | PASS |
| epub-table | list: the shopping list gets the foods and nothing else | PASS |
| epub-table | cook: cooking mode shows every step once, and only steps | PASS |
| epub-table | errors: no uncaught app errors | PASS |
| epub-capitals | network: network isolation verified before testing | PASS |
| epub-capitals | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| epub-capitals | convert: every recipe converts right, or asks | PASS |
| epub-capitals | saved: every saved recipe reads back the same from its own page | PASS |
| epub-capitals | list: the shopping list gets the foods and nothing else | PASS |
| epub-capitals | cook: cooking mode shows every step once, and only steps | PASS |
| epub-capitals | errors: no uncaught app errors | PASS |
| epub-no-headings | network: network isolation verified before testing | PASS |
| epub-no-headings | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| epub-no-headings | convert: every recipe converts right, or asks | PASS |
| epub-no-headings | saved: every saved recipe reads back the same from its own page | PASS |
| epub-no-headings | list: the shopping list gets the foods and nothing else | PASS |
| epub-no-headings | cook: cooking mode shows every step once, and only steps | PASS |
| epub-no-headings | errors: no uncaught app errors | PASS |
| pdf-one-column | network: network isolation verified before testing | PASS |
| pdf-one-column | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| pdf-one-column | convert: every recipe converts right, or asks | PASS |
| pdf-one-column | saved: every saved recipe reads back the same from its own page | PASS |
| pdf-one-column | list: the shopping list gets the foods and nothing else | PASS |
| pdf-one-column | cook: cooking mode shows every step once, and only steps | PASS |
| pdf-one-column | errors: no uncaught app errors | PASS |
| pdf-side-by-side | network: network isolation verified before testing | PASS |
| pdf-side-by-side | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| pdf-side-by-side | convert: every recipe converts right, or asks | PASS |
| pdf-side-by-side | saved: every saved recipe reads back the same from its own page | PASS |
| pdf-side-by-side | list: the shopping list gets the foods and nothing else | PASS |
| pdf-side-by-side | cook: cooking mode shows every step once, and only steps | PASS |
| pdf-side-by-side | errors: no uncaught app errors | PASS |
| pdf-magazine | network: network isolation verified before testing | PASS |
| pdf-magazine | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| pdf-magazine | convert: every recipe converts right, or asks | PASS |
| pdf-magazine | saved: every saved recipe reads back the same from its own page | PASS |
| pdf-magazine | list: the shopping list gets the foods and nothing else | PASS |
| pdf-magazine | cook: cooking mode shows every step once, and only steps | PASS |
| pdf-magazine | errors: no uncaught app errors | PASS |
| epub-one-line | network: network isolation verified before testing | PASS |
| epub-one-line | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| epub-one-line | convert: every recipe converts right, or asks | PASS |
| epub-one-line | saved: every saved recipe reads back the same from its own page | PASS |
| epub-one-line | list: the shopping list gets the foods and nothing else | PASS |
| epub-one-line | cook: cooking mode shows every step once, and only steps | PASS |
| epub-one-line | errors: no uncaught app errors | PASS |
| pdf-boxes | network: network isolation verified before testing | PASS |
| pdf-boxes | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| pdf-boxes | convert: every recipe converts right, or asks | PASS |
| pdf-boxes | saved: every saved recipe reads back the same from its own page | PASS |
| pdf-boxes | list: the shopping list gets the foods and nothing else | PASS |
| pdf-boxes | cook: cooking mode shows every step once, and only steps | PASS |
| pdf-boxes | errors: no uncaught app errors | PASS |
| pdf-over-page | network: network isolation verified before testing | PASS |
| pdf-over-page | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| pdf-over-page | convert: every recipe converts right, or asks | PASS |
| pdf-over-page | saved: every saved recipe reads back the same from its own page | PASS |
| pdf-over-page | list: the shopping list gets the foods and nothing else | PASS |
| pdf-over-page | cook: cooking mode shows every step once, and only steps | PASS |
| pdf-over-page | errors: no uncaught app errors | PASS |
| epub-lists-new (advisory) | network: network isolation verified before testing | PASS |
| epub-lists-new (advisory) | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| epub-lists-new (advisory) | convert: every recipe converts right, or asks | PASS |
| epub-lists-new (advisory) | saved: every saved recipe reads back the same from its own page | PASS |
| epub-lists-new (advisory) | list: the shopping list gets the foods and nothing else | PASS |
| epub-lists-new (advisory) | cook: cooking mode shows every step once, and only steps | PASS |
| epub-lists-new (advisory) | errors: no uncaught app errors | PASS |
| epub-paragraphs-new (advisory) | network: network isolation verified before testing | PASS |
| epub-paragraphs-new (advisory) | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| epub-paragraphs-new (advisory) | convert: every recipe converts right, or asks | PASS |
| epub-paragraphs-new (advisory) | saved: every saved recipe reads back the same from its own page | PASS |
| epub-paragraphs-new (advisory) | list: the shopping list gets the foods and nothing else | PASS |
| epub-paragraphs-new (advisory) | cook: cooking mode shows every step once, and only steps | PASS |
| epub-paragraphs-new (advisory) | errors: no uncaught app errors | PASS |
| epub-plain-new (advisory) | network: network isolation verified before testing | PASS |
| epub-plain-new (advisory) | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| epub-plain-new (advisory) | convert: every recipe converts right, or asks | PASS |
| epub-plain-new (advisory) | saved: every saved recipe reads back the same from its own page | PASS |
| epub-plain-new (advisory) | list: the shopping list gets the foods and nothing else | PASS |
| epub-plain-new (advisory) | cook: cooking mode shows every step once, and only steps | PASS |
| epub-plain-new (advisory) | errors: no uncaught app errors | PASS |
| epub-linebreaks-new (advisory) | network: network isolation verified before testing | PASS |
| epub-linebreaks-new (advisory) | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| epub-linebreaks-new (advisory) | convert: every recipe converts right, or asks | PASS |
| epub-linebreaks-new (advisory) | saved: every saved recipe reads back the same from its own page | PASS |
| epub-linebreaks-new (advisory) | list: the shopping list gets the foods and nothing else | PASS |
| epub-linebreaks-new (advisory) | cook: cooking mode shows every step once, and only steps | PASS |
| epub-linebreaks-new (advisory) | errors: no uncaught app errors | PASS |
| epub-table-new (advisory) | network: network isolation verified before testing | PASS |
| epub-table-new (advisory) | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| epub-table-new (advisory) | convert: every recipe converts right, or asks | PASS |
| epub-table-new (advisory) | saved: every saved recipe reads back the same from its own page | PASS |
| epub-table-new (advisory) | list: the shopping list gets the foods and nothing else | PASS |
| epub-table-new (advisory) | cook: cooking mode shows every step once, and only steps | PASS |
| epub-table-new (advisory) | errors: no uncaught app errors | PASS |
| epub-capitals-new (advisory) | network: network isolation verified before testing | PASS |
| epub-capitals-new (advisory) | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| epub-capitals-new (advisory) | convert: every recipe converts right, or asks | PASS |
| epub-capitals-new (advisory) | saved: every saved recipe reads back the same from its own page | PASS |
| epub-capitals-new (advisory) | list: the shopping list gets the foods and nothing else | PASS |
| epub-capitals-new (advisory) | cook: cooking mode shows every step once, and only steps | PASS |
| epub-capitals-new (advisory) | errors: no uncaught app errors | PASS |
| epub-no-headings-new (advisory) | network: network isolation verified before testing | PASS |
| epub-no-headings-new (advisory) | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| epub-no-headings-new (advisory) | convert: every recipe converts right, or asks | PASS |
| epub-no-headings-new (advisory) | saved: every saved recipe reads back the same from its own page | PASS |
| epub-no-headings-new (advisory) | list: the shopping list gets the foods and nothing else | PASS |
| epub-no-headings-new (advisory) | cook: cooking mode shows every step once, and only steps | PASS |
| epub-no-headings-new (advisory) | errors: no uncaught app errors | PASS |
| pdf-one-column-new (advisory) | network: network isolation verified before testing | PASS |
| pdf-one-column-new (advisory) | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| pdf-one-column-new (advisory) | convert: every recipe converts right, or asks | PASS |
| pdf-one-column-new (advisory) | saved: every saved recipe reads back the same from its own page | PASS |
| pdf-one-column-new (advisory) | list: the shopping list gets the foods and nothing else | PASS |
| pdf-one-column-new (advisory) | cook: cooking mode shows every step once, and only steps | PASS |
| pdf-one-column-new (advisory) | errors: no uncaught app errors | PASS |
| pdf-side-by-side-new (advisory) | network: network isolation verified before testing | PASS |
| pdf-side-by-side-new (advisory) | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| pdf-side-by-side-new (advisory) | convert: every recipe converts right, or asks | PASS |
| pdf-side-by-side-new (advisory) | saved: every saved recipe reads back the same from its own page | PASS |
| pdf-side-by-side-new (advisory) | list: the shopping list gets the foods and nothing else | PASS |
| pdf-side-by-side-new (advisory) | cook: cooking mode shows every step once, and only steps | PASS |
| pdf-side-by-side-new (advisory) | errors: no uncaught app errors | PASS |
| pdf-magazine-new (advisory) | network: network isolation verified before testing | PASS |
| pdf-magazine-new (advisory) | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| pdf-magazine-new (advisory) | convert: every recipe converts right, or asks | PASS |
| pdf-magazine-new (advisory) | saved: every saved recipe reads back the same from its own page | PASS |
| pdf-magazine-new (advisory) | list: the shopping list gets the foods and nothing else | PASS |
| pdf-magazine-new (advisory) | cook: cooking mode shows every step once, and only steps | PASS |
| pdf-magazine-new (advisory) | errors: no uncaught app errors | PASS |
| real-boston (advisory) | network: network isolation verified before testing | PASS |
| real-boston (advisory) | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| real-boston (advisory) | convert: every recipe converts right, or asks | PASS |
| real-boston (advisory) | saved: every saved recipe reads back the same from its own page | PASS |
| real-boston (advisory) | list: the shopping list gets the foods and nothing else | PASS |
| real-boston (advisory) | cook: cooking mode shows every step once, and only steps | PASS |
| real-boston (advisory) | errors: no uncaught app errors | PASS |
| real-chinese (advisory) | network: network isolation verified before testing | PASS |
| real-chinese (advisory) | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| real-chinese (advisory) | convert: every recipe converts right, or asks | PASS |
| real-chinese (advisory) | saved: every saved recipe reads back the same from its own page | PASS |
| real-chinese (advisory) | list: the shopping list gets the foods and nothing else | PASS |
| real-chinese (advisory) | cook: cooking mode shows every step once, and only steps | PASS |
| real-chinese (advisory) | errors: no uncaught app errors | PASS |
| epub-one-line-new (advisory) | network: network isolation verified before testing | PASS |
| epub-one-line-new (advisory) | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| epub-one-line-new (advisory) | convert: every recipe converts right, or asks | PASS |
| epub-one-line-new (advisory) | saved: every saved recipe reads back the same from its own page | PASS |
| epub-one-line-new (advisory) | list: the shopping list gets the foods and nothing else | PASS |
| epub-one-line-new (advisory) | cook: cooking mode shows every step once, and only steps | PASS |
| epub-one-line-new (advisory) | errors: no uncaught app errors | PASS |
| pdf-boxes-new (advisory) | network: network isolation verified before testing | PASS |
| pdf-boxes-new (advisory) | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| pdf-boxes-new (advisory) | convert: every recipe converts right, or asks | PASS |
| pdf-boxes-new (advisory) | saved: every saved recipe reads back the same from its own page | PASS |
| pdf-boxes-new (advisory) | list: the shopping list gets the foods and nothing else | PASS |
| pdf-boxes-new (advisory) | cook: cooking mode shows every step once, and only steps | PASS |
| pdf-boxes-new (advisory) | errors: no uncaught app errors | PASS |
| pdf-over-page-new (advisory) | network: network isolation verified before testing | PASS |
| pdf-over-page-new (advisory) | open: the book is added and opens; its cover shows whole; Convert on a page with no recipe says so | PASS |
| pdf-over-page-new (advisory) | convert: every recipe converts right, or asks | PASS |
| pdf-over-page-new (advisory) | saved: every saved recipe reads back the same from its own page | PASS |
| pdf-over-page-new (advisory) | list: the shopping list gets the foods and nothing else | PASS |
| pdf-over-page-new (advisory) | cook: cooking mode shows every step once, and only steps | PASS |
| pdf-over-page-new (advisory) | errors: no uncaught app errors | PASS |

## Physical Samsung only (not tested by the bot)

- Share > YumYum from TikTok, Instagram, Chrome and the gallery (the installed app's share target; previews are not installable on purpose)
- The installed app updating itself from 2.9.3 to 3.0 with your real recipes, photos and sync
- Samsung's own print screen and Save as PDF from the installed app
- Real Gemini reading a real screenshot (tests use a pretend answer)
- Choosing a book from the phone's own file picker, and whether the OneDrive app shows up in it
- Signing in to the real OneDrive (needs an app registration made by Dave)
- Your tablet's own screen and One UI settings (font size, screen zoom)
