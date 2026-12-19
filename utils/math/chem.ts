// mhchem \ce{…} → plain LaTeX, for places that can't run mhchem themselves (Word equations).
// On screen KaTeX renders \ce directly; this mirrors the question generator service's
// ce_to_latex so a formula looks the same in every Word file.
//   "2H2 + O2 -> 2H2O"  →  "2\text{H}_{2} + \text{O}_{2} \rightarrow 2\text{H}_{2}\text{O}"

const ARROWS: Record<string, string> = {
  '<=>>': '\\rightleftharpoons',
  '<<=>': '\\rightleftharpoons',
  '<=>': '\\rightleftharpoons',
  '<->': '\\leftrightarrow',
  '<--': '\\longleftarrow',
  '-->': '\\longrightarrow',
  '->': '\\rightarrow',
  '<-': '\\leftarrow',
};
const ARROW_RE = /(<=>>|<<=>|<=>|<->|<--|-->|->|<-)(\[([^[\]]*)\])?(\[([^[\]]*)\])?/g;
const STATE_RE = /^\((s|l|g|aq|cr|ppt)\)/;

function species(token: string): string {
  if (!token) return '';
  if (token === '+' || token === '-') return token;
  if (token === '^') return '\\uparrow';
  if (token === 'v') return '\\downarrow';

  const out: string[] = [];
  const n = token.length;
  let i = 0;

  const coefficient = /^(\d+(?:\/\d+)?|\d*[a-z](?=[A-Z([]))/.exec(token);
  if (coefficient && coefficient[0].length < n) {
    out.push(coefficient[0]);
    i = coefficient[0].length;
  }

  const isotope = /^\^\{?(\d+)\}?_\{?(\d+)\}?/.exec(token.slice(i));
  if (isotope) {
    out.push(`{}^{${isotope[1]}}_{${isotope[2]}}`);
    i += isotope[0].length;
  }

  while (i < n) {
    const ch = token[i];
    const rest = token.slice(i);

    if (ch === '^') {
      const braced = /^\^\{([^{}]*)\}/.exec(rest);
      if (braced) { out.push(`^{${braced[1]}}`); i += braced[0].length; continue; }
      const plain = /^\^([0-9]*[+-]|[0-9]+|[a-z]+)/.exec(rest);
      if (plain) { out.push(`^{${plain[1]}}`); i += plain[0].length; continue; }
      out.push('\\uparrow');
      i += 1;
      continue;
    }

    if (ch === '_') {
      const braced = /^_\{([^{}]*)\}/.exec(rest);
      if (braced) { out.push(`_{${braced[1]}}`); i += braced[0].length; continue; }
      const plain = /^_([0-9a-z]+)/.exec(rest);
      if (plain) { out.push(`_{${plain[1]}}`); i += plain[0].length; continue; }
    }

    if (ch >= '0' && ch <= '9') {
      const digits = /^\d+/.exec(rest)![0];
      const previous = i ? token[i - 1] : '';
      out.push(/[A-Za-z)\]]/.test(previous) ? `_{${digits}}` : digits);
      i += digits.length;
      continue;
    }

    if ((ch === '+' || ch === '-') && i === n - 1 && i > 0) {
      out.push(`^{${ch}}`);
      i += 1;
      continue;
    }

    if (rest.startsWith('...')) {
      out.push('\\ldots ');
      i += 3;
      continue;
    }

    if ((ch === '.' || ch === '*') && i > 0 && i + 1 < n && /[0-9A-Z]/.test(token[i + 1])) {
      out.push('\\cdot ');
      i += 1;
      continue;
    }

    if (ch === '(' && STATE_RE.test(rest)) {
      const state = STATE_RE.exec(rest)!;
      out.push(`_{(\\text{${state[1]}})}`);
      i += state[0].length;
      continue;
    }

    if (/[A-Za-z]/.test(ch)) {
      const letters = /^(?:[A-Z][a-z]?|[a-z]+)/.exec(rest)![0];
      out.push(`\\text{${letters}}`);
      i += letters.length;
      continue;
    }

    if (ch === '{' || ch === '}') {
      out.push('\\' + ch);
      i += 1;
      continue;
    }

    out.push(ch);
    i += 1;
  }

  let latex = out.join('');
  // Neighbouring element symbols as one upright run: "CaCO" not "Ca C O".
  for (let k = 0; k < 8; k++) {
    const next = latex.replace(/\\text\{([^{}]*)\}\\text\{([^{}]*)\}/g, '\\text{$1$2}');
    if (next === latex) break;
    latex = next;
  }
  return latex;
}

function condition(text: string | undefined): string {
  const value = (text || '').trim();
  if (!value) return '';
  if (value.length > 1 && value.startsWith('$') && value.endsWith('$')) return value.slice(1, -1);
  if (value.includes('\\')) return value;
  if (/^[A-Za-z0-9()+\-^_.*]+$/.test(value) && /[A-Z][a-z]?\d|[A-Z]{2}/.test(value)) return ceToLatex(value);
  return `\\text{${value.replace(/([{}\\$%#&_^])/g, '\\$1')}}`;
}

export function ceToLatex(body: string): string {
  const source = String(body || '').trim();
  const latex: string[] = [];
  let position = 0;

  const addSpecies = (chunk: string) => {
    for (const token of chunk.split(/\s+/).filter(Boolean)) latex.push(token === '+' ? ' + ' : species(token));
  };

  ARROW_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = ARROW_RE.exec(source))) {
    addSpecies(source.slice(position, match.index));
    position = match.index + match[0].length;

    const arrow = ARROWS[match[1]];
    const above = condition(match[3]);
    const below = condition(match[5]);

    if (!above && !below) latex.push(` ${arrow} `);
    else if (arrow === '\\rightarrow' || arrow === '\\longrightarrow')
      latex.push(below ? ` \\xrightarrow[${below}]{${above}} ` : ` \\xrightarrow{${above}} `);
    else if (arrow === '\\leftarrow' || arrow === '\\longleftarrow')
      latex.push(below ? ` \\xleftarrow[${below}]{${above}} ` : ` \\xleftarrow{${above}} `);
    else latex.push(` \\overset{${above || below}}{${arrow}} `);
  }
  addSpecies(source.slice(position));

  return latex.join('').replace(/\s{2,}/g, ' ').trim();
}

/** Index just past the "}" matching the "{" at `open`, or -1. */
function closingBrace(tex: string, open: number): number {
  let depth = 0;
  for (let i = open; i < tex.length; i++) {
    const ch = tex[i];
    if (ch === '\\') { i++; continue; }
    if (ch === '{') depth++;
    else if (ch === '}' && --depth === 0) return i + 1;
  }
  return -1;
}

/** Replaces every \ce{…} / \pu{…} in a formula with plain LaTeX. */
export function expandCe(tex: string): string {
  const re = /\\(ce|pu)\s*\{/g;
  let out = '';
  let index = 0;
  let match: RegExpExecArray | null;

  while ((match = re.exec(tex))) {
    const end = closingBrace(tex, match.index + match[0].length - 1);
    if (end < 0) break;
    out += tex.slice(index, match.index);
    const inner = tex.slice(match.index + match[0].length, end - 1);
    if (match[1] === 'ce') out += `{${ceToLatex(inner)}}`;
    else {
      const [number, ...unit] = inner.trim().split(/\s+/);
      out += `{${number}${unit.length ? `\\,\\mathrm{${unit.join('\\,')}}` : ''}}`;
    }
    index = end;
    re.lastIndex = end;
  }

  return out + tex.slice(index);
}
