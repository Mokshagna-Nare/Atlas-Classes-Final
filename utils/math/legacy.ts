// Converters from the two older maths notations to "Atlas Math Text v1" (LaTeX in $…$):
//   - question-bank markers: [FRAC]a[SEP]b[/FRAC], [SUP]2[/SUP], [SUB]n[/SUB], √(…), √2,
//     [SUP]3[/SUP]√(…) (nth root)
//   - the generator's caret notation: x^{2}, H_{2}O, x^2, H_2, 10^-3
// Chemical formulas (H₂SO₄, SO₄²⁻, Na⁺ …) become \ce{…}; multi-letter words inside maths are
// set upright (\mathrm) so units and names don't look like products of variables.
// Pure functions, never throw: anything they can't interpret is kept as plain text.

import { MathSegment, parseMathText, serializeMathText } from './mathText';

type Node =
  | { t: 'text'; v: string }
  | { t: 'sup'; c: Node[] }
  | { t: 'sub'; c: Node[] }
  | { t: 'frac'; n: Node[]; d: Node[] }
  | { t: 'sqrt'; c: Node[]; idx?: Node[] };

// ---------------------------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------------------------

const LEGACY_RE = /\[(?:FRAC|SUP|SUB)\]|√/;
const CARET_RE = /[A-Za-z0-9)\]][\^_](?:\{[^{}]*\}|-?[A-Za-z0-9+]+)/;

export const hasLegacyMarkers = (s: string | null | undefined) => LEGACY_RE.test(String(s ?? ''));
export const hasCaretNotation = (s: string | null | undefined) => CARET_RE.test(String(s ?? ''));

/** Parses bank markers until `stop` (a closing tag) or the end. Returns nodes and the next index. */
function parseMarkers(s: string, i: number, stops: string[]): [Node[], number, string | null] {
  const nodes: Node[] = [];
  let text = '';
  const flush = () => {
    if (text) nodes.push({ t: 'text', v: text });
    text = '';
  };

  while (i < s.length) {
    const stop = stops.find((tag) => s.startsWith(tag, i));
    if (stop) {
      flush();
      return [nodes, i + stop.length, stop];
    }
    if (s.startsWith('[FRAC]', i)) {
      flush();
      const [n, afterNum, hit] = parseMarkers(s, i + 6, ['[SEP]', '[/FRAC]']);
      let d: Node[] = [];
      let next = afterNum;
      if (hit === '[SEP]') [d, next] = parseMarkers(s, afterNum, ['[/FRAC]']);
      nodes.push({ t: 'frac', n, d });
      i = next;
      continue;
    }
    if (s.startsWith('[SUP]', i) || s.startsWith('[SUB]', i)) {
      flush();
      const kind = s.startsWith('[SUP]', i) ? 'sup' : 'sub';
      const [c, next] = parseMarkers(s, i + 5, [kind === 'sup' ? '[/SUP]' : '[/SUB]']);
      nodes.push({ t: kind, c });
      i = next;
      continue;
    }
    if (s[i] === '√') {
      flush();
      let c: Node[];
      let next: number;
      if (s[i + 1] === '(') {
        // √(…) with nesting
        let depth = 0;
        let end = -1;
        for (let j = i + 1; j < s.length; j++) {
          if (s[j] === '(') depth++;
          else if (s[j] === ')') {
            depth--;
            if (depth === 0) {
              end = j;
              break;
            }
          }
        }
        if (end === -1) {
          text += '√';
          i++;
          continue;
        }
        [c] = parseMarkers(s.slice(i + 2, end), 0, []);
        next = end + 1;
      } else {
        const m = /^[A-Za-z0-9.]+/.exec(s.slice(i + 1));
        if (!m) {
          text += '√';
          i++;
          continue;
        }
        c = [{ t: 'text', v: m[0] }];
        next = i + 1 + m[0].length;
      }
      // [SUP]n[/SUP] right before √ is the root's index.
      const prev = nodes[nodes.length - 1];
      if (prev && prev.t === 'sup' && !text) {
        nodes.pop();
        nodes.push({ t: 'sqrt', c, idx: prev.c });
      } else {
        nodes.push({ t: 'sqrt', c });
      }
      i = next;
      continue;
    }
    text += s[i];
    i++;
  }
  flush();
  return [nodes, i, null];
}

