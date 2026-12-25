import { openStore } from './store.js';
import { createSync } from './sync.js';
import { searchItems } from './search.js';
import { serializeBackup, parseBackup, needsBackup } from './backup.js';
import { boxLink, parseBoxId, nextBoxNumber } from './links.js';
import { qrDataUrl } from './qr.js';
import { startScanner } from './scanner.js';
import { h, toast, openDialog, shrinkPhoto } from './dom.js';

const view = document.getElementById('view');
let store;
let sync;
let refreshServer = () => {};
let data = { boxes: [], items: [] };
let lastBackupAt = null;
let searchQuery = '';
let updateLists = () => {};
let cleanup = () => {};

const newId = () => crypto.randomUUID();
const byName = (a, b) => a.name.localeCompare(b.name, 'de');
const boxTitle = (box) => `Box ${box.number}${box.name ? ` · ${box.name}` : ''}`;
const go = (hash) => { location.hash = hash; };

async function reload() {
  data = await store.load();
  data.boxes.sort((a, b) => a.number - b.number);
  lastBackupAt = (await store.getMeta('lastBackupAt')) ?? null;
}

/** Speichert und zeichnet die Listen neu, ohne Eingabefelder (und Tastatur) zu verlieren. */
async function commit(operation) {
  await operation;
  await reload();
  updateLists();
}

const setOut = (item, out) => commit(store.putItem({ ...item, out }));

function itemRow(item, { box } = {}) {
  return h('li', { class: item.out ? 'item out' : 'item' },
    h('button', { type: 'button', class: 'item-main', onclick: () => editItem(item) },
      item.photo && h('img', { src: item.photo, alt: '' }),
      h('span', {},
        h('strong', {}, item.qty > 1 ? `${item.qty} × ${item.name}` : item.name),
        item.note && h('small', {}, item.note),
        box && h('small', { class: 'where' }, [boxTitle(box), box.location].filter(Boolean).join(' · ')))),
    box && h('a', { class: 'button quiet', href: `#box=${box.id}`, 'aria-label': `${boxTitle(box)} öffnen` }, '›'),
    h('button', { type: 'button', class: 'move', onclick: () => setOut(item, !item.out) },
      item.out ? 'zurück' : 'raus'));
}

function editItem(item) {
  let photo = item.photo;
  const name = h('input', { value: item.name, required: true });
  const qty = h('input', { type: 'number', min: 1, step: 1, value: item.qty, inputMode: 'numeric' });
  const note = h('textarea', { value: item.note, rows: 2 });
  const boxSelect = h('select', {}, data.boxes.map((box) => h('option', { value: box.id }, boxTitle(box))));
  boxSelect.value = item.boxId;
  const preview = h('img', { class: 'preview', alt: 'Foto', src: photo ?? '', hidden: !photo });
  const removePhoto = h('button', { type: 'button', class: 'quiet', hidden: !photo, onclick: () => setPhoto(null) }, 'Foto entfernen');
  function setPhoto(value) {
    photo = value;
    preview.src = value ?? '';
    preview.hidden = removePhoto.hidden = !value;
  }
  let pendingPhoto = Promise.resolve();
  const file = h('input', {
    type: 'file', accept: 'image/*',
    onchange: () => {
      if (!file.files[0]) return;
      pendingPhoto = shrinkPhoto(file.files[0]).then(setPhoto, () => toast('Das Foto konnte nicht gelesen werden.'));
    },
  });

  const dialog = openDialog('Gegenstand',
    h('form', {
      onsubmit: async (event) => {
        event.preventDefault();
        if (!name.value.trim()) return name.focus();
        await pendingPhoto;
        await commit(store.putItem({
          ...item,
          name: name.value.trim(),
          qty: Math.max(1, Math.floor(Number(qty.value)) || 1),
          note: note.value.trim(),
          boxId: boxSelect.value,
          photo,
        }));
        dialog.close();
      },
    },
    h('label', {}, 'Name', name),
    h('label', {}, 'Anzahl', qty),
    h('label', {}, 'Notiz', note),
    h('label', {}, 'Box', boxSelect),
    h('label', {}, 'Foto', file),
    preview, removePhoto,
    h('div', { class: 'actions' },
      h('button', {
        type: 'button', class: 'danger',
        onclick: async () => {
          dialog.close();
          await commit(store.deleteItem(item.id));
          toast(`„${item.name}“ gelöscht`, 'Rückgängig', () => commit(store.putItem(item)));
        },
      }, 'Löschen'),
      h('button', { type: 'button', class: 'quiet', onclick: () => dialog.close() }, 'Abbrechen'),
      h('button', { type: 'submit' }, 'Speichern'))));
}

