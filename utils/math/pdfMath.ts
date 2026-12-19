// PDF export (jsPDF): question text with real formulas.
//
// jsPDF's built-in fonts only draw Latin text, so every formula — and any word with characters
// those fonts lack (Greek, arrows, subscripts…) — is drawn by KaTeX in the page, captured as
// a sharp image in one batch (html2canvas), and placed inline on the text baseline. Lines wrap
// and pages break around them like ordinary text.

import type { jsPDF } from 'jspdf';
import { ContentPiece, ExportImage } from './exportContent';
import { renderTex } from './katex';

const RENDER_PX = 40; // formulas are drawn at 40 px per em and scaled down: crisp when printed

interface Raster {
  dataUrl: string;
  widthEm: number;
  ascentEm: number; // above the baseline
  descentEm: number; // below the baseline
}

export interface PdfAssets {
  rasters: Map<string, Raster>;
  images: Map<string, ExportImage>;
}

// Characters jsPDF's standard fonts (WinAnsi) can draw.
const WIN_ANSI_EXTRA = new Set([...'€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ']);
const drawable = (text: string) => [...text].every((ch) => ch.charCodeAt(0) <= 0xff || WIN_ANSI_EXTRA.has(ch));

const mathKey = (tex: string) => `M:${tex}`;
const textKey = (word: string) => `T:${word}`;

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Draws every formula / special word in `pieceLists` once and captures it (batched). */
export async function preparePdfAssets(
  pieceLists: ContentPiece[][],
  images: Map<string, ExportImage>,
): Promise<PdfAssets> {
  const wanted = new Map<string, string>(); // key → html

  for (const pieces of pieceLists) {
    for (const piece of pieces) {
      if (piece.kind === 'math') wanted.set(mathKey(piece.tex), renderTex(piece.tex, false));
      else if (piece.kind === 'text')
        for (const word of piece.text.split(/\s+/))
          if (word && !drawable(word)) wanted.set(textKey(word), `<span style="font-family:Helvetica,Arial,sans-serif">${escapeHtml(word)}</span>`);
    }
  }

  const rasters = new Map<string, Raster>();
  if (!wanted.size) return { rasters, images };

  const html2canvas = (await import('html2canvas')).default;
  if (document.fonts?.ready) await document.fonts.ready.catch(() => undefined);

  const entries = [...wanted.entries()];
  for (let start = 0; start < entries.length; start += 120) {
    const batch = entries.slice(start, start + 120);
    const host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText =
      'position:absolute;left:-100000px;top:0;background:#ffffff;color:#000000;' +
      `font-size:${RENDER_PX}px;line-height:1.2;padding:8px;width:max-content;`;

    const wrappers = batch.map(([, html]) => {
      const row = document.createElement('div');
      row.style.cssText = 'margin:0 0 12px 0;white-space:nowrap;';
      const wrapper = document.createElement('span');
      wrapper.style.cssText = 'display:inline-block;padding:0 2px;color:#000000;';
      // A zero-size inline-block sits on the baseline: its top is the baseline position.
      wrapper.innerHTML = `<span data-baseline style="display:inline-block;width:0;height:0;vertical-align:baseline"></span>${html}`;
      row.appendChild(wrapper);
      host.appendChild(row);
      return wrapper;
    });

    document.body.appendChild(host);
    try {
      const measure = () => {
        const hostBox = host.getBoundingClientRect();
        return {
          hostBox,
          boxes: wrappers.map((wrapper) => {
            const box = wrapper.getBoundingClientRect();
            const baseline = (wrapper.querySelector('[data-baseline]') as HTMLElement).getBoundingClientRect().top;
            return { left: box.left - hostBox.left, top: box.top - hostBox.top, width: box.width, height: box.height, ascent: baseline - box.top };
          }),
        };
      };
      const same = (a: ReturnType<typeof measure>, b: ReturnType<typeof measure>) =>
        Math.abs(a.hostBox.height - b.hostBox.height) < 0.5 &&
        a.boxes.every((box, i) => Math.abs(box.top - b.boxes[i].top) < 0.5 && Math.abs(box.width - b.boxes[i].width) < 0.5);

      // KaTeX's fonts load only once these formulas are laid out: wait for them before
      // measuring, and measure again after capturing so crops always match the picture.
      let layout = await settledLayout(host, measure, same);
      let canvas = await html2canvas(host, { backgroundColor: '#ffffff', scale: 1, logging: false, useCORS: true });
      const after = measure();
      if (!same(layout, after)) {
        layout = await settledLayout(host, measure, same);
        canvas = await html2canvas(host, { backgroundColor: '#ffffff', scale: 1, logging: false, useCORS: true });
      }
      const { hostBox, boxes } = layout;
      const ratio = canvas.width / Math.max(1, hostBox.width);

      batch.forEach(([key], index) => {
        const box = boxes[index];
        if (box.width < 1 || box.height < 1) return;
        const crop = document.createElement('canvas');
        crop.width = Math.ceil(box.width * ratio);
        crop.height = Math.ceil(box.height * ratio);
        crop.getContext('2d')!.drawImage(canvas, box.left * ratio, box.top * ratio, crop.width, crop.height, 0, 0, crop.width, crop.height);
        rasters.set(key, {
          dataUrl: crop.toDataURL('image/png'),
          widthEm: box.width / RENDER_PX,
          ascentEm: Math.max(0, box.ascent) / RENDER_PX,
          descentEm: Math.max(0, box.height - box.ascent) / RENDER_PX,
        });
      });
    } finally {
      host.remove();
    }
  }

  return { rasters, images };
}

