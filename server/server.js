import http from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStorage } from './storage.js';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
};

// Nur diese Dateien sind öffentlich; alles andere gibt es für den Browser nicht.
const PUBLIC = new Set([
  'index.html', 'styles.css', 'manifest.webmanifest', 'sw.js',
  'js/app.js', 'js/store.js', 'js/search.js', 'js/backup.js', 'js/links.js', 'js/qr.js', 'js/scanner.js', 'js/dom.js', 'js/sync.js',
  'vendor/qrcode.mjs', 'icons/icon-192.png', 'icons/icon-512.png',
]);

const digest = (text) => createHash('sha256').update(text).digest();

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, {
    'content-type': type,
    'cache-control': type === 'application/json' ? 'no-store' : 'no-cache',
    'x-content-type-options': 'nosniff',
  });
  res.end(body);
}

const sendJson = (res, status, value) => send(res, status, JSON.stringify(value));

async function readBody(req, maxBytes) {
  const chunks = [];
  let size = 0;
  // Auch Zuviel zu Ende lesen (und verwerfen), damit die Antwort 413 ankommt.
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= maxBytes) chunks.push(chunk);
  }
  return size > maxBytes ? null : Buffer.concat(chunks).toString('utf8');
}

export function createServer({ root, dataDir, token, maxBytes = 200 * 1024 * 1024, now = Date.now }) {
  if (!token || token.length < 12) {
    throw new Error('BACKUP_TOKEN fehlt oder ist kürzer als 12 Zeichen.');
  }
  const storage = createStorage(dataDir, now);
  const expected = digest(`Bearer ${token}`);
  const authorized = (req) => timingSafeEqual(digest(req.headers.authorization ?? ''), expected);

  async function api(req, res, path) {
    if (path === 'api/status' && req.method === 'GET') return sendJson(res, 200, { app: 'boxen-inventar' });
    if (!authorized(req)) return sendJson(res, 401, { error: 'Schlüssel falsch.' });

    if (path === 'api/backup' && req.method === 'PUT') {
      const body = await readBody(req, maxBytes);
      if (body === null) return sendJson(res, 413, { error: 'Die Sicherung ist zu groß.' });
      try {
        return sendJson(res, 200, await storage.save(body));
      } catch (error) {
        if (error.code) throw error; // Dateisystemfehler, nicht die Schuld der Daten
        return sendJson(res, 400, { error: error.message });
      }
    }
    if (path === 'api/backups' && req.method === 'GET') return sendJson(res, 200, await storage.list());
    if (path.startsWith('api/backups/') && req.method === 'GET') {
      const content = await storage.read(path.slice('api/backups/'.length));
      if (content !== null) return send(res, 200, content);
    }
    return sendJson(res, 404, { error: 'Nicht gefunden.' });
  }

  return http.createServer(async (req, res) => {
    try {
      const path = req.url.split('?')[0].slice(1);
      if (path.startsWith('api/')) return await api(req, res, path);
      const file = path === '' ? 'index.html' : path;
      if (req.method !== 'GET' || !PUBLIC.has(file)) return send(res, 404, 'Nicht gefunden', 'text/plain; charset=utf-8');
      send(res, 200, await readFile(join(root, file)), TYPES[extname(file)]);
    } catch (error) {
      console.error(error);
      if (!res.headersSent) sendJson(res, 500, { error: 'Fehler auf dem Server.' });
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(import.meta.dirname, '..');
  const port = Number(process.env.PORT) || 3000;
  createServer({ root, dataDir: process.env.DATA_DIR || join(root, 'data'), token: process.env.BACKUP_TOKEN })
    .listen(port, () => console.log(`Boxen-Inventar läuft auf Port ${port}`));
  process.on('SIGTERM', () => process.exit(0));
}
