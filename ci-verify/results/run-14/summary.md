# YumYum: independent browser verification on GitHub Actions

- **Commit checked:** `931e9c42d878b47b9e6beff1bc9e619f8148f991` (read-only; nothing built, committed or deployed from it)
- **Run:** https://github.com/djvas1975/yumyumtumtum/actions/runs/53096734159
- **Machines:** GitHub-hosted, a fresh one per suite. chromium 153.0.8010.12; node v22.24.0; runner Ubuntu 26.04.1 LTS, 4 cores
- **Network:** the live app, the live API and Gemini were blocked in /etc/hosts on every machine, so no test could reach Dave's data.

## Result

- Offline: 35 of 35 suites as expected, 3259 checks passed, 0 failed (expected 3,259 passed).
- Browser: 38 of 38 suites as expected, 1587 checks passed, 0 failed (expected 38 of 38, 1,120 passed).
- Layout pass findings on the candidate: 34 of 730 looks; on 3.0.0.10 (for comparison): 4 of 504.

## Integrity

```
commit 931e9c42d878b47b9e6beff1bc9e619f8148f991
tree ab57843c69f421691fb998ffe084efd52b4182bd
sha256 index.html 6a8de69ea06effd7314705661b13f3c697c49ac6da47eb8e56cbad5b7a26642c
sha256 sw.js c5a59569c3709f747e5e99c179138b299190ed84db3861d4697522678dd17193
sha256 tools/app.html 52147078a6cbbfb73c8909465bd8c6ce62023f60a5b755a703fa8e59e8e6b827
sha256 lib/sync.js 0d9ebd29726d5bb47c9ccdcfe7248e703ad26c882c4e2a43d966e13e25819d20
sha256 manifest.webmanifest bdff68df6218c7fa0be96342171d3279f5230df2af7d77529a503e2e165760ce
VERSION = 'yyt-20261231-214726'
--- app_parts check (the parts join to tools/app.html)
parts joined   52147078a6cbbfb73c8909465bd8c6ce62023f60a5b755a703fa8e59e8e6b827  1267305 bytes, 50 parts
tools/app.html 52147078a6cbbfb73c8909465bd8c6ce62023f60a5b755a703fa8e59e8e6b827  1267305 bytes  SAME
check passed
--- rebuild from the sources in a copy (expect only sw.js VERSION to differ)
 M sw.js
 1 file changed, 1 insertion(+), 1 deletion(-)
--- changed since the live 3.0.0.10 (80e9b5b) outside app, lib, notes and tests
 1 file changed, 2 insertions(+), 2 deletions(-)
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
| cheese | 94 | 94 | 0 | pass |
| convert | 210 | 210 | 0 | pass |
| cook | 77 | 77 | 0 | pass |
| cookmode | 47 | 47 | 0 | pass |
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
| servings | 96 | 96 | 0 | 29 s | pass |
| kitchen-gear | 44 | 44 | 0 | 16 s | pass |
| cookmode | 126 | new check | 0 | 61 s | pass |
| inbox | 59 | 59 | 0 | 94 s | pass |
| dupes | 24 | 24 | 0 | 15 s | pass |
| tips | 16 | 16 | 0 | 9 s | pass |
| batch3-compat | 18 | new check | 0 | 7 s | pass |
| batch2-compat | 13 | new check | 0 | 7 s | pass |
| sync | 62 | new check | 0 | 130 s | pass |
| legacy-harness | 37 | new check | 0 | 83 s | pass |
| compat-matrix | 9 | new check | 0 | 9 s | pass |
| qa-blockers | 19 | new check | 0 | 16 s | pass |
| qa-v10 | 23 | new check | 0 | 59 s | pass |
| qa-v11 | 11 | new check | 0 | 16 s | pass |
| tw2-lost | 9 | new check | 0 | 5 s | pass (1 INFO) |
| home | 63 | 63 | 0 | 44 s | pass |
| foryou | 23 | new check | 0 | 29 s | pass |
| foryou-filters | 21 | new check | 0 | 7 s | pass |
| holidays | 18 | 18 | 0 | 10 s | pass |
| holidays-hub | 12 | 12 | 0 | 14 s | pass |
| holiday-tags | 19 | 19 | 0 | 11 s | pass |
| search-switch | 8 | 8 | 0 | 4 s | pass |
| tablet-bars | 27 | 27 | 0 | 20 s | pass |
| print | 28 | new check | 0 | 1 s | pass |
| print-app | 33 | 33 | 0 | 26 s | pass |
| app-preview | 78 | 78 | 0 | 160 s | pass |
| sw-preview | 28 | 28 | 0 | 25 s | pass |
| video | 100 | 100 | 0 | 88 s | pass |
| inbox-safety | 83 | 83 | 0 | 97 s | pass |
| step-amounts | 68 | new check | 0 | 31 s | pass |
| tw2-soak | 3 | 3 | 0 | 208 s | pass |
| v3 | 59 | 59 | 0 | 54 s | pass |
| library | 102 | 102 | 0 | 88 s | pass |
| library-sync | 9 | 9 | 0 | 5 s | pass |
| library-hostile | 53 | 53 | 0 | 32 s | pass |
| library-cover | 19 | 19 | 0 | 23 s | pass |
| library-pages | 36 | 36 | 0 | 24 s | pass |
| v31 | 131 | 131 | 0 | 117 s | pass |
| layout-new | 696 / 34 with findings | new check | 1 | 679 s | findings, see below |
| layout-prev | 500 / 4 with findings | 3.0.0.10, for comparison | 0 | 449 s | baseline only () |

## Layout findings on the candidate

Each look checks: nothing wider than the screen, nothing behind the bottom bar or under the side rail, tap areas of 44 px or more (a widened tap area counts), no page or console errors. "Also in 3.0.0.10" compares with the same look on the live build.

| Size | Screen | Finding | Also in 3.0.0.10 |
|---|---|---|---|
| 753x1205 | 13-recipe-bottom | tap targets under 44 px: Start a 3 hr 30 min timer 144x38, Start a 45 min timer 107x38 | no |
| 753x1205 | 12b-recipe-ingredients | tap targets under 44 px: Start a 3 hr 30 min timer 144x38, Start a 45 min timer 107x38 | no |
| 753x1205 | 26a-serves-open | tap targets under 44 px: ½× 37x44, 1× 37x44, 1½× 41x44, 2× 37x44 | no |
| 753x1205 | 27a-units-open | tap targets under 44 px: US 40x44, Metric 40x44, Weight 40x44 | no |
| 753x1205-dark | 13-recipe-bottom | tap targets under 44 px: Start a 3 hr 30 min timer 144x38, Start a 45 min timer 107x38 | no |
| 753x1205-dark | 12b-recipe-ingredients | tap targets under 44 px: Start a 3 hr 30 min timer 144x38, Start a 45 min timer 107x38 | no |
| 753x1205-dark | 26a-serves-open | tap targets under 44 px: ½× 37x44, 1× 37x44, 1½× 41x44, 2× 37x44 | no |
| 753x1205-dark | 27a-units-open | tap targets under 44 px: US 40x44, Metric 40x44, Weight 40x44 | no |
| 800x1280 | 12b-recipe-ingredients | tap targets under 44 px: Start a 30 min timer 107x38 | no |
| 800x1280 | 26a-serves-open | tap targets under 44 px: ½× 38x44, 1× 38x44, 1½× 41x44, 2× 38x44 | no |
| 800x1280 | 27a-units-open | tap targets under 44 px: US 41x44, Metric 41x44, Weight 41x44 | no |
| 800x1280-dark | 12b-recipe-ingredients | tap targets under 44 px: Start a 30 min timer 107x38 | no |
| 800x1280-dark | 26a-serves-open | tap targets under 44 px: ½× 38x44, 1× 38x44, 1½× 41x44, 2× 38x44 | no |
| 800x1280-dark | 27a-units-open | tap targets under 44 px: US 41x44, Metric 41x44, Weight 41x44 | no |
| 1205x753 | 13-recipe-bottom | tap targets under 44 px: Start a 30 min timer 107x38 | no |
| 1205x753-dark | 13-recipe-bottom | tap targets under 44 px: Start a 30 min timer 107x38 | no |
| 1280x800 | 12-recipe | tap targets under 44 px: Start a 3 hr 30 min timer 144x38, Start a 45 min timer 107x38 | no |
| 1280x800 | 13-recipe-bottom | tap targets under 44 px: Start a 30 min timer 107x38 | no |
| 1280x800 | 12b-recipe-ingredients | tap targets under 44 px: Start a 3 hr 30 min timer 144x38, Start a 45 min timer 107x38 | no |
| 1280x800 | 26a-serves-open | tap targets under 44 px: Start a 3 hr 30 min timer 144x38, Start a 45 min timer 107x38 | no |
| 1280x800 | 26-recipe-2x | tap targets under 44 px: Start a 3 hr 30 min timer 144x38, Start a 45 min timer 107x38 | no |
| 1280x800 | 27a-units-open | tap targets under 44 px: Start a 3 hr 30 min timer 144x38, Start a 45 min timer 107x38 | no |
| 1280x800 | 27-recipe-metric | tap targets under 44 px: Start a 3 hr 30 min timer 144x38, Start a 45 min timer 107x38 | no |
| 1280x800-dark | 12-recipe | tap targets under 44 px: Start a 3 hr 30 min timer 144x38, Start a 45 min timer 107x38 | no |
| 1280x800-dark | 13-recipe-bottom | tap targets under 44 px: Start a 30 min timer 107x38 | no |
| 1280x800-dark | 12b-recipe-ingredients | tap targets under 44 px: Start a 3 hr 30 min timer 144x38, Start a 45 min timer 107x38 | no |
| 1280x800-dark | 26a-serves-open | tap targets under 44 px: Start a 3 hr 30 min timer 144x38, Start a 45 min timer 107x38 | no |
| 1280x800-dark | 26-recipe-2x | tap targets under 44 px: Start a 3 hr 30 min timer 144x38, Start a 45 min timer 107x38 | no |
| 1280x800-dark | 27a-units-open | tap targets under 44 px: Start a 3 hr 30 min timer 144x38, Start a 45 min timer 107x38 | no |
| 1280x800-dark | 27-recipe-metric | tap targets under 44 px: Start a 3 hr 30 min timer 144x38, Start a 45 min timer 107x38 | no |

Contact sheets of every look (each size, light and dark) are in `sheets/`, every log in `logs/`.
