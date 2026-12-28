# YumYum: independent browser verification on GitHub Actions

- **Commit checked:** `334c3b33f545db33fe00b0e035701600cec080d8` (read-only; nothing built, committed or deployed from it)
- **Run:** https://github.com/djvas1975/yumyumtumtum/actions/runs/52370708605
- **Machines:** GitHub-hosted, a fresh one per suite. chromium 153.0.8010.12; node v22.24.0; runner Ubuntu 26.04.1 LTS, 4 cores
- **Network:** the live app, the live API and Gemini were blocked in /etc/hosts on every machine, so no test could reach Dave's data.

## Result

- Offline: 34 of 34 suites as expected, 3152 checks passed, 0 failed (expected 3,152 passed).
- Browser: 37 of 37 suites as expected, 1456 checks passed, 0 failed (expected 37 of 37, 989 passed).
- Layout pass findings on the candidate: 0 of 490 looks; on 2.8.1 (for comparison): 110 of 350.

## Integrity

```
commit 334c3b33f545db33fe00b0e035701600cec080d8
tree 66a957ba6df873ae30fde4fb370ef98c0012a949
sha256 index.html 40dcb82aa65cfa5761e283a6399bcf9643b92b26c97d65944bdc2b8c3ba68a73
sha256 sw.js 29903cde2479516f6d20ec5f4c33779029a759bc9aff0de70d30b3a9e01fae60
sha256 tools/app.html f330a6ec427504a90f4d98d0d3ec121cbdca120cbadd9e171f9ba515418014ec
sha256 lib/sync.js 0d9ebd29726d5bb47c9ccdcfe7248e703ad26c882c4e2a43d966e13e25819d20
sha256 manifest.webmanifest b171f34e9d4b01df726bc0f6fc0ec87b9c6e561a416363a6ee14220b2f1819f0
VERSION = 'yyt-20261228-113508'
--- app_parts check (the parts join to tools/app.html)
parts joined   f330a6ec427504a90f4d98d0d3ec121cbdca120cbadd9e171f9ba515418014ec  1250194 bytes, 50 parts
tools/app.html f330a6ec427504a90f4d98d0d3ec121cbdca120cbadd9e171f9ba515418014ec  1250194 bytes  SAME
check passed
--- rebuild from the sources in a copy (expect only sw.js VERSION to differ)
 M sw.js
 1 file changed, 1 insertion(+), 1 deletion(-)
--- changed since the live 2.8.1 (96613b6; run 1 compared with 2.7.1, 616b986) outside app, lib, notes and tests
 2 files changed, 85 insertions(+), 8 deletions(-)
(blank line above = nothing)
node v22.24.0
runner Ubuntu 26.04.1 LTS
```

## Offline suites

| Suite | Passed | Expected | Exit | Status |
|---|---|---|---|---|
| backup | 38 | 38 | 0 | pass |
| backup.contract | 33 | 33 | 0 | pass |
| books | 521 | 521 | 0 | pass |
| captions | 63 | 63 | 0 | pass |
| convert | 210 | 210 | 0 | pass |
| cook | 77 | 77 | 0 | pass |
| cookmode | 34 | 34 | 0 | pass |
| crafts | 40 | 40 | 0 | pass |
| discover | 17 | 17 | 0 | pass |
| discover-lanes | 41 | 41 | 0 | pass |
| dupes | 56 | 56 | 0 | pass |
| holidays | 31 | 31 | 0 | pass |
| holidays-yum | 40 | 40 | 0 | pass |
| kitchen | 83 | 83 | 0 | pass |
| list | 17 | 17 | 0 | pass |
| music | 71 | 71 | 0 | pass |
| practice | 24 | 24 | 0 | pass |
| preserve | 10 | 10 | 0 | pass |
| preview-isolation | 736 | 736 | 0 | pass |
| print | 52 | 52 | 0 | pass |
| qa-blockers | 42 | 42 | 0 | pass |
| qa-v10 | 47 | 47 | 0 | pass |
| qa-v11 | 35 | 35 | 0 | pass |
| qty | 149 | 149 | 0 | pass |
| quality | 55 | 55 | 0 | pass |
| reader | 50 | 50 | 0 | pass |
| similar | 17 | 17 | 0 | pass |
| supplies | 34 | 34 | 0 | pass |
| sw-preview | 64 | 64 | 0 | pass |
| sync-engine | 69 | 69 | 0 | pass |
| techniques | 69 | 69 | 0 | pass |
| timers | 17 | 17 | 0 | pass |
| video | 68 | 68 | 0 | pass |
| weight | 242 | 242 | 0 | pass |