function editBox(box) {
  const isNew = !box;
  const number = h('input', { type: 'number', min: 1, step: 1, required: true, inputMode: 'numeric', value: box?.number ?? nextBoxNumber(data.boxes) });
  const name = h('input', { value: box?.name ?? '', placeholder: 'z. B. Weihnachten' });
  const place = h('input', { value: box?.location ?? '', placeholder: 'z. B. Keller, Regal links' });

  const dialog = openDialog(isNew ? 'Neue Box' : 'Box bearbeiten',
    h('form', {
      onsubmit: async (event) => {
        event.preventDefault();
        const saved = {
          id: box?.id ?? newId(),
          number: Number(number.value),
          name: name.value.trim(),
          location: place.value.trim(),
        };
        if (data.boxes.some((other) => other.id !== saved.id && other.number === saved.number)) {
          return toast(`Box ${saved.number} gibt es schon.`);
        }
        dialog.close();
        await store.putBox(saved);
        navigator.storage?.persist?.();
        await reload();
        if (isNew) go(`box=${saved.id}`);
        else render();
      },
    },
    h('label', {}, 'Nummer', number),
    h('label', {}, 'Name', name),
    h('label', {}, 'Standort', place),
    h('div', { class: 'actions' },
      !isNew && h('button', {
        type: 'button', class: 'danger',
        onclick: async () => {
          const count = data.items.filter((item) => item.boxId === box.id).length;
          if (!confirm(`${boxTitle(box)} mit ${count} Gegenständen endgültig löschen?`)) return;
          dialog.close();
          await store.deleteBox(box.id);
          await reload();
          go('');
        },
      }, 'Löschen'),
      h('button', { type: 'button', class: 'quiet', onclick: () => dialog.close() }, 'Abbrechen'),
      h('button', { type: 'submit' }, 'Speichern'))));
}

function homeView() {
  const results = h('div');
  const search = h('input', {
    type: 'search', placeholder: 'Suchen …', value: searchQuery, 'aria-label': 'Suchen', enterKeyHint: 'search',
    oninput: () => { searchQuery = search.value; updateLists(); },
  });

  updateLists = () => {
    if (searchQuery.trim()) {
      const hits = searchItems(searchQuery, data.items, data.boxes);
      results.replaceChildren(hits.length
        ? h('ul', {}, hits.map(({ item, box }) => itemRow(item, { box })))
        : h('p', { class: 'hint' }, 'Nichts gefunden.'));
      return;
    }
    const cards = data.boxes.map((box) => {
      const inside = data.items.filter((item) => item.boxId === box.id);
      const out = inside.filter((item) => item.out).length;
      return h('li', {}, h('a', { class: 'card', href: `#box=${box.id}` },
        h('strong', {}, boxTitle(box)),
        h('small', {}, [box.location, `${inside.length - out} drin`, out && `${out} draußen`].filter(Boolean).join(' · '))));
    });
    results.replaceChildren(
      needsBackup(Math.max(lastBackupAt ?? 0, sync.state().syncedAt ?? 0) || null, data.items.length > 0, Date.now())
        ? h('a', { class: 'warning', href: '#backup' }, 'Sicherung fällig: jetzt sichern')
        : '',
      sync.state().error ? h('a', { class: 'warning', href: '#backup' }, `Homeserver-Sicherung: ${sync.state().error}`) : '',
      sync.state().available && !data.boxes.length ? h('a', { class: 'button wide', href: '#backup' }, 'Vom Homeserver wiederherstellen') : '',
      cards.length ? h('ul', {}, cards) : h('p', { class: 'hint' }, 'Noch keine Box. Lege die erste an.'),
    );
  };

  view.replaceChildren(
    h('header', {}, search, h('a', { class: 'button', href: '#scan' }, 'Scannen')),
    results,
    h('button', { type: 'button', class: 'wide', onclick: () => editBox() }, '+ Neue Box'),
    h('nav', {}, h('a', { href: '#labels' }, 'QR-Etiketten'), h('a', { href: '#backup' }, 'Sicherung')),
  );
}

