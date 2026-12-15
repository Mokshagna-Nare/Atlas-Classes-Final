// KaTeX rendering for "Atlas Math Text v1" formulas: one place with safe settings and a cache.
// Safe mode: no links, no raw HTML, no \includegraphics, bounded macro expansion and sizes —
// a formula can only ever produce maths, whatever was typed or generated.

import katex from 'katex';
import 'katex/contrib/mhchem';
import 'katex/dist/katex.min.css';
import { MathSegment, parseMathText } from './mathText';

const OPTIONS = {
  throwOnError: true,
  trust: false,
  strict: 'ignore' as const,
  maxSize: 20,
  maxExpand: 500,
  output: 'html' as const,
};

const MAX_CACHE = 800;
const cache = new Map<string, string>();

export interface TexCheck {
  ok: boolean;
  /** Human-readable reason when not ok ("Expected '}' at position 7"). */
  error?: string;
}

/** Renders a formula to HTML. A formula KaTeX can't read is shown as its source, marked in red. */
export function renderTex(tex: string, display = false): string {
  const key = `${display ? 'D' : 'I'}${tex}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;

  let html: string;
  try {
    html = katex.renderToString(tex, { ...OPTIONS, displayMode: display });
  } catch (error: any) {
    const escaped = tex.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);
    const reason = String(error?.message || 'Invalid formula').replace(/[&<>"]/g, '');
    html = `<span class="math-error" title="${reason}" style="color:#f87171;border-bottom:1px dotted #f87171;font-family:monospace">${escaped}</span>`;
  }

  if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value as string);
  cache.set(key, html);
  return html;
}

/** Checks whether a formula is valid LaTeX that KaTeX can show. */
export function checkTex(tex: string): TexCheck {
  if (!tex.trim()) return { ok: false, error: 'The formula is empty.' };
  try {
    katex.renderToString(tex, OPTIONS);
    return { ok: true };
  } catch (error: any) {
    return { ok: false, error: String(error?.message || 'Invalid formula').replace(/^KaTeX parse error:\s*/, '') };
  }
}

export interface MathTextIssue {
  tex: string;
  error: string;
}

/** Every formula in a stored text that can't be displayed (empty list = all good). */
export function findMathIssues(text: string | null | undefined): MathTextIssue[] {
  return parseMathText(text)
    .filter((segment): segment is Extract<MathSegment, { kind: 'math' }> => segment.kind === 'math')
    .map((segment) => ({ tex: segment.tex, check: checkTex(segment.tex) }))
    .filter((item) => !item.check.ok)
    .map((item) => ({ tex: item.tex, error: item.check.error || 'Invalid formula' }));
}
