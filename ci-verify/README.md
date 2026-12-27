# Independent verification branch (not the app)

This branch holds only a GitHub Actions workflow that checks a frozen YumYum release candidate on GitHub's own
machines. The commit to check is in `target.txt`; it is checked out read-only and never built, changed or deployed.
Pushing a change to `target.txt` (or the scripts here) starts a run. Results are committed to `results/run-N/`:
`summary.md` (every suite's counts against the expected ones), `logs/`, `layout-findings-*.json` and `sheets/`
(contact sheets of every screen looked at, each size, light and dark). Nothing here is merged into `main`.

## Runs
- **Run 1 (Dec 24, 2026):** the Batch 2 candidate `310ddf6`, compared with 2.7.1 (`616b986`). Expected counts are the
  tables at the top of `summarize.js`.
- **Run 2 (Dec 24, 2026):** the Batch 3 candidate (2.9, branch `batch-3`), compared with the live 2.8.1 (`96613b6`).
  Expected counts and the baseline's name are in `expected.json` (Claude's own run on the same commit). Added: the
  Batch 3 browser suites and `tablet-bars`; the layout pass looks at servings and units, My kitchen, cooking mode and
  the Inbox (candidate only), the recipe's ingredients and Yums (both builds), and checks that the side rail shows on a
  recipe page on tablets. "Behind the bottom bar" is now judged only when the page is scrolled to its end (a page a
  little taller than the screen ends under the bar until scrolled). The soak runs the candidate only. Findings on a new
  screen are marked "on another screen" when the same control shows a finding on the baseline at that size.
- **Run 3 (Dec 24, 2026):** the Batch 3 corrective candidate (2.9.1, branch `batch-3`, `bdcd209`), compared with the live
  2.8.1 (`96613b6`). Added: `inbox-safety` (interrupted Inbox imports, saves and deletes; no item limit; the Gemini
  first-use choice) and `step-amounts` (amounts in steps on the recipe page, in cooking mode and on the printout). The
  layout pass adds an Inbox item waiting for the Gemini choice (with the one-time question) and Me > Gemini and your
  shares (candidate only).
- **Run 4 (Dec 25, 2026):** the same candidate after run 3's one new layout finding was fixed (`ca92a00`: the prep
  list's small tip chip was 36 px tall on tablets once the cards showed; now 44 px). Nothing else changed.
- **Run 5 (Dec 25, 2026):** the Batch 3 corrective candidate 2.9.2 (`75bc228`; the code is `178e4c3`, then notes),
  after ChatGPT's QA of 2.9.1: measurements, steps, temperatures, Gemini retries and the tip cards. Same suites.
- **Run 6 (Dec 25, 2026):** the Batch 3 corrective candidate 2.9.3 (`89176c0`; the code is `c7f05e1`, then notes), after
  ChatGPT's QA of 2.9.2: tiny amounts, lines with more than one amount, step name matches, the thawing card. Same suites.
- **Run 7 (Dec 27, 2026):** YumYum 3.0 preview 4 (3.0.0.4, branch `yumyum-3.0`), a preview and not a release candidate. Added: `v3`,
  `library`, `library-sync` and `library-hostile`. 3.0 looks different on purpose, so the layout pass's comparison with 2.8.1 is for reading, not a gate.