function boxView(id) {
  const box = data.boxes.find((b) => b.id === id);
  if (!box) {
    view.replaceChildren(
      h('p', { class: 'hint' }, 'Diese Box gibt es hier nicht (mehr).'),
      h('a', { class: 'button', href: '#' }, 'Zur Übersicht'));
    return;
  }

  const lists = h('div');
  const input = h('input', { placeholder: '+ Neuer Gegenstand …', 'aria-label': 'Neuer Gegenstand', enterKeyHint: 'enter', autocomplete: 'off' });
  const addForm = h('form', {
    class: 'add',
    onsubmit: async (event) => {
      event.preventDefault();
      const name = input.value.trim();
      // Sofort leeren, damit ein zweites Enter nichts doppelt anlegt.
      input.value = '';
      input.focus();
      if (!name) return;
      await commit(store.putItem({ id: newId(), boxId: box.id, name, qty: 1, note: '', photo: null, out: false }));
    },
  }, input, h('button', { type: 'submit' }, 'Rein'));

  updateLists = () => {
    const inside = data.items.filter((item) => item.boxId === box.id).sort(byName);
    const present = inside.filter((item) => !item.out);
    const out = inside.filter((item) => item.out);
    lists.replaceChildren(
      present.length ? h('ul', {}, present.map((item) => itemRow(item))) : h('p', { class: 'hint' }, 'Die Box ist leer.'),
      out.length ? h('h2', {}, 'Draußen') : '',
      out.length ? h('ul', {}, out.map((item) => itemRow(item))) : '',
    );
  };

  view.replaceChildren(
    h('header', {},
      h('a', { class: 'button quiet', href: '#', 'aria-label': 'Zurück zur Übersicht' }, '‹'),
      h('div', { class: 'title' }, h('h1', {}, boxTitle(box)), box.location && h('small', {}, box.location)),
      h('button', { type: 'button', class: 'quiet', onclick: () => editBox(box) }, 'Ändern')),
    addForm,
    lists,
    h('nav', {}, h('a', { href: `#labels=${box.id}` }, 'Etikett drucken')),
  );
}

function labelsView(id) {
  const boxes = id ? data.boxes.filter((box) => box.id === id) : data.boxes;
  const local = ['localhost', '127.0.0.1'].includes(location.hostname);
  view.replaceChildren(
    h('header', { class: 'no-print' },
      h('a', { class: 'button quiet', href: id ? `#box=${id}` : '#', 'aria-label': 'Zurück' }, '‹'),
      h('div', { class: 'title' }, h('h1', {}, 'QR-Etiketten')),
      h('button', { type: 'button', disabled: !boxes.length, onclick: () => print() }, 'Drucken')),
    local ? h('p', { class: 'warning no-print' }, 'Testbetrieb: Diese Codes zeigen auf diesen Rechner. Drucke erst von der veröffentlichten App aus.') : '',
    h('div', { class: 'labels' }, boxes.map((box) => h('figure', {},
      h('img', { src: qrDataUrl(boxLink(location.href, box.id)), alt: `QR-Code ${boxTitle(box)}` }),
      h('figcaption', {}, h('b', {}, box.number), h('span', {}, box.name))))),
    boxes.length ? '' : h('p', { class: 'hint' }, 'Noch keine Box vorhanden.'),
  );
}

