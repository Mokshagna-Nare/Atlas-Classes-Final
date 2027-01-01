import React, { useState } from 'react';
import { Reveal, SectionHeading, SECTION_SPACING } from '../motion';
import { useFeatures } from '../features';
import { cardStatic, focusRing } from '../ui';

interface ExamData {
  name: string;
  max: number;
  /** [marks, rank] from highest marks to lowest; ranks between points are interpolated. */
  points: [number, number][];
  colleges: { name: string; closingRank: number }[];
}

/**
 * Real marks-to-rank and closing-rank data, with its source and year. The section never shows to
 * visitors while this is null, even if the switch is on.
 */
export const PREDICTOR_DATA: { source: string; exams: ExamData[] } | null = null;

/** Made-up numbers, only so the admin preview can show the layout. */
const LAYOUT_SAMPLE: ExamData[] = [
  { name: 'NEET', max: 720, points: [[720, 1], [600, 20000], [450, 150000], [300, 400000], [0, 2000000]], colleges: [{ name: 'Example college A', closingRank: 15000 }, { name: 'Example college B', closingRank: 60000 }, { name: 'Example college C', closingRank: 250000 }] },
  { name: 'JEE Main', max: 300, points: [[300, 1], [220, 8000], [150, 50000], [80, 250000], [0, 1200000]], colleges: [{ name: 'Example college D', closingRank: 6000 }, { name: 'Example college E', closingRank: 40000 }, { name: 'Example college F', closingRank: 180000 }] },
];

const rankFor = (points: [number, number][], marks: number) => {
  const i = Math.max(1, points.findIndex(([m]) => m <= marks));
  const [m1, r1] = points[i - 1];
  const [m2, r2] = points[i];
  return r1 + ((m1 - marks) / (m1 - m2)) * (r2 - r1);
};
const nice = (n: number) => {
  const step = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, n))) - 1);
  return Math.max(1, Math.round(n / step) * step).toLocaleString('en-IN');
};

const Predictor: React.FC = () => {
  const { preview } = useFeatures();
  const exams = PREDICTOR_DATA?.exams ?? (preview ? LAYOUT_SAMPLE : null);
  const [exam, setExam] = useState(0);
  const [marks, setMarks] = useState(() => Math.round((exams?.[0].max ?? 0) * 0.75));
  if (!exams) return null;

  const { max, points, colleges } = exams[exam];
  const rank = rankFor(points, marks);

  return (
    <section className={`${SECTION_SPACING} relative bg-canvas-cool`}>
      <div className="container mx-auto px-6">
        <SectionHeading eyebrow="Rank and college predictor" title="See where your marks could take you" subtitle="Enter your marks to see an estimated rank range and colleges to aim for." className="!mb-10" />
        <Reveal className="mx-auto max-w-4xl">
          <div className={`${cardStatic} grid overflow-hidden md:grid-cols-2`}>
            <div className="p-6 sm:p-8">
              <fieldset>
                <legend className="text-sm font-semibold text-gray-300">Exam</legend>
                <div className="mt-2 grid grid-cols-2 gap-2 rounded-xl bg-black/25 p-1.5 ring-1 ring-inset ring-white/10 light:bg-gray-900 light:ring-gray-700">
                  {exams.map(({ name, max: top }, i) => (
                    <label key={name} className={`flex min-h-[44px] cursor-pointer items-center justify-center rounded-lg text-sm font-semibold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emerald-400/80 ${exam === i ? 'bg-emerald-400/[0.16] text-white ring-1 ring-inset ring-emerald-400/50 light:bg-paper light:text-brand-deep light:ring-brand-line' : 'text-gray-400 hover:text-white'}`}>
                      <input type="radio" name="predictor-exam" className="sr-only" checked={exam === i} onChange={() => { setExam(i); setMarks(Math.round(top * 0.75)); }} />
                      {name}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="mt-8 flex items-end justify-between">
                <label htmlFor="predictor-marks" className="text-sm font-semibold text-gray-300">Your marks</label>
                <span className="text-3xl font-bold tabular-nums text-white">{marks}<span className="text-base font-semibold text-gray-400"> / {max}</span></span>
              </div>
              <input id="predictor-marks" type="range" min={0} max={max} value={marks} onChange={e => setMarks(Number(e.target.value))} className={`mt-4 h-11 w-full cursor-pointer accent-emerald-500 ${focusRing}`} />
            </div>
            <div className="border-t border-white/[0.07] bg-emerald-400/[0.06] p-6 sm:p-8 md:border-l md:border-t-0 light:border-brand-line/60 light:bg-brand-pale/60" aria-live="polite">
              <p className="text-sm font-semibold text-gray-300">Estimated rank</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-300 sm:text-3xl light:text-brand-deep">{nice(rank * 0.9)} – {nice(rank * 1.1)}</p>
              <p className="mt-7 text-sm font-semibold text-gray-300">Colleges to aim for</p>
              <ul className="mt-2 divide-y divide-white/[0.07] light:divide-brand-line/60">
                {colleges.map(({ name, closingRank }) => {
                  const chance = rank * 1.1 <= closingRank ? 'Likely' : rank * 0.9 <= closingRank ? 'Possible' : 'Needs more marks';
                  return <li key={name} className="flex items-center justify-between gap-3 py-2.5 text-[15px] text-white"><span>{name}</span><span className={`shrink-0 text-sm font-semibold ${chance === 'Needs more marks' ? 'text-gray-400' : 'text-emerald-300 light:text-brand-deep'}`}>{chance}</span></li>;
                })}
              </ul>
            </div>
          </div>
          <p className="mt-4 text-center text-sm text-gray-400">
            {PREDICTOR_DATA ? `An estimate based on ${PREDICTOR_DATA.source}. Actual ranks and cut-offs change every year.` : 'Made-up numbers to show the layout. Real exam data is needed before this goes live.'}
          </p>
        </Reveal>
      </div>
    </section>
  );
};

export default Predictor;
