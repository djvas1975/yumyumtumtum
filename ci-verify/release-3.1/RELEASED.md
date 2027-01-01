# YumYum 3.1.0.4: released Jan 1, 2027

**Live since 9:59 AM Pacific.** Dave approved the build at 1:10 AM after his device checks, and authorized the release at 9:57 AM: "Yes release now".

| | |
|---|---|
| Release merge on `main` | `467474af385b63fb0273636230ea9553967ae3f7`, tree `aa49b1f0...` (same as the approved `291c190`), `index.html` SHA-256 `35ad1016...` |
| Vercel production | `dpl_99bue5T3Mc522VDkKfvuZqx8uF2e`, READY |
| Rollback point | `80e9b5b` (3.0.0.10), `dpl_GaGah8fsRWd1m5T9MapiwMLryNGq`: `git revert -m 1 467474a`, only on Dave's decision, after section 5 of `../release-3.0/RUNBOOK.md` |
| Cost | $0 |

## Evidence before release, all on `291c190`
- Offline 35 of 35; browser 39 of 39, one after a rerun (`ci-verify/results/run-17`, with `RERUN.md`).
- QA bot PASS (`ci-verify/qa-results/run-32`).
- Data drill, 3.0.0.10 and 3.1 both ways, 55 of 55 (`drill-results/`, in the commits from before the 3.1.1 runs).
- `crafts/`, `api/`, `lib/sync.js`, `vendor/`, `package.json` and `vercel.json` are the same as in 3.0.0.10.

## Checked by Claude after release, read only, about 10:40 AM
- GitHub Pages serves `sw.js` VERSION `yyt-20261231-234106`.
- The live app opens in a clean browser with the 3.1 screens: Your Yums, and a recipe with ingredients first, Serves and Units. Finding a similar recipe returned a real one from Delish.
- `/api/backup` without a code answers "Missing the recovery code."
- Artistry opens.
- No server errors in the 40 minutes after release.

## Dave's phone, from his screenshot, 10:45 AM
- "Synced today at 10:45 AM, 68 Yums". It was 68 recipes after the 3.0 release, so nothing is missing. The word Yums shows it runs 3.1.
- He downloaded a backup file (12.85 MB). He wasn't asked to do that before this release, unlike for 3.0.
- The phone's button bar is still orange. 3.1 makes it dark, but that comes from the installed app's own settings, which Chrome updates later by itself.

## Not confirmed
- Dave's tablet on the live 3.1.0.4.

## Not done yet
- `CLAUDE.md` on `main` still says 3.1 isn't released. It's a notes-only fix that goes in with the next release, because any push to `main` makes a new production deployment.
