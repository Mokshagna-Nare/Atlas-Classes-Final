import React, { useId, useState } from 'react';
import { Aurora } from '../emblems';
import { Reveal, SectionHeading, SECTION_SPACING } from '../motion';
import { cardStatic, focusRing } from '../ui';
import { Branch, BRANCHES, Chance, EXAMS, predict, rangeText } from '../predictor';
import PillSwitch from './PillSwitch';

const CHANCE_STYLE: Record<Chance, string> = {
  Likely: 'bg-emerald-400/15 text-emerald-300 ring-emerald-400/30 light:bg-brand-pale light:text-brand-deep light:ring-brand-line',
  Possible: 'bg-amber-400/15 text-amber-300 ring-amber-400/30',
  'Aim higher': 'bg-white/[0.05] text-gray-400 ring-white/10 light:bg-gray-900 light:ring-gray-700',
};

const ARC = 'M24 150A126 126 0 0 1 276 150';
/** A half-circle dial that fills as the score goes up. The score itself sits in the middle. */
const Dial: React.FC<{ share: number; children: React.ReactNode }> = ({ share, children }) => {
  const id = useId();
  const angle = Math.PI * (1 - share);
  const x = 150 + 126 * Math.cos(angle);
  const y = 150 - 126 * Math.sin(angle);
  return (
    <div className="relative mx-auto w-full max-w-[20rem]">
      <svg viewBox="0 0 300 166" className="w-full overflow-visible" fill="none" aria-hidden="true">
        <defs><linearGradient id={id} x1="24" y1="0" x2="276" y2="0" gradientUnits="userSpaceOnUse"><stop stopColor="#047857" /><stop offset=".6" stopColor="#10b981" /><stop offset="1" stopColor="#6ee7b7" /></linearGradient></defs>
        <path d={ARC} className="stroke-white/[0.08] light:stroke-brand-pale" strokeWidth="16" strokeLinecap="round" />
        <path d={ARC} stroke={`url(#${id})`} strokeWidth="16" strokeLinecap="round" pathLength={1} strokeDasharray={`${Math.max(0.001, share)} 2`} />
        <circle cx={x} cy={y} r="17" fill="#34d399" opacity=".28" />
        <circle cx={x} cy={y} r="9" fill="#f0fdf8" stroke="#10b981" strokeWidth="4" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center">{children}</div>
    </div>
  );
};

