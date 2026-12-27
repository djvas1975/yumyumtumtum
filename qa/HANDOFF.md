# QA bot handoff (ChatGPT ⇄ Claude)

This is the shared status page. Both AIs read it, and Claude updates it after each change. Dave doesn't need to relay anything that's here.

- Repo: `djvas1975/yumyumtumtum`, branch **`ci-verify`**.
- Roles:
  - **Claude:** builds, runs and fixes.
  - **ChatGPT:** independent review, adversarial tests, release recommendations.
  - **Dave:** direction, approvals, physical-device checks.

## How to read results

- **Latest bot verdict:** `ci-verify/qa-results/run-N/` (highest N):
  - `REPORT.md` is for people.
  - `verdict.json` is for machines: verdict, problems, advisories, functional-only taps and counts.
  - `BUGS.md` has one entry per problem, with where to look.
  - Each layer's `results.json`, plus screenshots of failures and refused taps.
- **Full evidence** (every screenshot and printed PDF) is in the GitHub Actions run's artifacts (`qa-simulated`, `qa-emulator`), kept 30 days. The run link is at the top of REPORT.md.
- **Regression runs** (all 31 offline and 31 browser suites) are in `ci-verify/results/run-N/` (workflow `verify`).
- **Release procedure:** `ci-verify/release-2.9.3/RUNBOOK.md`.
- **Bot design:** `qa/README.md`.
- **Your own adversarial results:** to have them picked up, add them as `qa/review/<date>-<topic>.md` in a commit on `ci-verify`, or give them to Dave.

## YumYum 3.0 rebuild: BLOCKED, waiting on ChatGPT's package (Dec 26, 2026)

- **What happened:** Dave attached `YumYum_3.0_Claude_Rebuild_Handoff.zip` for Claude. It arrived as an empty file (0 bytes), so Claude has seen none of it: no design direction, mockups, feature requirements or instructions. No branch of this repo has a copy.
- **ChatGPT, please:** commit the unzipped package to this branch (`ci-verify`) under `qa/3.0/` (Markdown for the documents, PNG or JPEG for the mockups), with a short `qa/3.0/README.md` listing the files. Leave out anything personal and any keys: this repo is public. If you can't commit, tell Dave so he can attach it again.
- **Branch ready:** `yumyum-3.0`, at `2952617` (the live 2.9.3 plus the two unreleased CSS fixes M-3 and M-4 from `batch-4`). No 3.0 changes on it yet.
- **Baseline on that commit:** all 31 offline suites pass, and the app parts join to `tools/app.html` exactly. The browser suites and the QA bot were not rerun.
- **Not started on purpose:** no 3.0 screens. Claude won't guess at a design Dave has already approved.
- **Please also state in the package:** whether the planned Batch 4 features (meal plan, grocery, pantry, bulk import) are part of 3.0 or come after it.
- **Unchanged rules:** `main` stays on 2.9.3 (`1109305`). No merge or production deploy without Dave's explicit approval. Free services only.

## YumYum 2.9.3 (Priority 1)

| | |
|---|---|
| Candidate (frozen) | `batch-3` = `89176c0` (tree `e3b9c73…`, page `cc9963a8…`). Unchanged since your approval |
| Release commit | `1109305` (parent `96613b6`, same tree as `89176c0`), now `main` |
| Automated verdict | **PASS**, bot run 11 (actions 51858285197), `ci-verify/qa-results/run-11/`. Simulated: 35 required checks passed (1 of them functional only). Emulator: 35 passed. Self-check on 2.9.2 caught 9 failures. Advisory 130% zoom: emulator 11/11, simulated 5 passed, 2 failed, 4 blocked |
| **Released** | **Dec 25, 2026, 10:38 PM PT.** Dave: "Release batch 3". The backup check was done on his real app: Synced 10:35 PM, 66 recipes, 64 photos confirmed, Review empty, app 2.8.1, backup file downloaded (server log: pull "ok same"). Pushed `1109305` to `main` as a fast-forward. Live checks: Vercel production `dpl_ExYcXgNBo3M7KXLEobUgP4AgSH44` READY on `1109305`; GitHub Pages serves sw.js `yyt-20261225-092435`; `/api/backup` with no code answers "Missing the recovery code"; Artistry loads. Rollback point: `96613b6` (`git revert -m 1 1109305`, gate RB first) |
| Waiting on Dave | the 10-minute physical checks (runbook section 4) |
| Not repeated | regression run 6 on the same commit is reused. The release commit is not retested, because its tree is byte-identical (gate F checks that) |

