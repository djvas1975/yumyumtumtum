# YumYum: independent browser verification on GitHub Actions

- **Commit checked:** `310ddf60168dfc5bc92b9df4ad85ecea75645ed7` (read-only; nothing built, committed or deployed from it)
- **Run:** https://github.com/djvas1975/yumyumtumtum/actions/runs/51690641166
- **Machines:** GitHub-hosted, a fresh one per suite. chromium 153.0.8010.12; node v22.24.0; runner Ubuntu 26.04.1 LTS, 4 cores
- **Network:** the live app, the live API and Gemini were blocked in /etc/hosts on every machine, so no test could reach Dave's data.

## Result

- Offline: 27 of 27 suites as expected, 1839 checks passed, 0 failed (expected 1,839 passed).
- Browser: 20 of 21 suites as expected, 595 checks passed, 2 failed (expected 21 of 21, 597 passed).
- Layout pass findings on the candidate: 100 of 330 looks; on 2.7.1 (for comparison): 204 of 260.

## Integrity

```
commit 310ddf60168dfc5bc92b9df4ad85ecea75645ed7
tree f0a1b44c767b1f3148585a496c5f7d72845560f2
sha256 index.html 088d3129068e05de7a2382d5c0e8a89c35aebf5e5c88c5127c855cb4de343217
sha256 sw.js e2bccc2fb18e75c6f7686ffa645de4b8175500b747bbeab1a4742033c6368cbd
sha256 tools/app.html 72fd163f10c78d95ec6c585ff713f5c6d99469be1f231fbac5bb9246227d8413
sha256 lib/sync.js 77ebec4509e511a2ccb4209ba924d33e1ab8a692d193d511f90bfa921673c52f
sha256 manifest.webmanifest b171f34e9d4b01df726bc0f6fc0ec87b9c6e561a416363a6ee14220b2f1819f0
VERSION = 'yyt-20261224-011206'
--- app_parts check (the parts join to tools/app.html)
parts joined   72fd163f10c78d95ec6c585ff713f5c6d99469be1f231fbac5bb9246227d8413  739159 bytes, 36 parts
tools/app.html 72fd163f10c78d95ec6c585ff713f5c6d99469be1f231fbac5bb9246227d8413  739159 bytes  SAME
check passed
--- rebuild from the sources in a copy (expect only sw.js VERSION to differ)
 M sw.js
 1 file changed, 1 insertion(+), 1 deletion(-)
--- changed since 2.7.1 (616b986) outside app, lib, notes and tests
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
| cook | 77 | 77 | 0 | pass |
| crafts | 40 | 40 | 0 | pass |
| discover | 10 | 10 | 0 | pass |
| discover-lanes | 41 | 41 | 0 | pass |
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
| reader | 50 | 50 | 0 | pass |
| similar | 17 | 17 | 0 | pass |
| supplies | 34 | 34 | 0 | pass |
| sw-preview | 63 | 63 | 0 | pass |
| sync-engine | 67 | 67 | 0 | pass |
| techniques | 35 | 35 | 0 | pass |
| timers | 17 | 17 | 0 | pass |
| video | 68 | 68 | 0 | pass |

## Browser suites

| Suite | Passed | Expected | Exit | Time | Status |
|---|---|---|---|---|---|
| sync | 60 | 60 | 0 | 130 s | pass |
| legacy-harness | 37 | 37 | 0 | 82 s | pass |
| compat-matrix | 9 | 9 | 0 | 8 s | pass |
| qa-blockers | 19 | 19 | 0 | 17 s | pass |
| qa-v10 | 23 | 23 | 0 | 59 s | pass |
| qa-v11 | 11 | 11 | 0 | 16 s | pass |
| tw2-lost | 9 | 9 | 0 | 5 s | pass (1 INFO) |
| tw2-soak | 3 / **2 failed** | 5 | ? | ? s | **CHECK** |
| batch2-compat | 13 | 13 | 0 | 7 s | pass |
| app-preview | 68 | 68 | 0 | 138 s | pass |
| sw-preview | 26 | 26 | 0 | 24 s | pass |
| home | 60 | 60 | 0 | 42 s | pass |
| foryou | 23 | 23 | 0 | 28 s | pass |
| foryou-filters | 21 | 21 | 0 | 8 s | pass |
| holidays | 18 | 18 | 0 | 10 s | pass |
| holidays-hub | 12 | 12 | 0 | 13 s | pass |
| holiday-tags | 19 | 19 | 0 | 11 s | pass |
| search-switch | 8 | 8 | 0 | 5 s | pass |
| print | 28 | 28 | 0 | 1 s | pass |
| print-app | 33 | 33 | 0 | 25 s | pass |
| video | 95 | 95 | 0 | 81 s | pass |
| layout-new | 230 / 100 with findings | new check | ? | ? s | findings, see below |
| layout-prev | 56 / 204 with findings | 2.7.1, for comparison | 0 | 185 s | baseline only () |

## Layout findings on the candidate

Each look checks: nothing wider than the screen, nothing behind the bottom bar or under the side rail, tap areas of 44 px or more (a widened tap area counts), no page or console errors. "Also in 2.7.1" compares with the same look on the live build.

| Size | Screen | Finding | Also in 2.7.1 |
|---|---|---|---|
| 360x800 | 04-foryou | tap targets under 44 px: Filter ideas 97x38, Refresh 116x38 | no |
| 360x800 | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 360x800 | 07-filtered | tap targets under 44 px: Filter ideas, 1 on 122x38, Refresh 116x38 | no |
| 360x800 | 09-holidays | tap targets under 44 px: Holidays 158x42, Seasons 158x42 | no |
| 360x800 | 11-seasons | tap targets under 44 px: Holidays 158x42, Seasons 158x42 | no |
| 360x800 | 12-recipe | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19 | yes, all |
| 360x800 | 18-search-mine | tap targets under 44 px: My Yums · 15 158x42, New ideas 158x42, Newest first 119x20 | 1 of 3 |
| 360x800 | 19-search-new | tap targets under 44 px: My Yums · 15 158x42, New ideas 158x42, Newest first 119x20 | no |
| 360x800 | all | Access to fetch at 'https://site20.com/wp-json/wp/v2/posts?slug=orange-chicken&_fields=id,link,title,content,yoast_head_json,jetpack_featured_media_url' from origin 'http://localhost:8781' has been bl | no |
| 360x800-dark | 04-foryou | tap targets under 44 px: Filter ideas 97x38, Refresh 116x38 | no |
| 360x800-dark | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 360x800-dark | 07-filtered | tap targets under 44 px: Filter ideas, 1 on 122x38, Refresh 116x38 | no |
| 360x800-dark | 09-holidays | tap targets under 44 px: Holidays 158x42, Seasons 158x42 | no |
| 360x800-dark | 11-seasons | tap targets under 44 px: Holidays 158x42, Seasons 158x42 | no |
| 360x800-dark | 12-recipe | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19 | yes, all |
| 360x800-dark | 18-search-mine | tap targets under 44 px: My Yums · 15 158x42, New ideas 158x42, Newest first 119x20 | 1 of 3 |
| 360x800-dark | 19-search-new | tap targets under 44 px: My Yums · 15 158x42, New ideas 158x42, Newest first 119x20 | no |
| 360x800-dark | all | Access to fetch at 'https://site20.com/wp-json/wp/v2/posts?slug=orange-chicken&_fields=id,link,title,content,yoast_head_json,jetpack_featured_media_url' from origin 'http://localhost:8781' has been bl | no |
| 390x844 | 04-foryou | tap targets under 44 px: Filter ideas 97x38, Refresh 116x38 | no |
| 390x844 | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 390x844 | 07-filtered | tap targets under 44 px: Filter ideas, 1 on 122x38, Refresh 116x38 | no |
| 390x844 | 09-holidays | tap targets under 44 px: Holidays 173x42, Seasons 173x42 | no |
| 390x844 | 11-seasons | tap targets under 44 px: Holidays 173x42, Seasons 173x42 | no |
| 390x844 | 12-recipe | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19, Ingredients 114x34 | yes, all |
| 390x844 | 18-search-mine | tap targets under 44 px: My Yums · 15 173x42, New ideas 173x42, Newest first 119x20 | 1 of 3 |
| 390x844 | 19-search-new | tap targets under 44 px: My Yums · 15 173x42, New ideas 173x42, Newest first 119x20 | no |
| 390x844 | all | Access to fetch at 'https://site20.com/wp-json/wp/v2/posts?slug=orange-chicken&_fields=id,link,title,content,yoast_head_json,jetpack_featured_media_url' from origin 'http://localhost:8781' has been bl | no |
| 390x844-dark | 04-foryou | tap targets under 44 px: Filter ideas 97x38, Refresh 116x38 | no |
| 390x844-dark | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | yes, all |
| 390x844-dark | 07-filtered | tap targets under 44 px: Filter ideas, 1 on 122x38, Refresh 116x38 | no |
| 390x844-dark | 09-holidays | tap targets under 44 px: Holidays 173x42, Seasons 173x42 | no |
| 390x844-dark | 11-seasons | tap targets under 44 px: Holidays 173x42, Seasons 173x42 | no |
| 390x844-dark | 12-recipe | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19, Ingredients 114x34 | yes, all |
| 390x844-dark | 18-search-mine | tap targets under 44 px: My Yums · 15 173x42, New ideas 173x42, Newest first 119x20 | 1 of 3 |
| 390x844-dark | 19-search-new | tap targets under 44 px: My Yums · 15 173x42, New ideas 173x42, Newest first 119x20 | no |
| 390x844-dark | all | Access to fetch at 'https://site20.com/wp-json/wp/v2/posts?slug=orange-chicken&_fields=id,link,title,content,yoast_head_json,jetpack_featured_media_url' from origin 'http://localhost:8781' has been bl | no |
| 412x915 | 04-foryou | tap targets under 44 px: Filter ideas 97x38, Refresh 116x38 | no |
| 412x915 | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | 3 of 4 |
| 412x915 | 07-filtered | tap targets under 44 px: Filter ideas, 1 on 122x38, Refresh 116x38 | no |
| 412x915 | 09-holidays | tap targets under 44 px: Holidays 184x42, Seasons 184x42 | no |
| 412x915 | 11-seasons | tap targets under 44 px: Holidays 184x42, Seasons 184x42 | no |
| 412x915 | 12-recipe | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19, Ingredients 114x34 | yes, all |
| 412x915 | 18-search-mine | tap targets under 44 px: My Yums · 15 184x42, New ideas 184x42, Newest first 119x20 | 1 of 3 |
| 412x915 | 19-search-new | tap targets under 44 px: My Yums · 15 184x42, New ideas 184x42, Newest first 119x20 | no |
| 412x915 | all | Access to fetch at 'https://site20.com/wp-json/wp/v2/posts?slug=orange-chicken&_fields=id,link,title,content,yoast_head_json,jetpack_featured_media_url' from origin 'http://localhost:8781' has been bl | no |
| 412x915-dark | 04-foryou | tap targets under 44 px: Filter ideas 97x38, Refresh 116x38 | no |
| 412x915-dark | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | 3 of 4 |
| 412x915-dark | 07-filtered | tap targets under 44 px: Filter ideas, 1 on 122x38, Refresh 116x38 | no |
| 412x915-dark | 09-holidays | tap targets under 44 px: Holidays 184x42, Seasons 184x42 | no |
| 412x915-dark | 11-seasons | tap targets under 44 px: Holidays 184x42, Seasons 184x42 | no |
| 412x915-dark | 12-recipe | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19, Ingredients 114x34 | yes, all |
| 412x915-dark | 18-search-mine | tap targets under 44 px: My Yums · 15 184x42, New ideas 184x42, Newest first 119x20 | 1 of 3 |
| 412x915-dark | 19-search-new | tap targets under 44 px: My Yums · 15 184x42, New ideas 184x42, Newest first 119x20 | no |
| 412x915-dark | all | Access to fetch at 'https://site20.com/wp-json/wp/v2/posts?slug=orange-chicken&_fields=id,link,title,content,yoast_head_json,jetpack_featured_media_url' from origin 'http://localhost:8781' has been bl | no |
| 800x1280 | 04-foryou | tap targets under 44 px: Filter ideas 97x38, Refresh 116x38 | no |
| 800x1280 | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | no |
| 800x1280 | 07-filtered | tap targets under 44 px: Filter ideas, 1 on 122x38, Refresh 116x38 | no |
| 800x1280 | 09-holidays | tap targets under 44 px: Holidays 334x42, Seasons 334x42 | no |
| 800x1280 | 11-seasons | tap targets under 44 px: Holidays 334x42, Seasons 334x42 | no |
| 800x1280 | 12-recipe | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19, Ingredients 114x34 | 7 of 8 |
| 800x1280 | 13-recipe-bottom | behind the bottom bar: Saved Dec 25, 2026 · American ends at 1240, bar starts at 1201 | no |
| 800x1280 | 18-search-mine | tap targets under 44 px: My Yums · 15 334x42, New ideas 334x42, Newest first 119x20 | 1 of 3 |
| 800x1280 | 19-search-new | tap targets under 44 px: My Yums · 15 334x42, New ideas 334x42, Newest first 119x20 | no |
| 800x1280 | 20-me-sync-off | tap targets under 44 px: Add 57x38 | yes, all |
| 800x1280 | 22-me-synced | tap targets under 44 px: Add 57x38 | yes, all |
| 800x1280 | 25-me-bottom | tap targets under 44 px: Add 57x38 | yes, all |
| 800x1280 | all | Access to fetch at 'https://site21.com/wp-json/wp/v2/posts?slug=instant-pot-pot-roast&_fields=id,link,title,content,yoast_head_json,jetpack_featured_media_url' from origin 'http://localhost:8781' has  | no |
| 800x1280-dark | 04-foryou | tap targets under 44 px: Filter ideas 97x38, Refresh 116x38 | no |
| 800x1280-dark | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | no |
| 800x1280-dark | 07-filtered | tap targets under 44 px: Filter ideas, 1 on 122x38, Refresh 116x38 | no |
| 800x1280-dark | 09-holidays | tap targets under 44 px: Holidays 334x42, Seasons 334x42 | no |
| 800x1280-dark | 11-seasons | tap targets under 44 px: Holidays 334x42, Seasons 334x42 | no |
| 800x1280-dark | 12-recipe | tap targets under 44 px: Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44, Main dishes 117x32, Change 55x19, Ingredients 114x34 | 7 of 8 |
| 800x1280-dark | 13-recipe-bottom | behind the bottom bar: Saved Dec 25, 2026 · American ends at 1240, bar starts at 1201 | no |
| 800x1280-dark | 18-search-mine | tap targets under 44 px: My Yums · 15 334x42, New ideas 334x42, Newest first 119x20 | 1 of 3 |
| 800x1280-dark | 19-search-new | tap targets under 44 px: My Yums · 15 334x42, New ideas 334x42, Newest first 119x20 | no |
| 800x1280-dark | 20-me-sync-off | tap targets under 44 px: Add 57x38 | yes, all |
| 800x1280-dark | 22-me-synced | tap targets under 44 px: Add 57x38 | yes, all |
| 800x1280-dark | 25-me-bottom | tap targets under 44 px: Add 57x38 | yes, all |
| 800x1280-dark | all | Access to fetch at 'https://site21.com/wp-json/wp/v2/posts?slug=instant-pot-pot-roast&_fields=id,link,title,content,yoast_head_json,jetpack_featured_media_url' from origin 'http://localhost:8781' has  | no |
| 1280x800 | 04-foryou | tap targets under 44 px: Filter ideas 97x38, Refresh 116x38 | no |
| 1280x800 | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | 3 of 4 |
| 1280x800 | 07-filtered | tap targets under 44 px: Filter ideas, 1 on 122x38, Refresh 116x38 | no |
| 1280x800 | 09-holidays | tap targets under 44 px: Holidays 458x42, Seasons 458x42 | no |
| 1280x800 | 11-seasons | tap targets under 44 px: Holidays 458x42, Seasons 458x42 | no |
| 1280x800 | 12-recipe | tap targets under 44 px: A whole turkey roasted with herb b 688x22, Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44 | yes, all |
| 1280x800 | 13-recipe-bottom | behind the bottom bar: Saved Dec 25, 2026 · American ends at 760, bar starts at 721 | no |
| 1280x800 | 18-search-mine | tap targets under 44 px: My Yums · 15 458x42, New ideas 458x42, Newest first 119x20 | no |
| 1280x800 | 19-search-new | tap targets under 44 px: My Yums · 15 458x42, New ideas 458x42, Newest first 119x20 | no |
| 1280x800 | all | Access to fetch at 'https://site21.com/wp-json/wp/v2/posts?slug=instant-pot-pot-roast&_fields=id,link,title,content,yoast_head_json,jetpack_featured_media_url' from origin 'http://localhost:8781' has  | no |
| 1280x800-dark | 04-foryou | tap targets under 44 px: Filter ideas 97x38, Refresh 116x38 | no |
| 1280x800-dark | 05-foryou-bottom | tap targets under 44 px: Food Network 154x34, Allrecipes 124x34, Simply Recipes 163x34, Serious Eats 143x34 | 3 of 4 |
| 1280x800-dark | 07-filtered | tap targets under 44 px: Filter ideas, 1 on 122x38, Refresh 116x38 | no |
| 1280x800-dark | 09-holidays | tap targets under 44 px: Holidays 458x42, Seasons 458x42 | no |
| 1280x800-dark | 11-seasons | tap targets under 44 px: Holidays 458x42, Seasons 458x42 | no |
| 1280x800-dark | 12-recipe | tap targets under 44 px: A whole turkey roasted with herb b 688x22, Rate 1 out of 5 40x44, Rate 2 out of 5 40x44, Rate 3 out of 5 40x44, Rate 4 out of 5 40x44, Rate 5 out of 5 40x44 | yes, all |
| 1280x800-dark | 13-recipe-bottom | behind the bottom bar: Saved Dec 25, 2026 · American ends at 760, bar starts at 721 | no |
| 1280x800-dark | 18-search-mine | tap targets under 44 px: My Yums · 15 458x42, New ideas 458x42, Newest first 119x20 | no |
| 1280x800-dark | 19-search-new | tap targets under 44 px: My Yums · 15 458x42, New ideas 458x42, Newest first 119x20 | no |
| 1280x800-dark | all | Access to fetch at 'https://site21.com/wp-json/wp/v2/posts?slug=instant-pot-pot-roast&_fields=id,link,title,content,yoast_head_json,jetpack_featured_media_url' from origin 'http://localhost:8781' has  | no |

Contact sheets of every look (each size, light and dark) are in `sheets/`, every log in `logs/`.
