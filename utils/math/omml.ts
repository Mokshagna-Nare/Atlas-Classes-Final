// LaTeX formula → Word equation (OMML), entirely in the browser.
//
// KaTeX parses the LaTeX (the same parser that draws formulas on screen) and emits MathML;
// this file turns that MathML into Office Math Markup, the format Word stores equations in.
// The result is a small XML tree that the Word exporters insert as a native, editable
// equation. Anything that can't be converted returns null so callers can fall back to text.
// Mirrors the question generator service's converter (qpg-service), so every Word file
// Atlas produces lays formulas out the same way.

import katex from 'katex';
import { expandCe } from './chem';

export type XmlNode = { name: string; attrs: Record<string, string>; children: (XmlNode | string)[] };

// ---------------------------------------------------------------------------------------------
// A tiny XML reader for KaTeX's MathML output (well-formed, no comments / CDATA / doctype).
const ENTITY: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITY[e.toLowerCase()] ?? m;
  });

export function parseXml(xml: string): XmlNode | null {
  const root: XmlNode = { name: '#root', attrs: {}, children: [] };
  const stack: XmlNode[] = [root];
  const tagRe = /<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*"[^"]*")*)\s*(\/?)>/g;
  let index = 0;
  let match: RegExpExecArray | null;

  while ((match = tagRe.exec(xml))) {
    if (match.index > index) {
      const text = decode(xml.slice(index, match.index));
      if (text) stack[stack.length - 1].children.push(text);
    }
    index = tagRe.lastIndex;
    const [, closing, name, rawAttrs, selfClosing] = match;

    if (closing) {
      if (stack.length < 2 || stack[stack.length - 1].name !== name) return null;
      stack.pop();
      continue;
    }

    const attrs: Record<string, string> = {};
    rawAttrs.replace(/([\w:.-]+)\s*=\s*"([^"]*)"/g, (_m, key: string, value: string) => {
      attrs[key] = decode(value);
      return '';
    });
    const node: XmlNode = { name, attrs, children: [] };
    stack[stack.length - 1].children.push(node);
    if (!selfClosing) stack.push(node);
  }

  if (stack.length !== 1) return null;
  return root;
}

const elements = (node: XmlNode) => node.children.filter((c): c is XmlNode => typeof c !== 'string');
const local = (node: XmlNode) => node.name.replace(/^.*:/, '');
const INVISIBLE = /[⁡-⁤​]/g;
const rawText = (node: XmlNode | string): string =>
  typeof node === 'string' ? node : node.children.map(rawText).join('');
const leafText = (node: XmlNode | undefined) => (node ? rawText(node).replace(INVISIBLE, '').trim() : '');

// ---------------------------------------------------------------------------------------------
// OMML builders
const el = (name: string, attrs: Record<string, string> = {}, children: (XmlNode | string)[] = []): XmlNode => ({
  name: `m:${name}`,
  attrs,
  children,
});
const val = (name: string, value: string) => el(name, { 'm:val': value });
const wrap = (name: string, children: XmlNode[]) => el(name, {}, children);

function run(text: string, upright = false, normalText = false): XmlNode {
  const properties: XmlNode[] = [];
  if (normalText) properties.push(el('nor'));
  if (upright || normalText) properties.push(val('sty', 'p'));
  return el('r', {}, [
    ...(properties.length ? [el('rPr', {}, properties)] : []),
    el('t', { 'xml:space': 'preserve' }, [text]),
  ]);
}

const NARY = new Set([...'∑∏∐∫∬∭∮∯∰⋃⋂⋁⋀']);
const INTEGRALS = new Set([...'∫∬∭∮∯∰']);
const ACCENTS: Record<string, string> = {
  '→': '⃗', '⃗': '⃗', '⟶': '⃗', '^': '̂', 'ˆ': '̂', '˙': '̇', '¨': '̈',
  '~': '̃', '˜': '̃', 'ˇ': '̌', '´': '́', '`': '̀', '˘': '̆', '∘': '̊', '˚': '̊',
};
const BARS = new Set(['¯', '‾', '―', 'ˉ', '_']);
const OPEN_FENCES: Record<string, string> = {
  '(': ')', '[': ']', '{': '}', '|': '|', '‖': '‖', '∣': '∣', '∥': '∥', '⟨': '⟩', '⌊': '⌋', '⌈': '⌉',
};
const LIMIT_NAMES = new Set(['lim', 'max', 'min', 'sup', 'inf', 'limsup', 'liminf']);

const isNary = (node: XmlNode | undefined) => !!node && local(node) === 'mo' && NARY.has(leafText(node));
const isEmptyBase = (node: XmlNode | undefined) =>
  !!node && (local(node) === 'mi' || local(node) === 'mrow') && !leafText(node) && elements(node).length === 0;