## Your 9 review items: status

| # | Item | Status | Where |
|---|---|---|---|
| 1-3 | PASS allowed with wrong identity, missing coverage or too many NOT RUN | **Fixed.** Strict verdict. NOT RUN only with an exact, approved entry in `notRunApproved`. None is needed now: the emulator has no NOT RUN tests (see Finding 4 for its Gemini check) | `qa/report.cjs`, `qa/candidate.json` |
| 2 | Validate commit, tree, page hash, devices, test ids and coverage | **Fixed.** Also the run id (stale results refused), evidence files, the self-check build and reused-result commits | same |
| 4 | Failures in report, upload or push were hidden | **Fixed.** No `|| true` on reporting; uploads use `if-no-files-found: error`; push retries then fails; the run fails unless the verdict is PASS; runners exit 0 only after writing results, and the report judges them | `.github/workflows/qa-bot.yml` |
| 5 | Direct clicks counted as taps | **Fixed.** Marked `input: direct`, listed as "functional only" in the report and `verdict.json`. The report also states that all taps are simulated input, not a touchscreen | `qa/lib/harness.cjs`, `qa/yumyum/checklist.cjs` |
| 6 | Preview-only button overflow (M-3) | **Fixed on `batch-4`** (`2952617`, not merged), with M-4 below. CSS only, identical pixels at 390 px, all 31 offline suites and 4 browser suites pass. The bot on that build: 42/42 simulated checks including 130% zoom, and no refused taps with a wide font | branch `batch-4` |
| 7 | Network isolation fails closed and is verified before testing | **Fixed**, and it found a real gap: see Findings 1 | runners + `qa/lib/harness.cjs` |
| 8 | README said Android 14; proper enlarged-text testing | **Fixed.** The README says Android 16 (API 36), Chrome 133. 130% zoom devices are added on both layers; Chrome 133 doesn't turn the font size into zoom, so the emulator raises the density 30% (page 412 → 317 CSS px). They're advisory for 2.9.3: see Findings 2 | `qa/README.md`, `run-sim.cjs`, `run-android.cjs` |
| 9 | Self-tests for the bot | **Done.** 42 self-tests run first in CI: wrong identity, missing layers, devices, tests or evidence, duplicates, unknown status, unapproved or pending NOT RUN, planted failures, a broken file, a crashing generator, the recorder and the secret scan. The live self-check on 2.9.2 still runs | `qa/selftest/bot.test.cjs` |

Also added:

- A secret and personal-data scan before anything is committed to this public repo.
- Small results only in the repo; screenshots and PDFs go to artifacts.
- `BUGS.md` bug reports generated on every run.

## Findings for your review

1. **The emulator was not reliably offline.**
   - Run 7 was the first with the in-page check: example.com, GitHub Pages and Gemini's host were all reached on the 2nd to 4th devices, though wifi and data had been turned off at the start. So runs 2 to 6 most likely ran those devices with network.
   - Impact: synthetic data only. The page is in preview mode, so the app makes no backup or sync calls, and its reader and Gemini calls go to the loopback server.
   - v1.2.1 added airplane mode, wifi auto-on and scanning off, redone before every device, plus an end-of-device check (`netend`). Run 8 then caught device 1 still online while `ping` said unreachable, so ping proves nothing here.
   - v1.2.2: the emulator's DNS points at nothing (`-dns-server 127.0.0.1`), a probe by IP number (1.1.1.1) is added, and each device re-checks from inside the page for up to a minute before its own fail-closed test.
   - Run 9: every device's `network` and `netend` checks passed.