const frame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(null)));

async function settledLayout<T>(host: HTMLElement, measure: () => T, same: (a: T, b: T) => boolean): Promise<T> {
  void host.offsetHeight; // lay out now, so the fonts these formulas need start loading
  let previous = measure();
  for (let attempt = 0; attempt < 20; attempt++) {
    if (document.fonts?.ready) await document.fonts.ready.catch(() => undefined);
    await frame();
    const current = measure();
    if (same(previous, current) && (!document.fonts || document.fonts.status === 'loaded')) return current;
    previous = current;
  }
  return previous;
}

export interface PdfTextOptions {
  x: number;
  width: number;
  fontSize: number; // pt
  fontStyle?: 'normal' | 'bold';
  color?: [number, number, number];
  top: number; // page top margin (mm), used after a page break
  bottom: number; // lowest y (mm) a line may reach
  maxImageHeight?: number; // mm
  /** A label ("Q1.", "A)") drawn at `x` on the first line's baseline. */
  lead?: { text: string; x: number; bold?: boolean };
}

type Token =
  | { type: 'word'; text: string; width: number }
  | { type: 'space'; width: number }
  | { type: 'raster'; raster: Raster; width: number; ascent: number; descent: number; key: string }
  | { type: 'break' }
  | { type: 'image'; image: ExportImage };

const PT_TO_MM = 25.4 / 72;

/**
 * Writes one field starting with its first line's TOP at `y`; returns the y just below it.
 * Adds pages as needed.
 */
