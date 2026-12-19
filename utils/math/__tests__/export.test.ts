import { describe, expect, it } from 'vitest';
import { ceToLatex, expandCe } from '../chem';
import { contentPieces } from '../exportContent';
import { latexToOmml, ommlToXml } from '../omml';

const xml = (tex: string) => {
  const node = latexToOmml(tex);
  return node ? ommlToXml(node) : null;
};

describe('chemistry for Word', () => {
  it('turns mhchem into plain LaTeX', () => {
    expect(ceToLatex('2H2 + O2 -> 2H2O')).toBe('2\\text{H}_{2} + \\text{O}_{2} \\rightarrow 2\\text{H}_{2}\\text{O}');
    expect(ceToLatex('SO4^2-')).toBe('\\text{SO}_{4}^{2-}');
    expect(ceToLatex('CuSO4.5H2O')).toBe('\\text{CuSO}_{4}\\cdot 5\\text{H}_{2}\\text{O}');
    expect(ceToLatex('CaCO3 ->[\\Delta] CaO + CO2 ^')).toContain('\\xrightarrow{\\Delta}');
    expect(expandCe('x = \\ce{H2O}')).toBe('x = {\\text{H}_{2}\\text{O}}');
  });
});

describe('Word equations (OMML)', () => {
  it('builds native structures', () => {
    expect(xml('\\frac{a}{b}')).toContain('<m:f>');
    expect(xml('\\sqrt[3]{8}')).toContain('<m:rad>');
    expect(xml('\\int_0^1 x\\,dx')).toContain('<m:nary>');
    expect(xml('\\sum_{i=1}^{n} i')).toContain('m:val="∑"');
    expect(xml('\\vec{F}')).toContain('<m:acc>');
    expect(xml('\\overline{AB}')).toContain('<m:bar>');
    expect(xml('\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}')).toMatch(/<m:d>.*<m:m>/);
    expect(xml('\\lim_{x\\to 0} x')).toContain('<m:func>');
    expect(xml('{}^{14}_{6}\\text{C}')).toContain('<m:sPre>');
    expect(xml('\\ce{H2SO4}')).toContain('<m:nor/>');
    expect(xml('\\left|x\\right|')).toContain('m:val="|"');
    expect(xml('\\binom{n}{r}')).toContain('noBar');
  });

  it('refuses what it cannot convert', () => {
    expect(latexToOmml('\\notacommand{x}')).toBeNull();
    expect(latexToOmml('\\frac{a}{')).toBeNull();
    expect(latexToOmml('')).toBeNull();
  });

  it('escapes text', () => {
    expect(xml('a<b')).toContain('&lt;');
  });
});

describe('export pieces', () => {
  it('splits text, formulas and images in any notation', () => {
    expect(contentPieces('Find $x^2$ [[IMG_0]] end', ['img.png'])).toEqual([
      { kind: 'text', text: 'Find ' },
      { kind: 'math', tex: 'x^2', display: false },
      { kind: 'text', text: ' ' },
      { kind: 'image', src: 'img.png' },
      { kind: 'text', text: ' end' },
    ]);
    expect(contentPieces('[FRAC]1[SEP]2[/FRAC]').some((p) => p.kind === 'math')).toBe(true);
    expect(contentPieces('Plain', ['a.png']).at(-1)).toEqual({ kind: 'image', src: 'a.png' });
    expect(contentPieces('', [])).toEqual([]);
  });
});
