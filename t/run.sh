#!/bin/bash
# laeuft auf dem Emulator des Runners
R=$PWD/t/out; mkdir -p $R /tmp/bm; exec > >(tee $R/log.txt) 2>&1
P=io.github.kitsunexe.battlemonsters
js(){ timeout 60 node t/cdp.js "$1"; }
start(){ echo "[$(date +%T)]";  adb logcat -c; adb shell am start -W -n $P/.MainActivity | grep -E 'Status|TotalTime'; for i in $(seq 25); do js 'document.title+" "+document.readyState' | grep -q complete && break; sleep 1; done; sleep 3; adb logcat -d -s BattleMonsters | grep -v beginning; }
state(){ js 'document.title+" | slot "+(localStorage.bm_monsters_slot_1||"-")+" | fast "+(localStorage.fast||"-")+" | "+innerWidth+"x"+innerHeight+" font "+document.fonts.check("10px \"Press Start 2P\"")'; }
shot(){ adb exec-out screencap -p > $R/$1.png; }
adb shell dumpsys webviewupdate | grep -i 'current webview'
echo V1 > /tmp/bm/mode; node t/srv.js battle-monsters.html & S=$!; sleep 1
adb install -r /tmp/bm/test.apk
echo "== 1 erster Start (APK hat V0, Server V1)"; start; state; shot 1
js 'window.__e=[];addEventListener("error",e=>__e.push(e.message));localStorage.setItem("bm_monsters_slot_1",JSON.stringify({playerMonster:{name:"T",level:5}}));1'
echo "== Export"; js 'openBackupModal();downloadBackup();1'; sleep 3; adb shell ls -l /sdcard/Download; shot 2; js 'closeBackupModal();1'
echo "== Dateiauswahl"; js 'openBackupModal();document.getElementById("backup-file").click();1'; sleep 5; adb shell dumpsys window | grep mCurrentFocus; adb shell input keyevent BACK; sleep 2; js 'closeBackupModal();1'
echo "== Home, dann beenden, Server V2"; sleep 6; js 'localStorage.fast="ja";1'; adb shell input keyevent HOME; sleep 1; adb shell am force-stop $P; echo V2 > /tmp/bm/mode; start; state
echo "== abgeschnittene Datei"; echo cutV3 > /tmp/bm/mode; adb shell am force-stop $P; start; state
echo "== App drueberinstallieren, V3"; echo V3 > /tmp/bm/mode; adb install -r /tmp/bm/test.apk; start; state
echo "== Querformat"; adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation 1; sleep 3; state; shot 3; adb shell settings put system user_rotation 0; sleep 2
echo "== ohne Server"; kill $S; adb shell am force-stop $P; start; state
echo "== Zurueck"; adb shell input keyevent BACK; sleep 1; adb shell dumpsys window | grep mCurrentFocus; adb shell input keyevent BACK; sleep 0.7; adb shell input keyevent BACK; sleep 2; adb shell dumpsys window | grep mCurrentFocus
echo "== echte APK, echtes GitHub"; adb uninstall $P; adb install app/android/Battle-Monsters.apk; adb logcat -c; adb shell am start -W -n $P/.MainActivity | grep Time; sleep 15; adb logcat -d -s BattleMonsters; shot 4; adb shell am force-stop $P; adb logcat -c; adb shell am start -W -n $P/.MainActivity | grep Time; sleep 8; adb logcat -d -s BattleMonsters
adb logcat -d -b crash | tail -20
