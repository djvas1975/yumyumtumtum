# YumYum: independent browser verification on GitHub Actions

- **Commit checked:** `bdcd209cddc6071e73869e6cf42c67988bf9a7ab` (read-only; nothing built, committed or deployed from it)
- **Run:** https://github.com/djvas1975/yumyumtumtum/actions/runs/51749333693
- **Machines:** GitHub-hosted, a fresh one per suite. chromium 153.0.8010.12; node v22.24.0; runner Ubuntu 26.04.1 LTS, 4 cores
- **Network:** the live app, the live API and Gemini were blocked in /etc/hosts on every machine, so no test could reach Dave's data.

## Result

- Offline: 31 of 31 suites as expected, 2169 checks passed, 0 failed (expected 2,169 passed).
- Browser: 30 of 31 suites as expected, 1139 checks passed, 1 failed (expected 31 of 31, 1,140 passed).
- Layout pass findings on the candidate: 110 of 480 looks; on 2.8.1 (for comparison): 120 of 350.

## Integrity

```
commit bdcd209cddc6071e73869e6cf42c67988bf9a7ab
tree 57ae23f19b8cb7717df4d43fdc3e3e91ad358559
sha256 index.html b5f980ad29a6d4f3d70d317a30713383f7d38c4112f8a17c3f17b88d4af1db77
sha256 sw.js 80b637f5ae043f481ff07f0bd24876558c8fb1f6744b7290b31f332dfca7f74b
sha256 tools/app.html b40d088c19cac6929cd8870b5735b53482c5a1d530750ffbcdfa67141c7419b9
sha256 lib/sync.js 0d9ebd29726d5bb47c9ccdcfe7248e703ad26c882c4e2a43d966e13e25819d20
sha256 manifest.webmanifest b171f34e9d4b01df726bc0f6fc0ec87b9c6e561a416363a6ee14220b2f1819f0
VERSION = 'yyt-20261224-233757'
--- app_parts check (the parts join to tools/app.html)
parts joined   b40d088c19cac6929cd8870b5735b53482c5a1d530750ffbcdfa67141c7419b9  917904 bytes, 45 parts
tools/app.html b40d088c19cac6929cd8870b5735b53482c5a1d530750ffbcdfa67141c7419b9  917904 bytes  SAME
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
| app-preview | 74 | 74 | 0 | 140 s | pass |
| batch2-compat | 13 | 13 | 0 | 7 s | pass |
| batch3-compat | 18 | 18 | 0 | 7 s | pass |
| compat-matrix | 9 | 9 | 0 | 9 s | pass |
| cookmode | 126 | 126 | 0 | 62 s | pass |
| dupes | 24 | 24 | 0 | 15 s | pass |
| foryou-filters | 21 | 21 | 0 | 8 s | pass |
| foryou | 23 | 23 | 0 | 28 s | pass |
| holiday-tags | 19 | 19 | 0 | 11 s | pass |
| holidays-hub | 12 | 12 | 0 | 14 s | pass |
| holidays | 18 | 18 | 0 | 9 s | pass |
| home | 60 | 60 | 0 | 40 s | pass |
| inbox-safety | 72 | 72 | 0 | 68 s | pass |
| inbox | 59 | 59 | 0 | 94 s | pass |
| kitchen-gear | 44 | 44 | 0 | 16 s | pass |
| legacy-harness | 37 | 37 | 0 | 82 s | pass |
| print-app | 33 | 33 | 0 | 25 s | pass |
| print | 28 | 28 | 0 | 1 s | pass |
| qa-blockers | 19 | 19 | 0 | 16 s | pass |
| qa-v10 | 23 | 23 | 0 | 59 s | pass |
| qa-v11 | 11 | 11 | 0 | 17 s | pass |
| search-switch | 8 | 8 | 0 | 4 s | pass |
| servings | 96 | 96 | 0 | 27 s | pass |
| step-amounts | 51 | 51 | 0 | 23 s | pass |
| sw-preview | 28 | 28 | 0 | 25 s | pass |
| sync | 59 / **1 failed** | 60 | 1 | 130 s | **CHECK** |
| tablet-bars | 27 | 27 | 0 | 21 s | pass |
| tips | 15 | 15 | 0 | 9 s | pass |
| tw2-lost | 9 | 9 | 0 | 5 s | pass (1 INFO) |
| tw2-soak | 3 | 3 | 0 | 216 s | pass |
| video | 100 | 100 | 0 | 90 s | pass |
| layout-new | 370 / 110 with findings | new check | 1 | 445 s | findings, see below |
| layout-prev | 230 / 120 with findings | 2.8.1, for comparison | 0 | 306 s | baseline only () |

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
| 800x1280 | 30-cook-prep | tap targets under 44 px: Technique tip · Thawing meat and p 404x36 | no |
| 800x1280 | 31-cook-prep-bottom | tap targets under 44 px: Technique tip · Thawing meat and p 404x36 | no |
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
| 800x1280-dark | 30-cook-prep | tap targets under 44 px: Technique tip · Thawing meat and p 404x36 | no |
| 800x1280-dark | 31-cook-prep-bottom | tap targets under 44 px: Technique tip · Thawing meat and p 404x36 | no |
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
| 1280x800 | 30-cook-prep | tap targets under 44 px: Technique tip · Thawing meat and p 404x36 | no |
| 1280x800 | 31-cook-prep-bottom | tap targets under 44 px: Technique tip · Thawing meat and p 404x36 | no |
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
| 1280x800-dark | 30-cook-prep | tap targets under 44 px: Technique tip · Thawing meat and p 404x36 | no |
| 1280x800-dark | 31-cook-prep-bottom | tap targets under 44 px: Technique tip · Thawing meat and p 404x36 | no |
| 1280x800-dark | 35-yums-inbox | tap targets under 44 px: New 89x38 | yes, all (some on another screen) |
| 1280x800-dark | all | Access to fetch at 'https://site21.com/wp-json/wp/v2/posts?slug=instant-pot-pot-roast&_fields=id,link,title,content,yoast_head_json,jetpack_featured_media_url' from origin 'http://localhost:8781' has  | yes, all |

Contact sheets of every look (each size, light and dark) are in `sheets/`, every log in `logs/`.
