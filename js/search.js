const UMLAUTS = { ä: 'ae', ö: 'oe', ü: 'ue', ß: 'ss' };

export function normalize(text) {
  return String(text).normalize('NFC').toLowerCase().replace(/[äöüß]/g, (c) => UMLAUTS[c]);
}

export function searchItems(query, items, boxes) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const byId = new Map(boxes.map((box) => [box.id, box]));
  return items
    .map((item) => ({ item, box: byId.get(item.boxId) }))
    .filter(({ item, box }) => {
      if (!box) return false;
      const haystack = normalize(`${item.name}\n${item.note}\n${box.name}`);
      return words.every((word) => haystack.includes(word));
    })
    .sort((a, b) => a.item.name.localeCompare(b.item.name, 'de'));
}
