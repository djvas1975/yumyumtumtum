# YumYum: independent browser verification on GitHub Actions

- **Commit checked:** `fbb2e2637f4439d519e48ca8b1d52f508942f589` (read-only; nothing built, committed or deployed from it)
- **Run:** https://github.com/djvas1975/yumyumtumtum/actions/runs/53242197286
- **Machines:** GitHub-hosted, a fresh one per suite. chromium 153.0.8010.12; node v22.24.0; runner Ubuntu 26.04.1 LTS, 4 cores
- **Network:** the live app, the live API and Gemini were blocked in /etc/hosts on every machine, so no test could reach Dave's data.

## Result

- Offline: 37 of 37 suites as expected, 3373 checks passed, 0 failed (expected 3,373 passed).
- Browser: 43 of 43 suites as expected, 1894 checks passed, 0 failed (expected 43 of 43, 1,427 passed).
- Layout pass findings on the candidate: 0 of 730 looks; on 3.1.1.4 (for comparison): 0 of 504.

## Integrity

```
commit fbb2e2637f4439d519e48ca8b1d52f508942f589
tree 5dbbc7874777e413c3a8ee30cfa0ab79ef994bde
sha256 index.html f6126518fca08ebf7fa8570f19dee0dd73e92dbf37fe04a322fbbf5a88e9f51e
sha256 sw.js 04463392722bcf64f7c21a50ef20198865ebafdde943fdfd23d6c21522183249
sha256 tools/app.html 596b42715c046b0b4a7d696b590a201a3002fa91dc696a251236beec319c4007
sha256 lib/sync.js 6040517358d58508b029c137ded3ecff6e3187916c8282dc5922a3d7150a403d
sha256 manifest.webmanifest bdff68df6218c7fa0be96342171d3279f5230df2af7d77529a503e2e165760ce
VERSION = 'yyt-20270101-191618'
--- app_parts check (the parts join to tools/app.html)
parts joined   596b42715c046b0b4a7d696b590a201a3002fa91dc696a251236beec319c4007  1348570 bytes, 52 parts
tools/app.html 596b42715c046b0b4a7d696b590a201a3002fa91dc696a251236beec319c4007  1348570 bytes  SAME
check passed
--- rebuild from the sources in a copy (expect only sw.js VERSION to differ)
 M sw.js
 1 file changed, 1 insertion(+), 1 deletion(-)
--- changed since the live 3.1.1.4 (3eb17f0) outside app, lib, notes and tests
 34 files changed, 46 insertions(+), 6 deletions(-)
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
| photo-priority | 26 | 26 | 0 | pass |
| pictures | 82 | 82 | 0 | pass |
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
| video | 74 | 74 | 0 | pass |
| weight | 242 | 242 | 0 | pass |

## Browser suites

| Suite | Passed | Expected | Exit | Time | Status |
|---|---|---|---|---|---|
| servings | 96 | 96 | 0 | 30 s | pass |
| kitchen-gear | 44 | 44 | 0 | 17 s | pass |
| cookmode | 126 | new check | 0 | 60 s | pass |
| inbox | 59 | 59 | 0 | 94 s | pass |
| dupes | 24 | 24 | 0 | 15 s | pass |
| tips | 16 | 16 | 0 | 9 s | pass |
| batch3-compat | 18 | new check | 0 | 6 s | pass |
| batch2-compat | 13 | new check | 0 | 7 s | pass |
| sync | 62 | new check | 0 | 130 s | pass |
| legacy-harness | 37 | new check | 0 | 83 s | pass |
| compat-matrix | 9 | new check | 0 | 8 s | pass |
| qa-blockers | 19 | new check | 0 | 17 s | pass |
| qa-v10 | 23 | new check | 0 | 59 s | pass |
| qa-v11 | 11 | new check | 0 | 17 s | pass |
| tw2-lost | 9 | new check | 0 | 4 s | pass (1 INFO) |
| home | 63 | 63 | 0 | 45 s | pass |
| foryou | 23 | new check | 0 | 29 s | pass |
| foryou-filters | 21 | new check | 0 | 8 s | pass |
| holidays | 18 | 18 | 0 | 10 s | pass |
| holidays-hub | 12 | 12 | 0 | 14 s | pass |
| holiday-tags | 19 | 19 | 0 | 11 s | pass |
| search-switch | 8 | 8 | 0 | 4 s | pass |
| tablet-bars | 27 | 27 | 0 | 20 s | pass |
| print | 28 | new check | 0 | 1 s | pass |
| print-app | 33 | 33 | 0 | 26 s | pass |
| app-preview | 78 | 78 | 0 | 162 s | pass |
| sw-preview | 28 | 28 | 0 | 25 s | pass |
| video | 100 | 100 | 0 | 88 s | pass |
| inbox-safety | 83 | 83 | 0 | 94 s | pass |
| step-amounts | 68 | new check | 0 | 32 s | pass |
| tw2-soak | 3 | 3 | 0 | 218 s | pass |
| v3 | 59 | 59 | 0 | 55 s | pass |
| library | 104 | 104 | 0 | 102 s | pass |
| library-sync | 9 | 9 | 0 | 4 s | pass |
| library-hostile | 53 | 53 | 0 | 31 s | pass |
| library-cover | 19 | 19 | 0 | 22 s | pass |
| library-pages | 36 | 36 | 0 | 23 s | pass |
| v31 | 145 | 145 | 0 | 140 s | pass |
| rotate | 59 | 59 | 0 | 119 s | pass |
| back | 111 | 111 | 0 | 192 s | pass |
| book-pictures | 69 | 69 | 0 | 93 s | pass |
| food-pictures | 31 | 31 | 0 | 14 s | pass |
| photo-priority | 21 | 21 | 0 | 24 s | pass |
| layout-new | 730 | new check | 0 | 677 s | no findings |
| layout-prev | 504 | 3.1.1.4, for comparison | 0 | 450 s | baseline only |

## Layout findings on the candidate

Each look checks: nothing wider than the screen, nothing behind the bottom bar or under the side rail, tap areas of 44 px or more (a widened tap area counts), no page or console errors. "Also in 3.1.1.4" compares with the same look on the live build.

None.

Contact sheets of every look (each size, light and dark) are in `sheets/`, every log in `logs/`.