/** Parses caret notation (x^{2}, H_2) into the same nodes. */
function parseCaret(s: string): Node[] {
  const nodes: Node[] = [];
  let text = '';
  const flush = () => {
    if (text) nodes.push({ t: 'text', v: text });
    text = '';
  };
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if ((ch === '^' || ch === '_') && i > 0 && /[A-Za-z0-9)\]}]/.test(s[i - 1])) {
      let body: string | null = null;
      let next = i + 1;
      if (s[i + 1] === '{') {
        const close = s.indexOf('}', i + 2);
        if (close !== -1) {
          body = s.slice(i + 2, close);
          next = close + 1;
        }
      } else {
        const m = /^-?[A-Za-z0-9+]+/.exec(s.slice(i + 1));
        if (m) {
          // x^2y -> only the digits / sign belong to the exponent when letters follow digits
          const token = /^-?\d+/.exec(m[0])?.[0] ?? m[0];
          body = token;
          next = i + 1 + token.length;
        }
      }
      if (body !== null) {
        flush();
        nodes.push({ t: ch === '^' ? 'sup' : 'sub', c: [{ t: 'text', v: body }] });
        i = next - 1;
        continue;
      }
    }
    text += ch;
  }
  flush();
  return nodes;
}

// ---------------------------------------------------------------------------------------------
// To LaTeX
// ---------------------------------------------------------------------------------------------

const LATEX_SPECIAL: Record<string, string> = {
  '\\': '\\backslash ', '{': '\\{', '}': '\\}', '#': '\\#', '%': '\\%', '&': '\\&', $: '\\$', '~': '\\sim ',
  '^': '\\hat{}', _: '\\_',
};