function scripts(node: XmlNode): [XmlNode | undefined, XmlNode | undefined, XmlNode | undefined] {
  const kids = elements(node);
  switch (local(node)) {
    case 'msub':
    case 'munder':
      return [kids[0], kids[1], undefined];
    case 'msup':
    case 'mover':
      return [kids[0], undefined, kids[1]];
    default:
      return [kids[0], kids[1], kids[2]];
  }
}

const arg = (name: string, node: XmlNode | undefined) => wrap(name, node ? convertSiblings([node]) : []);

function nary(operator: XmlNode, lower: XmlNode | undefined, upper: XmlNode | undefined, body: XmlNode[]): XmlNode {
  const symbol = leafText(operator);
  const properties = [val('chr', symbol), val('limLoc', INTEGRALS.has(symbol) ? 'subSup' : 'undOvr')];
  if (!lower) properties.push(val('subHide', '1'));
  if (!upper) properties.push(val('supHide', '1'));
  return el('nary', {}, [el('naryPr', {}, properties), arg('sub', lower), arg('sup', upper), wrap('e', convertSiblings(body))]);
}

function convert(node: XmlNode): XmlNode[] {
  const name = local(node);
  const kids = elements(node);

  if (name === 'mi' || name === 'mn' || name === 'mo' || name === 'mtext' || name === 'ms') {
    if (kids.length) return convertSiblings(kids); // KaTeX nests elements inside <mo> for \overset
    const text = rawText(node).replace(INVISIBLE, '');
    if (!text) return [];
    const isText = name === 'mtext' || name === 'ms';
    const upright = isText || node.attrs.mathvariant === 'normal' || (name === 'mi' && [...text].length > 1);
    return [run(text, upright, isText)];
  }

  if (name === 'mspace') return [run(' ')];

  if (name === 'mfrac') {
    const children: XmlNode[] = [];
    if (/^0(\.0+)?(px|pt|em)?$/.test(node.attrs.linethickness || '')) children.push(el('fPr', {}, [val('type', 'noBar')]));
    children.push(arg('num', kids[0]), arg('den', kids[1]));
    return [el('f', {}, children)];
  }

  if (name === 'msqrt')
    return [el('rad', {}, [el('radPr', {}, [val('degHide', '1')]), el('deg'), wrap('e', convertSiblings(kids))])];

  if (name === 'mroot') return [el('rad', {}, [arg('deg', kids[1]), arg('e', kids[0])])];

  if (name === 'msub' || name === 'msup' || name === 'msubsup') {
    const [base, lower, upper] = scripts(node);
    if (isEmptyBase(base)) return [el('sPre', {}, [arg('sub', lower), arg('sup', upper), el('e')])];
    const tag = name === 'msub' ? 'sSub' : name === 'msup' ? 'sSup' : 'sSubSup';
    const children = [arg('e', base)];
    if (lower) children.push(arg('sub', lower));
    if (upper) children.push(arg('sup', upper));
    return [el(tag, {}, children)];
  }

  if (name === 'mover' || name === 'munder' || name === 'munderover') {
    const [base, lower, upper] = scripts(node);

    if (name === 'mover' && upper && local(upper) === 'mo' && base && local(base) !== 'mo') {
      const mark = leafText(upper);
      if (BARS.has(mark)) return [el('bar', {}, [el('barPr', {}, [val('pos', 'top')]), arg('e', base)])];
      if (ACCENTS[mark]) return [el('acc', {}, [el('accPr', {}, [val('chr', ACCENTS[mark])]), arg('e', base)])];
    }
    if (name === 'munder' && lower && local(lower) === 'mo' && BARS.has(leafText(lower)))
      return [el('bar', {}, [el('barPr', {}, [val('pos', 'bot')]), arg('e', base)])];

    let current: XmlNode[] = base ? convertSiblings([base]) : [];
    if (lower) current = [el('limLow', {}, [wrap('e', current), arg('lim', lower)])];
    if (upper) current = [el('limUpp', {}, [wrap('e', current), arg('lim', upper)])];
    return current;
  }

  if (name === 'mtable') {
    const rows = kids
      .filter((row) => local(row) === 'mtr' || local(row) === 'mlabeledtr')
      .map((row) =>
        wrap(
          'mr',
          elements(row)
            .filter((cell) => local(cell) === 'mtd')
            .map((cell) => wrap('e', convertSiblings(elements(cell)))),
        ),
      );
    return rows.length ? [el('m', {}, rows)] : [];
  }

  if (name === 'mphantom' || name === 'annotation' || name === 'annotation-xml') return [];
  if (name === 'semantics') return convertSiblings(kids.slice(0, 1));

  // math, mrow, mstyle, mpadded, menclose, merror …: their children in order
  return convertSiblings(kids);
}

const fenceChar = (node: XmlNode | undefined) => (node && local(node) === 'mo' ? leafText(node) : null);

