node ci-verify/probe/probe.cjs ci-verify/probe/out
QA_DEVICES=$(tail -1 ci-verify/probe/run.txt) node qa/run-android.cjs candidate emu || true
