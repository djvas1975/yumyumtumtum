sed -i "s/finger: pg => adbFinger(pg, sh) };/finger: pg => adbFinger(pg, sh), only: process.env.QA_TESTS ? process.env.QA_TESTS.split(',') : null };/" qa/run-android.cjs; grep -c 'QA_TESTS' qa/run-android.cjs
# node ci-verify/probe/probe.cjs ci-verify/probe/out
QA_DEVICES=$(tail -1 ci-verify/probe/run.txt) node qa/run-android.cjs candidate emu || true
