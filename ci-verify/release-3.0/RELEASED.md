# YumYum 3.0.0.10: released Dec 29, 2026

**Live since 7:29 PM Pacific.** Dave authorized it after ChatGPT's final review, and confirmed the push before it went out.

| | |
|---|---|
| Release merge on `main` | `80e9b5b18d46f4015feec0d140dd56a6137bd917`, tree `66a957b...` (same as the candidate `334c3b3`) |
| Vercel production | `dpl_GaGah8fsRWd1m5T9MapiwMLryNGq`, READY |
| Rollback point | `1109305` (2.9.3), `dpl_ExYcXgNBo3M7KXLEobUgP4AgSH44`: `git revert -m 1 80e9b5b`, only on Dave's decision, after runbook section 5 |

## Checked by Claude, read only
- GitHub Pages serves `sw.js` VERSION `yyt-20261228-113508` and the PDF reader (pdf.js 6.5.438).
- `/api/backup` without a code answers 400 "Missing the recovery code."
- The recipe reader and rated Discover returned real recipes. Artistry's page loads and its idea search answers.
- No runtime errors from the release to 9:55 PM.
- 7:55 PM: Dave's phone pulled from the cloud copy and it matched (log: `op pull`, `ok same`). His screenshot shows the 3.0 screens and "Synced today at 7:55 PM, 68 recipes".

## Reported by Dave
- 9:55 PM: "Everything passed." Claude has the phone screenshot for check 1. The other checks are Dave's word: Vercel's free plan keeps logs for about an hour, so they weren't confirmed from the server.

## Not done yet
- `CLAUDE.md` on `main` still says 3.0 isn't released. It's a notes-only fix that waits for the next release, because any push to `main` makes a new production deployment.

## Found after release (not caused by 3.0's release, not fixed)
- Shopping list: foods starting with "Mexican" are read as cheese and merge into one item named "Mexican". `lib/pantry.js` is the same as in 2.9.3.
- Light mode: empty favorite hearts are white on a near-white card in Search and Recipes rows.
- Dave's phone shows its button bar in bright orange under the dark app. Likely the manifest's `theme_color` (`#E0431F`).
