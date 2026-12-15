import { describe, expect, it } from 'vitest';
import { hasLatexMath, mathTextToPlain, parseMathText, serializeMathText } from '../mathText';

describe('parseMathText', () => {
  it('finds inline and display formulas', () => {
    expect(parseMathText('Speed $\\frac{d}{t}$ and $$x^2$$.')).toEqual([
      { kind: 'text', value: 'Speed ' },
      { kind: 'math', tex: '\\frac{d}{t}', display: false },
      { kind: 'text', value: ' and ' },
      { kind: 'math', tex: 'x^2', display: true },
      { kind: 'text', value: '.' },
    ]);
  });
  it('never treats prices as maths', () => {
    for (const s of ['It costs $5 and $10.', 'Pay $ 20 now', 'Only $5', '$', '$$', 'a $ b $ c']) {
      expect(hasLatexMath(s), s).toBe(false);
      expect(mathTextToPlain(s)).toBe(s);
    }
  });
  it('handles escaped dollars and braces inside formulas', () => {
    expect(parseMathText('costs \\$5')).toEqual([{ kind: 'text', value: 'costs $5' }]);
    expect(parseMathText('$a\\$b$')).toEqual([{ kind: 'math', tex: 'a\\$b', display: false }]);
  });
  it('keeps unclosed formulas as text', () => {
    expect(parseMathText('x is $\\frac{1}{2')).toEqual([{ kind: 'text', value: 'x is $\\frac{1}{2' }]);
  });
  it('round-trips', () => {
    for (const s of ['plain', 'A $x^2$ b', 'costs \\$5 and $\\ce{H2O}$', '$$\\int_0^1 x\\,dx$$', '']) {
      expect(serializeMathText(parseMathText(s))).toBe(s);
    }
  });
  it('never throws on odd input', () => {
    for (const s of [null, undefined, '\\', '$\\', '$$$', '$$ $$', '\\$\\$']) {
      expect(() => parseMathText(s as any)).not.toThrow();
    }
  });
});
