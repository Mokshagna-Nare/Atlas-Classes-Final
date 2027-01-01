import { describe, expect, it } from 'vitest';
import { EXAMS, predict, rangeText } from '../predictor';

const [neet, jee] = EXAMS;
const chances = (exam: typeof neet, value: number, branch: 'cse' | 'mech' = 'cse') =>
  Object.fromEntries(predict(exam, value, branch).colleges.map(c => [c.name, c.chance]));

describe('rank predictor', () => {
  it('matches the counts NTA published for NEET 2026', () => {
    ([[690, 138], [650, 1492], [600, 10160], [500, 90780]] as const).forEach(([marks, rank]) => expect(neet.rank(marks)).toBeCloseTo(rank, 0));
  });
  it('agrees with a published score that is not one of its points (rank 3,252 at 632 marks)', () => {
    const [best, worst] = predict(neet, 632, 'cse').range!;
    expect(best).toBeLessThan(3252);
    expect(worst).toBeGreaterThan(3252);
  });
  it('covers both official JEE Main figures', () => {
    const [best, worst] = predict(jee, 93.4123549, 'cse').range!;
    expect(best).toBeLessThan(96873);
    expect(worst).toBeGreaterThan(((100 - 93.4123549) / 100) * 1538468);
  });
  it('never gives a worse rank for a higher score', () => {
    EXAMS.forEach(exam => {
      let last = Infinity;
      for (let v = exam.min; v <= exam.max; v += exam.step) {
        const rank = exam.rank(v);
        if (rank === null) continue;
        expect(rank).toBeLessThanOrEqual(last);
        last = rank;
      }
    });
  });
  it('gives no rank where NTA published nothing', () => {
    expect(predict(neet, 499, 'cse').range).toBeNull();
    expect(new Set(Object.values(chances(neet, 499)))).toEqual(new Set(['Aim higher']));
  });
  it('judges colleges against their closing ranks', () => {
    expect(chances(neet, 640)).toMatchObject({ 'AIIMS, New Delhi': 'Aim higher', 'Bangalore Medical College': 'Likely', 'Mysore Medical College': 'Likely' });
    expect(chances(neet, 636)['Bangalore Medical College']).toBe('Possible');
    expect(chances(jee, 99)).toMatchObject({ 'NIT Surathkal': 'Aim higher', 'NIT Goa': 'Likely' });
  });
  it('shows the score that reaches each college, and hides branches a college lacks', () => {
    EXAMS.forEach(exam => predict(exam, exam.start, 'cse').colleges.forEach(({ closing, needs }) => {
      expect(exam.rank(needs)!).toBeLessThanOrEqual(closing);
      expect(exam.rank(needs - exam.step)!).toBeGreaterThan(closing);
    }));
    expect(chances(jee, 99, 'mech')).not.toHaveProperty('IIIT Raichur');
  });
  it('picks the easiest college still out of reach as the next goal', () => {
    expect(predict(neet, 625, 'cse').next?.name).toBe('Bangalore Medical College');
    expect(predict(neet, 450, 'cse').next?.name).toBe('Any government medical college');
    expect(predict(neet, 720, 'cse').next).toBeUndefined();
  });
  it('writes ranges plainly', () => {
    expect(rangeText([1, 1])).toBe('Top 30');
    expect(rangeText([14297, 15802])).toBe('14,000 – 16,000');
  });
});
