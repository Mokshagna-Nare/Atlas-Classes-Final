// Small previews for PDFs (page 1) and images.
//
// Each preview is drawn once — normally right after the upload, from the file itself — and
// saved as a small JPEG next to the file in storage. After that, everybody loads that JPEG
// (~30 KB) instead of the original (often several MB). A copy is kept on this device
// (IndexedDB) so repeat visits need no network at all.
//
// Order: this device → the saved preview → draw it from the original and save it.
// A file's contents never change after upload, so its id is enough as the key.

import type { PDFWorker } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { FileItem, filesApi, previewKind } from './fileModel';

const WIDTH = 480;
const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
const MAX_PARALLEL = 3;

export const hasThumb = (item: Pick<FileItem, 'kind' | 'name' | 'mime_type' | 'size_bytes'>) => {
  const kind = item.kind === 'file' ? previewKind(item as FileItem) : null;
  return kind === 'pdf' || (kind === 'image' && item.size_bytes <= MAX_IMAGE_BYTES);
};

// ---- this device ------------------------------------------------------------

const DB = 'atlas-file-thumbs';
const STORE = 'thumbs';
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

// Keys are "<file id>:<note>"; the note "saved" means the server has this preview too.
const rangeOf = (id: string) => IDBKeyRange.bound(`${id}:`, `${id}:\uffff`);

async function deviceGet(id: string): Promise<{ blob: Blob; saved: boolean } | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise(resolve => {
    try {
      const req = db.transaction(STORE).objectStore(STORE).openCursor(rangeOf(id));
      req.onsuccess = () => {
        const cursor = req.result;
        resolve(cursor && cursor.value instanceof Blob ? { blob: cursor.value, saved: String(cursor.key).endsWith(':saved') } : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function devicePut(id: string, blob: Blob, saved: boolean) {
  const db = await openDb();
  if (!db) return;
  try {
    const store = db.transaction(STORE, 'readwrite').objectStore(STORE);
    store.delete(rangeOf(id));
    store.put(blob, `${id}:${saved ? 'saved' : 'local'}`);
  } catch { /* storage full or blocked: skip */ }
}

// ---- drawing ----------------------------------------------------------------

let pdfLib: Promise<{ lib: typeof import('pdfjs-dist/legacy/build/pdf.mjs'); worker: PDFWorker }> | null = null;
/** pdf.js, loaded only when something has to be drawn, with one worker shared by every file. */
const loadPdfJs = () => {
  pdfLib ??= Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]).then(([lib, url]) => {
    lib.GlobalWorkerOptions.workerSrc = (url as { default: string }).default;
    return { lib, worker: new lib.PDFWorker() };
  });
  pdfLib.catch(() => { pdfLib = null; });
  return pdfLib;
};

const toJpeg = (canvas: HTMLCanvasElement) => new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.8));

function paper(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return { canvas, ctx };
}

async function drawPdf(source: Blob): Promise<Blob | null> {
  const [{ lib, worker }, data] = await Promise.all([loadPdfJs(), source.arrayBuffer()]);
  const task = lib.getDocument({ data, worker });
  try {
    const page = await (await task.promise).getPage(1);
    const viewport = page.getViewport({ scale: WIDTH / page.getViewport({ scale: 1 }).width });
    const { canvas, ctx } = paper(viewport.width, Math.min(viewport.height, viewport.width * 1.6));
    await page.render({ canvasContext: ctx, viewport, canvas } as any).promise;
    return await toJpeg(canvas);
  } finally {
    task.destroy();
  }
}

async function drawImage(source: Blob): Promise<Blob | null> {
  const url = URL.createObjectURL(source);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const w = img.naturalWidth || WIDTH;
    const h = img.naturalHeight || WIDTH;
    const scale = Math.min(1, WIDTH / Math.min(w, h), 1200 / Math.max(w, h));
    const { canvas, ctx } = paper(w * scale, h * scale);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await toJpeg(canvas);
  } finally {
    URL.revokeObjectURL(url);
  }
}

