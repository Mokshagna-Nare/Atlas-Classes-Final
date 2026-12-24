import React, { useCallback, useEffect, useRef, useState } from 'react';
import ModalPortal from '../../../../../components/ModalPortal';
import { FileGlyph, I } from './FileParts';
import { Ico } from './icons';
import { thumbOf } from './thumbs';
import { FileItem, filesApi, formatBytes, messageOf, uploadFile } from './fileModel';

// Upload queue (3 at a time, straight to storage) and the progress tray in the corner.

export interface PickedFile { file: File; relPath: string }

type Status = 'queued' | 'uploading' | 'done' | 'error' | 'cancelled';
interface Job {
  id: string;
  file: File;
  parentId: string | null;
  folderLabel: string;
  status: Status;
  progress: number;
  error?: string;
  controller?: AbortController;
}

const CONCURRENCY = 3;
let seq = 0;

/** Files (and folders, recursively) from a drop. */
export async function filesFromDrop(dt: DataTransfer): Promise<PickedFile[]> {
  const entries = [...dt.items].map(i => (i.kind === 'file' ? (i as any).webkitGetAsEntry?.() : null)).filter(Boolean);
  if (!entries.length) return [...dt.files].map(file => ({ file, relPath: file.name }));
  const out: PickedFile[] = [];
  const walk = async (entry: any, prefix: string): Promise<void> => {
    if (entry.isFile) {
      const file: File = await new Promise((res, rej) => entry.file(res, rej));
      out.push({ file, relPath: prefix + file.name });
    } else if (entry.isDirectory) {
      const reader = entry.createReader();
      // readEntries returns results in batches until it returns an empty list.
      for (;;) {
        const batch: any[] = await new Promise((res, rej) => reader.readEntries(res, rej));
        if (!batch.length) break;
        for (const child of batch) await walk(child, `${prefix}${entry.name}/`);
      }
    }
  };
  for (const entry of entries) await walk(entry, '');
  return out.filter(p => !/(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini)$/i.test(p.relPath));
}

export const filesFromInput = (list: FileList | null): PickedFile[] =>
  [...(list || [])].map(file => ({ file, relPath: (file as any).webkitRelativePath || file.name }))
    .filter(p => !/(^|\/)(\.DS_Store|Thumbs\.db|desktop\.ini)$/i.test(p.relPath));

