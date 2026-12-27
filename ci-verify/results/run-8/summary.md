# YumYum: independent browser verification on GitHub Actions

- **Commit checked:** `552550336c9e315e076ca519d2eed9177a3267fc` (read-only; nothing built, committed or deployed from it)
- **Run:** https://github.com/djvas1975/yumyumtumtum/actions/runs/52178402946
- **Machines:** GitHub-hosted, a fresh one per suite. chromium 153.0.8010.12; node v22.24.0; runner Ubuntu 26.04.1 LTS, 4 cores
- **Network:** the live app, the live API and Gemini were blocked in /etc/hosts on every machine, so no test could reach Dave's data.

## Result

- Offline: 34 of 34 suites as expected, 2334 checks passed, 0 failed (expected 2,334 passed).
- Browser: 36 of 36 suites as expected, 1420 checks passed, 0 failed (expected 36 of 36, 953 passed).
- Layout pass findings on the candidate: 112 of 450 looks; on 2.8.1 (for comparison): 120 of 350.

## Integrity

```
commit 552550336c9e315e076ca519d2eed9177a3267fc
tree f7644afd9bb21527c5bc6d787be078e1b870fcec
sha256 index.html fb15621c27e71440ade28ad6a87d0259c06ae62bb80fda549095463482b20e9b
sha256 sw.js ad4d89f38cfb0623ff486ccab2bb30d3334567e323cb23f6fa1506af29d9d825
sha256 tools/app.html af4d9aa59bc65d6a0c224c7a2f97ba3ba5a745d2f745232a636fcfcdbc328635
sha256 lib/sync.js 0d9ebd29726d5bb47c9ccdcfe7248e703ad26c882c4e2a43d966e13e25819d20
sha256 manifest.webmanifest b171f34e9d4b01df726bc0f6fc0ec87b9c6e561a416363a6ee14220b2f1819f0
VERSION = 'yyt-20261227-135708'
--- app_parts check (the parts join to tools/app.html)
parts joined   af4d9aa59bc65d6a0c224c7a2f97ba3ba5a745d2f745232a636fcfcdbc328635  1184720 bytes, 50 parts
tools/app.html af4d9aa59bc65d6a0c224c7a2f97ba3ba5a745d2f745232a636fcfcdbc328635  1184720 bytes  SAME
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
| books | 0 | 0 | 0 | pass |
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
| quality | 0 | 0 | 0 | pass |
| reader | 50 | 50 | 0 | pass |
| similar | 17 | 17 | 0 | pass |
| supplies | 34 | 34 | 0 | pass |
| sw-preview | 64 | 64 | 0 | pass |
| sync-engine | 69 | 69 | 0 | pass |
| techniques | 69 | 69 | 0 | pass |
| timers | 17 | 17 | 0 | pass |
| video | 68 | 68 | 0 | pass |
| weight | 0 | 0 | 0 | pass |

## Browser suites

| Suite | Passed | Expected | Exit | Time | Status |
|---|---|---|---|---|---|
| servings | 96 | 96 | 0 | 28 s | pass |
| kitchen-gear | 44 | 44 | 0 | 17 s | pass |
| cookmode | 126 | new check | 0 | 59 s | pass |
| inbox | 59 | 59 | 0 | 96 s | pass |
| dupes | 24 | 24 | 0 | 15 s | pass |
| tips | 16 | 16 | 0 | 8 s | pass |
| batch3-compat | 18 | new check | 0 | 6 s | pass |
| batch2-compat | 13 | new check | 0 | 7 s | pass |
| sync | 62 | new check | 0 | 129 s | pass |
| legacy-harness | 37 | new check | 0 | 82 s | pass |
| compat-matrix | 9 | new check | 0 | 8 s | pass |
| qa-blockers | 19 | new check | 0 | 16 s | pass |
| qa-v10 | 23 | new check | 0 | 59 s | pass |
| qa-v11 | 11 | new check | 0 | 17 s | pass |
| tw2-lost | 9 | new check | 0 | 5 s | pass (1 INFO) |
| home | 63 | 63 | 0 | 44 s | pass |
| foryou | 23 | new check | 0 | 28 s | pass |
| foryou-filters | 21 | new check | 0 | 8 s | pass |
| holidays | 18 | 18 | 0 | 10 s | pass |
| holidays-hub | 12 | 12 | 0 | 13 s | pass |
| holiday-tags | 19 | 19 | 0 | 11 s | pass |
| search-switch | 8 | 8 | 0 | 4 s | pass |
| tablet-bars | 27 | 27 | 0 | 20 s | pass |
| print | 28 | new check | 0 | 2 s | pass |
| print-app | 33 | 33 | 0 | 26 s | pass |
| app-preview | 78 | 78 | 0 | 158 s | pass |
| sw-preview | 28 | 28 | 0 | 25 s | pass |
| video | 100 | 100 | 0 | 89 s | pass |
| inbox-safety | 83 | 83 | 0 | 94 s | pass |
| step-amounts | 68 | new check | 0 | 30 s | pass |
| tw2-soak | 3 | 3 | 0 | 213 s | pass |
| v3 | 59 | 59 | 0 | 54 s | pass |
| library | 102 | 102 | 0 | 91 s | pass |
| library-sync | 9 | 9 | 0 | 5 s | pass |
| library-hostile | 53 | 53 | 0 | 31 s | pass |
| library-cover | 19 | 19 | 0 | 23 s | pass |
| layout-new | 338 / 112 with findings | new check | 1 | 403 s | findings, see below |
| layout-prev | 230 / 120 with findings | 2.8.1, for comparison | 0 | 306 s | baseline only () |

## Layout findings on the candidate

Each look checks: nothing wider than the screen, nothing behind the bottom bar or under the side rail, tap areas of 44 px or more (a widened tap area counts), no page or console errors. "Also in 2.8.1" compares with the same look on the live build.

| Size | Screen | Finding | Also in 2.8.1 |
|---|---|---|---|
| 360x800 | home-refresh | could not run: no Refresh button on Home | no |
| 360x800 | 04-foryou | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all (some on another screen) |
| 360x800 | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 360x800 | filter | could not run: no Filter button | no |
| 360x800 | idea | could not run: no idea card | no |
| 360x800 | 13-recipe-bottom | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19 | yes, all (some on another screen) |
| 360x800 | 18-search-mine | tap targets under 44 px: Newest first 119x20 | yes, all |
| 360x800 | 19-search-new | tap targets under 44 px: Newest first 119x20 | yes, all |
| 360x800 | 12b-recipe-ingredients | tap targets under 44 px: Swaps for Butter 84x36, Swaps for Fresh herbs 84x36 | yes, all (some on another screen) |
| 360x800 | 26-recipe-2x | tap targets under 44 px: Swaps for Fresh herbs 84x36 | yes, all (some on another screen) |
| 360x800 | 27-recipe-metric | tap targets under 44 px: Swaps for Fresh herbs 84x36 | yes, all (some on another screen) |
| 360x800-dark | home-refresh | could not run: no Refresh button on Home | no |
| 360x800-dark | 04-foryou | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all (some on another screen) |
| 360x800-dark | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 360x800-dark | filter | could not run: no Filter button | no |
| 360x800-dark | idea | could not run: no idea card | no |
| 360x800-dark | 13-recipe-bottom | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19 | yes, all (some on another screen) |
| 360x800-dark | 18-search-mine | tap targets under 44 px: Newest first 119x20 | yes, all |
| 360x800-dark | 19-search-new | tap targets under 44 px: Newest first 119x20 | yes, all |
| 360x800-dark | 12b-recipe-ingredients | tap targets under 44 px: Swaps for Butter 84x36, Swaps for Fresh herbs 84x36 | yes, all (some on another screen) |
| 360x800-dark | 26-recipe-2x | tap targets under 44 px: Swaps for Fresh herbs 84x36 | yes, all (some on another screen) |
| 360x800-dark | 27-recipe-metric | tap targets under 44 px: Swaps for Fresh herbs 84x36 | yes, all (some on another screen) |
| 390x844 | home-refresh | could not run: no Refresh button on Home | no |
| 390x844 | 04-foryou | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all (some on another screen) |
| 390x844 | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 390x844 | filter | could not run: no Filter button | no |
| 390x844 | idea | could not run: no idea card | no |
| 390x844 | 13-recipe-bottom | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19 | yes, all (some on another screen) |
| 390x844 | 18-search-mine | tap targets under 44 px: Newest first 119x20 | yes, all |
| 390x844 | 19-search-new | tap targets under 44 px: Newest first 119x20 | yes, all |
| 390x844 | 12b-recipe-ingredients | tap targets under 44 px: Swaps for Fresh herbs 84x36, Swaps for Fresh herbs 84x36 | yes, all |
| 390x844 | 26-recipe-2x | tap targets under 44 px: Swaps for Fresh herbs 84x36 | yes, all (some on another screen) |
| 390x844 | 27-recipe-metric | tap targets under 44 px: Swaps for Fresh herbs 84x36 | yes, all (some on another screen) |
| 390x844-dark | home-refresh | could not run: no Refresh button on Home | no |
| 390x844-dark | 04-foryou | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all (some on another screen) |
| 390x844-dark | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 390x844-dark | filter | could not run: no Filter button | no |
| 390x844-dark | idea | could not run: no idea card | no |
| 390x844-dark | 13-recipe-bottom | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19 | yes, all (some on another screen) |
| 390x844-dark | 18-search-mine | tap targets under 44 px: Newest first 119x20 | yes, all |
| 390x844-dark | 19-search-new | tap targets under 44 px: Newest first 119x20 | yes, all |
| 390x844-dark | 12b-recipe-ingredients | tap targets under 44 px: Swaps for Fresh herbs 84x36, Swaps for Fresh herbs 84x36 | yes, all |
| 390x844-dark | 26-recipe-2x | tap targets under 44 px: Swaps for Fresh herbs 84x36 | yes, all (some on another screen) |
| 390x844-dark | 27-recipe-metric | tap targets under 44 px: Swaps for Fresh herbs 84x36 | yes, all (some on another screen) |
| 412x915 | home-refresh | could not run: no Refresh button on Home | no |
| 412x915 | 04-foryou | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all (some on another screen) |
| 412x915 | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 412x915 | filter | could not run: no Filter button | no |
| 412x915 | idea | could not run: no idea card | no |
| 412x915 | 12-recipe | tap targets under 44 px: Swaps for Onion 84x36 | yes, all (some on another screen) |
| 412x915 | 13-recipe-bottom | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19 | yes, all (some on another screen) |
| 412x915 | 18-search-mine | tap targets under 44 px: Newest first 119x20 | yes, all |
| 412x915 | 19-search-new | tap targets under 44 px: Newest first 119x20 | yes, all |
| 412x915 | 12b-recipe-ingredients | tap targets under 44 px: Swaps for Fresh herbs 84x36, Swaps for Fresh herbs 84x36 | yes, all |
| 412x915-dark | home-refresh | could not run: no Refresh button on Home | no |
| 412x915-dark | 04-foryou | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all (some on another screen) |
| 412x915-dark | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 412x915-dark | filter | could not run: no Filter button | no |
| 412x915-dark | idea | could not run: no idea card | no |
| 412x915-dark | 12-recipe | tap targets under 44 px: Swaps for Onion 84x36 | yes, all (some on another screen) |
| 412x915-dark | 13-recipe-bottom | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19 | yes, all (some on another screen) |
| 412x915-dark | 18-search-mine | tap targets under 44 px: Newest first 119x20 | yes, all |
| 412x915-dark | 19-search-new | tap targets under 44 px: Newest first 119x20 | yes, all |
| 412x915-dark | 12b-recipe-ingredients | tap targets under 44 px: Swaps for Fresh herbs 84x36, Swaps for Fresh herbs 84x36 | yes, all |
| 800x1280 | home-refresh | could not run: no Refresh button on Home | no |
| 800x1280 | 04-foryou | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all (some on another screen) |
| 800x1280 | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 800x1280 | filter | could not run: no Filter button | no |
| 800x1280 | idea | could not run: no idea card | no |
| 800x1280 | 12-recipe | tap targets under 44 px: Swaps for Fresh herbs 84x36 | yes, all (some on another screen) |
| 800x1280 | 13-recipe-bottom | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19 | yes, all (some on another screen) |
| 800x1280 | 18-search-mine | tap targets under 44 px: Newest first 119x20 | yes, all |
| 800x1280 | 19-search-new | tap targets under 44 px: Newest first 119x20 | yes, all |
| 800x1280 | 25-me-bottom | tap targets under 44 px: Add 57x38 | yes, all |
| 800x1280 | 12b-recipe-ingredients | tap targets under 44 px: Swaps for Butter 84x36 | yes, all (some on another screen) |
| 800x1280 | 26-recipe-2x | tap targets under 44 px: Swaps for Fresh herbs 84x36 | yes, all (some on another screen) |
| 800x1280 | 27-recipe-metric | tap targets under 44 px: Swaps for Fresh herbs 84x36 | yes, all (some on another screen) |
| 800x1280 | 38-me-gemini | tap targets under 44 px: Add 57x38 | yes, all (some on another screen) |
| 800x1280-dark | home-refresh | could not run: no Refresh button on Home | no |
| 800x1280-dark | 04-foryou | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all (some on another screen) |
| 800x1280-dark | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 800x1280-dark | filter | could not run: no Filter button | no |
| 800x1280-dark | idea | could not run: no idea card | no |
| 800x1280-dark | 12-recipe | tap targets under 44 px: Swaps for Fresh herbs 84x36 | yes, all (some on another screen) |
| 800x1280-dark | 13-recipe-bottom | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19 | yes, all (some on another screen) |
| 800x1280-dark | 18-search-mine | tap targets under 44 px: Newest first 119x20 | yes, all |
| 800x1280-dark | 19-search-new | tap targets under 44 px: Newest first 119x20 | yes, all |
| 800x1280-dark | 25-me-bottom | tap targets under 44 px: Add 57x38 | yes, all |
| 800x1280-dark | 12b-recipe-ingredients | tap targets under 44 px: Swaps for Butter 84x36 | yes, all (some on another screen) |
| 800x1280-dark | 26-recipe-2x | tap targets under 44 px: Swaps for Fresh herbs 84x36 | yes, all (some on another screen) |
| 800x1280-dark | 27-recipe-metric | tap targets under 44 px: Swaps for Fresh herbs 84x36 | yes, all (some on another screen) |
| 800x1280-dark | 38-me-gemini | tap targets under 44 px: Add 57x38 | yes, all (some on another screen) |
| 1280x800 | home-refresh | could not run: no Refresh button on Home | no |
| 1280x800 | 04-foryou | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all (some on another screen) |
| 1280x800 | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 1280x800 | filter | could not run: no Filter button | no |
| 1280x800 | idea | could not run: no idea card | no |
| 1280x800 | 13-recipe-bottom | tap targets under 44 px: A whole turkey roasted with herb b 688x22, Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19 | 6 of 8 (some on another screen) |
| 1280x800 | 18-search-mine | tap targets under 44 px: Newest first 119x20 | yes, all |
| 1280x800 | 19-search-new | tap targets under 44 px: Newest first 119x20 | yes, all |
| 1280x800 | 12b-recipe-ingredients | tap targets under 44 px: Swaps for Fresh herbs 84x36, Swaps for Fresh herbs 84x36 | yes, all |
| 1280x800 | 38-me-gemini | tap targets under 44 px: Add 57x38 | no |
| 1280x800-dark | home-refresh | could not run: no Refresh button on Home | no |
| 1280x800-dark | 04-foryou | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all (some on another screen) |
| 1280x800-dark | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 1280x800-dark | filter | could not run: no Filter button | no |
| 1280x800-dark | idea | could not run: no idea card | no |
| 1280x800-dark | 13-recipe-bottom | tap targets under 44 px: A whole turkey roasted with herb b 688x22, Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19 | 6 of 8 (some on another screen) |
| 1280x800-dark | 18-search-mine | tap targets under 44 px: Newest first 119x20 | yes, all |
| 1280x800-dark | 19-search-new | tap targets under 44 px: Newest first 119x20 | yes, all |
| 1280x800-dark | 12b-recipe-ingredients | tap targets under 44 px: Swaps for Fresh herbs 84x36, Swaps for Fresh herbs 84x36 | yes, all |
| 1280x800-dark | 38-me-gemini | tap targets under 44 px: Add 57x38 | no |

Contact sheets of every look (each size, light and dark) are in `sheets/`, every log in `logs/`.
