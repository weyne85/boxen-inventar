import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readdir } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from '../server/server.js';
import { selectKeep } from '../server/storage.js';
import { serializeBackup } from '../js/backup.js';

const root = join(import.meta.dirname, '..');
const token = 'geheim-geheim';
const box = { id: 'b1', number: 1, name: 'Keller', location: '' };
const item = (name) => ({ id: 'i1', boxId: 'b1', name, qty: 1, note: '', photo: null, out: false });
const backup = (name) => serializeBackup({ boxes: [box], items: [item(name)] }, Date.now());

async function start(t, options = {}) {
  const dataDir = await mkdtemp(join(tmpdir(), 'inventar-'));
  let time = Date.UTC(2026, 11, 25, 10);
  const server = createServer({ root, dataDir, token, now: () => (time += 1000), ...options });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(async () => { server.close(); await rm(dataDir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = (path, { method = 'GET', body, key = token } = {}) =>
    fetch(`${base}/${path}`, { method, body, headers: key ? { authorization: `Bearer ${key}` } : {} });
  return { base, call, dataDir, port: server.address().port };
}

test('status geht ohne Schlüssel, alles andere nicht', async (t) => {
  const { call } = await start(t);
  assert.equal((await (await call('api/status', { key: null })).json()).app, 'boxen-inventar');
  for (const [path, method] of [['api/backups', 'GET'], ['api/backup', 'PUT'], ['api/backups/x.json', 'GET']]) {
    assert.equal((await call(path, { method, key: null })).status, 401);
    assert.equal((await call(path, { method, key: 'falsch' })).status, 401);
  }
});

test('speichern, auflisten, lesen; gleiche Daten nur einmal', async (t) => {
  const { call } = await start(t);
  assert.equal((await call('api/backup', { method: 'PUT', body: backup('Zelt') })).status, 200);
  await call('api/backup', { method: 'PUT', body: backup('Zelt') });
  await call('api/backup', { method: 'PUT', body: backup('Schlitten') });
  const list = await (await call('api/backups')).json();
  assert.equal(list.length, 2);
  assert.deepEqual([list[0].boxes, list[0].items], [1, 1]);
  assert.ok(list[0].savedAt > list[1].savedAt, 'neueste zuerst');
  const content = await (await call(`api/backups/${list[1].name}`)).json();
  assert.equal(content.items[0].name, 'Zelt');
});

test('kaputte oder zu große Uploads werden abgelehnt', async (t) => {
  const { call, dataDir } = await start(t, { maxBytes: 500 });
  assert.equal((await call('api/backup', { method: 'PUT', body: 'kein json' })).status, 400);
  assert.equal((await call('api/backup', { method: 'PUT', body: 'x'.repeat(501) })).status, 413);
  assert.deepEqual(await readdir(dataDir), []);
});

test('nur App-Dateien werden ausgeliefert, kein Ausbrechen', async (t) => {
  const { call, port } = await start(t);
  assert.match((await call('')).headers.get('content-type'), /text\/html/);
  assert.equal((await call('js/app.js?x=1')).status, 200);
  for (const path of ['server/server.js', 'package.json', '.env', 'compose.yaml', 'tests/server.test.js']) {
    assert.equal((await call(path)).status, 404, path);
  }
  // fetch würde ".." selbst auflösen, deshalb roh anfragen
  for (const path of ['/js/../server/server.js', '/api/backups/..%2F..%2Fpackage.json']) {
    const status = await new Promise((r) => request(
      { port, host: '127.0.0.1', path, headers: { authorization: `Bearer ${token}` } },
      (res) => { res.resume(); r(res.statusCode); },
    ).end());
    assert.equal(status, 404, path);
  }
});

test('ohne ausreichend langen Schlüssel startet nichts', () => {
  assert.throws(() => createServer({ root, dataDir: '.', token: '' }));
  assert.throws(() => createServer({ root, dataDir: '.', token: 'kurz' }));
});

test('Aufheben: letzte 10 und je einer pro Tag für 30 Tage', () => {
  const day = 86_400_000;
  const now = Date.UTC(2026, 11, 25, 12);
  const recent = Array.from({ length: 15 }, (_, i) => ({ name: `heute${i}`, savedAt: now - i * 1000 }));
  const older = [
    { name: 'gestern-spät', savedAt: now - day },
    { name: 'gestern-früh', savedAt: now - day - 1000 },
    { name: 'tag29', savedAt: now - 29 * day },
    { name: 'tag31', savedAt: now - 31 * day },
  ];
  const keep = selectKeep([...older, ...recent], now);
  for (let i = 0; i < 10; i++) assert.ok(keep.has(`heute${i}`));
  assert.ok(!keep.has('heute10'));
  assert.ok(keep.has('gestern-spät') && keep.has('tag29'));
  assert.ok(!keep.has('gestern-früh') && !keep.has('tag31'));
});

test('Aufheben löscht nie alles, auch wenn alles alt ist', () => {
  const keep = selectKeep([{ name: 'alt', savedAt: 0 }], Date.UTC(2026, 0, 1));
  assert.ok(keep.has('alt'));
});
