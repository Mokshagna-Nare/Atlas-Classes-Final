/**
 * Marks-to-rank and closing-rank data for the landing page predictor. Every number is a published
 * 2026 figure; nothing is made up. Update it once a year, after counselling ends.
 *
 * NEET ranks: NTA press release, 16 July 2026 (700+: 19, above 690: 138, 650+: 1,492, 600+: 10,160,
 *   500+: 90,780). The points in between are rank-and-score pairs from MCC's allotment lists
 *   (neetugguidance.in). NTA published no counts below 500, so no rank is shown there.
 * NEET colleges: MCC All India Quota, open seats, Round 3 2026 (keyexamdates.in, from MCC's lists).
 * JEE Main ranks: NTA press release, 20 April 2026. 15,38,468 candidates appeared, and the open list
 *   down to the 93.4123549 percentile has 96,873 candidates: 14,705 to 15,385 ranks per percentile.
 * JEE Main colleges: josaa.admissions.nic.in, Round 5 (final) 2026, open seats, gender-neutral.
 */
export type Branch = 'cse' | 'ece' | 'mech' | 'civil';
export const BRANCHES: { value: Branch; label: string; short: string }[] = [
  { value: 'cse', label: 'Computer', short: 'CSE' }, { value: 'ece', label: 'Electronics', short: 'ECE' }, { value: 'mech', label: 'Mechanical', short: 'Mech' }, { value: 'civil', label: 'Civil', short: 'Civil' },
];

interface College { name: string; note: string; closing: number | Partial<Record<Branch, number>> }
export interface Exam {
  name: string;
  unit: 'marks' | 'percentile';
  min: number; max: number; step: number; start: number;
  /** How far the real rank can sit from the estimate, as a fraction. */
  spread: number;
  rank: (value: number) => number | null;
  colleges: College[];
}

const NEET_POINTS: [number, number][] = [
  [715, 1], [700, 20], [690, 138], [650, 1492], [636, 2716], [626, 4074], [600, 10160], [572, 22342], [564, 27080], [562, 28339], [500, 90780],
];
/** Ranks grow by a steady percentage per mark between two known points, so interpolate the logarithm. */
const neetRank = (marks: number) => {
  if (marks >= 715) return 1;
  const i = NEET_POINTS.findIndex(([m]) => m <= marks);
  if (i < 0) return null;
  const [m1, r1] = NEET_POINTS[i - 1];
  const [m2, r2] = NEET_POINTS[i];
  return r1 * (r2 / r1) ** ((m1 - marks) / (m1 - m2));
};

export const EXAMS: Exam[] = [
  {
    name: 'NEET', unit: 'marks', min: 450, max: 720, step: 1, start: 625, spread: 0.1, rank: neetRank,
    colleges: [
      { name: 'AIIMS, New Delhi', note: 'All India seats', closing: 52 },
      { name: 'JIPMER, Puducherry', note: 'All India seats', closing: 407 },
      { name: 'AIIMS, Bibinagar', note: 'All India seats', closing: 1900 },
      { name: 'Bangalore Medical College', note: 'All India seats', closing: 2716 },
      { name: 'Osmania Medical College, Hyderabad', note: 'All India seats', closing: 6986 },
      { name: 'Mysore Medical College', note: 'All India seats', closing: 9805 },
      { name: 'Any government medical college', note: 'All India seats', closing: 27080 },
    ],
  },
  {
    name: 'JEE Main', unit: 'percentile', min: 90, max: 100, step: 0.01, start: 99, spread: 0.05, rank: p => Math.max(1, (100 - p) * 15045),
    colleges: [
      { name: 'NIT Tiruchirappalli', note: 'Other state seats', closing: { cse: 1373, ece: 3285, mech: 8754, civil: 20111 } },
      { name: 'NIT Warangal', note: 'Other state seats', closing: { cse: 2581, ece: 4623, mech: 14049, civil: 26626 } },
      { name: 'NIT Surathkal', note: 'Karnataka seats', closing: { cse: 3331, ece: 5652, mech: 14997, civil: 33461 } },
      { name: 'NIT Calicut', note: 'Other state seats', closing: { cse: 5769, ece: 8179, mech: 18652, civil: 34315 } },
      { name: 'NIT Goa', note: 'Other state seats', closing: { cse: 16638, ece: 20060, mech: 31138, civil: 46260 } },
      { name: 'IIIT Raichur', note: 'All India seats', closing: { cse: 43701 } },
      { name: 'IIIT Dharwad', note: 'All India seats', closing: { cse: 45308, ece: 48882 } },
    ],
  },
];

export type Chance = 'Likely' | 'Possible' | 'Aim higher';
export interface Prediction {
  /** Best and worst likely rank, or null when no official data covers the value. */
  range: [number, number] | null;
  /** The easiest college that is still out of reach. */
  next?: { name: string; needs: number };
  colleges: { name: string; note: string; closing: number; needs: number; chance: Chance }[];
}

/** The lowest marks (or percentile) whose estimated rank is within the closing rank. */
const valueFor = (exam: Exam, closing: number) => {
  let low = 0;
  let high = Math.round((exam.max - exam.min) / exam.step);
  while (low < high) {
    const mid = (low + high) >> 1;
    const rank = exam.rank(exam.min + mid * exam.step);
    if (rank !== null && rank <= closing) high = mid; else low = mid + 1;
  }
  return Number((exam.min + low * exam.step).toFixed(2));
};

export const predict = (exam: Exam, value: number, branch: Branch): Prediction => {
  const rank = exam.rank(value);
  const range: [number, number] | null = rank === null ? null : [rank * (1 - exam.spread), rank * (1 + exam.spread)];
  const colleges = exam.colleges.flatMap(({ name, note, closing }) => {
    const last = typeof closing === 'number' ? closing : closing[branch];
    if (!last) return [];
    const chance: Chance = !range || range[0] > last ? 'Aim higher' : range[1] <= last ? 'Likely' : 'Possible';
    return [{ name, note, closing: last, needs: valueFor(exam, last), chance }];
  });
  return { range, colleges, next: colleges.filter(c => c.needs > value).sort((a, b) => a.needs - b.needs)[0] };
};

const round = (n: number) => {
  const step = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - 1);
  return Math.max(1, Math.round(n / step) * step).toLocaleString('en-IN');
};
export const rangeText = ([best, worst]: [number, number]) => (worst <= 30 ? 'Top 30' : `${round(best)} – ${round(worst)}`);
