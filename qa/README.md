# QA bot

A small, reusable release-check bot for Dave's apps, built jointly: started by ChatGPT (v1.0, kept in `chatgpt-v1.0/`), extended by Claude (v1.1 onward), reviewed by ChatGPT. It runs free on GitHub Actions (`.github/workflows/qa-bot.yml`) whenever `qa/` changes on `ci-verify`, or by hand from the Actions tab. Status and open items for the two AIs: `qa/HANDOFF.md`.

## Layers

Each layer is reported separately and never mixed up with the others.

| Layer | What runs | What it proves | What it can't prove |
|---|---|---|---|
| reused | an earlier verified run for the same commit (named in `candidate.json`) | what that run covered | anything it didn't cover |
| simulated | `run-sim.cjs`: desktop Chromium at phone size (390×844, light and dark), phone at 130% zoom (300 CSS px), tablet (800×1280, upright and sideways) | the checklist through the real app UI, printed PDFs read back, Gemini consent with a pretend Gemini that counts calls | Android itself |
| emulator | `run-android.cjs`: Chrome for Android (Chrome 133) on an **Android 16 (API 36)** emulator, as a phone (light and dark), a phone at 130% (Android font size with Chrome's page zoom, or 30% higher density if Chrome doesn't zoom), and a tablet-sized screen | Android Chrome's own rendering, Android's real print screen, real rotation, the system dark theme, Gemini consent over https | Samsung One UI, the installed app, the share sheet, real Gemini, real sync |
| physical | Dave's Samsung | only the items in `physicalOnly` | |

Taps in both layers are simulated input, not a real touchscreen. If a tap is refused three times, the bot dispatches the click straight to the element, keeps a screenshot, and the report lists that test as **functional only**.

## Verdict (strict)

`report.cjs` gives PASS only when all of these hold. Otherwise it lists each problem in `REPORT.md`, `BUGS.md` and `verdict.json`, and the run fails.

- Every results file names the candidate's commit, tree, page hash and version, and comes from this run.
- Every required device ran every required test id (from `candidate.json`), exactly once, and each one passed.
- NOT RUN is allowed only where `candidate.json` lists that exact layer, device and test, with a reason and who approved it (`notRunApproved`). There are none now.
- There is no FAIL, BLOCKED or unknown status on a required device.
- The network check passed first on every device.
- Every required evidence file exists and isn't empty.
- The self-check on the previous build fails the checks it must fail.
- Reused results name the same commit.

`advisoryDevices` run and are reported in full, but don't decide this candidate's verdict. Today these are the 130% zoom devices; `advisoryWhy` says why.

## Safety

- Synthetic data only. The app is served unmodified from a loopback server.
- **Network isolation fails closed:**
  - Simulated: the live hosts are mapped to this machine and checked before testing, and every request that isn't to the loopback server is refused. Each device then checks from inside the page that outside addresses are refused before any test runs.
  - Emulator: wifi and data are turned off and the bot pings to confirm. Each device runs the same in-page check.
  - If any check fails, nothing else runs on that device.
- The backup API is never called. There are no recovery codes, secrets or production data.
- Before results are committed to this public repo, `lib/scan.cjs` refuses anything that looks like a recovery code, key, token or email address.
- The candidate is checked out read-only and verified by commit, tree and page hash.
- The bot never builds, merges, deploys or rolls back anything.

## Results

- `ci-verify/qa-results/run-N/` in the repo holds the small files: `REPORT.md`, `verdict.json`, `BUGS.md`, each layer's `results.json`, `widths.json`, and screenshots of failures and refused taps.
- Full screenshots and PDFs are the run's artifacts, kept 30 days and linked from the report.

## Self-tests

`node qa/selftest/bot.test.cjs` runs first in CI. It feeds the report wrong commits, trees, page hashes, versions and runs, missing layers, devices, tests and evidence, duplicates, unknown statuses, unapproved or pending NOT RUN, intentionally failing and blocked tests, a self-check that catches nothing, a broken results file and a crashing generator. Each must fail. It also checks the recorder and the secret scan.

The live self-check then runs the checklist on the previous build, which must fail the new fixes' checks.

## Adding an app

1. Add `qa/<app>/checklist.cjs`. It exports `checklist(ctx)`, `makeApi()` and `TESTS` (stable ids), with `network` as the first test, like `yumyum/`.
2. Add the app's candidate file with its required devices, tests and evidence.
3. The drivers, report, scan and self-tests are shared.

## Touch on a cookbook page (added Dec 28, 2026)
`qa/yumyum/boxes.cjs`, check `boxes`, on every phone and tablet in both layers: one box, two, overlapping, drawn from the bottom right, a tap, a cancelled touch, boxes removed, a third box sideways, then the saved amounts and directions.
- Emulator: Android's own input (`adb shell input swipe` and `motionevent`). Where the page is on the glass is measured with two taps after every turn. It fails if an event isn't a trusted touch or lands more than 6 px away.
- Simulated: touch events sent to Chromium.
- Before run 24, Chrome's own "Chrome notifications make things easier" card covered the page on the emulator in every run. Taps sent through DevTools pass under it, so nothing showed it. It's now turned off, and real touches would fail if anything covered the page.
- With the card gone, Android's on-screen keyboard can open over Save a recipe. The bot closes it before tapping and says so in the notes, because DevTools clicks land in the wrong place while it's up. Tapping the form with that keyboard open isn't tested.
- Every event and what was read after it is in `<device>-touch.json`. 3.0.0.9 fails it.

## The book tester (added Dec 27, 2026)

`node qa/run-books.cjs <candidate> <evidence>` does what a person testing a cookbook does: adds the book, checks the cover, converts every recipe, compares it with
the answer key, saves it, reads the saved page back, then uses the shopping list and cooking mode.

- `qa/books/make.cjs`: ten made-up cookbooks (7 EPUB and 3 PDF layouts). To cover a new problem, add a recipe or a layout here.
- `qa/books/judge.cjs`: each part is right, asked (YumYum wasn't sure and said so) or WRONG. One WRONG fails the book.
- `-new` books have new numbers every run; `real-` books are public-domain cookbooks fetched on GitHub, checked by rules. Both are advisory.
- It must fail the build named in `candidate.json` under `bookcheck` (now 3.0.0.9, which puts "Warm water" on the shopping list without asking). `node qa/selftest/books.test.cjs` checks the judge itself.
- Every phone, tablet and the Android emulator also run one book (`cookbook`).
- It can't reach Dave's own books, his phone's file picker, or a layout nobody has made yet.

## Saving with Android's on-screen keyboard (`keyboard`, emulator only)
`qa/yumyum/keyboard.cjs`. The keyboard is off for every other emulator check and turned on for this one. Where the page sits on the glass is measured before the form opens; with the keyboard up, Chrome slides the page by `visualViewport.offsetTop`, and the taps follow that. A tap counts only if the page got a real touch on that element. On a phone, Yum it must be reachable with the keyboard open; on a tablet it may need the keyboard put away first, and the report says so. `<device>-keyboard.json` has every tap, the visible page size and what storage held.
