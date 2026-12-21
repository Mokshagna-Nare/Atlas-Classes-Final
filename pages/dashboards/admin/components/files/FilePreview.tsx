import React, { useEffect, useState } from 'react';
import ModalPortal from '../../../../../components/ModalPortal';
import { primaryBtn } from '../../../../../components/ui/admin';
import { FileGlyph, I } from './FileParts';
import { Ico } from './icons';
import { CATEGORY_META, FileItem, categoryOf, filesApi, formatBytes, messageOf, previewKind, timeAgo } from './fileModel';

// Full-screen viewer: images (zoom), PDFs, video, audio and text; ← → move between files.

const TextView: React.FC<{ url: string }> = ({ url }) => {
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let live = true;
    fetch(url).then(r => (r.ok ? r.text() : Promise.reject())).then(t => live && setText(t)).catch(() => live && setError(true));
    return () => { live = false; };
  }, [url]);
  if (error) return <p className="text-sm text-rose-300">Couldn't load this file.</p>;
  if (text === null) return <span className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-emerald-400" />;
  return (
    <pre className="custom-scrollbar h-full w-full max-w-5xl overflow-auto whitespace-pre-wrap break-words rounded-2xl bg-gray-950/80 p-6 font-mono text-[13px] leading-relaxed text-gray-200 ring-1 ring-white/10 light:bg-paper light:ring-gray-700">
      {text}
    </pre>
  );
};

