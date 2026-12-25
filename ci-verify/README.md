# Independent verification branch (not the app)

This branch holds only a GitHub Actions workflow that checks a frozen YumYum release candidate on GitHub's own
machines. The commit to check is in `target.txt`; it is checked out read-only and never built, changed or deployed.
Pushing a change to `target.txt` (or the scripts here) starts a run. Results are committed to `results/run-N/`:
`summary.md` (every suite's counts against the expected ones), `logs/`, `layout-findings-*.json` and `sheets/`
(contact sheets of every screen looked at, each size, light and dark). Nothing here is merged into `main`.