async function exportBackup() {
  const now = Date.now();
  const blob = new Blob([serializeBackup(data, now)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  h('a', { href: url, download: `boxen-inventar-${new Date(now).toISOString().slice(0, 10)}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  await store.setMeta('lastBackupAt', now);
  await reload();
  render();
  toast('Sicherung in „Downloads“ gespeichert');
}

async function importBackup(read) {
  let backup;
  try {
    backup = parseBackup(await read());
  } catch (error) {
    toast(error.message);
    return;
  }
  const question = `Die aktuelle Liste (${data.boxes.length} Boxen, ${data.items.length} Gegenstände) wird ersetzt durch die Sicherung (${backup.boxes.length} Boxen, ${backup.items.length} Gegenstände). Fortfahren?`;
  if (!confirm(question)) return;
  await store.replaceAll(backup);
  await reload();
  go('');
  toast('Sicherung wiederhergestellt');
}

const dateTime = (time) => new Date(time).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });

function serverSection() {
  const status = h('p', { class: 'hint' });
  const versions = h('ul');
  const token = h('input', { type: 'password', autocomplete: 'off', required: true });
  const section = h('section', { hidden: true },
    h('h2', {}, 'Homeserver'),
    h('form', {
      onsubmit: async (event) => {
        event.preventDefault();
        const value = token.value;
        token.value = '';
        await sync.setToken(value);
      },
    }, h('label', {}, 'Zugangsschlüssel', token), h('button', { type: 'submit' }, 'Schlüssel speichern')),
    status,
    versions);

  let shownFor;
  refreshServer = async () => {
    const { available, hasToken, pending, syncedAt, error } = sync.state();
    section.hidden = !available;
    if (!hasToken) {
      status.textContent = 'Noch kein Schlüssel gespeichert.';
      return;
    }
    status.textContent = error
      ?? (pending ? 'Sicherung steht noch aus …'
        : syncedAt ? `Automatisch gesichert: ${dateTime(syncedAt)}` : 'Bereit. Noch nichts hochgeladen.');
    // Die Liste nur neu holen, wenn sich am Server etwas geändert haben kann.
    const key = `${syncedAt}|${error}`;
    if (key === shownFor) return;
    shownFor = key;
    try {
      const list = await sync.list();
      versions.replaceChildren(...list.map((entry) => h('li', { class: 'item' },
        h('span', { class: 'item-main' }, h('span', {},
          h('strong', {}, dateTime(entry.savedAt)),
          h('small', {}, `Boxen: ${entry.boxes} · Gegenstände: ${entry.items}`))),
        h('button', { type: 'button', onclick: () => importBackup(() => sync.download(entry.name)) }, 'Holen'))));
    } catch (problem) {
      versions.replaceChildren();
      status.textContent = problem.message;
    }
  };
  refreshServer();
  return section;
}

function backupView() {
  const file = h('input', {
    type: 'file', accept: '.json,application/json',
    onchange: async () => {
      if (file.files[0]) await importBackup(() => file.files[0].text());
      file.value = '';
    },
  });
  view.replaceChildren(
    h('header', {},
      h('a', { class: 'button quiet', href: '#', 'aria-label': 'Zurück' }, '‹'),
      h('div', { class: 'title' }, h('h1', {}, 'Sicherung'))),
    h('p', {}, 'Die Liste liegt nur auf diesem Gerät. Speichere die Sicherungsdatei zusätzlich woanders (z. B. PC oder Cloud).'),
    h('p', { class: 'hint' }, lastBackupAt ? `Letzte Sicherung: ${new Date(lastBackupAt).toLocaleDateString('de-DE')}` : 'Noch nie gesichert.'),
    h('button', { type: 'button', class: 'wide', onclick: exportBackup }, 'Jetzt sichern'),
    h('label', {}, 'Sicherung wiederherstellen', file),
    serverSection(),
  );
}

function scanView() {
  const host = h('div', { class: 'scanner' });
  view.replaceChildren(
    h('header', {},
      h('a', { class: 'button quiet', href: '#', 'aria-label': 'Zurück' }, '‹'),
      h('div', { class: 'title' }, h('h1', {}, 'Box scannen'))),
    host);
  cleanup = startScanner(host, (id) => location.replace(`#box=${id}`));
}

function render() {
  cleanup();
  cleanup = () => {};
  updateLists = () => {};
  refreshServer = () => {};
  document.querySelectorAll('dialog').forEach((dialog) => dialog.close());

  const hash = location.hash;
  const boxId = parseBoxId(hash);
  if (boxId) boxView(boxId);
  else if (hash.startsWith('#labels')) labelsView(hash.split('=')[1]);
  else if (hash === '#backup') backupView();
  else if (hash === '#scan') scanView();
  else homeView();
  updateLists();
}

addEventListener('unhandledrejection', () => toast('Das hat nicht geklappt. Bitte noch einmal versuchen.'));
addEventListener('hashchange', () => { render(); scrollTo(0, 0); });

try {
  store = await openStore();
  sync = createSync({ store, onChange: () => { updateLists(); refreshServer(); } });
  // Jede Änderung an der Liste stößt die Server-Sicherung an.
  for (const method of ['putBox', 'putItem', 'deleteItem', 'deleteBox', 'replaceAll']) {
    const write = store[method];
    store[method] = async (...args) => {
      await write(...args);
      await sync.markDirty();
    };
  }
  await reload();
  render();
  // Nicht abwarten: Ein langsamer Server darf die App nicht aufhalten.
  sync.init();
  addEventListener('online', () => sync.flush());
} catch {
  view.replaceChildren(h('p', { class: 'warning' }, 'Der Speicher dieses Browsers ist nicht verfügbar (z. B. im Inkognito-Modus).'));
}

// Ohne Service Worker läuft die App trotzdem, nur nicht offline.
navigator.serviceWorker?.register('./sw.js').catch(() => {});
