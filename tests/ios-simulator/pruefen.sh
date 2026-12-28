set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); root=$(cd "$here/../.." && pwd)
mkdir -p /tmp/bilder /tmp/www; ln -sfn "$root" /tmp/www/Battle-Monsters
udid=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
d=json.load(sys.stdin)['devices']; k=sorted((k for k in d if 'iOS' in k and any('iPhone' in x['name'] for x in d[k])), key=lambda k:[int(n) for n in k.split('iOS-')[1].split('-')])[-1]
x=next(x for x in d[k] if 'iPhone' in x['name']); print(x['udid']); print(k, x['name'], file=sys.stderr)")
xcrun simctl boot "$udid"; xcrun simctl bootstatus "$udid" -b >/dev/null
(cd "$here" && xcodegen generate)
xcodebuild build-for-testing -quiet -project "$here/Pruefung.xcodeproj" -scheme Pruefung -destination "id=$udid" -derivedDataPath /tmp/dd
run() { xcodebuild test-without-building -project "$here/Pruefung.xcodeproj" -scheme Pruefung -destination "id=$udid" -derivedDataPath /tmp/dd -parallel-testing-enabled NO -only-testing:"Pruefung/Pruefung/$1"; }
python3 -m http.server 8123 --bind 127.0.0.1 --directory /tmp/www >/tmp/server.log 2>&1 & server=$!
run testInstall || { tail -20 /tmp/server.log; exit 1; }
echo "--- Zugriffe"; grep -v 404 /tmp/server.log | tail -20
# Neustart des Geraets ohne Server: die App muss allein starten.
kill $server; xcrun simctl shutdown "$udid"; xcrun simctl boot "$udid"; xcrun simctl bootstatus "$udid" -b >/dev/null
run testOffline
