#!/bin/bash
# runs inside the emulator step
cd "$(dirname "$0")/../.."; rm -rf ci-verify/back/results; mkdir -p ci-verify/back/results
while read -r c n; do node ci-verify/back/lab.cjs "builds/$n" "ci-verify/back/results/$n"; done < ci-verify/back/target.txt
exit 0
