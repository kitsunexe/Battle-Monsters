# Battle Monsters

- **Play in the browser:** https://kitsunexe.github.io/Battle-Monsters/battle-monsters.html
- **Windows:** [Battle-Monsters-Windows.zip](https://github.com/kitsunexe/Battle-Monsters/releases/latest/download/Battle-Monsters-Windows.zip) (unpack, then start "Battle Monsters.exe")
- **Android 10 or newer:** [Battle-Monsters.apk](https://github.com/kitsunexe/Battle-Monsters/releases/latest/download/Battle-Monsters.apk)
- **Dungeon editor:** https://kitsunexe.github.io/Battle-Monsters/Dungeon-Baukasten.html

Both apps look for a new version every time they start and keep your saves.

## Neue Spielversion veröffentlichen

`battle-monsters.html` hier im Zweig `main` durch die neue Datei ersetzen (gleicher Name). Mehr ist nicht nötig:
Die installierten Apps holen sie beim nächsten Start, und die Downloads oben werden nach ein paar Minuten neu gebaut.

## Ordner `app`

- `app/pc`: das Windows-Programm (Electron). GitHub baut es selbst (`.github/workflows/apps.yml`).
- `app/android`: die Android-App. `Battle-Monsters.apk` ist fertig signiert und wird nur bei Änderungen an der App selbst mit `build.sh` neu gebaut. Der Schlüssel dafür liegt nicht im Repository.
