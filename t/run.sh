#!/bin/bash
R=$PWD/t/out; mkdir -p $R /tmp/bm; exec > >(tee $R/log.txt) 2>&1
P=io.github.kitsunexe.battlemonsters
f(){ adb shell dumpsys window | grep mCurrentFocus; }
adb shell settings put secure immersive_mode_confirmations confirmed
echo V1 > /tmp/bm/mode; node t/srv.js battle-monsters.html & sleep 1
adb install -r /tmp/bm/test.apk; adb shell am start -W -n $P/.MainActivity | grep Time; sleep 40; f
adb exec-out screencap -p > $R/1.png
echo "== ein Zurueck"; adb shell input keyevent BACK; sleep 6; f
echo "== zweimal schnell"; adb shell 'input keyevent BACK; sleep 1; input keyevent BACK'; sleep 5; f
echo "== wieder oeffnen, Export-Fenster"; adb shell am start -W -n $P/.MainActivity | grep Time; sleep 25; node t/cdp.js 'openBackupModal();1'; sleep 8; adb exec-out screencap -p > $R/2.png; node t/cdp.js 'closeBackupModal();document.title'
echo "== Esc-Wirkung"; node t/cdp.js 'document.getElementById("patch-modal").classList.remove("hidden");1'; adb shell input keyevent BACK; sleep 4; node t/cdp.js 'document.getElementById("patch-modal").classList.contains("hidden")'; f
adb logcat -d -b crash | tail -20