export function useUploads(onUploaded: () => void, onError: (message: string) => void) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const jobsRef = useRef<Job[]>([]);
  jobsRef.current = jobs;
  const refreshTimer = useRef<number | undefined>(undefined);
  // Jobs already handed to the network, so a re-run of the effect never starts one twice.
  const started = useRef(new Set<string>());

  const patch = (id: string, changes: Partial<Job>) => setJobs(js => js.map(j => (j.id === id ? { ...j, ...changes } : j)));

  const scheduleRefresh = useCallback(() => {
    window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(onUploaded, 400);
  }, [onUploaded]);

  // Start queued jobs while fewer than CONCURRENCY are running.
  useEffect(() => {
    const running = jobs.filter(j => j.status === 'uploading').length;
    const ready = jobs.filter(j => j.status === 'queued' && !started.current.has(j.id)).slice(0, Math.max(0, CONCURRENCY - running));
    for (const job of ready) {
      started.current.add(job.id);
      const controller = new AbortController();
      patch(job.id, { status: 'uploading', controller, progress: 0 });
      uploadFile(job.file, job.parentId, p => patch(job.id, { progress: p }), controller.signal)
        .then(item => { void thumbOf({ ...item, role: 'owner', in_trash: false }, job.file); patch(job.id, { status: 'done', progress: 1, controller: undefined }); scheduleRefresh(); })
        .catch(err => {
          if (err?.cancelled || err?.name === 'CanceledError') patch(job.id, { status: 'cancelled', controller: undefined });
          else patch(job.id, { status: 'error', error: messageOf(err, 'Upload failed.'), controller: undefined });
        });
    }
  }, [jobs, scheduleRefresh]);

  /** Queue files; folder structure in relPath is recreated under `parentId` first. */
  const add = useCallback(async (picked: PickedFile[], parentId: string | null, parentLabel: string, maxBytes: number) => {
    if (!picked.length) return;
    const folderIds = new Map<string, string | null>([['', parentId]]);
    const dirs = [...new Set(picked.flatMap(p => {
      const parts = p.relPath.split('/').slice(0, -1);
      return parts.map((_, i) => parts.slice(0, i + 1).join('/'));
    }))].sort((a, b) => a.split('/').length - b.split('/').length);
    try {
      for (const dir of dirs) {
        const parentDir = dir.includes('/') ? dir.slice(0, dir.lastIndexOf('/')) : '';
        const folder: FileItem = await filesApi.createFolder(dir.split('/').pop()!, folderIds.get(parentDir) ?? parentId);
        folderIds.set(dir, folder.id);
      }
    } catch (err) {
      onError(messageOf(err, "Couldn't create the folders for this upload."));
      return;
    }
    if (dirs.length) scheduleRefresh();

    const tooBig = picked.filter(p => p.file.size > maxBytes);
    if (tooBig.length) onError(`${tooBig.length === 1 ? `"${tooBig[0].file.name}" is` : `${tooBig.length} files are`} over ${formatBytes(maxBytes)}, the most one file can be.`);
    const fresh: Job[] = picked.filter(p => p.file.size <= maxBytes).map(p => {
      const dir = p.relPath.includes('/') ? p.relPath.slice(0, p.relPath.lastIndexOf('/')) : '';
      return {
        id: `u${++seq}`,
        file: p.file,
        parentId: folderIds.get(dir) ?? parentId,
        folderLabel: dir ? `${parentLabel} / ${dir.replace(/\//g, ' / ')}` : parentLabel,
        status: 'queued' as Status,
        progress: 0,
      };
    });
    setJobs(js => [...js.filter(j => j.status !== 'done' && j.status !== 'cancelled'), ...fresh]);
  }, [onError, scheduleRefresh]);

  const cancel = (id: string) => {
    const job = jobsRef.current.find(j => j.id === id);
    if (job?.controller) job.controller.abort();
    else patch(id, { status: 'cancelled' });
  };
  const retry = (id: string) => { started.current.delete(id); patch(id, { status: 'queued', error: undefined, progress: 0 }); };
  const cancelAll = () => jobsRef.current.forEach(j => (j.status === 'queued' || j.status === 'uploading') && cancel(j.id));
  const clear = () => setJobs(js => js.filter(j => j.status === 'queued' || j.status === 'uploading'));
  const busy = jobs.some(j => j.status === 'queued' || j.status === 'uploading');

  // Warn before closing the tab mid-upload.
  useEffect(() => {
    if (!busy) return;
    const onUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [busy]);

  return { jobs, add, cancel, retry, cancelAll, clear, busy };
}

const fakeItem = (file: File): FileItem => ({
  id: '', kind: 'file', name: file.name, parent_id: null, owner_id: null, mime_type: file.type, size_bytes: file.size, description: '', color: null,
  team_access: null, trashed_at: null, trashed_by: null, created_at: '', updated_at: '', role: 'owner', in_trash: false,
});

