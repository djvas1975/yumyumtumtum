# YumYum 3.0: backup, release and rollback runbook v1.0

Dec 29, 2026. Written by Claude for Dave and ChatGPT.

**Status:** 3.0.0.10 is a release candidate (ChatGPT, Dec 29). It is **not** approved for production. Production is 2.9.3. Nothing is merged or deployed, and no release commit exists yet.

## 0. What would be released

| | |
|---|---|
| Candidate (frozen) | `yumyum-3.0` = `334c3b33f545db33fe00b0e035701600cec080d8`, tree `66a957ba6df873ae30fde4fb370ef98c0012a949`, page SHA-256 `40dcb82a…8a73`, `sw.js` VERSION `yyt-20261228-113508` |
| Live now (rollback point) | `main` = `110930591ed12eeae3063c030f74432d180659bb` (2.9.3), Vercel `dpl_ExYcXgNBo3M7KXLEobUgP4AgSH44` |
| Same in both, byte for byte | `api/backup.js`, `lib/sync.js` |
| New on the phone | a second storage for book files (`yumyum-books`) and an offline copy of the reader's libraries (`yylib-1`). The recipes' own storage keeps its version number |
| Changed on the server | `api/discover.js`, `api/cook.js`. A 2.9.3 phone that hasn't updated yet still gets answers; What can I cook looks at fewer sites (47 of 66) |
| Cost | $0 |

## 1. Gates, in order

| Gate | What | Who |
|---|---|---|
| F | The candidate is still `334c3b3`, `main` is still `1109305` | Claude, read only |
| Q | Bot, regression and the 2.9.3 ↔ 3.0 drill all pass on `334c3b3` (`qa/HANDOFF.md`) | Claude, reviewed by ChatGPT |
| B | Backups (section 2) | **Dave**, about 2 minutes a device |
| A | Dave writes **"release 3.0"**. That accepts that section 4 is checked right after release | **Dave** |

## 2. Backup (Dave, right before)

On the phone, and the tablet if it's there, in the live app:

1. ☐ Me › Sync & backup › **Sync now**. Wait for **Synced**. Note the recipe count.
2. ☐ More › **Review** is empty. If it isn't, answer each item first.
3. ☐ Me › Backup file › **Download backup**. Keep the file. This is the recovery copy.

Never share the sync code, including with Claude.

Claude checks the store's metadata (read only). Dec 29: 100 files, 13.0 MB, production only, quota not exceeded.

## 3. Release (Claude, only after F, Q, B and A)

1. `git merge --no-ff` of `334c3b3` into `main`. Check that the merge's tree is `66a957b…`. If it isn't, stop.
2. Push `main`.
3. After about 2 minutes, read only: GitHub Pages serves `sw.js` VERSION `yyt-20261228-113508` and `vendor/r1/pdf/pdf.min.mjs`; Vercel production is READY on the merge; `/api/backup` without a code answers "Missing the recovery code"; `/crafts/` loads.
4. No other push to `main` until section 4 is done, so 2.9.3 stays one step away.

## 4. Samsung smoke checks (Dave, about 6 minutes; the only things no test can reach)

**Phone**

1. ☐ Close YumYum fully and open it online, twice. Me shows **3.0.0.10**, and Sync now says **Synced** with the same recipe count.
2. ☐ Open one of your own recipes with a photo. It looks right.
3. ☐ Share a recipe link from TikTok, Instagram or Chrome to YumYum. It lands in the Inbox. Save it.
4. ☐ Recipes › Books: add one of your cookbooks with the file picker, and convert one recipe.

**Tablet, when you have it**

5. ☐ Open it online, twice. Me shows **3.0.0.10** and **Synced**, and the recipe you saved in step 3 is there.
6. ☐ Tap Save a recipe, type a name, put the keyboard away, tap **Yum it**. Then delete that recipe. It stays gone on the phone too.

**Stop and send a screenshot if:** the count changes, Review fills up by itself, a recipe disappears or comes back, or it doesn't say Synced while online.

## 5. Rollback (only on Dave's decision)

**First:** on each device, look at Review and download a fresh backup. Dave decides each open item.

**Then Claude:** `git revert -m 1 <the merge>` and push. The phone goes back to 2.9.3 the next time it's opened online.

**What happens to the data** (tested, see `drill-results/`): every recipe, photo, collection and setting stays, including what was saved on 3.0 with no connection. Recipes from cookbooks stay as normal recipes. Not visible on 2.9.3, but kept: the bookshelf, the book page beside a recipe, and Weight (it shows amounts as written). They come back if 3.0 is released again.
