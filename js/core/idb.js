// The browser's IndexedDB, for what does not belong in the small save document (store.js):
// copies of a save kept before it was replaced (`backups`), the photo album (`photos`, image
// blobs and their thumbnails) and your own writing (`writings`). One database, three object
// stores, each keyed by `id`.
//
// Everything is asynchronous and every call can fail (private windows, storage turned off, the
// disk full): callers get a rejected promise with a short reason and decide what to tell the
// visitor. Nothing here retries or hides an error.
const NAME = 'aurora-vale', VERSION = 1;
export const STORES = ['backups', 'photos', 'writings'];

let opening = null;
/** the database, opened once (rejects with 'no-idb', 'blocked' or the browser's error) */
export function openDb() {
  if (opening) return opening;
  opening = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('no-idb')); return; }
    let req;
    try { req = indexedDB.open(NAME, VERSION); } catch (e) { reject(e); return; }
    req.onupgradeneeded = () => {
      const d = req.result;
      for (const s of STORES) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: 'id' });
    };
    req.onsuccess = () => {
      const d = req.result;
      d.onversionchange = () => { d.close(); opening = null; };   // another tab upgrades: let it
      resolve(d);
    };
    req.onerror = () => reject(req.error || new Error('open'));
    req.onblocked = () => reject(new Error('blocked'));
  });
  opening.catch(() => { opening = null; });                     // a later call may try again
  return opening;
}

/** one request in its own transaction; resolves with the request's result once it is committed */
function run(store, mode, make) {
  return openDb().then((d) => new Promise((resolve, reject) => {
    let t;
    try { t = d.transaction(store, mode); } catch (e) { reject(e); return; }
    const req = make(t.objectStore(store));
    t.oncomplete = () => resolve(req ? req.result : undefined);
    t.onerror = () => reject(t.error || (req && req.error) || new Error('tx'));
    t.onabort = () => reject(t.error || new Error(t.error && t.error.name === 'QuotaExceededError' ? 'quota' : 'abort'));
  }));
}

export const idb = {
  put: (store, value) => run(store, 'readwrite', (s) => s.put(value)),
  get: (store, id) => run(store, 'readonly', (s) => s.get(id)),
  del: (store, id) => run(store, 'readwrite', (s) => s.delete(id)),
  all: (store) => run(store, 'readonly', (s) => s.getAll()),
  clear: (store) => run(store, 'readwrite', (s) => s.clear()),
};

/** how much this site keeps in the browser and may keep ({ used, quota } in bytes, or null) */
export async function usage() {
  try {
    if (!navigator.storage || !navigator.storage.estimate) return null;
    const { usage: used, quota } = await navigator.storage.estimate();
    return { used: used || 0, quota: quota || 0 };
  } catch (e) { return null; }
}

/** a short Vietnamese reason for an error from here, for the visitor */
export function idbReason(e) {
  const m = String((e && (e.name || e.message)) || e);
  if (/quota/i.test(m)) return 'bộ nhớ của trình duyệt đã đầy';
  if (/no-idb|SecurityError|InvalidState/i.test(m)) return 'trình duyệt không cho trang lưu dữ liệu (cửa sổ ẩn danh hoặc đã tắt lưu trữ)';
  if (/blocked/i.test(m)) return 'một tab khác của trang đang giữ dữ liệu, hãy đóng tab đó';
  return 'không lưu được vào bộ nhớ của trình duyệt';
}

/* ---- backups: the copies of a save kept before it was replaced (newest first, at most five) ---- */
const KEEP = 5;
/** keep a copy of a save document (an object) with a reason; resolves with its id, rejects on failure */
export async function keepBackup(doc, why) {
  const text = JSON.stringify(doc);
  const id = Date.now();
  await idb.put('backups', { id, at: new Date(id).toISOString(), why: String(why).slice(0, 80), size: text.length, text });
  const all = (await idb.all('backups')).sort((a, b) => b.id - a.id);
  for (const old of all.slice(KEEP)) await idb.del('backups', old.id);
  return id;
}
export async function listBackups() { return (await idb.all('backups')).sort((a, b) => b.id - a.id); }
