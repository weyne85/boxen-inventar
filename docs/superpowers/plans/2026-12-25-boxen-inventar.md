# Boxen-Inventar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** Offline-PWA, die den Inhalt von Lagerboxen auf einem Android-Handy verwaltet.
**Architecture:** Reine Logik in ES-Modulen (in Node testbar), IndexedDB hinter `store.js`, Ansichten in `app.js` mit Hash-Routing.
**Tech Stack:** HTML, CSS, JavaScript (ES-Module), IndexedDB, Service Worker, `node --test`.
**Spec:** `docs/superpowers/specs/2026-12-25-boxen-inventar-design.md`

## Global Constraints
- Kein Build-Schritt, keine Laufzeit-Abhängigkeiten außer der lokal abgelegten QR-Bibliothek.
- Alle Pfade relativ (GitHub Pages liegt in einem Unterordner).
- Oberfläche Deutsch. Nutzertext nie als HTML einsetzen.

## Review Focus
- Kaputte oder fremde Importdatei: Meldung, vorhandene Daten bleiben.
- Namen mit `<`, `&`, Anführungszeichen erscheinen als Text.
- Link/Code einer gelöschten oder unbekannten Box: verständliche Meldung.
- Mehrfaches Enter oder leerer Name legt nichts Leeres an.
- Box mit Inhalt löschen: Rückfrage mit Anzahl.

## Datenmodell
- `Box {id:string, number:int, name:string, location:string}`
- `Item {id:string, boxId:string, name:string, qty:int>=1, note:string, photo:string|null (data:image/…), out:boolean}`

### Task 1: Logik
Files: `js/search.js`, `js/backup.js`, `js/links.js`, `tests/logic.test.js`, `package.json`
Produces: `normalize(s)`, `searchItems(query, items, boxes) -> [{item, box}]`, `serializeBackup({boxes,items}, now) -> string`, `parseBackup(text) -> {boxes,items}` (wirft `Error`), `needsBackup(lastBackupAt, hasData, now) -> boolean`, `boxLink(base,id)`, `parseBoxId(text) -> id|null`, `nextBoxNumber(boxes) -> int`.
- [ ] Tests schreiben, fehlschlagen sehen, implementieren, `node --test` grün.

### Task 2: Speicher und Ansichten
Files: `index.html`, `styles.css`, `js/store.js`, `js/app.js`
Produces: `openStore() -> {load(), putBox(box), putItem(item), deleteItem(id), deleteBox(id), replaceAll(data), getMeta(key), setMeta(key,value)}` (alle async).
- [ ] Boxliste, Box-Ansicht (Enter legt an), Raus/Zurück, Bearbeiten, Verschieben, Foto, Löschen mit Rückgängig, Suche.
- [ ] Im Browser in Handygröße prüfen.

### Task 3: QR, Scanner, Offline, Sicherung
Files: `js/qr.js`, `vendor/`, `sw.js`, `manifest.webmanifest`, `icons/`
- [ ] Druckbogen, Scanner, Export/Import, Installierbarkeit, Offline-Start prüfen.
