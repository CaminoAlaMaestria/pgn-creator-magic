// Book library stored in the browser (IndexedDB) so books survive reloads.
export type Book = {
  id: string;
  name: string;
  kind: "pdf" | "text";
  blob: Blob;
  cover?: string;
  page: number;
  total: number;
  addedAt: number;
  openedAt: number;
};

const DB = "pgn-scribe-library";
const STORE = "books";

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "id" });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((res, rej) => {
    const r = fn(db.transaction(STORE, mode).objectStore(STORE));
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

export const listBooks = () => tx<Book[]>("readonly", (s) => s.getAll() as IDBRequest<Book[]>);
export const getBook = (id: string) => tx<Book | undefined>("readonly", (s) => s.get(id) as IDBRequest<Book | undefined>);
export const saveBook = (b: Book) => tx("readwrite", (s) => s.put(b));
export const deleteBook = (id: string) => tx("readwrite", (s) => s.delete(id));

export async function makeCover(blob: Blob): Promise<{ cover?: string; total: number }> {
  try {
    const pdfjs = await import("pdfjs-dist");
    const worker = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
    pdfjs.GlobalWorkerOptions.workerSrc = worker;
    const d = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
    const p = await d.getPage(1);
    const base = p.getViewport({ scale: 1 });
    const vp = p.getViewport({ scale: 320 / base.width });
    const c = document.createElement("canvas");
    c.width = vp.width; c.height = vp.height;
    await p.render({ canvasContext: c.getContext("2d")!, viewport: vp, canvas: c } as never).promise;
    return { cover: c.toDataURL("image/jpeg", 0.7), total: d.numPages };
  } catch {
    return { total: 1 };
  }
}
