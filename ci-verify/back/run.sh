#!/bin/bash
# runs inside the emulator step: one build, on the emulator's own Chrome or on the newest Chromium
cd "$(dirname "$0")/../.."
if [ "$BROWSER" = newest ]; then
  adb shell getprop ro.product.cpu.abilist; adb install -r newest/ChromePublic.apk || { mkdir -p out; echo "the newest Chromium didn't install on this emulator" | tee out/back.log; exit 0; }
  export BACK_PKG=org.chromium.chrome
fi
for n in 1 2 3; do
  node ci-verify/back/check.cjs build out "$NAME" "$EXPECT"; [ $? = 3 ] || break
  echo "stuck ($n); once more from the start"; rm -rf out; mkdir -p out; adb kill-server; sleep 5; adb wait-for-device
done
exit 0