let running = 0;
const waiting: (() => void)[] = [];
async function inTurn<T>(work: () => Promise<T>): Promise<T> {
  if (running >= MAX_PARALLEL) await new Promise<void>(resolve => waiting.push(resolve));
  else running++;
  try {
    return await work();
  } finally {
    const next = waiting.shift();
    if (next) next(); // hands its place over
    else running--;
  }
}

// ---- server -----------------------------------------------------------------

/** Collects ids asked for within a moment into one request. */
function batched(fetchAll: (ids: string[]) => Promise<Record<string, string>>) {
  let pending: { ids: Set<string>; result: Promise<Record<string, string>> } | null = null;
  return async (id: string): Promise<string | undefined> => {
    if (!pending || pending.ids.size >= 100) {
      const ids = new Set<string>();
      pending = {
        ids,
        result: new Promise(resolve => setTimeout(resolve, 15)).then(() => {
          if (pending?.ids === ids) pending = null;
          return fetchAll([...ids]);
        }),
      };
    }
    pending.ids.add(id);
    return (await pending.result)[id];
  };
}
const savedUrl = batched(ids => filesApi.thumbs(ids));
const originalUrl = batched(ids => filesApi.urls(ids));

async function download(url: string): Promise<Blob> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  return res.blob();
}

/** Keep a drawn preview on this device and, when allowed, on the server for everybody else. */
async function keep(item: FileItem, blob: Blob) {
  await devicePut(item.id, blob, false);
  if (item.role === 'viewer') return;
  try {
    await filesApi.saveThumb(item.id, blob);
    await devicePut(item.id, blob, true);
  } catch { /* tried again on a later visit */ }
}

// ---- public -----------------------------------------------------------------

const memory = new Map<string, Promise<string | null>>();

async function find(item: FileItem, original?: Blob): Promise<string | null> {
  if (!original) {
    const here = await deviceGet(item.id);
    if (here) {
      if (!here.saved) void keep(item, here.blob);
      return URL.createObjectURL(here.blob);
    }
    const saved = await savedUrl(item.id).catch(() => undefined);
    if (saved) {
      try {
        const blob = await download(saved);
        void devicePut(item.id, blob, true);
        return URL.createObjectURL(blob);
      } catch { /* draw it instead */ }
    }
  }
  // Asked for before waiting in line, so a whole screen shares one request.
  const url = original ? '' : await originalUrl(item.id);
  if (!original && !url) return null;
  return inTurn(async () => {
    const source = original ?? (await download(url!));
    const blob = await (previewKind(item) === 'pdf' ? drawPdf(source) : drawImage(source));
    if (!blob) return null;
    void keep(item, blob);
    return URL.createObjectURL(blob);
  });
}

/**
 * Address of an item's small preview, or null when it has none (damaged, password-protected…).
 * Pass the file itself right after an upload, so nothing is downloaded again.
 */
export function thumbOf(item: FileItem, original?: Blob): Promise<string | null> {
  if (!hasThumb(item)) return Promise.resolve(null);
  let result = memory.get(item.id);
  if (!result) {
    result = find(item, original).catch(() => { memory.delete(item.id); return null; });
    memory.set(item.id, result);
  }
  return result;
}

let filling = false;
/**
 * Prepare previews for this admin's files that never got one (uploaded before previews were
 * saved), one at a time and only while nothing on screen is waiting. Runs once per visit.
 */
export async function fillMissing(items: FileItem[], me: string) {
  if (filling) return;
  filling = true;
  try {
    const mine = items.filter(i => i.owner_id === me && !i.in_trash && hasThumb(i));
    for (let n = 0; n < mine.length; n += 100) {
      const group = mine.slice(n, n + 100);
      const saved = await filesApi.thumbs(group.map(i => i.id));
      for (const item of group) {
        if (saved[item.id] || memory.has(item.id)) continue;
        while (running > 0 || document.hidden) await new Promise(r => setTimeout(r, 1000));
        await thumbOf(item);
      }
    }
  } catch { /* tried again on a later visit */ }
}