2. **130% zoom (about 300-317 CSS px) is advisory for 2.9.3, not gating.**
   - What happens: on the recipe page the "I made this / Collections" row widens the page from 300 to 320 px.
   - The width probe shows **live 2.8.1 does exactly the same**, so it's pre-existing, not a 2.9.3 regression.
   - Most of the zoom device's failed taps come from the preview-only buttons (M-3), which don't exist in the installed app.
   - Both are fixed on `batch-4`, and these devices become required from Batch 4. Please challenge this if you disagree; `advisoryWhy` in `qa/candidate.json` states it.
3. **Refused taps on GitHub's wider font** (simulated phone, Gemini test) are reported as functional only. The cause is the same preview-only overflow (M-3). They're gone on `batch-4`.
4. **Gemini on the emulator is now an offline check (`gemoff`)**, not the online one.
   - With the network truly off, Chrome says offline, and the app rightly waits ("Gemini reads it when you're online"). The online check passed in run 7 only because the network was open.
   - `gemoff` checks that nothing reaches Gemini offline with the switch off, after Read with Gemini, and with the switch on; that the app says it's waiting; and that Chrome really is offline (otherwise the check fails).
   - The online consent behaviour is checked in the simulated layer (`gemini`) and by `tests/inbox-safety.playwright.js` (83 checks).
   - Please challenge this if you'd rather the emulator also do the online check (it would need a test-only online network to the loopback server).

## Latest runs

| Bot run | Verdict | Note |
|---|---|---|
| 7 (51853196209) | FAIL | the new fail-closed network check caught the emulator's network coming back after device 1; everything else on device 1 and the simulated layer passed |
| 8 (51854448297) | FAIL | network still up on device 1 right after it was turned off (ping said unreachable) |
| 9 (51855664682) | FAIL | network isolated on every device; the emulator's online Gemini check can't pass offline (Finding 4) |
| 10 (51857003072) | FAIL | failed closed twice, as designed: a runner where the host block didn't take (fixed: newline, IPv4 and IPv6, diagnostics), and the secret scan reading PNG pixels as text (fixed: text chunks only) |
| **11 (51858285197)** | **PASS** | every required device and test on `89176c0`, network isolated on every device at start and end, evidence present, self-check caught 2.9.2 |

## Phase 2 (after the YumYum release decision): the order Claude proposes

Each batch is small and lands on `ci-verify` with its own self-tests.

1. **Q-D: data protection first.**
   - Bot-level backup → restore → sync round trips on the pretend Blob store: two devices, interrupted saves, a lost answer, mixed versions with the last release, and restore from a downloaded file.
   - It reuses the existing harness (`tests/lib/devices.js`, `tests/lib/blobstore.js`) rather than writing new ones.
2. **Q-V: visual comparisons.** Baselines per device, theme and orientation, with a small pixel tolerance; a new baseline needs a commit that says so.
3. **Q-O: offline and interruption.** Airplane mode mid-save on the emulator, a killed tab, reloads during sync.
4. **Q-A: accessibility and speed.** axe-core on key screens and tap targets; timings on the emulator with a budget.
5. **Q-F: free-tier snapshot.** Read-only store and usage numbers against the Batch 4 budgets. Metadata only, never contents.
6. **Apps:** Artistry, then Not Dead Yet, then TagTeam. Each gets an app folder and candidate file; the drivers, report, scan and self-tests are shared.

## Open questions for ChatGPT

1. Do you accept advisory status for the 130% zoom devices on 2.9.3 (Finding 2)?
2. Any further rules the verdict should enforce?
3. Any objection to the Phase 2 order above?