export const UploadTray: React.FC<{ uploads: ReturnType<typeof useUploads> }> = ({ uploads }) => {
  const { jobs, cancel, retry, cancelAll, clear, busy } = uploads;
  const [open, setOpen] = useState(true);
  useEffect(() => { if (busy) setOpen(true); }, [busy]);
  if (!jobs.length) return null;

  const done = jobs.filter(j => j.status === 'done').length;
  const failed = jobs.filter(j => j.status === 'error').length;
  const active = jobs.filter(j => j.status !== 'cancelled');
  const totalBytes = active.reduce((s, j) => s + j.file.size, 0) || 1;
  const sentBytes = active.reduce((s, j) => s + j.file.size * (j.status === 'done' ? 1 : j.progress), 0);
  const pct = Math.round((sentBytes / totalBytes) * 100);
  const title = busy ? `Uploading ${done + 1 > active.length ? active.length : done + 1} of ${active.length}` : failed ? `${failed} upload${failed === 1 ? '' : 's'} failed` : `${done} upload${done === 1 ? '' : 's'} complete`;

  return (
    <ModalPortal>
      <div className="fixed bottom-4 right-4 z-[70] w-[min(380px,calc(100vw-2rem))] overflow-hidden rounded-2xl bg-atlas-raised/95 shadow-[0_30px_70px_-20px_rgb(var(--shadow-rgb)/calc(0.95*var(--shadow-k)))] ring-1 ring-white/10 backdrop-blur-xl animate-rise-in light:bg-paper light:ring-gray-700">
        <div className="flex items-center gap-3 px-4 py-3">
          <span className={`flex h-9 w-9 items-center justify-center rounded-xl ring-1 ring-inset ${failed && !busy ? 'bg-rose-500/10 text-rose-300 ring-rose-400/30' : 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/30'}`}>
            {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-400/30 border-t-emerald-400" /> : <Ico i={failed ? I.warning : I.check} className="h-4 w-4" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-white">{title}</p>
            <p className="text-[11px] text-gray-500">{busy ? `${pct}% · ${formatBytes(sentBytes)} of ${formatBytes(totalBytes)}` : 'Files are in place'}</p>
          </div>
          <button type="button" onClick={() => setOpen(o => !o)} aria-label={open ? 'Collapse' : 'Expand'} className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:bg-white/[0.06] hover:text-white">
            <Ico i={I.chevronDown} className={`h-4 w-4 transition-transform ${open ? '' : 'rotate-180'}`} />
          </button>
          <button type="button" onClick={busy ? cancelAll : clear} aria-label={busy ? 'Cancel all uploads' : 'Close'} title={busy ? 'Cancel all' : 'Close'} className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:bg-white/[0.06] hover:text-white">
            <Ico i={I.close} className="h-4 w-4" />
          </button>
        </div>
        {busy && <div className="h-0.5 bg-white/[0.06]"><div className="h-full bg-gradient-to-r from-emerald-500 to-emerald-300 transition-[width] duration-300" style={{ width: `${pct}%` }} /></div>}
        {open && (
          <ul className="custom-scrollbar max-h-72 overflow-y-auto border-t border-white/[0.06] p-1.5 light:border-gray-700">
            {jobs.map(job => (
              <li key={job.id} className="group flex items-center gap-3 rounded-xl px-2.5 py-2 hover:bg-white/[0.03]">
                <FileGlyph item={fakeItem(job.file)} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-[13px] font-medium ${job.status === 'cancelled' ? 'text-gray-500 line-through' : 'text-gray-200'}`}>{job.file.name}</p>
                  {job.status === 'uploading' || job.status === 'queued' ? (
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/[0.08]">
                      <div className="h-full rounded-full bg-emerald-400 transition-[width] duration-200" style={{ width: `${Math.round(job.progress * 100)}%` }} />
                    </div>
                  ) : (
                    <p className={`truncate text-[11px] ${job.status === 'error' ? 'text-rose-300' : 'text-gray-500'}`}>
                      {job.status === 'error' ? job.error : job.status === 'cancelled' ? 'Cancelled' : `${formatBytes(job.file.size)} · ${job.folderLabel}`}
                    </p>
                  )}
                </div>
                {job.status === 'done' && <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-400 text-gray-950"><Ico i={I.check} className="h-3.5 w-3.5" /></span>}
                {job.status === 'error' && <button type="button" onClick={() => retry(job.id)} className="rounded-lg px-2 py-1 text-xs font-bold text-emerald-300 hover:bg-emerald-400/10">Retry</button>}
                {(job.status === 'uploading' || job.status === 'queued') && (
                  <button type="button" onClick={() => cancel(job.id)} aria-label={`Cancel ${job.file.name}`} className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-500 hover:bg-white/[0.06] hover:text-white">
                    <Ico i={I.close} className="h-3.5 w-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </ModalPortal>
  );
};