## Browser suites

| Suite | Passed | Expected | Exit | Time | Status |
|---|---|---|---|---|---|
| servings | 96 | 96 | 0 | 28 s | pass |
| kitchen-gear | 44 | 44 | 0 | 17 s | pass |
| cookmode | 126 | new check | 0 | 59 s | pass |
| inbox | 59 | 59 | 0 | 95 s | pass |
| dupes | 24 | 24 | 0 | 15 s | pass |
| tips | 16 | 16 | 0 | 9 s | pass |
| batch3-compat | 18 | new check | 0 | 7 s | pass |
| batch2-compat | 13 | new check | 0 | 7 s | pass |
| sync | 62 | new check | 0 | 129 s | pass |
| legacy-harness | 37 | new check | 0 | 82 s | pass |
| compat-matrix | 9 | new check | 0 | 9 s | pass |
| qa-blockers | 19 | new check | 0 | 17 s | pass |
| qa-v10 | 23 | new check | 0 | 59 s | pass |
| qa-v11 | 11 | new check | 0 | 16 s | pass |
| tw2-lost | 9 | new check | 0 | 5 s | pass (1 INFO) |
| home | 63 | 63 | 0 | 43 s | pass |
| foryou | 23 | new check | 0 | 28 s | pass |
| foryou-filters | 21 | new check | 0 | 8 s | pass |
| holidays | 18 | 18 | 0 | 10 s | pass |
| holidays-hub | 12 | 12 | 0 | 14 s | pass |
| holiday-tags | 19 | 19 | 0 | 11 s | pass |
| search-switch | 8 | 8 | 0 | 5 s | pass |
| tablet-bars | 27 | 27 | 0 | 20 s | pass |
| print | 28 | new check | 0 | 1 s | pass |
| print-app | 33 | 33 | 0 | 25 s | pass |
| app-preview | 78 | 78 | 0 | 159 s | pass |
| sw-preview | 28 | 28 | 0 | 25 s | pass |
| video | 100 | 100 | 0 | 88 s | pass |
| inbox-safety | 83 | 83 | 0 | 94 s | pass |
| step-amounts | 68 | new check | 0 | 30 s | pass |
| tw2-soak | 3 | 3 | 0 | 208 s | pass |
| v3 | 59 | 59 | 0 | 53 s | pass |
| library | 102 | 102 | 0 | 89 s | pass |
| library-sync | 9 | 9 | 0 | 4 s | pass |
| library-hostile | 53 | 53 | 0 | 31 s | pass |
| library-cover | 19 | 19 | 0 | 23 s | pass |
| library-pages | 36 | 36 | 0 | 24 s | pass |
| layout-new | 490 | new check | 0 | 460 s | no findings |
| layout-prev | 240 / 110 with findings | 2.8.1, for comparison | 0 | 304 s | baseline only () |

## Layout findings on the candidate

Each look checks: nothing wider than the screen, nothing behind the bottom bar or under the side rail, tap areas of 44 px or more (a widened tap area counts), no page or console errors. "Also in 2.8.1" compares with the same look on the live build.

None.

Contact sheets of every look (each size, light and dark) are in `sheets/`, every log in `logs/`.