/** Plain text inside maths: escape specials, set words of 2+ letters upright. */
function texText(v: string): string {
  let out = '';
  const re = /([A-Za-z]{2,})|([\\{}#%&$~^_])|(\s+)|(.)/gsu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(v)) !== null) {
    if (m[1]) out += `\\mathrm{${m[1]}}`;
    else if (m[2]) out += LATEX_SPECIAL[m[2]];
    else if (m[3]) out += '\\ ';
    else out += m[4];
  }
  return out;
}

function nodesToTex(nodes: Node[]): string {
  return nodes
    .map((node) => {
      switch (node.t) {
        case 'text':
          return texText(node.v);
        case 'sup':
          return `^{${nodesToTex(node.c)}}`;
        case 'sub':
          return `_{${nodesToTex(node.c)}}`;
        case 'frac':
          return `\\frac{${nodesToTex(node.n)}}{${nodesToTex(node.d)}}`;
        case 'sqrt':
          return node.idx ? `\\sqrt[${nodesToTex(node.idx)}]{${nodesToTex(node.c)}}` : `\\sqrt{${nodesToTex(node.c)}}`;
      }
    })
    .join('');
}

const plain = (nodes: Node[]): string => nodes.map((n) => (n.t === 'text' ? n.v : '')).join('');

/**
 * A chemical formula like H₂SO₄, SO₄²⁻, Na⁺, Ca(OH)₂ — made of element symbols, digit
 * subscripts and charges only — becomes \ce{…}. Needs 2+ element symbols or a charge, so a
 * physics symbol like V₁ stays ordinary maths.
 */
function asChemistry(nodes: Node[]): string | null {
  let ce = '';
  let elements = 0;
  let charge = false;
  for (const node of nodes) {
    if (node.t === 'text') {
      if (!/^(?:[A-Z][a-z]?|[()·.]|\d)+$/.test(node.v)) return null;
      elements += (node.v.match(/[A-Z]/g) || []).length;
      ce += node.v;
    } else if (node.t === 'sub') {
      const v = plain(node.c);
      if (!/^\d+$/.test(v) || node.c.some((c) => c.t !== 'text')) return null;
      ce += v;
    } else if (node.t === 'sup') {
      const v = plain(node.c).replace(/−/g, '-');
      if (!/^\d*[+-]$/.test(v)) return null;
      ce += `^{${v}}`;
      charge = true;
    } else {
      return null;
    }
  }
  return elements >= 2 || (charge && elements >= 1) ? `\\ce{${ce}}` : null;
}

/** The trailing token of a text that a following ^ / _ applies to ("…speed v" -> "v"). */
const BASE_RE = /[A-Za-z0-9.′'α-ωΑ-Ω)\]]+$/u;
/** Text right after a formula that still belongs to it ("H₂O": the "O"). */
const CONTINUE_RE = /^[A-Za-z0-9α-ωΑ-Ω()]+/u;

/** Turns a parsed node list into text segments + maths segments. */
function nodesToSegments(nodes: Node[]): MathSegment[] {
  const segments: MathSegment[] = [];
  let group: Node[] = [];
  const pushText = (v: string) => {
    if (!v) return;
    const last = segments[segments.length - 1];
    if (last && last.kind === 'text') last.value += v;
    else segments.push({ kind: 'text', value: v });
  };
  const flushGroup = () => {
    if (!group.length) return;
    const tex = asChemistry(group) ?? nodesToTex(group);
    segments.push({ kind: 'math', tex, display: false });
    group = [];
  };

  for (let k = 0; k < nodes.length; k++) {
    const node = nodes[k];
    if (node.t === 'text') {
      if (group.length) {
        // Letters/digits glued to the formula continue it (H₂ + "SO" + ₄), but only if another
        // marker follows or it's a short tail (the "O" of H₂O).
        const m = CONTINUE_RE.exec(node.v);
        if (m) {
          group.push({ t: 'text', v: m[0] });
          const rest = node.v.slice(m[0].length);
          if (rest) {
            flushGroup();
            pushText(rest);
          }
          continue;
        }
        flushGroup();
      }
      pushText(node.v);
      continue;
    }

    if ((node.t === 'sup' || node.t === 'sub') && !group.length) {
      // Pull the base ("x" of x²) out of the preceding text.
      const last = segments[segments.length - 1];
      if (last && last.kind === 'text') {
        const m = BASE_RE.exec(last.value);
        if (m) {
          last.value = last.value.slice(0, -m[0].length);
          if (!last.value) segments.pop();
          group.push({ t: 'text', v: m[0] });
        }
      }
    }
    group.push(node);
  }
  flushGroup();
  return segments;
}

/** Converts one plain-text piece written in an older notation. */
function convertText(value: string): MathSegment[] {
  const caret = (text: string): MathSegment[] =>
    hasCaretNotation(text) ? nodesToSegments(parseCaret(text)) : [{ kind: 'text', value: text }];
  if (!hasLegacyMarkers(value)) return caret(value);
  // Bank markers first; the plain parts left over may still use x^{2} / H_{2}O.
  const [nodes] = parseMarkers(value, 0, []);
  const out: MathSegment[] = [];
  for (const segment of nodesToSegments(nodes)) {
    if (segment.kind === 'text') out.push(...caret(segment.value));
    else out.push(segment);
  }
  return out;
}

/**
 * Any stored text -> "Atlas Math Text v1". Text that already uses $…$ keeps its formulas;
 * only its plain parts are converted. Plain text without maths is returned unchanged.
 */
// Never converted: image placeholders ([[IMG_0]]), HTML tags (<img src="a_b.png">) and links —
// their underscores and brackets are not maths.
const PROTECTED_RE = /\[\[[^\]]*\]\]|<[^>]*>|(?:https?:\/\/|www\.)\S+/gi;

function convertUnprotected(value: string): MathSegment[] {
  const out: MathSegment[] = [];
  let last = 0;
  for (const match of value.matchAll(PROTECTED_RE)) {
    const index = match.index ?? 0;
    if (index > last) out.push(...convertText(value.slice(last, index)));
    out.push({ kind: 'text', value: match[0] });
    last = index + match[0].length;
  }
  if (last < value.length) out.push(...convertText(value.slice(last)));
  return out;
}

export function toMathText(input: string | null | undefined): string {
  const s = String(input ?? '');
  if (!hasLegacyMarkers(s) && !hasCaretNotation(s)) return s;
  const segments: MathSegment[] = [];
  for (const segment of parseMathText(s)) {
    if (segment.kind === 'math') segments.push(segment);
    else segments.push(...convertUnprotected(segment.value));
  }
  // Merge neighbouring text pieces so the output is canonical.
  const merged: MathSegment[] = [];
  for (const segment of segments) {
    const last = merged[merged.length - 1];
    if (segment.kind === 'text' && last && last.kind === 'text') last.value += segment.value;
    else merged.push({ ...segment });
  }
  return serializeMathText(merged);
}