const Predictor: React.FC = () => {
  const [name, setName] = useState(EXAMS[0].name);
  const [values, setValues] = useState<Record<string, number>>(() => Object.fromEntries(EXAMS.map(e => [e.name, e.start])));
  const [typed, setTyped] = useState<string | null>(null);
  const [branch, setBranch] = useState<Branch>('cse');

  const exam = EXAMS.find(e => e.name === name)!;
  const value = values[name];
  const percentile = exam.unit === 'percentile';
  const show = (v: number) => (percentile ? v.toFixed(2) : String(v));
  const { range, colleges, next } = predict(exam, value, branch);
  const setValue = (v: number) => setValues(all => ({ ...all, [name]: Number(Math.min(exam.max, Math.max(exam.min, v)).toFixed(2)) }));

  return (
    <section className={`${SECTION_SPACING} relative bg-canvas light:bg-paper`}>
      <Aurora side="right" />
      <div className="container relative mx-auto px-6">
        <SectionHeading eyebrow="Rank and college predictor" title="See where your marks could take you" subtitle="Move the slider to see your likely rank and the colleges within reach, based on the 2026 results." className="!mb-10" />
        <Reveal className="mx-auto max-w-5xl">
          <div className={`${cardStatic} grid overflow-hidden lg:grid-cols-[1fr_1.15fr]`}>
            <div className="flex flex-col p-5 sm:p-8">
              <PillSwitch label="Exam" options={EXAMS.map(e => ({ value: e.name, label: e.name }))} value={name} onChange={v => { setName(v); setTyped(null); }} />
              <div className="mt-9">
                <Dial share={(value - exam.min) / (exam.max - exam.min)}>
                <label htmlFor="predictor-value" className="font-semibold text-gray-300">Your {exam.unit}</label>
                <input
                  id="predictor-value" inputMode="decimal" autoComplete="off" value={typed ?? show(value)}
                  onFocus={e => e.target.select()}
                  onChange={e => {
                    const text = e.target.value.replace(percentile ? /[^\d.]/g : /\D/g, '').slice(0, percentile ? 6 : 3);
                    setTyped(text);
                    const n = Number(text);
                    if (text && n >= exam.min && n <= exam.max) setValue(n);
                  }}
                  onBlur={() => { if (typed && Number.isFinite(Number(typed))) setValue(Number(typed)); setTyped(null); }}
                  onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                  className="mt-1.5 w-36 rounded-2xl border border-emerald-400/30 bg-emerald-400/[0.08] px-2 py-2 text-center font-mono text-4xl font-medium tabular-nums text-white outline-none transition focus-visible:border-emerald-400 focus-visible:shadow-[0_0_0_4px_rgba(16,185,129,0.15)] light:border-brand-line light:bg-brand-pale light:text-brand-deep"
                />
                <span className="mt-1.5 text-sm text-gray-400">{percentile ? 'from your NTA scorecard' : `out of ${exam.max}`}</span>
                </Dial>
              </div>
              <input type="range" aria-label={`Your ${exam.unit}`} aria-valuetext={`${show(value)} ${exam.unit}`} min={exam.min} max={exam.max} step={exam.step} value={value} onChange={e => { setTyped(null); setValue(Number(e.target.value)); }} className={`mt-5 h-11 w-full cursor-pointer accent-emerald-500 ${focusRing}`} />
              <div className="flex justify-between text-sm tabular-nums text-gray-400" aria-hidden="true"><span>{exam.min} or less</span><span>{exam.max}</span></div>
              {percentile && (
                <div className="mt-7 lg:mb-6">
                  <p className="mb-2.5 font-semibold text-gray-300">Branch</p>
                  <PillSwitch<Branch> label="Branch" options={BRANCHES} value={branch} onChange={setBranch} />
                </div>
              )}
              <p className="mt-7 rounded-2xl bg-emerald-400/[0.08] px-5 py-4 text-gray-300 ring-1 ring-inset ring-emerald-400/20 lg:mt-auto light:bg-brand-pale light:ring-brand-line">
                {next
                  ? <><span className="block text-sm text-gray-400">Your next goal</span><b className="text-white">{next.name}</b>, at about {show(next.needs)} {exam.unit}</>
                  : <b className="text-white">Every college in this list is within reach.</b>}
              </p>
            </div>
            <div className="border-t border-white/[0.07] bg-emerald-400/[0.05] p-5 sm:p-8 lg:border-l lg:border-t-0 light:border-brand-line/60 light:bg-brand-pale/50">
              <div aria-live="polite">
                <p className="font-semibold text-gray-300">Estimated All India Rank</p>
                <p className="mt-1 text-3xl font-extrabold tabular-nums tracking-tight text-emerald-300 sm:text-4xl light:text-brand-deep">{!range ? 'Beyond 90,000' : value === exam.min ? `Beyond ${rangeText(range).split(' ')[0]}` : rangeText(range)}</p>
                {!range && <p className="mt-2 text-sm text-gray-400">NTA didn’t publish how many students scored below 500, so we don’t guess an exact rank here.</p>}
              </div>
              <ul className="mt-6 divide-y divide-white/[0.07] border-t border-white/[0.07] light:divide-brand-line/60 light:border-brand-line/60">
                {colleges.map(({ name: college, note, closing, needs, chance }) => (
                  <li key={college} className="flex items-center justify-between gap-3 py-3">
                    <span className="min-w-0">
                      <span className="block font-semibold leading-snug text-white">{college}</span>
                      <span className="block text-sm text-gray-400">Needs ~{show(needs)} {exam.unit}<span className="max-sm:hidden"> · </span><span className="max-sm:block">{note}</span></span>
                      <span className="sr-only">, closed at rank {closing.toLocaleString('en-IN')}</span>
                    </span>
                    <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset ${CHANCE_STYLE[chance]}`}>{chance}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <p className="mx-auto mt-5 max-w-3xl text-center text-sm leading-relaxed text-gray-400">
            {percentile
              ? 'Based on NTA’s JEE Main 2026 result and the final round of JoSAA 2026, for open (General) seats.'
              : 'Based on NTA’s NEET 2026 result and Round 3 of MCC counselling 2026, for open (General) All India Quota seats. State quota seats aren’t included.'}
            {' '}This is an estimate: ranks and cut-offs change every year.
          </p>
        </Reveal>
      </div>
    </section>
  );
};

export default Predictor;
