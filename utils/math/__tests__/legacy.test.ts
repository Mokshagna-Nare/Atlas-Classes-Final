import { describe, expect, it } from 'vitest';
import { toMathText } from '../legacy';
import { checkTex, findMathIssues } from '../katex';
import { parseMathText } from '../mathText';

const cases: [string, string][] = [
  // question-bank markers
  ['[FRAC]1[SEP]2[/FRAC]', '$\\frac{1}{2}$'],
  ['Area = πr[SUP]2[/SUP]', 'Area = $πr^{2}$'],
  ['x[SUP]2[/SUP] + y[SUP]2[/SUP]', '$x^{2}$ + $y^{2}$'],
  ['√(x+1)', '$\\sqrt{x+1}$'],
  ['√2 is irrational', '$\\sqrt{2}$ is irrational'],
  ['[SUP]3[/SUP]√(27)', '$\\sqrt[3]{27}$'],
  ['[FRAC]distance[SEP]time[/FRAC]', '$\\frac{\\mathrm{distance}}{\\mathrm{time}}$'],
  ['H[SUB]2[/SUB]SO[SUB]4[/SUB]', '$\\ce{H2SO4}$'],
  ['SO[SUB]4[/SUB][SUP]2-[/SUP] ion', '$\\ce{SO4^{2-}}$ ion'],
  ['V[SUB]1[/SUB] = 5', '$V_{1}$ = 5'],
  // generator caret notation
  ['x^{2} + 3x', '$x^{2}$ + 3x'],
  ['H_{2}O is water', '$\\ce{H2O}$ is water'],
  ['10^{-3} m', '$10^{-3}$ m'],
  ['CO_2 and Na^+', '$\\ce{CO2}$ and $\\ce{Na^{+}}$'],
  ['g = 9.8 m s^{-2}', 'g = 9.8 m $s^{-2}$'],
  // both older notations in one text
  ['Find x[SUP]2[/SUP] and H_{2}O', 'Find $x^{2}$ and $\\ce{H2O}$'],
  // protected: image placeholders, HTML, links
  ['See [[IMG_0]] and x^{2}', 'See [[IMG_0]] and $x^{2}$'],
  ['<img src="fig_1.png"> H_{2}O', '<img src="fig_1.png"> $\\ce{H2O}$'],
  ['Visit https://example.com/a_b?x=1_2 now', 'Visit https://example.com/a_b?x=1_2 now'],
  ['[[IMG_12]]', '[[IMG_12]]'],
  // untouched
  ['Plain text only.', 'Plain text only.'],
  ['Costs $5 and $10', 'Costs $5 and $10'],
  ['Already $\\frac{a}{b}$ fine', 'Already $\\frac{a}{b}$ fine'],
];

describe('toMathText', () => {
  it.each(cases)('%s', (input, expected) => {
    expect(toMathText(input)).toBe(expected);
  });

  it('every converted formula renders in KaTeX', () => {
    for (const [input] of cases) {
      const out = toMathText(input);
      expect(findMathIssues(out), `${input} -> ${out}`).toEqual([]);
    }
  });

  it('never throws and is idempotent', () => {
    const odd = ['[FRAC]a', '[SUP]', '√(', '√', '[FRAC][SEP][/FRAC]', 'x^', 'H_', '^{2}', '[SUB]2[/SUB]', null, undefined];
    for (const s of odd) {
      expect(() => toMathText(s as any)).not.toThrow();
      const once = toMathText(s as any);
      expect(toMathText(once)).toBe(once);
    }
    for (const [input] of cases) expect(toMathText(toMathText(input))).toBe(toMathText(input));
  });

  it('chemistry renders through mhchem', () => {
    expect(checkTex('\\ce{2H2 + O2 -> 2H2O}').ok).toBe(true);
    expect(parseMathText(toMathText('H_{2}O')).length).toBe(1);
  });
});