export function writePdfContent(doc: jsPDF, pieces: ContentPiece[], y: number, assets: PdfAssets, options: PdfTextOptions): number {
  const { x, width, fontSize } = options;
  const em = fontSize * PT_TO_MM;
  doc.setFont('helvetica', options.fontStyle || 'normal');
  doc.setFontSize(fontSize);
  if (options.color) doc.setTextColor(...options.color);

  const tokens: Token[] = [];
  const space = doc.getTextWidth(' ');

  const pushRaster = (key: string, fallback: string) => {
    const raster = assets.rasters.get(key);
    if (raster) tokens.push({ type: 'raster', raster, key, width: raster.widthEm * em, ascent: raster.ascentEm * em, descent: raster.descentEm * em });
    else {
      const text = fallback.replace(/[^\x20-\xff]/g, '?');
      tokens.push({ type: 'word', text, width: doc.getTextWidth(text) });
    }
  };

  for (const piece of pieces) {
    if (piece.kind === 'math') {
      pushRaster(mathKey(piece.tex), piece.tex);
    } else if (piece.kind === 'image') {
      const image = assets.images.get(piece.src);
      if (image) tokens.push({ type: 'image', image });
    } else {
      piece.text.split(/(\n|[ \t ]+)/).forEach((part) => {
        if (!part) return;
        if (part === '\n') tokens.push({ type: 'break' });
        else if (/^[ \t ]+$/.test(part)) tokens.push({ type: 'space', width: space });
        else if (drawable(part)) tokens.push({ type: 'word', text: part, width: doc.getTextWidth(part) });
        else pushRaster(textKey(part), part);
      });
    }
  }

  const ascentText = em * 0.78;
  const descentText = em * 0.24;
  const gap = em * 0.3;
  let line: Token[] = [];
  let lineWidth = 0;
  let leadDrawn = !options.lead;

  const drawLead = (baseline: number) => {
    if (leadDrawn || !options.lead) return;
    leadDrawn = true;
    doc.setFont('helvetica', options.lead.bold ? 'bold' : 'normal');
    doc.text(options.lead.text, options.lead.x, baseline);
    doc.setFont('helvetica', options.fontStyle || 'normal');
  };

  const ensureRoom = (height: number) => {
    if (y + height > options.bottom && y > options.top + 0.5) {
      doc.addPage();
      y = options.top;
      doc.setFont('helvetica', options.fontStyle || 'normal');
      doc.setFontSize(fontSize);
      if (options.color) doc.setTextColor(...options.color);
    }
  };

  const flush = () => {
    while (line.length && line[line.length - 1].type === 'space') line.pop();
    if (!line.length) return;
    let ascent = ascentText;
    let descent = descentText;
    for (const token of line)
      if (token.type === 'raster') {
        const scale = token.width > width ? width / token.width : 1;
        ascent = Math.max(ascent, token.ascent * scale);
        descent = Math.max(descent, token.descent * scale);
      }
    ensureRoom(ascent + descent);
    const baseline = y + ascent;
    drawLead(baseline);
    let cursor = x;
    for (const token of line) {
      if (token.type === 'word') {
        doc.text(token.text, cursor, baseline);
        cursor += token.width;
      } else if (token.type === 'space') cursor += token.width;
      else if (token.type === 'raster') {
        const scale = token.width > width ? width / token.width : 1;
        const w = token.width * scale;
        doc.addImage(token.raster.dataUrl, 'PNG', cursor, baseline - token.ascent * scale, w, (token.ascent + token.descent) * scale, token.key, 'FAST');
        cursor += w;
      }
    }
    y = baseline + descent + gap;
    line = [];
    lineWidth = 0;
  };

  for (const token of tokens) {
    if (token.type === 'break') { flush(); continue; }

    if (token.type === 'image') {
      flush();
      const maxHeight = options.maxImageHeight ?? 70;
      const ratio = token.image.height / token.image.width;
      let w = Math.min(width * 0.8, (token.image.width / 96) * 25.4);
      let h = w * ratio;
      if (h > maxHeight) { h = maxHeight; w = h / ratio; }
      ensureRoom(h + gap);
      if (!leadDrawn) { drawLead(y + ascentText); }
      doc.addImage(token.image.dataUrl, 'PNG', x, y, w, h, undefined, 'FAST');
      y += h + gap;
      continue;
    }

    if (token.type === 'space') {
      if (line.length) { line.push(token); lineWidth += token.width; }
      continue;
    }

    // A word longer than the whole line: break it into pieces that fit.
    if (token.type === 'word' && token.width > width) {
      flush();
      for (const part of doc.splitTextToSize(token.text, width) as string[]) {
        line.push({ type: 'word', text: part, width: doc.getTextWidth(part) });
        flush();
      }
      continue;
    }

    if (lineWidth + token.width > width && line.length) flush();
    line.push(token);
    lineWidth += token.width;
  }
  flush();

  if (!leadDrawn) {
    ensureRoom(ascentText + descentText);
    drawLead(y + ascentText);
    y += ascentText + descentText + gap;
  }

  return y;
}