export const FilePreview: React.FC<{
  item: FileItem;
  siblings: FileItem[];
  onNavigate: (item: FileItem) => void;
  onClose: () => void;
  onDownload: (item: FileItem) => void;
  onShare?: (item: FileItem) => void;
  onDetails: (item: FileItem) => void;
}> = ({ item, siblings, onNavigate, onClose, onDownload, onShare, onDetails }) => {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const kind = previewKind(item);
  const index = siblings.findIndex(s => s.id === item.id);
  const prev = index > 0 ? siblings[index - 1] : null;
  const next = index >= 0 && index < siblings.length - 1 ? siblings[index + 1] : null;

  useEffect(() => {
    let live = true;
    setUrl(null);
    setError(null);
    setZoom(1);
    if (kind) filesApi.url(item.id).then(u => live && setUrl(u)).catch(err => live && setError(messageOf(err)));
    return () => { live = false; };
  }, [item.id, kind]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft' && prev) onNavigate(prev);
      else if (e.key === 'ArrowRight' && next) onNavigate(next);
      else if ((e.key === '+' || e.key === '=') && kind === 'image') setZoom(z => Math.min(4, z + 0.25));
      else if (e.key === '-' && kind === 'image') setZoom(z => Math.max(0.5, z - 0.25));
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [prev, next, onNavigate, onClose, kind]);

  const headBtn = 'flex h-9 items-center gap-2 rounded-xl px-3 text-xs font-semibold text-gray-300 ring-1 ring-inset ring-white/10 transition hover:bg-white/10 hover:text-white';
  const arrow = 'absolute top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white ring-1 ring-white/15 backdrop-blur transition hover:bg-black/70 hover:scale-105';

  let body: React.ReactNode;
  if (error) body = <p className="text-sm text-rose-300">{error}</p>;
  else if (!kind) {
    body = (
      <div className="flex flex-col items-center gap-4 text-center">
        <FileGlyph item={item} size="xl" />
        <div>
          <p className="text-lg font-bold text-white light:text-gray-100">{item.name}</p>
          <p className="mt-1 text-sm text-gray-400">{CATEGORY_META[categoryOf(item)].label} · {formatBytes(item.size_bytes)}</p>
        </div>
        <p className="max-w-sm text-sm text-gray-400">This type of file can't be shown here. Download it to open it on your computer.</p>
        <button type="button" onClick={() => onDownload(item)} className={`${primaryBtn} px-5 py-2.5 text-sm`}><Ico i={I.download} /> Download</button>
      </div>
    );
  } else if (!url) body = <span className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-emerald-400" />;
  else if (kind === 'image') {
    body = (
      <div className="custom-scrollbar flex h-full w-full items-center justify-center overflow-auto">
        <img src={url} alt={item.name} style={{ transform: `scale(${zoom})` }}
          className="keep-original-colors max-h-full max-w-full rounded-lg object-contain shadow-2xl transition-transform duration-200"
          onDoubleClick={() => setZoom(z => (z === 1 ? 2 : 1))} />
      </div>
    );
  } else if (kind === 'pdf') body = <iframe title={item.name} src={url} className="h-full w-full max-w-5xl rounded-2xl bg-white ring-1 ring-white/10" />;
  else if (kind === 'video') body = <video src={url} controls autoPlay className="max-h-full max-w-full rounded-2xl bg-black shadow-2xl" />;
  else if (kind === 'audio') {
    body = (
      <div className="flex w-full max-w-md flex-col items-center gap-6 rounded-3xl bg-gray-900/80 p-8 ring-1 ring-white/10 light:bg-paper light:ring-gray-700">
        <FileGlyph item={item} size="xl" />
        <p className="text-center font-semibold text-white">{item.name}</p>
        <audio src={url} controls autoPlay className="w-full" />
      </div>
    );
  } else body = <TextView url={url} />;

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[90] flex flex-col bg-scrim/90 backdrop-blur-xl animate-fade-in" role="dialog" aria-modal="true" aria-label={`Preview ${item.name}`}>
        <header className="flex items-center gap-3 border-b border-white/10 bg-black/30 px-4 py-3 sm:px-6">
          <FileGlyph item={item} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-white light:text-paper">{item.name}</p>
            <p className="text-[11px] text-gray-400">{formatBytes(item.size_bytes)} · edited {timeAgo(item.updated_at)}{siblings.length > 1 && index >= 0 ? ` · ${index + 1} of ${siblings.length}` : ''}</p>
          </div>
          {kind === 'image' && url && (
            <div className="hidden items-center gap-1 sm:flex">
              <button type="button" onClick={() => setZoom(z => Math.max(0.5, z - 0.25))} className={headBtn} aria-label="Zoom out"><Ico i={I.zoomOut} /></button>
              <span className="w-12 text-center text-xs font-semibold tabular-nums text-gray-300">{Math.round(zoom * 100)}%</span>
              <button type="button" onClick={() => setZoom(z => Math.min(4, z + 0.25))} className={headBtn} aria-label="Zoom in"><Ico i={I.zoomIn} /></button>
            </div>
          )}
          {url && <a href={url} target="_blank" rel="noopener noreferrer" className={`${headBtn} hidden sm:flex`} title="Open in a new tab"><Ico i={I.external} /></a>}
          <button type="button" onClick={() => onDetails(item)} className={headBtn} title="Details"><Ico i={I.info} /><span className="hidden md:inline">Details</span></button>
          {onShare && <button type="button" onClick={() => onShare(item)} className={headBtn} title="Share"><Ico i={I.userPlus} /><span className="hidden md:inline">Share</span></button>}
          <button type="button" onClick={() => onDownload(item)} className={headBtn} title="Download"><Ico i={I.download} /><span className="hidden md:inline">Download</span></button>
          <button type="button" onClick={onClose} className={headBtn} aria-label="Close preview"><Ico i={I.close} /></button>
        </header>
        <div className="relative flex min-h-0 flex-1 items-center justify-center p-4 sm:p-8" onMouseDown={e => e.target === e.currentTarget && onClose()}>
          {prev && <button type="button" onClick={() => onNavigate(prev)} className={`${arrow} left-3 sm:left-6`} aria-label={`Previous: ${prev.name}`}><Ico i={I.chevronLeft} className="h-5 w-5" /></button>}
          {body}
          {next && <button type="button" onClick={() => onNavigate(next)} className={`${arrow} right-3 sm:right-6`} aria-label={`Next: ${next.name}`}><Ico i={I.chevronRight} className="h-5 w-5" /></button>}
        </div>
      </div>
    </ModalPortal>
  );
};

export default FilePreview;
