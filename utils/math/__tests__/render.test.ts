import { describe, expect, it } from 'vitest';
import { markersToHtml, stripMathMarkers } from '../../renderMath';
import { texToPlain } from '../plain';

describe('shared renderer with LaTeX', () => {
  it('typesets $…$ formulas with KaTeX in the HTML path (student test page)', () => {
    const html = markersToHtml('Find $\\frac{1}{2}$ of 10');
    expect(html).toContain('class="katex"');
    expect(html.startsWith('Find ')).toBe(true);
    expect(html.endsWith(' of 10')).toBe(true);
  });
  it('renders chemistry', () => {
    expect(markersToHtml('$\\ce{2H2 + O2 -> 2H2O}$')).toContain('katex');
  });
  it('marks a broken formula instead of failing', () => {
    expect(markersToHtml('Bad $\\frac{1$ here')).toContain('Bad');
    expect(markersToHtml('Bad $\\frac{1}{$ x')).toContain('math-error');
  });
  it('never runs scripts or links from a formula', () => {
    const html = markersToHtml('$\\href{javascript:alert(1)}{x}$ and $<script>alert(1)</script>$');
    expect(html).not.toMatch(/<script|javascript:/i);
  });
  it('plain text for labels', () => {
    expect(stripMathMarkers('Find $\\frac{1}{2}$ of $x^{2}$')).toBe('Find 1/2 of x²');
    expect(texToPlain('\\ce{H2SO4}')).toBe('H₂SO₄');
    expect(texToPlain('\\ce{SO4^2-}')).toBe('SO₄²⁻');
    expect(texToPlain('\\alpha + \\beta \\to \\gamma')).toBe('α + β → γ');
  });
});

describe('existing questions are unchanged', () => {
  // For text without $…$ formulas the renderer must give byte-identical output to the version
  // before LaTeX support (loaded from git).
  const samples = [
    'x[SUP]2[/SUP] + [FRAC]1[SEP]2[/FRAC]', '√(x+1) and [SUP]3[/SUP]√(27)', 'Plain question?', 'Costs $5 and $10',
    '<p>table</p> H[SUB]2[/SUB]O', '∑[SUB]i=1[/SUB][SUP]n[/SUP] i', '[FRAC]a[SEP][FRAC]b[SEP]c[/FRAC][/FRAC]', '',
  ];
  it('markersToHtml and stripMathMarkers match the previous version', async () => {
    const old = await import('./fixtures/renderMath.legacy');
    for (const s of samples) {
      expect(markersToHtml(s), s).toBe(old.markersToHtml(s));
      expect(stripMathMarkers(s), s).toBe(old.stripMathMarkers(s));
    }
  });
});
