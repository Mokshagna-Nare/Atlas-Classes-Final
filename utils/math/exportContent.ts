// Shared by the Word and PDF exporters: question text → ordered pieces (text, formula, image),
// whatever notation the text was saved in (Math Text v1, old [FRAC]/[SUP] markers, x^{2}).

import { toMathText } from './legacy';
import { parseMathText } from './mathText';

export type ContentPiece =
  | { kind: 'text'; text: string }
  | { kind: 'math'; tex: string; display: boolean }
  | { kind: 'image'; src: string };

const PLACEHOLDER_RE = /\[\[IMG_(\d+)\]\]/g;

/**
 * Pieces of one field. `images` are the field's inline images: [[IMG_n]] placeholders become
 * image pieces in place, and images no placeholder refers to are appended after the text.
 */
export function contentPieces(text: string | null | undefined, images: string[] = []): ContentPiece[] {
  const pieces: ContentPiece[] = [];
  const used = new Set<number>();

  for (const segment of parseMathText(toMathText(String(text ?? '')))) {
    if (segment.kind === 'math') {
      pieces.push({ kind: 'math', tex: segment.tex, display: segment.display });
      continue;
    }

    let index = 0;
    PLACEHOLDER_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = PLACEHOLDER_RE.exec(segment.value))) {
      if (match.index > index) pieces.push({ kind: 'text', text: segment.value.slice(index, match.index) });
      const n = Number(match[1]);
      if (images[n]) {
        pieces.push({ kind: 'image', src: images[n] });
        used.add(n);
      }
      index = match.index + match[0].length;
    }
    if (index < segment.value.length) pieces.push({ kind: 'text', text: segment.value.slice(index) });
  }

  images.forEach((src, n) => {
    if (src && !used.has(n)) pieces.push({ kind: 'image', src });
  });

  return pieces;
}

// ---------------------------------------------------------------------------------------------
// Images for export: any format the browser can show, re-encoded as PNG (Word and jsPDF both take it).
export interface ExportImage {
  dataUrl: string;
  bytes: Uint8Array;
  width: number;
  height: number;
}

const imageCache = new Map<string, Promise<ExportImage | null>>();

export function loadExportImage(src: string): Promise<ExportImage | null> {
  if (!src) return Promise.resolve(null);
  if (!imageCache.has(src)) imageCache.set(src, readImage(src));
  return imageCache.get(src)!;
}

async function readImage(src: string): Promise<ExportImage | null> {
  try {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error('timeout')), 15000);
      image.onload = () => { window.clearTimeout(timer); resolve(); };
      image.onerror = () => { window.clearTimeout(timer); reject(new Error('load')); };
      image.src = src;
    });

    const width = image.naturalWidth || 1;
    const height = image.naturalHeight || 1;
    const scale = Math.min(1, 1800 / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/png');
    return { dataUrl, bytes: dataUrlBytes(dataUrl), width, height };
  } catch {
    return null; // missing, blocked or unreadable image: the exporter leaves it out
  }
}

function dataUrlBytes(dataUrl: string): Uint8Array {
  const binary = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Loads every image used by the given pieces (in parallel). */
export async function loadImagesFor(pieceLists: ContentPiece[][]): Promise<Map<string, ExportImage>> {
  const sources = new Set<string>();
  for (const list of pieceLists) for (const piece of list) if (piece.kind === 'image') sources.add(piece.src);
  const loaded = await Promise.all([...sources].map(async (src) => [src, await loadExportImage(src)] as const));
  const map = new Map<string, ExportImage>();
  for (const [src, image] of loaded) if (image) map.set(src, image);
  return map;
}
