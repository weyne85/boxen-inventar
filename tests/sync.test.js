import test from 'node:test';
import assert from 'node:assert/strict';
import { createSync } from '../js/sync.js';

const full = { boxes: [{ id: 'b1', number: 1, name: '', location: '' }], items: [] };

async function setup({ data = full, meta = {}, respond } = {}) {
  const saved = new Map(Object.entries(meta));
  const puts = [];
  const store = {
    load: async () => data,
    getMeta: async (key) => saved.get(key),
    setMeta: async (key, value) => void saved.set(key, value),
  };
  const send = async (url, options = {}) => {
    if (url === 'api/status') return Response.json({ app: 'boxen-inventar' });
    puts.push(options);
    return respond ? respond(puts.length) : Response.json({ name: 'x' });
  };
  const scheduled = [];
  const sync = createSync({ store, send, now: () => 1234, schedule: (fn) => scheduled.push(fn) });
  await sync.init();
  return { sync, puts, saved, scheduled };
}

test('ohne Schlüssel wird nichts hochgeladen', async () => {
  const { sync, puts, scheduled } = await setup();
  await sync.markDirty();
  await sync.flush();
  assert.equal(puts.length, 0);
  assert.equal(scheduled.length, 0);
});

test('Schlüssel speichern lädt die Liste hoch', async () => {
  const { sync, puts, saved } = await setup();
  await sync.setToken('  geheim  ');
  assert.equal(puts.length, 1);
  assert.equal(puts[0].headers.authorization, 'Bearer geheim');
  assert.equal(JSON.parse(puts[0].body).boxes.length, 1);
  assert.deepEqual([sync.state().pending, sync.state().syncedAt, sync.state().error], [false, 1234, null]);
  assert.equal(saved.get('syncPending'), false);
});

test('eine leere Liste wird nie hochgeladen', async () => {
  const { sync, puts } = await setup({ data: { boxes: [], items: [] } });
  await sync.setToken('geheim');
  assert.equal(puts.length, 0);
  assert.equal(sync.state().pending, false);
});

test('ohne Verbindung bleibt es offen und wird beim nächsten Start nachgeholt', async () => {
  const offline = await setup({ respond: () => { throw new TypeError('offline'); } });
  await offline.sync.setToken('geheim');
  assert.equal(offline.sync.state().pending, true);
  assert.equal(offline.sync.state().error, 'Server nicht erreichbar.');

  const later = await setup({ meta: Object.fromEntries(offline.saved) });
  assert.equal(later.puts.length, 1);
  assert.equal(later.sync.state().pending, false);
});

test('Fehlermeldungen für falschen Schlüssel und Proxy-Limit', async () => {
  for (const [status, message] of [[401, /Schlüssel/], [413, /zu groß/]]) {
    const { sync } = await setup({ respond: () => new Response('<html>', { status }) });
    await sync.setToken('geheim');
    assert.match(sync.state().error, message);
    assert.equal(sync.state().pending, true);
  }
});

test('Änderung während des Uploads wird noch einmal hochgeladen', async () => {
  let sync;
  const result = await setup({
    meta: { syncToken: 'geheim' },
    respond: async (count) => { if (count === 1) await sync.markDirty(); return Response.json({}); },
  });
  sync = result.sync;
  await sync.markDirty();
  await sync.flush();
  assert.equal(result.puts.length, 2);
  assert.equal(sync.state().pending, false);
});
