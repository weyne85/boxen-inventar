import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, searchItems } from '../js/search.js';
import { serializeBackup, parseBackup, needsBackup } from '../js/backup.js';
import { boxLink, parseBoxId, nextBoxNumber } from '../js/links.js';

const boxes = [
  { id: 'b1', number: 1, name: 'Weihnachten', location: 'Keller' },
  { id: 'b2', number: 2, name: 'Werkzeug', location: 'Garage' },
];
const item = (id, boxId, name, extra = {}) =>
  ({ id, boxId, name, qty: 1, note: '', photo: null, out: false, ...extra });
const items = [
  item('i1', 'b1', 'Lichterkette', { note: 'warmweiß' }),
  item('i2', 'b2', 'Verlängerungskabel'),
  item('i3', 'b2', 'HDMI Kabel', { out: true }),
];
const ids = (q) => searchItems(q, items, boxes).map((r) => r.item.id).sort();

test('normalize faltet Umlaute und Groß/Klein', () => {
  assert.equal(normalize('Ä Ö Ü ß'), 'ae oe ue ss');
  // auch zerlegte Umlaute (a + Kombinationszeichen)
  assert.equal(normalize('a\u0308'), 'ae');
});

test('Suche findet Teilwörter und ae statt ä', () => {
  assert.deepEqual(ids('kabel'), ['i2', 'i3']);
  assert.deepEqual(ids('verlaenger'), ['i2']);
  assert.deepEqual(ids('VERLÄNGER'), ['i2']);
});

test('alle Wörter müssen passen, auch über Notiz und Boxname', () => {
  assert.deepEqual(ids('kabel hdmi'), ['i3']);
  assert.deepEqual(ids('weiss weihnachten'), ['i1']);
  assert.deepEqual(ids('kabel weihnachten'), []);
});

test('leere Suche liefert nichts, Treffer enthalten die Box', () => {
  assert.deepEqual(searchItems('   ', items, boxes), []);
  assert.equal(searchItems('licht', items, boxes)[0].box.location, 'Keller');
});

test('Sicherung: Export und Import ergeben dieselben Daten', () => {
  const data = { boxes, items: [...items, item('i4', 'b1', '<b>"Kugeln"</b>', { qty: 12, photo: 'data:image/jpeg;base64,AAAA' })] };
  assert.deepEqual(parseBackup(serializeBackup(data, 0)), data);
});

test('Import lehnt fremde oder kaputte Dateien ab', () => {
  const file = (b, i) => JSON.stringify({ app: 'boxen-inventar', version: 1, boxes: b, items: i });
  for (const bad of [
    'kein json',
    'null',
    '{"boxes":[],"items":[]}',
    file([{ id: 'b1' }], []),
    file(boxes, [item('x', 'gibtsnicht', 'Ding')]),
    file(boxes, [item('x', 'b1', '')]),
    file(boxes, [item('x', 'b1', 'Ding', { qty: 0 })]),
    file(boxes, [item('x', 'b1', 'Ding', { photo: 'https://example.com/a.jpg' })]),
    file([boxes[0], boxes[0]], []),
  ]) {
    assert.throws(() => parseBackup(bad), Error, bad);
  }
});

test('Sicherungshinweis erst nach mehr als 30 Tagen', () => {
  const day = 86_400_000;
  assert.equal(needsBackup(null, false, 0), false);
  assert.equal(needsBackup(null, true, 0), true);
  assert.equal(needsBackup(0, true, 30 * day), false);
  assert.equal(needsBackup(0, true, 31 * day), true);
});

test('Box-Link und Rückweg', () => {
  const link = boxLink('https://x.github.io/inventar/index.html#alt', 'ab-12');
  assert.equal(link, 'https://x.github.io/inventar/index.html#box=ab-12');
  assert.equal(parseBoxId(link), 'ab-12');
  assert.equal(parseBoxId('#box=ab-12'), 'ab-12');
  assert.equal(parseBoxId('https://example.com/'), null);
  assert.equal(parseBoxId('WIFI:S:netz;;'), null);
});

test('nächste Boxnummer', () => {
  assert.equal(nextBoxNumber([]), 1);
  assert.equal(nextBoxNumber(boxes), 3);
});
