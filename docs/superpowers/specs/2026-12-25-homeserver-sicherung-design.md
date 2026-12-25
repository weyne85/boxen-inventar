# Sicherung auf dem Homeserver: Entwurf

## Zweck
Die Inventarliste liegt nur auf dem Handy. Der eigene Homeserver (Linux, Docker, eigene Domain mit https-Proxy) soll sie automatisch sichern und die App zusätzlich zu GitHub Pages ausliefern.

## Wege
- **Gewählt: eigener kleiner Container**, der App und Sicherung unter einer Adresse anbietet.
- Webserver mit WebDAV: fertige Software, mehr Konfiguration, keine alten Stände.
- Nur Sicherung, App bleibt auf GitHub Pages: zwei Adressen, zusätzliche Freigaben.

## Verhalten
- Unter "Sicherung" erscheint auf dem Server ein Abschnitt "Homeserver". Dort wird einmal ein Zugangsschlüssel eingegeben. Auf GitHub Pages bleibt alles wie bisher.
- Wenige Sekunden nach einer Änderung wird die ganze Liste samt Fotos hochgeladen. Ohne Verbindung wird es beim nächsten Öffnen oder bei neuer Verbindung nachgeholt.
- Angezeigt wird der Zeitpunkt der letzten Sicherung oder der Fehler.
- Eine leere Liste wird nie automatisch hochgeladen. Ist die App leer und der Server hat einen Stand, wird Wiederherstellen angeboten.
- Alte Stände: die letzten 10 und zusätzlich je einer pro Tag für 30 Tage. Jeder lässt sich in der App wiederherstellen, mit Rückfrage.
- Die Sicherung als Datei bleibt.

## Technik
- `server/server.js`: Node ohne Zusatzpakete. Liefert nur die App-Dateien aus.
- Schnittstelle: `GET /api/status`, `PUT /api/backup`, `GET /api/backups`, `GET /api/backups/<name>`. Außer `status` nur mit Schlüssel (`Authorization: Bearer`).
- Schlüssel aus der Umgebungsvariable `BACKUP_TOKEN`; ohne ihn startet der Server nicht.
- Vor dem Speichern dieselbe Prüfung wie beim Import (`js/backup.js`); höchstens 200 MB.
- `Dockerfile`, `compose.yaml`, Sicherungen in einem Ordner außerhalb des Containers.
- Service Worker: `/api/` nie zwischenspeichern, Cache-Version erhöhen.

## Grenzen
- Keine Synchronisation zwischen mehreren Geräten.
- Die Einrichtung auf dem Server und im Proxy machst du mit meiner Anleitung. Der Proxy muss große Uploads erlauben.
- Die Sicherungen liegen unverschlüsselt auf dem Server.
