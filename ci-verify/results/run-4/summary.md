# YumYum: independent browser verification on GitHub Actions

- **Commit checked:** `ca92a0051c52854df46c480d17e305f8f142af1a` (read-only; nothing built, committed or deployed from it)
- **Run:** https://github.com/djvas1975/yumyumtumtum/actions/runs/51751639231
- **Machines:** GitHub-hosted, a fresh one per suite. chromium 153.0.8010.12; node v22.24.0; runner Ubuntu 26.04.1 LTS, 4 cores
- **Network:** the live app, the live API and Gemini were blocked in /etc/hosts on every machine, so no test could reach Dave's data.

## Result

- Offline: 31 of 31 suites as expected, 2169 checks passed, 0 failed (expected 2,169 passed).
- Browser: 30 of 31 suites as expected, 1132 checks passed, 0 failed (expected 31 of 31, 1,141 passed).
- Layout pass findings on the candidate: 102 of 480 looks; on 2.8.1 (for comparison): 120 of 350.

## Integrity

```
commit ca92a0051c52854df46c480d17e305f8f142af1a
tree 30d531efcb0c6aae635fcd3ca4c27ab77c804f4c
sha256 index.html e7fa4d24e54cd38e178b3388cdd693e18c0eb326ad089a5df48507ad794599d2
sha256 sw.js a4a51e4ce7a340ab2bd83fe1fa1c9dd1e54ffff12981205a8efb1b6e3eefbcfb
sha256 tools/app.html 39f8cf3ed19ad0485120c1189be9e69eb566bca6ac58a720a22f6a7c8cfaee2c
sha256 lib/sync.js 0d9ebd29726d5bb47c9ccdcfe7248e703ad26c882c4e2a43d966e13e25819d20
sha256 manifest.webmanifest b171f34e9d4b01df726bc0f6fc0ec87b9c6e561a416363a6ee14220b2f1819f0
VERSION = 'yyt-20261224-235302'
--- app_parts check (the parts join to tools/app.html)
parts joined   39f8cf3ed19ad0485120c1189be9e69eb566bca6ac58a720a22f6a7c8cfaee2c  917975 bytes, 45 parts
tools/app.html 39f8cf3ed19ad0485120c1189be9e69eb566bca6ac58a720a22f6a7c8cfaee2c  917975 bytes  SAME
check passed
--- rebuild from the sources in a copy (expect only sw.js VERSION to differ)
 M sw.js
 1 file changed, 1 insertion(+), 1 deletion(-)
--- changed since the live 2.8.1 (96613b6; run 1 compared with 2.7.1, 616b986) outside app, lib, notes and tests
(blank line above = nothing)
node v22.24.0
runner Ubuntu 26.04.1 LTS
```

## Offline suites

| Suite | Passed | Expected | Exit | Status |
|---|---|---|---|---|
| backup | 38 | 38 | 0 | pass |
| backup.contract | 33 | 33 | 0 | pass |
| captions | 63 | 63 | 0 | pass |
| convert | 104 | 104 | 0 | pass |
| cook | 77 | 77 | 0 | pass |
| cookmode | 34 | 34 | 0 | pass |
| crafts | 40 | 40 | 0 | pass |
| discover | 10 | 10 | 0 | pass |
| discover-lanes | 41 | 41 | 0 | pass |
| dupes | 51 | 51 | 0 | pass |
| holidays | 31 | 31 | 0 | pass |
| holidays-yum | 40 | 40 | 0 | pass |
| kitchen | 83 | 83 | 0 | pass |
| list | 17 | 17 | 0 | pass |
| music | 71 | 71 | 0 | pass |
| practice | 24 | 24 | 0 | pass |
| preserve | 10 | 10 | 0 | pass |
| preview-isolation | 736 | 736 | 0 | pass |
| print | 50 | 50 | 0 | pass |
| qa-blockers | 42 | 42 | 0 | pass |
| qa-v10 | 47 | 47 | 0 | pass |
| qa-v11 | 35 | 35 | 0 | pass |
| qty | 120 | 120 | 0 | pass |
| reader | 50 | 50 | 0 | pass |
| similar | 17 | 17 | 0 | pass |
| supplies | 34 | 34 | 0 | pass |
| sw-preview | 63 | 63 | 0 | pass |
| sync-engine | 69 | 69 | 0 | pass |
| techniques | 54 | 54 | 0 | pass |
| timers | 17 | 17 | 0 | pass |
| video | 68 | 68 | 0 | pass |

## Browser suites

