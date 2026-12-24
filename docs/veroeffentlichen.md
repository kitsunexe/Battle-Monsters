# Neue Spielversion veröffentlichen

`battle-monsters.html` im Hauptordner des Zweigs `main` durch die neue Datei ersetzen (gleicher Name). Mehr ist nicht nötig:
Die installierten Apps holen sie beim nächsten Start, und die Downloads werden nach ein paar Minuten neu gebaut.

Die Datei muss im Hauptordner bleiben. Die installierten Apps suchen sie genau dort.

## Ordner

- `desktop`: das Windows-Programm (Electron). GitHub baut es selbst (`.github/workflows/apps.yml`).
- `android`: die Android-App. Sie wird nur bei Änderungen an der App selbst mit `android/build.sh` neu gebaut. Der Schlüssel dafür liegt nicht im Repository.
- `release`: die fertig signierte `Battle-Monsters.apk` und der Text der Download-Seite.
- `tests`: prüft die Spieldatei und die Update-Suche.
- `docs`: das Menübild und diese Anleitung.
