# YumYum: independent browser verification on GitHub Actions

- **Commit checked:** `aeb5ac2ef6b046bd2f4c9aa8bee99db92b75b1e1` (read-only; nothing built, committed or deployed from it)
- **Run:** https://github.com/djvas1975/yumyumtumtum/actions/runs/53099252941
- **Machines:** GitHub-hosted, a fresh one per suite. chromium 153.0.8010.12; node v22.24.0; runner Ubuntu 26.04.1 LTS, 4 cores
- **Network:** the live app, the live API and Gemini were blocked in /etc/hosts on every machine, so no test could reach Dave's data.

## Result

- Offline: 35 of 35 suites as expected, 3259 checks passed, 0 failed (expected 3,259 passed).
- Browser: 37 of 38 suites as expected, 1596 checks passed, 1 failed (expected 38 of 38, 1,130 passed).
- Layout pass findings on the candidate: 4 of 730 looks; on 3.0.0.10 (for comparison): 4 of 504.

## Integrity

```
commit aeb5ac2ef6b046bd2f4c9aa8bee99db92b75b1e1
tree 5a6deef0c48557a8feeaffbbe86d5e6073da26c2
sha256 index.html 2a198d6ccd0104e39e4cdb0a4417d3024d74894699fd5c9dd97d277640ec0b4e
sha256 sw.js 693b7b251fb64de33b72835429a746120c3776d68906efe23122831cb793df29
sha256 tools/app.html 65d09d08eda05f59d5f0feeb8fff88722cc37526693b838195596e20aa954b0a
sha256 lib/sync.js 0d9ebd29726d5bb47c9ccdcfe7248e703ad26c882c4e2a43d966e13e25819d20
sha256 manifest.webmanifest bdff68df6218c7fa0be96342171d3279f5230df2af7d77529a503e2e165760ce
VERSION = 'yyt-20261231-221214'
--- app_parts check (the parts join to tools/app.html)
parts joined   65d09d08eda05f59d5f0feeb8fff88722cc37526693b838195596e20aa954b0a  1268027 bytes, 50 parts
tools/app.html 65d09d08eda05f59d5f0feeb8fff88722cc37526693b838195596e20aa954b0a  1268027 bytes  SAME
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
| kitchen-gear | 44 | 44 | 0 | 17 s | pass |
| cookmode | 126 | new check | 0 | 60 s | pass |
| inbox | 59 | 59 | 0 | 95 s | pass |
| dupes | 24 | 24 | 0 | 15 s | pass |
| tips | 16 | 16 | 0 | 9 s | pass |
| batch3-compat | 18 | new check | 0 | 7 s | pass |
| batch2-compat | 13 | new check | 0 | 7 s | pass |
| sync | 62 | new check | 0 | 129 s | pass |
| legacy-harness | 37 | new check | 0 | 82 s | pass |
| compat-matrix | 9 | new check | 0 | 9 s | pass |
| qa-blockers | 19 | new check | 0 | 16 s | pass |
| qa-v10 | 23 | new check | 0 | 59 s | pass |
| qa-v11 | 11 | new check | 0 | 17 s | pass |
| tw2-lost | 9 | new check | 0 | 5 s | pass (1 INFO) |
| home | 63 | 63 | 0 | 44 s | pass |
| foryou | 23 | new check | 0 | 29 s | pass |
| foryou-filters | 21 | new check | 0 | 7 s | pass |
| holidays | 18 | 18 | 0 | 9 s | pass |
| holidays-hub | 12 | 12 | 0 | 13 s | pass |
| holiday-tags | 19 | 19 | 0 | 11 s | pass |
| search-switch | 8 | 8 | 0 | 5 s | pass |
| tablet-bars | 27 | 27 | 0 | 21 s | pass |
| print | 28 | new check | 0 | 1 s | pass |
| print-app | 33 | 33 | 0 | 26 s | pass |
| app-preview | 78 | 78 | 0 | 160 s | pass |
| sw-preview | 28 | 28 | 0 | 24 s | pass |
| video | 100 | 100 | 0 | 86 s | pass |
| inbox-safety | 83 | 83 | 0 | 96 s | pass |
| step-amounts | 68 | new check | 0 | 31 s | pass |
| tw2-soak | 3 | 3 | 0 | 214 s | pass |
| v3 | 59 | 59 | 0 | 54 s | pass |
| library | 102 | 102 | 0 | 91 s | pass |
| library-sync | 9 | 9 | 0 | 4 s | pass |
| library-hostile | 53 | 53 | 0 | 30 s | pass |
| library-cover | 19 | 19 | 0 | 22 s | pass |
| library-pages | 36 | 36 | 0 | 24 s | pass |
| v31 | 140 / **1 failed** | 141 | 1 | 140 s | **CHECK** |
| layout-new | 726 / 4 with findings | new check | 1 | 673 s | findings, see below |
| layout-prev | 500 / 4 with findings | 3.0.0.10, for comparison | 0 | 452 s | baseline only () |

## Layout findings on the candidate

Each look checks: nothing wider than the screen, nothing behind the bottom bar or under the side rail, tap areas of 44 px or more (a widened tap area counts), no page or console errors. "Also in 3.0.0.10" compares with the same look on the live build.

None.

Contact sheets of every look (each size, light and dark) are in `sheets/`, every log in `logs/`.
