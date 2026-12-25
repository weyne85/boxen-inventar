import { mkdir, readdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseBackup } from '../js/backup.js';

const DAY = 86_400_000;
// Zeitpunkt und Umfang stehen im Namen, so muss zum Auflisten nichts gelesen werden.
const NAME = /^(\d{4}-\d\d-\d\dT\d\d)-(\d\d)-(\d\d)-(\d{3}Z)_(\d+)b_(\d+)i\.json$/;

export function selectKeep(backups, now) {
  const newestFirst = [...backups].sort((a, b) => b.savedAt - a.savedAt);
  const keep = new Set(newestFirst.slice(0, 10).map((b) => b.name));
  const days = new Set();
  for (const { name, savedAt } of newestFirst) {
    const day = Math.floor(savedAt / DAY);
    if (now - savedAt <= 30 * DAY && !days.has(day)) keep.add(name);
    days.add(day);
  }
  return keep;
}

export function createStorage(dir, now) {
  let queue = Promise.resolve();

  async function list() {
    await mkdir(dir, { recursive: true });
    return (await readdir(dir))
      .map((name) => {
        const m = NAME.exec(name);
        return m && {
          name,
          savedAt: Date.parse(`${m[1]}:${m[2]}:${m[3]}.${m[4]}`),
          boxes: Number(m[5]),
          items: Number(m[6]),
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.savedAt - a.savedAt);
  }

  async function read(name) {
    if (!NAME.test(name)) return null;
    return readFile(join(dir, name), 'utf8').catch((error) => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
  }

  async function write(json) {
    const data = parseBackup(json);
    const [latest] = await list();
    if (latest && JSON.stringify(parseBackup(await read(latest.name))) === JSON.stringify(data)) {
      return latest;
    }
    const savedAt = now();
    const stamp = new Date(savedAt).toISOString().replace(/[:.]/g, '-');
    const entry = { name: `${stamp}_${data.boxes.length}b_${data.items.length}i.json`, savedAt, boxes: data.boxes.length, items: data.items.length };
    // Erst vollständig schreiben, dann umbenennen: nie eine halbe Sicherung.
    const temp = join(dir, `${entry.name}.tmp`);
    await writeFile(temp, json);
    await rename(temp, join(dir, entry.name));

    const all = await list();
    const keep = selectKeep(all, savedAt);
    await Promise.all(all.filter((b) => !keep.has(b.name)).map((b) => unlink(join(dir, b.name))));
    return entry;
  }

  return {
    list,
    read,
    /** Nacheinander, damit sich zwei Uploads nicht in die Quere kommen. */
    save(json) {
      const result = queue.then(() => write(json));
      queue = result.catch(() => {});
      return result;
    },
  };
}
