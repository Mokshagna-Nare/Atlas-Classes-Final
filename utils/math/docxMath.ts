// Word export: question text → docx paragraph children, with every formula as a native,
// editable Word equation and inline images in place.

import { ImageRun, ImportedXmlComponent, TextRun } from 'docx';
import { ContentPiece, ExportImage } from './exportContent';
import { latexToOmml, XmlNode } from './omml';
import { texToPlain } from './plain';

export interface DocxTextStyle {
  size?: number; // half-points (22 = 11 pt)
  bold?: boolean;
  font?: string;
  color?: string;
}

function toComponent(node: XmlNode): ImportedXmlComponent {
  const component = new ImportedXmlComponent(node.name, Object.keys(node.attrs).length ? node.attrs : undefined);
  for (const child of node.children) component.push(typeof child === 'string' ? child : toComponent(child));
  return component;
}

/** Word size for an image: at most `maxWidthPx` wide and `maxHeightPx` tall (96 dpi pixels). */
function fit(image: ExportImage, maxWidthPx: number, maxHeightPx: number) {
  const scale = Math.min(1, maxWidthPx / image.width, maxHeightPx / image.height);
  return { width: Math.max(1, Math.round(image.width * scale)), height: Math.max(1, Math.round(image.height * scale)) };
}

/**
 * Paragraph children for one field. Formulas Word can't take (rare) are written as readable
 * text (x², ½, H₂O); images that couldn't be loaded are left out.
 */
export function docxRuns(
  pieces: ContentPiece[],
  style: DocxTextStyle,
  images: Map<string, ExportImage>,
  maxImageWidthPx = 420,
): any[] {
  const runs: any[] = [];

  for (const piece of pieces) {
    if (piece.kind === 'text') {
      const lines = piece.text.split('\n');
      lines.forEach((line, index) => {
        if (line || index) runs.push(new TextRun({ ...style, text: line, break: index ? 1 : undefined }));
      });
      continue;
    }

    if (piece.kind === 'math') {
      const equation = latexToOmml(piece.tex);
      runs.push(equation ? toComponent(equation) : new TextRun({ ...style, text: texToPlain(piece.tex) }));
      continue;
    }

    const image = images.get(piece.src);
    if (image) {
      // On its own line, so a tall picture doesn't stretch a line of text.
      if (runs.length) runs.push(new TextRun({ ...style, text: '', break: 1 }));
      runs.push(new ImageRun({ type: 'png', data: image.bytes, transformation: fit(image, maxImageWidthPx, 300) }));
      runs.push(new TextRun({ ...style, text: '', break: 1 }));
    }
  }

  return runs;
}
