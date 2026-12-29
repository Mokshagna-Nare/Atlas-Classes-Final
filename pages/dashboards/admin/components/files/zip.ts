import { FileItem, filesApi } from './fileModel';

// Downloads several files (and whole folders) as one .zip, put together in the browser.
// Files are stored as they are: PDFs, photos, videos and Office files are already compressed.

export interface ZipEntry { path: string; date: Date; crc: number; size: number; data: Blob | null }
export interface PlannedFile { item: FileItem; path: string }
export interface ZipPlan { files: PlannedFile[]; folders: { item: FileItem; path: string }[]; bytes: number }

/** The most one ZIP can hold. Browsers struggle to build anything bigger. */
export const MAX_ZIP_BYTES = 2 * 1024 ** 3;
const CONCURRENCY = 4;

// ---------------------------------------------------------------------------
// ZIP format
// ---------------------------------------------------------------------------

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
/** CRC-32, fed piece by piece: start with 0 and pass the last result back in. */
export function crc32(bytes: Uint8Array, previous = 0) {
  let c = ~previous;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return ~c >>> 0;
}

function header(length: number, name: Uint8Array, fill: (view: DataView) => void) {
  const out = new Uint8Array(new ArrayBuffer(length + name.length));
  fill(new DataView(out.buffer));
  out.set(name, length);
  return out;
}

