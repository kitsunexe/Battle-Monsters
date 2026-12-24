#!/usr/bin/env bash
# Baut und signiert die APK.  Aufruf: ANDROID_HOME=... KEYSTORE=... KEYSTORE_PASS=... ./build.sh <battle-monsters.html> <Ausgabe.apk>
# Braucht: JDK 17+, Android SDK mit platforms/android-36 und build-tools/36.0.0.
# Der Schluessel gehoert NICHT ins Repository. Ohne denselben Schluessel laesst sich die App nicht ueber die alte installieren.
set -euo pipefail
game=$(realpath "$1"); out=$(realpath -m "$2"); here=$(cd "$(dirname "$0")" && pwd)
bt="$ANDROID_HOME/build-tools/36.0.0"; jar="$ANDROID_HOME/platforms/android-36/android.jar"
w=$(mktemp -d); trap 'rm -rf "$w"' EXIT
mkdir -p "$w/gen" "$w/classes" "$w/dex"
cp -r "$here/assets" "$w/assets"; cp "$game" "$w/assets/battle-monsters.html"
"$bt/aapt2" compile --dir "$here/res" -o "$w/res.zip"
"$bt/aapt2" link -I "$jar" --manifest "$here/AndroidManifest.xml" --java "$w/gen" -A "$w/assets" -o "$w/base.apk" "$w/res.zip"
javac -nowarn --release 17 -classpath "$jar" -d "$w/classes" $(find "$here/src" "$w/gen" -name '*.java')
"$bt/d8" --release --min-api 29 --lib "$jar" --output "$w/dex" $(find "$w/classes" -name '*.class')
(cd "$w/dex" && zip -q "$w/base.apk" classes.dex)
"$bt/zipalign" -f 4 "$w/base.apk" "$w/aligned.apk"
"$bt/apksigner" sign --ks "$KEYSTORE" --ks-pass env:KEYSTORE_PASS --out "$out" "$w/aligned.apk"
rm -f "$out.idsig"
"$bt/apksigner" verify --verbose "$out" | head -4
