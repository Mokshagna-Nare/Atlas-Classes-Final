import React, { useCallback, useEffect, useRef, useState } from 'react';
import { I, Ico } from './icons';
import { formatBytes, triggerDownload } from './fileModel';
import { ZipPlan, makeZip } from './zip';

// ZIP downloads in progress, shown as cards in the corner above the uploads.

interface ZipJob {
  id: number;
  name: string;
  plan: ZipPlan;
  status: 'working' | 'done' | 'error';
  received: number;
  error?: string;
}

let seq = 0;
const keyOf = (plan: ZipPlan) => plan.files.map(f => f.item.id).sort().join();

export function useZips() {
  const [jobs, setJobs] = useState<ZipJob[]>([]);
  const running = useRef(new Map<number, { key: string; controller: AbortController }>());
  const patch = (id: number, changes: Partial<ZipJob>) => setJobs(js => js.map(j => (j.id === id ? { ...j, ...changes } : j)));
  const dismiss = useCallback((id: number) => {
    running.current.get(id)?.controller.abort();
    running.current.delete(id);
    setJobs(js => js.filter(j => j.id !== id));
  }, []);

  const start = useCallback((plan: ZipPlan, name: string) => {
    const key = keyOf(plan);
    if ([...running.current.values()].some(r => r.key === key)) return; // a double click
    const id = ++seq;
    const controller = new AbortController();
    running.current.set(id, { key, controller });
    setJobs(js => [...js.filter(j => j.status === 'working'), { id, name, plan, status: 'working', received: 0 }]);
    let shown = 0;
    makeZip(plan, received => {
      const now = Date.now();
      if (now - shown < 120) return;
      shown = now;
      patch(id, { received });
    }, controller.signal).then(
      zip => {
        const url = URL.createObjectURL(zip);
        triggerDownload(url, name);
        window.setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000);
        patch(id, { status: 'done', received: plan.bytes });
        window.setTimeout(() => dismiss(id), 6000);
      },
      err => { if (!controller.signal.aborted) patch(id, { status: 'error', error: err?.friendly || "The ZIP couldn't be made. Please try again." }); },
    ).finally(() => running.current.delete(id));
  }, [dismiss]);

  const retry = (job: ZipJob) => { dismiss(job.id); start(job.plan, job.name); };
  const busy = jobs.some(j => j.status === 'working');
  // Warn before closing the tab while a ZIP is being made.
  useEffect(() => {
    if (!busy) return;
    const onUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', onUnload);
    return () => window.removeEventListener('beforeunload', onUnload);
  }, [busy]);

  return { jobs, start, dismiss, retry };
}

export const ZipCards: React.FC<{ zips: ReturnType<typeof useZips> }> = ({ zips }) => (
  <>
    {zips.jobs.map(job => {
      const working = job.status === 'working';
      const failed = job.status === 'error';
      const pct = Math.min(100, Math.round((job.received / (job.plan.bytes || 1)) * 100));
      const count = `${job.plan.files.length} file${job.plan.files.length === 1 ? '' : 's'}`;
      return (
        <div key={job.id} className="overflow-hidden rounded-2xl bg-atlas-raised/95 shadow-[0_30px_70px_-20px_rgb(var(--shadow-rgb)/calc(0.95*var(--shadow-k)))] ring-1 ring-white/10 backdrop-blur-xl animate-rise-in light:bg-paper light:ring-gray-700">
          <div className="flex items-center gap-3 px-4 py-3">
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${failed ? 'bg-rose-500/10 text-rose-300 ring-rose-400/30' : 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/30'}`}>
              {working ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-400/30 border-t-emerald-400" /> : <Ico i={failed ? I.warning : I.check} className="h-4 w-4" />}
            </span>
            <div className="min-w-0 flex-1" role="status">
              <p className="truncate text-sm font-bold text-white" title={job.name}>{job.name}</p>
              <p className={`text-[11px] ${failed ? 'text-rose-300' : 'text-gray-500'}`}>
                {failed ? job.error : working ? `Preparing ${count}` : `${count} saved to your downloads`}
              </p>
              {working && <p className="text-[11px] tabular-nums text-gray-500" aria-hidden="true">{pct}% · {formatBytes(Math.min(job.received, job.plan.bytes))} of {formatBytes(job.plan.bytes)}</p>}
            </div>
            {failed && <button type="button" onClick={() => zips.retry(job)} className="rounded-lg px-2 py-1 text-xs font-bold text-emerald-300 hover:bg-emerald-400/10">Retry</button>}
            <button type="button" onClick={() => zips.dismiss(job.id)} aria-label={working ? `Cancel ${job.name}` : 'Close'} title={working ? 'Cancel' : 'Close'} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-gray-400 hover:bg-white/[0.06] hover:text-white">
              <Ico i={I.close} className="h-4 w-4" />
            </button>
          </div>
          {working && <div className="h-0.5 bg-white/[0.06]"><div className="h-full bg-gradient-to-r from-emerald-500 to-emerald-300 transition-[width] duration-300" style={{ width: `${pct}%` }} /></div>}
        </div>
      );
    })}
  </>
);