/** Joins finished entries into a ZIP. An entry without data is a folder (its path ends in "/"). */
export function buildZip(entries: ZipEntry[]): Blob {
  const body: BlobPart[] = [];
  const directory: Uint8Array<ArrayBuffer>[] = [];
  let offset = 0;
  for (const e of entries) {
    const name = new TextEncoder().encode(e.path);
    const d = Number.isNaN(e.date.getTime()) ? new Date() : e.date;
    const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const day = (Math.max(0, d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    // Fields both headers share, from "version needed" to "name length".
    const common = (v: DataView, at: number) => {
      v.setUint16(at, 20, true);
      v.setUint16(at + 2, 0x0800, true); // names are UTF-8
      v.setUint16(at + 4, 0, true); // stored
      v.setUint16(at + 6, time, true);
      v.setUint16(at + 8, day, true);
      v.setUint32(at + 10, e.crc, true);
      v.setUint32(at + 14, e.size, true);
      v.setUint32(at + 18, e.size, true);
      v.setUint16(at + 22, name.length, true);
    };
    const start = offset;
    const local = header(30, name, v => { v.setUint32(0, 0x04034b50, true); common(v, 4); });
    directory.push(header(46, name, v => {
      v.setUint32(0, 0x02014b50, true);
      v.setUint16(4, 20, true);
      common(v, 6);
      v.setUint32(38, e.data ? 0 : 0x10, true); // folder flag
      v.setUint32(42, start, true);
    }));
    body.push(local);
    if (e.data) body.push(e.data);
    offset += local.length + e.size;
  }
  const directorySize = directory.reduce((s, h) => s + h.length, 0);
  const end = header(22, new Uint8Array(0), v => {
    v.setUint32(0, 0x06054b50, true);
    v.setUint16(8, entries.length, true);
    v.setUint16(10, entries.length, true);
    v.setUint32(12, directorySize, true);
    v.setUint32(16, offset, true);
  });
  return new Blob([...body, ...directory, end], { type: 'application/zip' });
}

// ---------------------------------------------------------------------------
// What goes in
// ---------------------------------------------------------------------------

/** A name every system can unpack (Windows refuses some characters and endings). */
export const safeName = (name: string) =>
  name.normalize('NFC').replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, '_').replace(/[. ]+$/, '') || 'Untitled';

/** Lays out the ZIP: folders keep their structure, and files with the same name are numbered. */
export function planZip(selection: FileItem[], childrenOf: Map<string, FileItem[]>): ZipPlan {
  const plan: ZipPlan = { files: [], folders: [], bytes: 0 };
  const seen = new Set<string>();

  const add = (list: FileItem[], prefix: string) => {
    const taken = new Set<string>();
    for (const item of list) {
      if (seen.has(item.id) || item.id.startsWith('pending-')) continue;
      seen.add(item.id);
      const name = safeName(item.name);
      const dot = item.kind === 'file' ? name.lastIndexOf('.') : -1;
      const [base, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
      let unique = name;
      for (let n = 2; taken.has(unique.toLowerCase()); n++) unique = `${base} (${n})${ext}`;
      taken.add(unique.toLowerCase());
      if (item.kind === 'folder') {
        plan.folders.push({ item, path: `${prefix}${unique}/` });
        add(childrenOf.get(item.id) || [], `${prefix}${unique}/`);
      } else {
        plan.files.push({ item, path: prefix + unique });
        plan.bytes += item.size_bytes;
      }
    }
  };

  // Search results can hold a folder and something inside it; that goes in once, inside its folder.
  const inside = new Set<string>();
  const mark = (id: string) => { for (const c of childrenOf.get(id) || []) if (!inside.has(c.id)) { inside.add(c.id); mark(c.id); } };
  selection.filter(i => i.kind === 'folder').forEach(i => mark(i.id));
  add(selection.filter(i => !inside.has(i.id)), '');
  return plan;
}

// ---------------------------------------------------------------------------
// Fetching
// ---------------------------------------------------------------------------

/** Downloads everything in the plan and returns the ZIP. Fails as a whole, so a ZIP is never missing files. */
export async function makeZip(plan: ZipPlan, onProgress: (bytes: number) => void, signal: AbortSignal): Promise<Blob> {
  const stop = new AbortController(); // cancelled, or one file failed: stop the others too
  const onAbort = () => stop.abort();
  signal.addEventListener('abort', onAbort);
  if (signal.aborted) stop.abort();
  const done: ZipEntry[] = [];
  let received = 0;

  // Links are fetched in groups as they're needed, so they can't run out during a long download.
  const GROUP = 50;
  const groups = new Map<number, Promise<Record<string, string>>>();
  const linkFor = async (index: number, fresh: boolean) => {
    const id = plan.files[index].item.id;
    if (fresh) return (await filesApi.urls([id]))[id];
    const g = Math.floor(index / GROUP);
    if (!groups.has(g)) groups.set(g, filesApi.urls(plan.files.slice(g * GROUP, (g + 1) * GROUP).map(f => f.item.id), true));
    return (await groups.get(g)!)[id];
  };

  const fetchOne = async (index: number, fresh: boolean) => {
    const { item, path } = plan.files[index];
    let size = 0;
    try {
      const url = await linkFor(index, fresh);
      if (!url) throw new Error('No link');
      const res = await fetch(url, { signal: stop.signal });
      if (!res.ok || !res.body) throw new Error(`Status ${res.status}`);
      const reader = res.body.getReader();
      const chunks: BlobPart[] = [];
      let crc = 0;
      for (;;) {
        const { done: finished, value } = await reader.read();
        if (finished) break;
        crc = crc32(value, crc);
        chunks.push(value as Uint8Array<ArrayBuffer>);
        size += value.length;
        received += value.length;
        onProgress(received);
      }
      done[index] = { path, date: new Date(item.updated_at), crc, size, data: new Blob(chunks) };
    } catch (err) {
      received -= size;
      throw err;
    }
  };

  let next = 0;
  const worker = async () => {
    while (next < plan.files.length) {
      const index = next++;
      try {
        await fetchOne(index, false);
      } catch {
        stop.signal.throwIfAborted();
        try { await fetchOne(index, true); } catch (err) {
          stop.signal.throwIfAborted();
          const { name } = plan.files[index].item;
          throw Object.assign(new Error('Download failed', { cause: err }), {
            friendly: navigator.onLine ? `"${name}" couldn't be downloaded, so the ZIP wasn't saved.` : "You're offline, so the ZIP wasn't saved.",
          });
        }
      }
    }
  };

  try {
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, plan.files.length) }, worker));
    stop.signal.throwIfAborted();
  } catch (err) {
    stop.abort();
    throw err;
  } finally {
    signal.removeEventListener('abort', onAbort);
  }
  const folders = plan.folders.map(f => ({ path: f.path, date: new Date(f.item.updated_at), crc: 0, size: 0, data: null }));
  return buildZip([...folders, ...done]);
}
