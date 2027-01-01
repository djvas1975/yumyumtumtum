# Run 17, one suite rerun

Written by Claude, Jan 1, 2027. `summary.md` is the first attempt and is unchanged. The rerun's own summary couldn't be committed because run 17's files were already on the branch, so this is copied from its log.

- **First attempt:** `batch2-compat` had 1 failure of 13, "both still say Synced".
- **Rerun, attempt 2, same commit (`291c190`), fresh machine:** all 13 passed. Browser total: 39 of 39 suites, 1,660 checks passed, 0 failed. https://github.com/djvas1975/yumyumtumtum/actions/runs/53109579427 (job 164469493468, report 164469784331)

**Why it failed once:** the app starts a sync by itself about 2.6 s after it's opened, and says "busy" while it runs (about 4 ms here). The test asked at that moment. Three seconds later both devices said Synced, with no changes, photos or questions waiting.

**Same on 3.1.0.3:** status read every millisecond after opening, three times on each build:

| Build | Busy at | Done at |
| --- | --- | --- |
| 3.1.0.3 | 2610, 2627, 2621 ms | 2614, 2631, 2625 ms |
| 3.1.0.4 | 2615, 2629, 2613 ms | 2619, 2633, 2617 ms |

In repeated local runs 3.1.0.4 hit it 2 times in 72 and 3.1.0.3 didn't in 67. It's a 4 ms window, so that count alone proves nothing either way; the table does. No sync code changed: only the version number differs in `tools/app/71-sync.js`, and `lib/sync.js` and `api/` are identical.

**Later, test only:** this suite should wait for a running sync before it asks, as `tests/sync.playwright.js` already does.
