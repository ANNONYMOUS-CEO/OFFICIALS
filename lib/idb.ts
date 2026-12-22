/** A very small store on this device (IndexedDB), for things too big for localStorage: documents and copied pictures. */
const DB = "officials_files";
function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 4);
    r.onupgradeneeded = () => { const d = r.result; for (const s of ["docs", "clips", "scans", "shelf", "scandraft"]) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: "id" }); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(new Error("This device would not let me save files here."));
  });
}
const run = async <T,>(store: string, mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const d = await open();
  return new Promise<T>((res, rej) => { const t = d.transaction(store, mode); const q = f(t.objectStore(store)); t.oncomplete = () => { d.close(); res(q.result); }; t.onerror = () => { d.close(); rej(new Error("Could not save. The phone may be full.")); }; t.onabort = t.onerror; });
};
export const idbPut = <T extends { id: string }>(store: string, v: T) => run(store, "readwrite", (s) => s.put(v));
export const idbGet = <T,>(store: string, id: string) => run<T | undefined>(store, "readonly", (s) => s.get(id));
export const idbDel = (store: string, id: string) => run(store, "readwrite", (s) => s.delete(id));
export const idbAll = <T,>(store: string) => run<T[]>(store, "readonly", (s) => s.getAll());
