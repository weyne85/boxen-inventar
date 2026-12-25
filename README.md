# Boxen-Inventar

Inventarliste für Lagerboxen, als Web-App fürs Handy. Die Liste liegt nur auf dem Gerät.

**App:** https://weyne85.github.io/boxen-inventar/ (auf dem Handy in Chrome öffnen, Menü ⋮, "App installieren" bzw. "Zum Startbildschirm hinzufügen")

## Benutzen
1. "+ Neue Box", dann Gegenstände tippen und Enter.
2. "QR-Etiketten" drucken und auf die Boxen kleben.
3. An der Box: "Scannen" (oder normale Kamera), dann "raus" bzw. "Rein".
4. Regelmäßig unter "Sicherung" sichern. Wer in Chrome die Websitedaten löscht, löscht auch die Liste.

## Entwickeln
- Tests: `node --test`
- Lokal starten: `python -m http.server 5178 --bind 127.0.0.1`
- Nach jeder Änderung in `sw.js` die Cache-Version erhöhen.

QR-Codes: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) von Kazuhiko Arase (MIT), in `vendor/`.
