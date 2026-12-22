// تخزين محلي لمصنع الألعاب: مكتبة الأصول (من الورشة) ومشاريع الألعاب.
const DB_NAME = 'elmallahGame';
const DB_VER = 1;

function openDB() {
  return new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error('المتصفح لا يدعم التخزين المحلي'));
    const q = indexedDB.open(DB_NAME, DB_VER);
    q.onupgradeneeded = () => {
      const db = q.result;
      if (!db.objectStoreNames.contains('assets')) db.createObjectStore('assets', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('games')) db.createObjectStore('games', { keyPath: 'id' });
    };
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error || new Error('تعذر فتح التخزين'));
  });
}

async function tx(store, mode, fn) {
  const db = await openDB();
  return new Promise((res, rej) => {
    const t = db.transaction(store, mode);
    const req = fn(t.objectStore(store));
    t.oncomplete = () => { db.close(); res(req && req.result); };
    t.onerror = t.onabort = () => { db.close(); rej(t.error || new Error('فشلت عملية التخزين')); };
  });
}

export const assets = {
  put: rec => tx('assets', 'readwrite', s => s.put(rec)),
  get: id => tx('assets', 'readonly', s => s.get(id)),
  all: () => tx('assets', 'readonly', s => s.getAll()),
  del: id => tx('assets', 'readwrite', s => s.delete(id))
};

export const games = {
  put: rec => tx('games', 'readwrite', s => s.put(rec)),
  get: id => tx('games', 'readonly', s => s.get(id)),
  all: () => tx('games', 'readonly', s => s.getAll()),
  del: id => tx('games', 'readwrite', s => s.delete(id))
};

export const newId = () => 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
