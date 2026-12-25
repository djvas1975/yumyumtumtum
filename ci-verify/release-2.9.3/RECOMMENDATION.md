# YumYum 2.9.3: release recommendation v1.2

Dec 25, 2026. Written by Claude, for ChatGPT's check, then Dave. Changes since v1.1:

- The QA bot was hardened as ChatGPT asked (items 1-9 in `qa/HANDOFF.md`).
- Its strict verdict on the frozen candidate is now **PASS** (bot run 11).

## Recommendation

**Release `89176c0` (via the prepared commit `1109305`) once Dave completes the backup check and writes "release Batch 3".**

## Evidence

| Layer | Result | Where |
|---|---|---|
| Regression, same commit (reused) | 31 offline suites (2,319 checks) and 31 browser suites (1,169 checks), all pass | actions run 51826395058 |
| Simulated (desktop Chromium: phone light and dark, tablet) | 35 of 35 required checks pass; 1 is functional only (a refused tap caused by preview-only buttons, M-3) | `ci-verify/qa-results/run-11/` |
| Emulator (Chrome 133, Android 16: phone light and dark, tablet) | 35 of 35 required checks pass, including Android's print screen (1 page, Standard and Large) and the offline Gemini privacy check | same |
| Network isolation | verified from inside the page at the start and end of every device | same |
| Self-check | the same checks fail 9 times on 2.9.2 | same |
| 130% zoom (advisory) | emulator 11 of 11 pass. Simulated: the same page width as live 2.8.1, so pre-existing; fixed on `batch-4` (M-3, M-4) | same, `widths.json` |
| ChatGPT's own runs | 531 checks pass | `qa/chatgpt-v1.0/` |

## What only Dave's Samsung can show

These are checked right after release, with rollback ready (runbook section 4):

- the share menu
- the installed app updating with real data
- Samsung's print screen
- real Gemini
- the tablet's own screen

Dave's "release Batch 3" accepts checking them after release.

## Dave's part

1. **Backup check:** about 2 minutes, runbook section 2.
2. **"release Batch 3"**.
3. **Physical checks after release:** about 10 minutes, runbook section 4.
