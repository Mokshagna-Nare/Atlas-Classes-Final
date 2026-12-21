// First-page thumbnails for PDFs.
//
// Page 1 is drawn in the browser with pdf.js (loaded only when a PDF is on screen),
// two at a time, and saved on this device (IndexedDB) under the file's id and
// last-edited time, so each version of a file is drawn once.

const WIDTH = 480; // px wide — sharp on the grid cards, still small (~20–40 KB)
const DB = 'atlas-file-thumbs';
const STORE = 'thumbs';
const MAX_PARALLEL = 2;

type PdfJs = typeof import('pdfjs-dist/legacy/build/pdf.mjs');
let pdfjsPromise: Promise<PdfJs> | null = null;
const loadPdfJs = () =>
  (pdfjsPromise ??= Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]).then(([lib, worker]) => {
    lib.GlobalWorkerOptions.workerSrc = (worker as { default: string }).default;
    return lib;
  }));

// ---- small IndexedDB cache ---------------------------------------------------

let dbPromise: Promise<IDBDatabase | null> | null = null;
const openDb = () =>
  (dbPromise ??= new Promise(resolve => {
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  }));

async function cacheGet(key: string): Promise<Blob | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise(resolve => {
    const req = db.transaction(STORE).objectStore(STORE).get(key);
    req.onsuccess = () => resolve(req.result instanceof Blob ? req.result : null);
    req.onerror = () => resolve(null);
  });
}

async function cachePut(key: string, blob: Blob) {
  const db = await openDb();
  if (!db) return;
  try {
    const store = db.transaction(STORE, 'readwrite').objectStore(STORE);
    const id = key.slice(0, key.indexOf(':') + 1);
    store.delete(IDBKeyRange.bound(id, `${id}\uffff`)); // older versions of this file
    store.put(blob, key);
  } catch { /* full or blocked: skip */ }
}

// ---- render queue ----------------------------------------------------------

let running = 0;
const queue: (() => void)[] = [];
const slot = () => new Promise<void>(resolve => {
  if (running < MAX_PARALLEL) { running++; resolve(); } else queue.push(() => { running++; resolve(); });
});
const release = () => { running--; queue.shift()?.(); };

async function render(url: string): Promise<Blob | null> {
  const pdfjs = await loadPdfJs();
  // Range requests: pdf.js fetches only the parts it needs for page 1 when the server allows it.
  const task = pdfjs.getDocument({ url, disableAutoFetch: true, disableStream: true, rangeChunkSize: 65536 });
  try {
    const doc = await task.promise;
    const page = await doc.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: WIDTH / base.width });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(Math.min(viewport.height, viewport.width * 1.6));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport, canvas } as any).promise;
    return await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.82));
  } finally {
    task.destroy();
  }
}

const memory = new Map<string, Promise<string | null>>();

/**
 * Object URL of page 1 of a PDF, or null when it can't be drawn (damaged, password-protected…).
 * `getUrl` is only called on a cache miss.
 */
export function pdfThumb(id: string, version: string, getUrl: () => Promise<string>): Promise<string | null> {
  const key = `${id}:${version}`;
  if (!memory.has(key)) {
    memory.set(key, (async () => {
      const cached = await cacheGet(key);
      if (cached) return URL.createObjectURL(cached);
      await slot();
      try {
        const blob = await render(await getUrl());
        if (!blob) return null;
        cachePut(key, blob);
        return URL.createObjectURL(blob);
      } catch {
        return null;
      } finally {
        release();
      }
    })());
  }
  return memory.get(key)!;
}
