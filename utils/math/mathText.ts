// "Atlas Math Text v1" — how questions store maths.
//
// A question (or option / explanation) is plain text. Maths inside it is LaTeX:
//   $…$     inline formula            "Speed is $\frac{d}{t}$."
//   $$…$$   display (own line)        "$$\int_0^1 x\,dx$$"
//   \ce{…}  chemistry, inside maths   "$\ce{2H2 + O2 -> 2H2O}$"
//   \$      a literal dollar sign      "costs \$5"
//
// Dollar signs only open/close maths under the same rules as Pandoc, so ordinary text with
// prices ("$5 and $10") is never mistaken for a formula:
//   - an opening $ must be followed by a non-space character,
//   - a closing $ must be preceded by a non-space character and not followed by a digit,
//   - an unclosed $ is just text.

export type MathSegment =
  | { kind: 'text'; value: string }
  | { kind: 'math'; tex: string; display: boolean };

const isSpace = (ch: string | undefined) => ch === undefined || /\s/.test(ch);
const isDigit = (ch: string | undefined) => ch !== undefined && ch >= '0' && ch <= '9';

/** Index of the closing delimiter for maths opened just before `from`, or -1. */
function findClose(s: string, from: number, display: boolean): number {
  for (let i = from; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\\') {
      i++; // skip the escaped character (\$, \\, \{ ...)
      continue;
    }
    if (ch !== '$') continue;
    if (display) {
      if (s[i + 1] === '$') return i;
      continue;
    }
    if (!isSpace(s[i - 1]) && !isDigit(s[i + 1])) return i;
  }
  return -1;
}

/** Splits stored text into plain-text and maths segments. Never throws. */
export function parseMathText(input: string | null | undefined): MathSegment[] {
  const s = String(input ?? '');
  const segments: MathSegment[] = [];
  let text = '';
  const flushText = () => {
    if (text) segments.push({ kind: 'text', value: text });
    text = '';
  };

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];

    if (ch === '\\' && s[i + 1] === '$') {
      text += '$';
      i++;
      continue;
    }

    if (ch === '$') {
      const display = s[i + 1] === '$';
      const start = i + (display ? 2 : 1);
      if (!isSpace(s[start]) || display) {
        const close = findClose(s, start, display);
        if (close > start) {
          const tex = s.slice(start, close).trim();
          if (tex) {
            flushText();
            segments.push({ kind: 'math', tex, display });
            i = close + (display ? 1 : 0);
            continue;
          }
        }
      }
    }

    text += ch;
  }

  flushText();
  return segments;
}

/** Turns segments back into stored text (escaping real dollar signs). */
export function serializeMathText(segments: MathSegment[]): string {
  return segments
    .map((segment) => {
      if (segment.kind === 'text') return segment.value.replace(/\$/g, '\\$');
      const tex = segment.tex.trim();
      return segment.display ? `$$${tex}$$` : `$${tex}$`;
    })
    .join('');
}

/** True when the text contains at least one LaTeX formula. */
export function hasLatexMath(input: string | null | undefined): boolean {
  const s = String(input ?? '');
  return s.includes('$') && parseMathText(s).some((segment) => segment.kind === 'math');
}

/** Plain readable text (formulas kept as their LaTeX source), e.g. for search and duplicate checks. */
export function mathTextToPlain(input: string | null | undefined): string {
  return parseMathText(input)
    .map((segment) => (segment.kind === 'text' ? segment.value : segment.tex))
    .join('');
}
