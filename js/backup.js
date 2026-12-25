const APP = 'boxen-inventar';
const VERSION = 1;
const DAY = 86_400_000;

export function serializeBackup({ boxes, items }, now) {
  return JSON.stringify({ app: APP, version: VERSION, exportedAt: now, boxes, items });
}

const text = (v) => typeof v === 'string';
const filled = (v) => text(v) && v.trim() !== '';
const positiveInt = (v) => Number.isInteger(v) && v >= 1;
// IDs landen in Links und QR-Codes, deshalb nur ein enger Zeichensatz.
const validId = (v) => text(v) && /^[\w-]+$/.test(v);

const isBox = (b) =>
  b && validId(b.id) && positiveInt(b.number) && text(b.name) && text(b.location);

const isItem = (i, boxIds) =>
  i && validId(i.id) && boxIds.has(i.boxId) && filled(i.name) && positiveInt(i.qty) &&
  text(i.note) && typeof i.out === 'boolean' &&
  (i.photo === null || (text(i.photo) && i.photo.startsWith('data:image/')));

export function parseBackup(json) {
  let data;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error('Die Datei ist keine gültige Sicherung.');
  }
  if (data?.app !== APP || data.version !== VERSION ||
      !Array.isArray(data.boxes) || !Array.isArray(data.items)) {
    throw new Error('Die Datei ist keine Sicherung dieser App.');
  }
  const boxIds = new Set(data.boxes.map((b) => b?.id));
  const itemIds = new Set(data.items.map((i) => i?.id));
  const ok = data.boxes.every(isBox) && data.items.every((i) => isItem(i, boxIds)) &&
    boxIds.size === data.boxes.length && itemIds.size === data.items.length;
  if (!ok) throw new Error('Die Sicherung ist beschädigt.');
  return { boxes: data.boxes, items: data.items };
}

export function needsBackup(lastBackupAt, hasData, now) {
  if (!hasData) return false;
  return lastBackupAt == null || now - lastBackupAt > 30 * DAY;
}
