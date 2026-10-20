// Tiny IndexedDB key-value store for large text blobs (e.g. uploaded PGN bases).
function db(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open("pgn-scribe-kv", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
export async function kvGet<T = string>(key: string): Promise<T | undefined> {
  const d = await db();
  return new Promise((res, rej) => {
    const q = d.transaction("kv").objectStore("kv").get(key);
    q.onsuccess = () => res(q.result as T | undefined);
    q.onerror = () => rej(q.error);
  });
}
export async function kvSet(key: string, value: unknown): Promise<void> {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction("kv", "readwrite");
    if (value === undefined) t.objectStore("kv").delete(key); else t.objectStore("kv").put(value, key);
    t.oncomplete = () => res();
    t.onerror = () => rej(t.error);
  });
}
