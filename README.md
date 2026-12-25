# Boxen-Inventar

Inventarliste für Lagerboxen, als Web-App fürs Handy. Die Liste liegt nur auf dem Gerät.

**App:** https://weyne85.github.io/boxen-inventar/ (auf dem Handy in Chrome öffnen, Menü ⋮, "App installieren" bzw. "Zum Startbildschirm hinzufügen")

## Benutzen
1. "+ Neue Box", dann Gegenstände tippen und Enter.
2. "QR-Etiketten" drucken und auf die Boxen kleben.
3. An der Box: "Scannen" (oder normale Kamera), dann "raus" bzw. "Rein".
4. Regelmäßig unter "Sicherung" sichern. Wer in Chrome die Websitedaten löscht, löscht auch die Liste.

## Auf dem Homeserver (mit automatischer Sicherung)
Der Server liefert die App aus und hebt Sicherungen auf: die letzten 10 und je eine pro Tag für 30 Tage, unverschlüsselt im Ordner `data/`.

```sh
git clone https://github.com/weyne85/boxen-inventar.git
cd boxen-inventar
echo "BACKUP_TOKEN=$(openssl rand -hex 24)" > .env
mkdir -p data && sudo chown 1000:1000 data
docker compose up -d --build
cat .env    # diesen Schlüssel gibst du in der App ein
```

Im Proxy eine https-Adresse auf Port 8080 des Servers zeigen lassen und große Uploads erlauben
(Nginx/Nginx Proxy Manager, unter "Advanced": `client_max_body_size 200m;`).

Umzug von GitHub Pages: dort "Jetzt sichern", unter der neuen Adresse die Datei wiederherstellen,
dann unter "Sicherung" den Schlüssel speichern. QR-Etiketten erst mit der endgültigen Adresse drucken.

Aktualisieren: `git pull && docker compose up -d --build`

## Entwickeln
- Tests: `node --test`
- Lokal starten: `python -m http.server 5178 --bind 127.0.0.1`
- Nach jeder Änderung in `sw.js` die Cache-Version erhöhen.

QR-Codes: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) von Kazuhiko Arase (MIT), in `vendor/`.
