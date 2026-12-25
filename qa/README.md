# QA bot

A small, reusable release-check bot for Dave's apps. It was started by ChatGPT (v1.0, `chatgpt-v1.0/`) and is extended by Claude (v1.1). It runs free on GitHub Actions (`.github/workflows/qa-bot.yml`) whenever `qa/` changes, or by hand from the Actions tab.

## Layers

Each layer is reported separately and never mixed up with the others.

| Layer | What runs | What it proves | What it can't prove |
|---|---|---|---|
| reused | the full regression run for the same commit (`ci-verify/results/run-N`) | every offline and browser suite, sync, soak, layout | anything not in those suites |
| simulated | `run-sim.cjs`: desktop Chromium at phone (390×844, light and dark) and tablet (800×1280, upright and sideways) sizes | the checklist through the real app UI, printed PDFs read back, Gemini consent with a pretend Gemini | Android itself |
| emulator | `run-android.cjs`: Chrome for Android on an Android 14 emulator, as a phone (light and dark) and a tablet-sized screen | Android Chrome's own rendering, Android's real print screen, real rotation, the system dark theme | Samsung One UI, the installed app, the share sheet, real Gemini, real sync |
| physical | Dave's Samsung | only the items in the app's physical list | |

## Safety

- The app is served from a loopback server, with synthetic data only.
- In the simulated layer, every request that isn't to that server is refused.
- The emulator's wifi and mobile data are turned off. It reaches only the loopback server, through adb.
- Production hosts and Gemini are blocked on the machine.
- No recovery code, no secrets, no production data.
- The candidate is checked out read-only and verified by commit, tree and page hash.
- The bot never builds, merges, deploys or rolls back anything.

## Results

Results go to `ci-verify/qa-results/run-N/`:

- `REPORT.md`
- `simulated/` and `emulator/`, each with `results.json`, screenshots and PDFs
- `selfcheck-2.9.2/`

Every test is one of these:

| Status | Meaning |
|---|---|
| PASS | the check passed |
| FAIL | it failed; a screenshot is kept |
| BLOCKED | a test it needs failed |
| NOT RUN | it didn't run; the reason is given |

A failure never stops the other tests.

## Self-check

Each run also points the simulated checklist at the previous candidate (2.9.2), which is known to lack the 2.9.3 fixes. The run fails unless the checklist catches it. This proves the checks would catch a real failure.

## Adding an app (Phase 2)

1. Add `qa/<app>/checklist.cjs`, exporting `checklist(ctx)` and `makeApi()`, like `yumyum/`.
2. Add `qa/<app>/candidate.json`.
3. The drivers and the report are shared.
