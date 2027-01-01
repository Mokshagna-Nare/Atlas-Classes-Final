import { describe, expect, it } from 'vitest';
import { cleanSource, compareSources } from '../sources';

describe('cleanSource', () => {
  it('removes maths markers left by the Word importer', () => {
    expect(cleanSource('5[SUB]L[/SUB]inear Inequalities.pdf')).toBe('5 Linear Inequalities.pdf');
    expect(cleanSource('8[SUB]S[/SUB]equences and series.pdf')).toBe('8 Sequences and series.pdf');
    expect(cleanSource('12[SUP]th[/SUP] Board')).toBe('12th Board');
  });
  it('leaves ordinary names alone and handles empty ones', () => {
    expect(cleanSource('  NCERT   PDF, Page 1 ')).toBe('NCERT PDF, Page 1');
    for (const v of [null, undefined, '', '  ']) expect(cleanSource(v)).toBe('');
  });
});

describe('compareSources', () => {
  it('puts pages in counting order', () => {
    expect(['Page 10', 'Page 2', 'Page 1', 'NCERT'].sort(compareSources)).toEqual(['NCERT', 'Page 1', 'Page 2', 'Page 10']);
  });
});