| Suite | Passed | Expected | Exit | Time | Status |
|---|---|---|---|---|---|
| app-preview | 74 | 74 | 0 | 141 s | pass |
| batch2-compat | 13 | 13 | 0 | 7 s | pass |
| batch3-compat | 18 | 18 | 0 | 7 s | pass |
| compat-matrix | missing | 9 | ? | ? s | **CHECK** |
| cookmode | 126 | 126 | 0 | 61 s | pass |
| dupes | 24 | 24 | 0 | 15 s | pass |
| foryou-filters | 21 | 21 | 0 | 7 s | pass |
| foryou | 23 | 23 | 0 | 29 s | pass |
| holiday-tags | 19 | 19 | 0 | 11 s | pass |
| holidays-hub | 12 | 12 | 0 | 14 s | pass |
| holidays | 18 | 18 | 0 | 9 s | pass |
| home | 60 | 60 | 0 | 42 s | pass |
| inbox-safety | 72 | 72 | 0 | 66 s | pass |
| inbox | 59 | 59 | 0 | 94 s | pass |
| kitchen-gear | 44 | 44 | 0 | 17 s | pass |
| legacy-harness | 37 | 37 | 0 | 82 s | pass |
| print-app | 33 | 33 | 0 | 26 s | pass |
| print | 28 | 28 | 0 | 1 s | pass |
| qa-blockers | 19 | 19 | 0 | 17 s | pass |
| qa-v10 | 23 | 23 | 0 | 59 s | pass |
| qa-v11 | 11 | 11 | 0 | 16 s | pass |
| search-switch | 8 | 8 | 0 | 5 s | pass |
| servings | 96 | 96 | 0 | 27 s | pass |
| step-amounts | 51 | 51 | 0 | 23 s | pass |
| sw-preview | 28 | 28 | 0 | 25 s | pass |
| sync | 60 | 60 | 0 | 128 s | pass |
| tablet-bars | 27 | 27 | 0 | 20 s | pass |
| tips | 16 | 16 | 0 | 9 s | pass |
| tw2-lost | 9 | 9 | 0 | 4 s | pass (1 INFO) |
| tw2-soak | 3 | 3 | 0 | 215 s | pass |
| video | 100 | 100 | 0 | 88 s | pass |
| layout-new | 378 / 102 with findings | new check | 1 | 449 s | findings, see below |
| layout-prev | 230 / 120 with findings | 2.8.1, for comparison | 0 | 303 s | baseline only () |

## Layout findings on the candidate

Each look checks: nothing wider than the screen, nothing behind the bottom bar or under the side rail, tap areas of 44 px or more (a widened tap area counts), no page or console errors. "Also in 2.8.1" compares with the same look on the live build.

