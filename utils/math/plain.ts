// A formula as readable plain text, for places that can't typeset (dropdown labels, search,
// duplicate checks, plain exports): \frac{a}{b} → (a)/(b), x^{2} → x², \ce{H2SO4} → H₂SO₄,
// \alpha → α. Best-effort and never throws; unknown commands lose only their backslash.

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', n: 'ⁿ', i: 'ⁱ' };
const SUB: Record<string, string> = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉', '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎' };

const SYMBOLS: Record<string, string> = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', iota: 'ι',
  kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ',
  varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π',
  Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω', times: '×', cdot: '·', div: '÷', pm: '±', mp: '∓', le: '≤', leq: '≤',
  ge: '≥', geq: '≥', ne: '≠', neq: '≠', approx: '≈', equiv: '≡', propto: '∝', infty: '∞', degree: '°', circ: '°',
  rightarrow: '→', to: '→', leftarrow: '←', Rightarrow: '⇒', Leftarrow: '⇐', leftrightarrow: '↔', rightleftharpoons: '⇌',
  sum: 'Σ', prod: 'Π', int: '∫', oint: '∮', partial: '∂', nabla: '∇', angle: '∠', perp: '⊥', parallel: '∥',
  in: '∈', notin: '∉', subset: '⊂', subseteq: '⊆', cup: '∪', cap: '∩', emptyset: '∅', forall: '∀', exists: '∃',
  hbar: 'ℏ', ell: 'ℓ', prime: '′', ldots: '…', cdots: '⋯', dots: '…', quad: ' ', qquad: '  ', sim: '~',
};

const script = (text: string, map: Record<string, string>, marker: string) =>
  text && [...text].every((c) => c in map) ? [...text].map((c) => map[c]).join('') : `${marker}(${text})`;

/** Reads a {…} group (or a single token) starting at i; returns [content, nextIndex]. */
function readArg(s: string, i: number): [string, number] {
  while (s[i] === ' ') i++;
  if (s[i] === '{') {
    let depth = 0;
    for (let j = i; j < s.length; j++) {
      if (s[j] === '{') depth++;
      else if (s[j] === '}') {
        depth--;
        if (depth === 0) return [s.slice(i + 1, j), j + 1];
      }
    }
    return [s.slice(i + 1), s.length];
  }
  if (s[i] === '\\') {
    const m = /^\\[A-Za-z]+/.exec(s.slice(i));
    if (m) return [m[0], i + m[0].length];
  }
  return [s[i] ?? '', i + 1];
}

const group = (text: string) => (/^[\w.²³′πα-ω]+$/u.test(text) ? text : `(${text})`);

/** mhchem body → plain: H2SO4 → H₂SO₄, SO4^2- → SO₄²⁻, -> → →, <=> → ⇌. */
function chemToPlain(body: string): string {
  return body
    .replace(/<=>|<->/g, '⇌')
    .replace(/->/g, '→')
    .replace(/<-/g, '←')
    .replace(/\^\{?([0-9]*[+-])\}?/g, (_m, charge: string) => script(charge, SUP, '^'))
    .replace(/([A-Za-z)\]])(\d+)/g, (_m, before: string, digits: string) => before + script(digits, SUB, '_'));
}

export function texToPlain(tex: string): string {
  const s = String(tex ?? '');
  let out = '';
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (ch === '\\') {
      const m = /^\\([A-Za-z]+|.)/.exec(s.slice(i));
      const name = m ? m[1] : '';
      i += m ? m[0].length : 1;
      if (name === 'frac' || name === 'dfrac' || name === 'tfrac') {
        const [num, a] = readArg(s, i);
        const [den, b] = readArg(s, a);
        out += `${group(texToPlain(num))}/${group(texToPlain(den))}`;
        i = b;
      } else if (name === 'sqrt') {
        let index = '';
        if (s[i] === '[') {
          const close = s.indexOf(']', i);
          if (close !== -1) {
            index = script(texToPlain(s.slice(i + 1, close)), SUP, '^');
            i = close + 1;
          }
        }
        const [body, next] = readArg(s, i);
        out += `${index}√(${texToPlain(body)})`;
        i = next;
      } else if (name === 'ce' || name === 'pu') {
        const [body, next] = readArg(s, i);
        out += chemToPlain(body);
        i = next;
      } else if (['mathrm', 'text', 'mathit', 'mathbf', 'textbf', 'operatorname', 'vec', 'overline', 'hat', 'bar', 'mathbb'].includes(name)) {
        const [body, next] = readArg(s, i);
        out += texToPlain(body) + (name === 'vec' ? '⃗' : '');
        i = next;
      } else if (name in SYMBOLS) {
        out += SYMBOLS[name];
      } else if (name === ',' || name === ';' || name === ' ' || name === '!') {
        out += name === '!' ? '' : ' ';
      } else if (name === 'left' || name === 'right' || name === 'begin' || name === 'end') {
        if (name === 'begin' || name === 'end') i = readArg(s, i)[1];
      } else if (name === '\\') {
        out += '; ';
      } else if (name.length === 1) {
        out += name; // \{ \} \$ \%
      } else {
        out += name;
      }
      continue;
    }
    if (ch === '^' || ch === '_') {
      const [body, next] = readArg(s, i + 1);
      out += script(texToPlain(body), ch === '^' ? SUP : SUB, ch);
      i = next;
      continue;
    }
    if (ch === '{' || ch === '}') {
      i++;
      continue;
    }
    if (ch === '&') {
      out += ' ';
      i++;
      continue;
    }
    out += ch;
    i++;
  }
  return out.replace(/\s{2,}/g, ' ').trim();
}
