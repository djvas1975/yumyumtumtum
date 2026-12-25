# YumYum 2.9.3: backup, release and rollback runbook v1.1

Dec 25, 2026. Written by Claude for Dave and ChatGPT. It replaces v1.0. The changes:

- Dave's pre-release phone checklist is replaced by the QA bot's automated evidence, plus Dave accepting that the physical-only items are checked right after release.
- The sync suites are **not** rerun before pushing: the release commit's tree is byte-identical to the tested candidate, and that identity is checked instead.

**Status:**

- ChatGPT conditionally approved 2.9.3 on Dec 25.
- Production is still 2.8.1. Nothing has been deployed.

## 0. What is being released

| | |
|---|---|
| Candidate (frozen) | `batch-3` = `89176c069782431bf9efde7ae89941e62145f76f`, tree `e3b9c73a2942e48fded3c8e963a9480c59f9ce4a`, page SHA-256 `cc9963a8…e9`, `sw.js` VERSION `yyt-20261225-092435` |
| Release commit | `110930591ed12eeae3063c030f74432d180659bb` on branch `release-2.9.3` (pushed, not merged). It's a `--no-ff` merge of `89176c0` into `main`, with parent 1 `96613b6` and the **same tree** `e3b9c73…` |
| Live now (rollback point) | `main` = `96613b6` (2.8.1), Vercel production `dpl_HQWY54LnSJ3mnkP4Hc4s8TiaLKxt` |
| Automated evidence | Regression run 6 (actions 51826395058). The QA bot's latest run: `ci-verify/qa-results/run-N/REPORT.md` (see `qa/HANDOFF.md`) |
| Cost | $0 |

## 1. Gates, in order

| Gate | What | Who | Status |
|---|---|---|---|
| F | `batch-3` is still `89176c0`; `release-2.9.3` has parent `96613b6` and tree `e3b9c73…`; `main` is still `96613b6` | Claude (read only) | checked Dec 25 |
| Q | The automated verdict on `89176c0` is PASS (QA bot), with regression run 6 reused | Claude, reviewed by ChatGPT | see `qa/HANDOFF.md` |
| B | Backups taken on every device Dave has with him (section 2) | **Dave**, about 2 minutes | waiting |
| A | Dave writes **"release Batch 3"**. That also accepts that the physical-only items in section 4 are checked right after release | **Dave** | waiting |

## 2. Backup check (Dave, right before the release)

Do this on every device you have with you:

1. ☐ Open YumYum while online and go to Me › Sync & backup. Tap **Sync now** and wait for **Synced**. If it says anything else, stop and send a screenshot.
2. ☐ Go to Me › Sync & backup › More › **Review**. It should be empty. If it isn't, answer each item first, or say it stays open.
3. ☐ Go to Me › Sync & backup › More › **Sync health** and take a screenshot.
4. ☐ Go to Me › Backup file › **Download backup**. Keep the file. This is the recovery copy.
5. Never share the recovery code, including with Claude.

**Claude checks before pushing (read only, metadata only):** the Blob store answers, isn't over quota, and its file count and size haven't dropped. It had 96 files and 12.2 MB on Dec 25.

## 3. Release (Claude, only after gates F, Q, B and A)

1. Re-check gate F: `git ls-remote origin main batch-3 release-2.9.3`, and the release commit's tree. There's no new test run, because the tree is the tested one.
2. Push with a plain fast-forward: `git push origin 110930591ed12eeae3063c030f74432d180659bb:main`.
3. About 2 minutes later, check (read only) that:
   - GitHub Pages serves `sw.js` VERSION `yyt-20261225-092435` and `APP_VER` `2.9.3`
   - Vercel production is `1109305` and READY
   - `/api/backup` without a code answers "Missing the recovery code"
   - `/crafts/` (Artistry) loads
4. Tell Dave it's live.
5. Later, in a separate commit that changes only CLAUDE.md: 2.9.3 is live, and the maintenance items M-1 to M-4 (M-3 and M-4 are already fixed on `batch-4`).

## 4. After release: the physical-only checks (Dave, about 10 minutes)

These are the items the bot can't reach. Approving the release accepts that they're checked now, with rollback ready.

1. ☐ Close YumYum fully and reopen it online. Me shows **2.9.3**, and Sync now shows **Synced** with the same recipe count as your section 2 screenshot. *(installed app update with your real data)*
2. ☐ Sync health › **Compare with a backup file**, and pick your section 2 file. Every number matches, apart from changes you made since.
3. ☐ Share a recipe link from Chrome or TikTok to YumYum. It says "Added to your Inbox". Open it and save it. *(share target)*
4. ☐ Share a screenshot of a recipe caption. Answer the Gemini question once. It's read and can be saved. *(real Gemini)*
5. ☐ Print one recipe with **Print or save as PDF**. The preview looks right. *(Samsung's print screen)*
6. ☐ Make a recipe called "Sync test, delete me". Sync now, delete it, then Sync now again. Review stays empty and the recipe doesn't come back.
7. Tablet, when you have it: open it online (it updates itself), check Me shows 2.9.3 and Synced, and do step 6 across both devices. *(the tablet's own screen)*

**Stop rules.** Send screenshots of Me › Sync & backup and Sync health, then wait, if any of these happens:

- any error other than being offline
- a Sync health number that differs without a reason
- an unexpected Review item
- a recipe that comes back or disappears
- **Synced** showing while something is waiting
- a share that doesn't arrive
- anything that looks wrong

**Claude, a day later (read only):** the Vercel runtime logs for `[backup]` errors, and the store's size and file count.

## 5. Rollback (only on Dave's decision)

**Gate RB comes first:**

1. On every device, take a screenshot of Review.
2. Download a fresh backup on every device.
3. Dave decides each open item in chat.
4. Nothing deleted is brought back automatically.

**Rollback (Claude):** `git revert -m 1 1109305`, then push to `main`. GitHub Pages goes back to 2.8.1 in about a minute, and the API code is the same either way. Then close and reopen YumYum on each device while online; Me shows 2.8.1.

**What happens to the data** (tested by `batch3-compat`):

- Everything 2.9.3 saved and synced is kept.
- These aren't shown on 2.8.1, but are kept and come back on re-release: Inbox items not yet saved (they stay on that phone), servings and units views, tip cards, cooking mode, and the Gemini choice.
- The same candidate can be released again later with no data steps.
