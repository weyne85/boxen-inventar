const DB_NAME = 'boxen-inventar';

const done = (tx) => new Promise((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onabort = tx.onerror = () => reject(tx.error);
});

const result = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

export async function openStore() {
  const open = indexedDB.open(DB_NAME, 1);
  open.onupgradeneeded = () => {
    open.result.createObjectStore('boxes', { keyPath: 'id' });
    open.result.createObjectStore('items', { keyPath: 'id' }).createIndex('boxId', 'boxId');
    open.result.createObjectStore('meta');
  };
  const db = await result(open);

  // Ein Schreibvorgang gilt erst als gespeichert, wenn die Transaktion abgeschlossen ist.
  async function write(stores, work) {
    const tx = db.transaction(stores, 'readwrite');
    const finished = done(tx);
    work(tx);
    await finished;
  }

  return {
    async load() {
      const tx = db.transaction(['boxes', 'items']);
      const [boxes, items] = await Promise.all([
        result(tx.objectStore('boxes').getAll()),
        result(tx.objectStore('items').getAll()),
      ]);
      return { boxes, items };
    },
    putBox: (box) => write('boxes', (tx) => tx.objectStore('boxes').put(box)),
    putItem: (item) => write('items', (tx) => tx.objectStore('items').put(item)),
    deleteItem: (id) => write('items', (tx) => tx.objectStore('items').delete(id)),
    deleteBox: (id) => write(['boxes', 'items'], (tx) => {
      tx.objectStore('boxes').delete(id);
      const items = tx.objectStore('items');
      items.index('boxId').getAllKeys(id).onsuccess = (event) => {
        for (const key of event.target.result) items.delete(key);
      };
    }),
    replaceAll: ({ boxes, items }) => write(['boxes', 'items'], (tx) => {
      const boxStore = tx.objectStore('boxes');
      const itemStore = tx.objectStore('items');
      boxStore.clear();
      itemStore.clear();
      boxes.forEach((box) => boxStore.put(box));
      items.forEach((item) => itemStore.put(item));
    }),
    getMeta: (key) => result(db.transaction('meta').objectStore('meta').get(key)),
    setMeta: (key, value) => write('meta', (tx) => tx.objectStore('meta').put(value, key)),
  };
}
