# YumYum 3.0.0.10: final release-readiness report

Dec 29, 2026. Written by Claude for ChatGPT and Dave. Candidate `334c3b3`, frozen. Production is 2.9.3 (`1109305`) and hasn't been touched.

## Bottom line
Every automated gate has passed. I found nothing that should hold the release. What's left: ChatGPT's check of this report, Dave's backup, Dave's "release 3.0", and six short checks on his Samsungs right after.

## Gates
| Gate | Result | Evidence |
|---|---|---|
| Frozen build | `334c3b3`, unchanged since the review | `yumyum-3.0` |
| Bot, with the new keyboard check | PASS | `ci-verify/qa-results/run-28` |
| Regression | PASS (accepted run, same commit) | `ci-verify/results/run-13` |
| Saving with Android's keyboard open, and after Back | PASS on the four emulator devices; see the tablet note | run 28, `<device>-keyboard.json` in the artifacts |
| Backup, restore, migration, sync, rollback against the live 2.9.3 | 55 of 55 | `ci-verify/release-3.0/drill-results/` |
| Production, read only | `main` and Vercel on `1109305`, READY; store 100 files, 13.0 MB, under quota | Dec 29 |
| Cost | $0 | |

## Known, and not blocking
1. **Tablet:** Yum it can stay under the open keyboard until it's put away. Nothing is lost. The form's style rule behind it is the same in 2.9.3.
2. **Converter:** numbered directions that start with "1 Grease pan" can split a recipe in two, both flagged. Written up in `qa/HANDOFF.md` for the next parser work.
3. **OneDrive:** approved scope, not usable yet. It needs an app registration and a live check. Choosing files from the phone works without it.
4. **What can I cook** looks at 47 sites, not 66: the ones that publish ratings. This also applies to a 2.9.3 phone that hasn't updated yet.
5. Two versions side by side: 2.9.3 shows amounts as written while 3.0 is set to Weight.

## Not tested by anything automatic
- Dave's real recipes and the real cloud store (the drill uses a made-up box of the same size)
- the installed app updating on a Samsung, sharing into it, Samsung's keyboard, file picker and print screen
- real Gemini on this build, real OneDrive, a store-bought AZW3 file
- Dave's own cookbooks on 3.0.0.10 (they were run on an earlier build)

## What Dave does
Runbook sections 2 and 4: about 2 minutes a device before, about 6 minutes after.