/**
 * Converts siblings in order, joining patterns that are one Word object: a big operator with
 * its limits and the term after it (∑, ∫), "lim" with its limit below, isotopes ({}^{14}_{6}C),
 * and brackets around a matrix or a \left( … \right) group (stretchy delimiters).
 */
function convertSiblings(input: XmlNode[]): XmlNode[] {
  const nodes = input.filter(Boolean);
  const out: XmlNode[] = [];

  for (let i = 0; i < nodes.length; ) {
    const node = nodes[i];
    const name = local(node);

    if (['msub', 'msup', 'msubsup', 'munder', 'mover', 'munderover'].includes(name)) {
      const [base, lower, upper] = scripts(node);

      if (isNary(base)) {
        const body = nodes.slice(i + 1, i + 2);
        out.push(nary(base!, lower, upper, body));
        i += 1 + body.length;
        continue;
      }

      if (lower && !upper && base && LIMIT_NAMES.has(leafText(base))) {
        const body = nodes.slice(i + 1, i + 2);
        const limit = el('limLow', {}, [wrap('e', [run(leafText(base), true)]), arg('lim', lower)]);
        out.push(el('func', {}, [wrap('fName', [limit]), wrap('e', convertSiblings(body))]));
        i += 1 + body.length;
        continue;
      }

      if (name !== 'munder' && name !== 'mover' && name !== 'munderover' && isEmptyBase(base) && i + 1 < nodes.length) {
        out.push(el('sPre', {}, [arg('sub', lower), arg('sup', upper), arg('e', nodes[i + 1])]));
        i += 2;
        continue;
      }
    }

    if (isNary(node)) {
      const body = nodes.slice(i + 1, i + 2);
      out.push(nary(node, undefined, undefined, body));
      i += 1 + body.length;
      continue;
    }

    const opening = fenceChar(node);
    if (
      opening &&
      OPEN_FENCES[opening] &&
      (node.attrs.fence === 'true' || node.attrs.minsize || (i + 2 < nodes.length && local(nodes[i + 1]) === 'mtable'))
    ) {
      const closing = OPEN_FENCES[opening];
      let depth = 0;
      let closeIndex = -1;

      for (let j = i + 1; j < nodes.length; j++) {
        const ch = fenceChar(nodes[j]);
        if (ch === opening && opening !== closing && nodes[j].attrs.fence === 'true') depth++;
        else if (ch === closing || (nodes[j].attrs.fence === 'true' && nodes[j].attrs.form === 'postfix')) {
          if (depth === 0) { closeIndex = j; break; }
          depth--;
        }
      }

      if (closeIndex >= 0 || node.attrs.fence === 'true') {
        const endChar = closeIndex >= 0 ? fenceChar(nodes[closeIndex]) || '' : '';
        const plainFence = (ch: string) => (ch === '∣' ? '|' : ch === '∥' ? '‖' : ch);
        const inner = closeIndex >= 0 ? nodes.slice(i + 1, closeIndex) : nodes.slice(i + 1);
        out.push(el('d', {}, [el('dPr', {}, [val('begChr', plainFence(opening)), val('endChr', plainFence(endChar))]), wrap('e', convertSiblings(inner))]));
        i = closeIndex >= 0 ? closeIndex + 1 : nodes.length;
        continue;
      }
    }

    out.push(...convert(node));
    i += 1;
  }

  return out;
}

const cache = new Map<string, XmlNode | null>();

/** The formula as a Word equation tree (<m:oMath>), or null when it can't be converted. */
export function latexToOmml(tex: string): XmlNode | null {
  const source = String(tex || '').trim();
  if (!source || source.length > 4000) return null;
  if (cache.has(source)) return cache.get(source)!;

  let result: XmlNode | null = null;
  try {
    const mathml = katex.renderToString(expandCe(source), {
      output: 'mathml',
      throwOnError: true,
      strict: 'ignore',
      trust: false,
      maxSize: 20,
      maxExpand: 500,
    });
    const root = parseXml(mathml);
    const math = root && findFirst(root, 'math');
    if (math) {
      const children = convertSiblings(elements(math));
      if (children.length) result = el('oMath', {}, children);
    }
  } catch {
    result = null;
  }

  if (cache.size > 2000) cache.clear();
  cache.set(source, result);
  return result;
}

function findFirst(node: XmlNode, name: string): XmlNode | null {
  for (const child of elements(node)) {
    if (local(child) === name) return child;
    const found = findFirst(child, name);
    if (found) return found;
  }
  return null;
}

const escapeXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Serialises an OMML tree (for tests and for exporters that write XML themselves). */
export function ommlToXml(node: XmlNode | string): string {
  if (typeof node === 'string') return escapeXml(node);
  const attrs = Object.entries(node.attrs).map(([k, v]) => ` ${k}="${escapeXml(v)}"`).join('');
  if (!node.children.length) return `<${node.name}${attrs}/>`;
  return `<${node.name}${attrs}>${node.children.map(ommlToXml).join('')}</${node.name}>`;
}
