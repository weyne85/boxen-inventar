import { serializeBackup } from './backup.js';

const UPLOAD_DELAY = 3000;

/** Sichert die Liste auf dem Server, falls die App von dort kommt. */
export function createSync({
  store,
  send = (url, options) => fetch(url, options),
  now = Date.now,
  schedule = (fn, ms) => setTimeout(fn, ms),
  onChange = () => {},
}) {
  const state = { available: false, pending: false, syncedAt: null, error: null };
  let token = '';
  let revision = 0;
  let timer;
  let running;

  async function set(changes) {
    Object.assign(state, changes);
    if ('pending' in changes) await store.setMeta('syncPending', changes.pending);
    if ('syncedAt' in changes) await store.setMeta('syncedAt', changes.syncedAt);
    onChange();
  }

  async function request(path, options = {}) {
    let response;
    try {
      response = await send(path, { cache: 'no-store', ...options, headers: { authorization: `Bearer ${token}` } });
    } catch {
      throw new Error('Server nicht erreichbar.');
    }
    if (response.ok) return response;
    if (response.status === 401) throw new Error('Der Schlüssel ist falsch.');
    if (response.status === 413) throw new Error('Die Sicherung ist zu groß (Upload-Limit im Proxy prüfen).');
    throw new Error(`Der Server meldet Fehler ${response.status}.`);
  }

  async function upload() {
    while (token && state.pending) {
      const started = revision;
      const data = await store.load();
      // Eine leere Liste darf nie einen guten Stand auf dem Server verdrängen.
      if (data.boxes.length === 0) return set({ pending: false });
      try {
        await request('api/backup', { method: 'PUT', body: serializeBackup(data, now()) });
      } catch (error) {
        return set({ error: error.message });
      }
      await set({ pending: started !== revision, syncedAt: now(), error: null });
    }
  }

  /** Lädt Offenes sofort hoch; es läuft immer nur ein Upload. */
  function flush() {
    running ??= upload().finally(() => { running = undefined; });
    return running;
  }

  return {
    state: () => ({ ...state, hasToken: token !== '' }),
    flush,

    async init() {
      token = (await store.getMeta('syncToken')) ?? '';
      state.pending = (await store.getMeta('syncPending')) ?? false;
      state.syncedAt = (await store.getMeta('syncedAt')) ?? null;
      state.available = (await store.getMeta('serverSeen')) ?? false;
      try {
        const info = await (await send('api/status', { cache: 'no-store' })).json();
        if (info.app === 'boxen-inventar') {
          state.available = true;
          await store.setMeta('serverSeen', true);
        }
      } catch {
        // Offline oder ohne eigenen Server (GitHub Pages).
      }
      onChange();
      await flush();
    },

    async markDirty() {
      revision++;
      if (!token) return;
      await set({ pending: true });
      clearTimeout(timer);
      timer = schedule(flush, UPLOAD_DELAY);
    },

    async setToken(value) {
      token = value.trim();
      await store.setMeta('syncToken', token);
      await set({ pending: token !== '', error: null });
      await flush();
    },

    list: async () => (await request('api/backups')).json(),
    download: async (name) => (await request(`api/backups/${encodeURIComponent(name)}`)).text(),
  };
}
