import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ICONS, Svg, primaryBtn, secondaryBtn } from '../../../../../components/ui/admin';

// Position and zoom a new profile photo inside a circle, then export a 512×512 JPEG.
// Drag to move, slider / mouse wheel / pinch to zoom, arrow keys to nudge.

const VIEW = 240; // on-screen crop circle (px)
const OUT = 512; // saved photo (px)

interface Props {
  file: File;
  saving: boolean;
  onCancel: () => void;
  onSave: (dataUrl: string) => void;
}

const PhotoEditor: React.FC<Props> = ({ file, saving, onCancel, onSave }) => {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => { setImg(image); setZoom(1); setOffset({ x: 0, y: 0 }); };
    image.onerror = () => setError("This file couldn't be opened as an image. Try a JPG or PNG.");
    image.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Scale at zoom 1: the photo just covers the circle.
  const base = img ? Math.max(VIEW / img.naturalWidth, VIEW / img.naturalHeight) : 1;
  const scale = base * zoom;
  const w = img ? img.naturalWidth * scale : 0;
  const h = img ? img.naturalHeight * scale : 0;

  const clamp = useCallback((x: number, y: number, z = zoom) => {
    if (!img) return { x: 0, y: 0 };
    const s = base * z;
    const maxX = Math.max(0, (img.naturalWidth * s - VIEW) / 2);
    const maxY = Math.max(0, (img.naturalHeight * s - VIEW) / 2);
    return { x: Math.min(maxX, Math.max(-maxX, x)), y: Math.min(maxY, Math.max(-maxY, y)) };
  }, [img, base, zoom]);

  const setZoomKeep = (z: number) => {
    const next = Math.min(4, Math.max(1, z));
    setZoom(next);
    setOffset(o => clamp(o.x, o.y, next));
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    setOffset(clamp(drag.current.ox + e.clientX - drag.current.x, drag.current.oy + e.clientY - drag.current.y));
  };
  const onPointerUp = () => { drag.current = null; };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 20 : 6;
    const moves: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (moves[e.key]) { e.preventDefault(); setOffset(o => clamp(o.x + moves[e.key][0], o.y + moves[e.key][1])); }
    if (e.key === '+' || e.key === '=') setZoomKeep(zoom + 0.1);
    if (e.key === '-') setZoomKeep(zoom - 0.1);
  };

  const exportPhoto = () => {
    if (!img) return;
    const canvas = document.createElement('canvas');
    canvas.width = OUT;
    canvas.height = OUT;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const k = OUT / VIEW;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, OUT, OUT);
    ctx.drawImage(img, (VIEW / 2 - w / 2 + offset.x) * k, (VIEW / 2 - h / 2 + offset.y) * k, w * k, h * k);
    onSave(canvas.toDataURL('image/jpeg', 0.9));
  };

  const style: React.CSSProperties = {
    width: w, height: h, transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
  };

  if (error) {
    return (
      <div className="space-y-4">
        <p role="alert" className="rounded-xl bg-rose-500/10 px-4 py-3 text-sm text-rose-200 ring-1 ring-inset ring-rose-400/30">{error}</p>
        <button type="button" onClick={onCancel} className={`${secondaryBtn} h-10 px-4 text-sm`}>Back</button>
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
        <div className="flex flex-col items-center">
          <div
            role="img"
            aria-label="Photo position. Drag to move, use the slider to zoom."
            tabIndex={0}
            onKeyDown={onKeyDown}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onWheel={e => setZoomKeep(zoom - e.deltaY * 0.0015)}
            style={{ width: VIEW, height: VIEW }}
            className="relative cursor-grab touch-none select-none overflow-hidden rounded-3xl bg-black/40 outline-none ring-1 ring-white/10 active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-emerald-400 light:bg-gray-800 light:ring-gray-700"
          >
            {img && <img src={img.src} alt="" draggable={false} style={style} className="keep-original-colors pointer-events-none absolute left-1/2 top-1/2 max-w-none" />}
            {/* Circle mask + guide */}
            <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(circle at center, transparent 119px, rgba(3,7,18,0.6) 120px)' }} />
            <div className="pointer-events-none absolute inset-0 m-auto rounded-full ring-2 ring-white/80" style={{ width: VIEW, height: VIEW }} />
            {!img && <div className="absolute inset-0 flex items-center justify-center text-sm text-gray-400 animate-pulse">Opening…</div>}
          </div>

          <div className="mt-4 flex w-[240px] items-center gap-3">
            <button type="button" onClick={() => setZoomKeep(zoom - 0.2)} aria-label="Zoom out" className="text-gray-400 hover:text-white">
              <Svg d="M19.5 12h-15" />
            </button>
            <input type="range" min={1} max={4} step={0.01} value={zoom} onChange={e => setZoomKeep(Number(e.target.value))} aria-label="Zoom"
              className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-white/10 accent-emerald-400 light:bg-gray-700" />
            <button type="button" onClick={() => setZoomKeep(zoom + 0.2)} aria-label="Zoom in" className="text-gray-400 hover:text-white">
              <Svg d={ICONS.plus} />
            </button>
          </div>
          <button type="button" onClick={() => { setZoom(1); setOffset({ x: 0, y: 0 }); }} className="mt-2 text-xs font-semibold text-gray-500 hover:text-white">Reset</button>
        </div>

        <div className="flex-1 space-y-4 text-center sm:text-left">
          <div>
            <p className="text-sm font-bold text-white">Position your photo</p>
            <p className="mt-1 text-xs leading-relaxed text-gray-400">Drag to move, and zoom with the slider or your mouse wheel. Arrow keys nudge it.</p>
          </div>
          <div>
            <p className="mb-2 text-[10px] font-black uppercase tracking-[0.18em] text-gray-500">Preview</p>
            <div className="flex items-end justify-center gap-4 sm:justify-start">
              {[64, 40, 24].map(size => (
                <div key={size} className="relative overflow-hidden rounded-xl ring-2 ring-emerald-400/40 light:ring-brand-line" style={{ width: size, height: size, borderRadius: size > 30 ? 12 : 999 }}>
                  {img && (
                    <img src={img.src} alt="" draggable={false} className="keep-original-colors absolute left-1/2 top-1/2 max-w-none"
                      style={{ width: w * size / VIEW, height: h * size / VIEW, transform: `translate(calc(-50% + ${offset.x * size / VIEW}px), calc(-50% + ${offset.y * size / VIEW}px))` }} />
                  )}
                </div>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-gray-500">Sidebar · profile card · tasks</p>
          </div>
          <div className="flex justify-center gap-2 pt-2 sm:justify-start">
            <button type="button" onClick={exportPhoto} disabled={!img || saving} className={`${primaryBtn} h-10 px-5 text-sm`}>
              <Svg d={ICONS.check} /> {saving ? 'Saving…' : 'Save photo'}
            </button>
            <button type="button" onClick={onCancel} disabled={saving} className={`${secondaryBtn} h-10 px-4 text-sm`}>Cancel</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PhotoEditor;
