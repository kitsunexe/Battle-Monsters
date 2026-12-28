# Schreibt die Bilder klein ins Protokoll, damit man sie ohne Anmeldung am Artefakt ansehen kann.
for f in /tmp/bilder/*.png; do
  sips -s format jpeg -s formatOptions 60 -Z 700 "$f" --out /tmp/klein.jpg >/dev/null
  echo "BILD $(basename "$f" .png) $(base64 -i /tmp/klein.jpg | tr -d '\n')"
done
