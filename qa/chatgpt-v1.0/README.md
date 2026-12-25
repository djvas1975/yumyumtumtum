# YumYum QA bot
This is an isolated QA-only branch, never to be merged into the release.
Run on GitHub Actions with free standard runners. Candidate: 89176c069782431bf9efde7ae89941e62145f76f.
The browser loads the unmodified index.html on a loopback URL; every external request is aborted and only synthetic data is used. Gemini is a mock. No production credentials, no actual cloud, or production recipe data. The workflow verifies the exact candidate commit, tree and page SHA-256. It saves JSON pass/fail entries, screenshots and PDFs.
Local invocation from this directory after installing Playwright Chromium: `node qa-bot.cjs /path/to/checkout qa-evidence`.
Browser emulation is not native Android: it cannot prove Samsung Share Sheet registration, Android Print Spooler, installed-PWA lifecycle, or real device data sync. The original CI regression checks cover the simulated service-worker, share and mixed-version sync behavior. Do not claim the OS tests passed. Real handset access via ADB/Appium (with explicit user authorization and test-only profile) or an explicit deferral is required. This runner never releases or rolls back.

## Claude handoff
The new browser smoke runner is unexecuted in ChatGPT's environment. Integrate it into your existing independent CI runner, or push the files on a QA-only branch named qa-bot-2.9.3 with the included deployment-disabled Vercel config. Do not push to main or batch-3. Check out the pinned frozen candidate into candidate/; do not modify index.html. Run the smoke bot once and publish JSON + screenshots + print PDFs. On a harness error, repair the harness only; independently verify that a genuine app failure is not hidden. Continue to use run 6 for the already completed regression suites rather than rerunning everything unnecessarily.

For future native OS QA, use an Android AVD with Chrome or an explicitly dedicated device/test profile and ADB/Appium; never point an automation profile at actual production data. Browser mobile emulation is an acceptable substitute only with Dave's explicit release-risk acceptance for the untested native-device items.