| Size | Screen | Finding | Also in 2.8.1 |
|---|---|---|---|
| 360x800 | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 360x800 | 12-recipe | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19 | yes, all |
| 360x800 | 18-search-mine | tap targets under 44 px: Newest first 119x20 | yes, all |
| 360x800 | 19-search-new | tap targets under 44 px: Newest first 119x20 | yes, all |
| 360x800 | 12b-recipe-ingredients | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30, Swaps for Fresh herbs 76x30, Swaps for Broth 76x30, Swaps for Butter 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 360x800 | 25b-yums | tap targets under 44 px: New 89x38 | yes, all |
| 360x800 | 26-recipe-2x | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 360x800 | 27-recipe-metric | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 360x800 | 35-yums-inbox | tap targets under 44 px: New 89x38 | yes, all (some on another screen) |
| 360x800 | all | Access to fetch at 'https://site20.com/wp-json/wp/v2/posts?slug=orange-chicken&_fields=id,link,title,content,yoast_head_json,jetpack_featured_media_url' from origin 'http://localhost:8781' has been bl | yes, all |
| 360x800-dark | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 360x800-dark | 12-recipe | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19 | yes, all |
| 360x800-dark | 18-search-mine | tap targets under 44 px: Newest first 119x20 | yes, all |
| 360x800-dark | 19-search-new | tap targets under 44 px: Newest first 119x20 | yes, all |
| 360x800-dark | 12b-recipe-ingredients | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30, Swaps for Fresh herbs 76x30, Swaps for Broth 76x30, Swaps for Butter 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 360x800-dark | 25b-yums | tap targets under 44 px: New 89x38 | yes, all |
| 360x800-dark | 26-recipe-2x | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 360x800-dark | 27-recipe-metric | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 360x800-dark | 35-yums-inbox | tap targets under 44 px: New 89x38 | yes, all (some on another screen) |
| 360x800-dark | all | Access to fetch at 'https://site20.com/wp-json/wp/v2/posts?slug=orange-chicken&_fields=id,link,title,content,yoast_head_json,jetpack_featured_media_url' from origin 'http://localhost:8781' has been bl | yes, all |
| 390x844 | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 390x844 | 12-recipe | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19 | yes, all |
| 390x844 | 18-search-mine | tap targets under 44 px: Newest first 119x20 | yes, all |
| 390x844 | 19-search-new | tap targets under 44 px: Newest first 119x20 | yes, all |
| 390x844 | 12b-recipe-ingredients | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30, Swaps for Fresh herbs 76x30, Swaps for Broth 76x30, Swaps for Butter 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 390x844 | 25b-yums | tap targets under 44 px: New 89x38 | yes, all |
| 390x844 | 26-recipe-2x | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 390x844 | 27-recipe-metric | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 390x844 | 35-yums-inbox | tap targets under 44 px: New 89x38 | yes, all (some on another screen) |
| 390x844 | all | Access to fetch at 'https://site20.com/wp-json/wp/v2/posts?slug=orange-chicken&_fields=id,link,title,content,yoast_head_json,jetpack_featured_media_url' from origin 'http://localhost:8781' has been bl | yes, all |
| 390x844-dark | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 390x844-dark | 12-recipe | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19 | yes, all |
| 390x844-dark | 18-search-mine | tap targets under 44 px: Newest first 119x20 | yes, all |
| 390x844-dark | 19-search-new | tap targets under 44 px: Newest first 119x20 | yes, all |
| 390x844-dark | 12b-recipe-ingredients | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30, Swaps for Fresh herbs 76x30, Swaps for Broth 76x30, Swaps for Butter 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 390x844-dark | 25b-yums | tap targets under 44 px: New 89x38 | yes, all |
| 390x844-dark | 26-recipe-2x | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 390x844-dark | 27-recipe-metric | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 390x844-dark | 35-yums-inbox | tap targets under 44 px: New 89x38 | yes, all (some on another screen) |
| 390x844-dark | all | Access to fetch at 'https://site20.com/wp-json/wp/v2/posts?slug=orange-chicken&_fields=id,link,title,content,yoast_head_json,jetpack_featured_media_url' from origin 'http://localhost:8781' has been bl | yes, all |
| 412x915 | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 412x915 | 12-recipe | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19, Ingredients 114x34 | yes, all |
| 412x915 | 18-search-mine | tap targets under 44 px: Newest first 119x20 | yes, all |
| 412x915 | 19-search-new | tap targets under 44 px: Newest first 119x20 | yes, all |
| 412x915 | 12b-recipe-ingredients | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30, Swaps for Fresh herbs 76x30, Swaps for Broth 76x30, Swaps for Butter 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 412x915 | 25b-yums | tap targets under 44 px: New 89x38 | yes, all |
| 412x915 | 26-recipe-2x | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 412x915 | 27-recipe-metric | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 412x915 | 35-yums-inbox | tap targets under 44 px: New 89x38 | yes, all (some on another screen) |
| 412x915 | all | Access to fetch at 'https://site20.com/wp-json/wp/v2/posts?slug=orange-chicken&_fields=id,link,title,content,yoast_head_json,jetpack_featured_media_url' from origin 'http://localhost:8781' has been bl | yes, all |
| 412x915-dark | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 412x915-dark | 12-recipe | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19, Ingredients 114x34 | yes, all |
| 412x915-dark | 18-search-mine | tap targets under 44 px: Newest first 119x20 | yes, all |
| 412x915-dark | 19-search-new | tap targets under 44 px: Newest first 119x20 | yes, all |
| 412x915-dark | 12b-recipe-ingredients | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30, Swaps for Fresh herbs 76x30, Swaps for Broth 76x30, Swaps for Butter 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 412x915-dark | 25b-yums | tap targets under 44 px: New 89x38 | yes, all |
| 412x915-dark | 26-recipe-2x | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 412x915-dark | 27-recipe-metric | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 412x915-dark | 35-yums-inbox | tap targets under 44 px: New 89x38 | yes, all (some on another screen) |
| 412x915-dark | all | Access to fetch at 'https://site20.com/wp-json/wp/v2/posts?slug=orange-chicken&_fields=id,link,title,content,yoast_head_json,jetpack_featured_media_url' from origin 'http://localhost:8781' has been bl | yes, all |
| 800x1280 | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 800x1280 | 12-recipe | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19, Ingredients 114x34 | yes, all |
| 800x1280 | 18-search-mine | tap targets under 44 px: Newest first 119x20 | yes, all |
| 800x1280 | 19-search-new | tap targets under 44 px: Newest first 119x20 | yes, all |
| 800x1280 | 12b-recipe-ingredients | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30, Swaps for Fresh herbs 76x30, Swaps for Broth 76x30, Swaps for Butter 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 800x1280 | 25b-yums | tap targets under 44 px: New 89x38 | yes, all |
| 800x1280 | 26-recipe-2x | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30, Swaps for Fresh herbs 76x30, Swaps for Broth 76x30, Swaps for Butter 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 800x1280 | 27-recipe-metric | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30, Swaps for Fresh herbs 76x30, Swaps for Broth 76x30, Swaps for Butter 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 800x1280 | 35-yums-inbox | tap targets under 44 px: New 89x38 | yes, all (some on another screen) |
| 800x1280 | 38-me-gemini | tap targets under 44 px: Add 57x38 | yes, all (some on another screen) |
| 800x1280 | all | Access to fetch at 'https://site21.com/wp-json/wp/v2/posts?slug=instant-pot-pot-roast&_fields=id,link,title,content,yoast_head_json,jetpack_featured_media_url' from origin 'http://localhost:8781' has  | yes, all |
| 800x1280-dark | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 800x1280-dark | 12-recipe | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19, Ingredients 114x34 | yes, all |
| 800x1280-dark | 18-search-mine | tap targets under 44 px: Newest first 119x20 | yes, all |
| 800x1280-dark | 19-search-new | tap targets under 44 px: Newest first 119x20 | yes, all |
| 800x1280-dark | 12b-recipe-ingredients | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30, Swaps for Fresh herbs 76x30, Swaps for Broth 76x30, Swaps for Butter 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 800x1280-dark | 25b-yums | tap targets under 44 px: New 89x38 | yes, all |
| 800x1280-dark | 26-recipe-2x | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30, Swaps for Fresh herbs 76x30, Swaps for Broth 76x30, Swaps for Butter 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 800x1280-dark | 27-recipe-metric | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30, Swaps for Fresh herbs 76x30, Swaps for Broth 76x30, Swaps for Butter 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 800x1280-dark | 35-yums-inbox | tap targets under 44 px: New 89x38 | yes, all (some on another screen) |
| 800x1280-dark | 38-me-gemini | tap targets under 44 px: Add 57x38 | yes, all (some on another screen) |
| 800x1280-dark | all | Access to fetch at 'https://site21.com/wp-json/wp/v2/posts?slug=instant-pot-pot-roast&_fields=id,link,title,content,yoast_head_json,jetpack_featured_media_url' from origin 'http://localhost:8781' has  | yes, all |
| 1280x800 | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 1280x800 | 12-recipe | tap targets under 44 px: A whole turkey roasted with herb b 688x22 | yes, all |
| 1280x800 | 18-search-mine | tap targets under 44 px: Newest first 119x20 | yes, all |
| 1280x800 | 19-search-new | tap targets under 44 px: Newest first 119x20 | yes, all |
| 1280x800 | 12b-recipe-ingredients | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30, Swaps for Fresh herbs 76x30, Swaps for Broth 76x30, Swaps for Butter 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 1280x800 | 25b-yums | tap targets under 44 px: New 89x38 | yes, all |
| 1280x800 | 26-recipe-2x | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 1280x800 | 27-recipe-metric | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 1280x800 | 35-yums-inbox | tap targets under 44 px: New 89x38 | yes, all (some on another screen) |
| 1280x800 | all | Access to fetch at 'https://site21.com/wp-json/wp/v2/posts?slug=instant-pot-pot-roast&_fields=id,link,title,content,yoast_head_json,jetpack_featured_media_url' from origin 'http://localhost:8781' has  | yes, all |
| 1280x800-dark | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 1280x800-dark | 12-recipe | tap targets under 44 px: A whole turkey roasted with herb b 688x22 | yes, all |
| 1280x800-dark | 18-search-mine | tap targets under 44 px: Newest first 119x20 | yes, all |
| 1280x800-dark | 19-search-new | tap targets under 44 px: Newest first 119x20 | yes, all |
| 1280x800-dark | 12b-recipe-ingredients | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30, Swaps for Fresh herbs 76x30, Swaps for Broth 76x30, Swaps for Butter 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 1280x800-dark | 25b-yums | tap targets under 44 px: New 89x38 | yes, all |
| 1280x800-dark | 26-recipe-2x | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 1280x800-dark | 27-recipe-metric | tap targets under 44 px: Swaps for Onion 76x30, Swaps for Lemon 76x30, Swaps for Garlic 76x30, Swaps for Fresh herbs 76x30, Swaps for Fresh herbs 76x30 | yes, all (some on another screen) |
| 1280x800-dark | 35-yums-inbox | tap targets under 44 px: New 89x38 | yes, all (some on another screen) |
| 1280x800-dark | all | Access to fetch at 'https://site21.com/wp-json/wp/v2/posts?slug=instant-pot-pot-roast&_fields=id,link,title,content,yoast_head_json,jetpack_featured_media_url' from origin 'http://localhost:8781' has  | yes, all |

Contact sheets of every look (each size, light and dark) are in `sheets/`, every log in `logs/`.
