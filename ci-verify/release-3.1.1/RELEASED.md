# YumYum 3.1.1.4: released Jan 1, 2027

**Live since 3:01 PM Pacific.** Dave, 3:00 PM: "I authorize the production release of YumYum 3.1.1.4, commit "b7ff98e"."

| | |
|---|---|
| Release merge on `main` | `3eb17f0b4f216d035131b1c6a9528148514ad22a`, tree `1a94f5741e245751ebc4d9aaac0cb369331a78c5` (same as the approved `b7ff98e`), `index.html` SHA-256 `286b2df31d27c6ccb57ef60f463283c75dbff3b96847bbf4276f94827259b1c9` |
| Vercel production | `dpl_AswpLRidtprCiTCt5jUsfTUi7MRa`, READY |
| Rollback point | `467474a` (3.1.0.4), `dpl_99bue5T3Mc522VDkKfvuZqx8uF2e`: `git revert -m 1 3eb17f0`, only on Dave's decision, after section 5 of `../release-3.0/RUNBOOK.md` |
| Backup | Dave's file from 10:45 AM the same day (12.85 MB, 68 Yums), plus the cloud copy and its day copies |
| Cost | $0 |

## Gates
- **Nothing had moved:** `main` was still `467474a` and the candidate still `b7ff98e` right before the merge.
- **Tests, all on `b7ff98e`:** offline 35 of 35, browser 40 of 40, layout pass no findings (`ci-verify/results/run-20`); QA bot PASS (`ci-verify/qa-results/run-35`); installed app on Android 29 of 29 and newest Chromium 27 of 27 (`ci-verify/back/results/`); data drill against 3.1.0.4 both ways, 55 of 55 (`drill-results/`).
- **Unchanged from 3.1.0.4:** `crafts/`, `api/`, `lib/`, `vendor/`, `icons/`, `package.json`, `vercel.json`, the manifest and `tools/build.py`.
- ChatGPT's final review of 3.1.1.4 wasn't passed on to Claude in writing, so there's no file for it in `qa/review/`. The release went ahead on Dave's authorization.

## Checked by Claude after release, on the live site, about 3:02 PM
- GitHub Pages serves `sw.js` VERSION `yyt-20270101-110748`. Me says version 3.1.1.4.
- Back from Yums returns to Home. On 3.1.0.4 it left the app.
- Save a recipe with a name typed in: Back asks "Discard this recipe?". Keep editing kept the name, Back asked again, and Discard closed the form with nothing saved.
- The recipe finder returned three real recipes. `/api/backup` without a code answers "Missing the recovery code."
- Artistry opens.
- These were done in a clean desktop browser, with its own back command. The phone's own Back button was tested on the Android emulator before release.

## Not confirmed
- Dave's Samsung phone and tablet on 3.1.1.4.

## Not done yet
- `CLAUDE.md` on `main` still says 3.1.1 isn't released. It's a notes-only fix that goes in with the next release, because any push to `main` makes a new production deployment.
