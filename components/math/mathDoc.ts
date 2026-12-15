// Stored "Atlas Math Text" <-> the editor's document (paragraphs of text + formula nodes).
// Lines become paragraphs; $…$ / $$…$$ become formula nodes. Converting back gives exactly the
// stored format, so the editor never changes text it didn't touch.

import type { JSONContent } from '@tiptap/core';
import { parseMathText, serializeMathText, MathSegment } from '../../utils/math/mathText';
import { toMathText } from '../../utils/math/legacy';

export const FORMULA_NODE = 'formula';

/** Stored text (any notation: Math Text, bank markers, x^{2}) -> editor document. */
export function textToDoc(value: string | null | undefined): JSONContent {
  const text = toMathText(String(value ?? '')).replace(/\r\n?/g, '\n');
  const lines = text.split('\n');
  return {
    type: 'doc',
    content: lines.map((line) => {
      const content: JSONContent[] = [];
      for (const segment of parseMathText(line)) {
        if (segment.kind === 'text') {
          if (segment.value) content.push({ type: 'text', text: segment.value });
        } else {
          content.push({ type: FORMULA_NODE, attrs: { tex: segment.tex, display: segment.display } });
        }
      }
      return content.length ? { type: 'paragraph', content } : { type: 'paragraph' };
    }),
  };
}

/** Editor document -> stored text. */
export function docToText(doc: JSONContent | null | undefined): string {
  const paragraphs = doc?.content || [];
  return paragraphs
    .map((paragraph) => {
      const segments: MathSegment[] = [];
      for (const node of paragraph.content || []) {
        if (node.type === 'text') segments.push({ kind: 'text', value: node.text || '' });
        else if (node.type === 'hardBreak') segments.push({ kind: 'text', value: '\n' });
        else if (node.type === FORMULA_NODE && String(node.attrs?.tex || '').trim()) {
          segments.push({ kind: 'math', tex: String(node.attrs?.tex), display: Boolean(node.attrs?.display) });
        }
      }
      return serializeMathText(segments);
    })
    .join('\n');
}
