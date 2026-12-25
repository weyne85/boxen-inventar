# Boxen-Inventar: Entwurf (freigegeben am 25.12.2026)

## Zweck
Mehrere große Boxen mit verschiedensten Sachen, in die man schlecht hineinschauen kann. In Sekunden wissen, was wo liegt, und Änderungen direkt an der Box eintragen. Ein Nutzer, Android-Handy.

## Wege
- Fertige Store-App: sofort nutzbar, aber Funktionen, Abo und Export bestimmt der Anbieter.
- Homebox selbst betreiben: ausgereift, braucht ein dauerhaft laufendes Gerät.
- **Gewählt: eigene Web-App**, ohne Server, Konto und Abo.

## Ziele
Box scannen und Inhalt sehen; Einlagern mit Name + Enter; Herausnehmen mit einem Tipp; Suche über alle Boxen mit Box und Standort.

Nicht-Ziele: mehrere Nutzer, Synchronisation, Produkt-Barcodes, Werte, Belege.
Gescheitert, wenn Eintragen länger dauert als ein Zettel.

## Verhalten
- Box: Nummer, Name, Standort.
- Gegenstand: Name; optional Anzahl, Notiz, ein verkleinertes Foto.
- "Raus" markiert als draußen, ein Tipp legt zurück. Endgültiges Löschen ist eigene Aktion mit Rückgängig.
- Verschieben in eine andere Box.
- Suche: Teilwörter, Groß/Klein egal, "ä" findet auch "ae", alle Wörter müssen passen; Name, Notiz, Boxname.
- QR-Druckbogen mit Code und Boxnummer; Code = `<App-Adresse>#box=<id>`.
- Export/Import als eine Datei mit Fotos; Hinweis, wenn die letzte Sicherung älter als 30 Tage ist.
- Oberfläche Deutsch.

## Technik
HTML/CSS/JavaScript ohne Build-Schritt, installierbare PWA, offline. IndexedDB mit `navigator.storage.persist()`. Scannen mit `BarcodeDetector`, sonst Hinweis auf die Kamera-App. Kleine QR-Bibliothek lokal mitgeliefert. Ablage auf GitHub Pages erst nach Okay.
