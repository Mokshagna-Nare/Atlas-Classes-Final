import React, { useEffect, useRef, useState } from 'react';
import { CheckCircleIcon, MinusCircleIcon, XCircleIcon } from '@heroicons/react/24/solid';
import { Aurora, Emblem } from '../emblems';
import { Reveal, SectionHeading, SECTION_SPACING } from '../motion';
import { useFeatures } from '../features';
import { buttonPrimary, buttonSecondary, cardStatic, focusRing } from '../ui';

/** A short taste of the test screen. It runs only in the page: nothing is saved or sent. */
const QUESTIONS = [
  { subject: 'Physics', q: 'A car covers 60 km in the first hour and 40 km in the second hour. What is its average speed?', options: ['40 km/h', '50 km/h', '60 km/h', '100 km/h'], answer: 1 },
  { subject: 'Chemistry', q: 'Which gas is released when zinc reacts with dilute hydrochloric acid?', options: ['Oxygen', 'Chlorine', 'Hydrogen', 'Carbon dioxide'], answer: 2 },
  { subject: 'Biology', q: 'In which part of a plant cell does photosynthesis take place?', options: ['Chloroplast', 'Nucleus', 'Mitochondrion', 'Vacuole'], answer: 0 },
  { subject: 'Mathematics', q: 'If a + b = 7 and ab = 12, what is the value of a² + b²?', options: ['49', '37', '24', '25'], answer: 3 },
  { subject: 'Physics', q: 'Which mirror is used as the rear-view mirror in vehicles?', options: ['Concave', 'Plane', 'Convex', 'Parabolic'], answer: 2 },
  { subject: 'Chemistry', q: 'What is the pH of pure water at 25 °C?', options: ['0', '1', '14', '7'], answer: 3 },
  { subject: 'Biology', q: 'Which part of the blood helps it to clot?', options: ['Red blood cells', 'Platelets', 'White blood cells', 'Haemoglobin'], answer: 1 },
  { subject: 'Mathematics', q: 'What is the sum of the interior angles of a hexagon?', options: ['540°', '720°', '900°', '1080°'], answer: 1 },
  { subject: 'Physics', q: 'A 60 W bulb is used for 5 hours. How much electrical energy does it use?', options: ['0.3 kWh', '3 kWh', '12 kWh', '300 kWh'], answer: 0 },
  { subject: 'Chemistry', q: 'How many moles are there in 36 g of water? (Molar mass = 18 g/mol)', options: ['0.5', '1', '2', '18'], answer: 2 },
];
const SECONDS = 10 * 60;
const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

const SampleTest: React.FC<{ onBookDemo: () => void }> = ({ onBookDemo }) => {
  const { marking } = useFeatures();
  const [stage, setStage] = useState<'intro' | 'test' | 'result'>('intro');
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(() => QUESTIONS.map(() => null));
  const [marked, setMarked] = useState<boolean[]>(() => QUESTIONS.map(() => false));
  const [visited, setVisited] = useState<boolean[]>(() => QUESTIONS.map(() => false));
  const [left, setLeft] = useState(SECONDS);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (stage !== 'test') return;
    const end = Date.now() + SECONDS * 1000;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.round((end - Date.now()) / 1000));
      setLeft(remaining);
      if (remaining === 0) setStage('result');
    }, 500);
    return () => window.clearInterval(timer);
  }, [stage]);

  // Keep keyboard and screen-reader users with the content as it changes.
  const moved = useRef(false);
  useEffect(() => {
    if (moved.current) headingRef.current?.focus({ preventScroll: true });
  }, [stage, current]);

  const open = (i: number) => {
    moved.current = true;
    setCurrent(i);
    setVisited(v => v.map((seen, n) => seen || n === i));
  };
  const start = () => {
    setAnswers(QUESTIONS.map(() => null));
    setMarked(QUESTIONS.map(() => false));
    setVisited(QUESTIONS.map((_, i) => i === 0));
    setLeft(SECONDS);
    setCurrent(0);
    moved.current = true;
    setStage('test');
  };
  const choose = (value: number | null) => setAnswers(a => a.map((old, i) => (i === current ? value : old)));

  const correct = QUESTIONS.filter((q, i) => answers[i] === q.answer).length;
  const skipped = answers.filter(a => a === null).length;
  const wrong = QUESTIONS.length - correct - skipped;
  const question = QUESTIONS[current];

  const tileState = (i: number) => (marked[i] ? 'marked for review' : answers[i] !== null ? 'answered' : visited[i] ? 'not answered' : 'not visited');
  const TILE: Record<string, string> = {
    'marked for review': 'bg-violet-500 text-[#fff]',
    answered: 'bg-emerald-500 text-gray-950',
    'not answered': 'bg-rose-500 text-[#fff]',
    'not visited': 'bg-white/[0.07] text-gray-300 ring-1 ring-inset ring-white/10 light:bg-gray-900 light:ring-gray-700',
  };

  return (
    <section className={`${SECTION_SPACING} relative bg-canvas-cool`}>
      <Aurora />
      <div className="container relative mx-auto px-6">
        <SectionHeading eyebrow="Sample test" title="Try the test yourself" subtitle="Ten questions, ten minutes. No login, and nothing is saved." className="!mb-10" />
        <Reveal className="mx-auto max-w-4xl">
          <div className={`${cardStatic} overflow-hidden`}>
            {stage === 'intro' && (
              <div className="flex flex-col items-center gap-7 px-6 py-12 text-center sm:px-10 sm:py-14">
                <div className="flex items-center gap-3 sm:gap-4">
                  {(['physics', 'chemistry', 'biology', 'mathematics'] as const).map(name => <Emblem key={name} name={name} className="h-14 w-14 sm:h-[4.5rem] sm:w-[4.5rem]" />)}
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-white">Atlas sample test</h3>
                  <p className="mx-auto mt-2 max-w-md leading-relaxed text-gray-400">You’ll see the timer, question palette and review options your students use. Full tests also run in full screen.</p>
                </div>
                <dl className="flex flex-wrap justify-center gap-x-10 gap-y-4">
                  {[['Questions', '10'], ['Time', '10 min'], ...(marking ? [['Marking', '+4 / −1']] : [['Subjects', '4']])].map(([k, v]) => (
                    <div key={k}><dd className="text-2xl font-bold text-emerald-300 light:text-brand-deep">{v}</dd><dt className="text-sm text-gray-400">{k}</dt></div>
                  ))}
                </dl>
                <button type="button" onClick={start} className={`${buttonPrimary} px-9 py-4 text-base`}>Start sample test</button>
              </div>
            )}

            {stage === 'test' && (
              <>
                <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] bg-gradient-to-r from-emerald-400/[0.14] to-emerald-400/[0.03] px-5 py-3.5 sm:px-7 light:border-brand-line/50 light:from-brand-pale light:to-paper">
                  <span className="text-sm font-bold text-white">Atlas sample test</span>
                  <span role="timer" aria-label="Time left" className={`rounded-lg bg-black/30 px-3 py-1.5 font-mono text-sm font-semibold ring-1 ring-inset ring-white/10 light:bg-paper light:ring-brand-line ${left <= 60 ? 'text-amber-300' : 'text-emerald-300 light:text-brand-deep'}`}>{clock(left)}</span>
                </div>
                <div className="grid md:grid-cols-[1fr_15rem]">
                  <div className="p-5 sm:p-7">
                    <p className="text-sm font-semibold text-emerald-300 light:text-brand-deep">Question {current + 1} of {QUESTIONS.length} · {question.subject}</p>
                    <h3 ref={headingRef} tabIndex={-1} id="sample-question" className="mt-2 text-lg font-semibold leading-snug text-white outline-none sm:text-xl md:min-h-[3.5rem]">{question.q}</h3>
                    <div role="radiogroup" aria-labelledby="sample-question" className="mt-5 space-y-2.5">
                      {question.options.map((option, i) => {
                        const on = answers[current] === i;
                        return (
                          <label key={option} className={`flex min-h-[52px] cursor-pointer items-center gap-3.5 rounded-xl px-4 py-2.5 ring-1 ring-inset transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emerald-400 ${on ? 'bg-emerald-400/[0.12] font-semibold text-white ring-emerald-400/70 light:bg-brand-pale' : 'bg-black/20 text-gray-300 ring-white/10 hover:ring-white/25 light:bg-paper light:ring-gray-700 light:hover:ring-brand-line'}`}>
                            <input type="radio" name={`sample-${current}`} className="sr-only" checked={on} onChange={() => choose(i)} />
                            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${on ? 'bg-emerald-500 text-gray-950' : 'bg-white/[0.08] text-gray-300 light:bg-gray-800'}`}>{'ABCD'[i]}</span>
                            {option}
                          </label>
                        );
                      })}
                    </div>
                    <div className="mt-6 flex flex-wrap gap-2.5">
                      <button type="button" onClick={() => open(current - 1)} disabled={current === 0} className={`${buttonSecondary} !rounded-xl px-4 py-2.5 text-sm`}>Previous</button>
                      <button type="button" aria-pressed={marked[current]} onClick={() => setMarked(m => m.map((v, i) => (i === current ? !v : v)))} className={`${buttonSecondary} !rounded-xl px-4 py-2.5 text-sm`}>{marked[current] ? 'Remove mark' : 'Mark for review'}</button>
                      <button type="button" onClick={() => choose(null)} disabled={answers[current] === null} className={`${buttonSecondary} !rounded-xl px-4 py-2.5 text-sm`}>Clear</button>
                      {current < QUESTIONS.length - 1 && <button type="button" onClick={() => open(current + 1)} className={`${buttonPrimary} !rounded-xl px-6 py-2.5 text-sm sm:ml-auto`}>Next</button>}
                    </div>
                  </div>
                  <aside className="border-t border-white/[0.07] bg-black/[0.15] p-5 sm:p-6 md:border-l md:border-t-0 light:border-gray-700 light:bg-canvas-cool">
                    <h4 className="text-sm font-bold text-white">Question palette</h4>
                    <div className="mt-3 grid grid-cols-5 gap-2">
                      {QUESTIONS.map((_, i) => (
                        <button key={i} type="button" onClick={() => open(i)} aria-label={`Question ${i + 1}, ${tileState(i)}`} aria-current={i === current ? 'true' : undefined} className={`flex h-10 items-center justify-center rounded-lg text-sm font-bold ${TILE[tileState(i)]} ${i === current ? 'outline outline-2 outline-offset-2 outline-white light:outline-gray-300' : ''} ${focusRing}`}>{i + 1}</button>
                      ))}
                    </div>
                    <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-2 text-xs text-gray-400 md:grid-cols-1">
                      {['answered', 'not answered', 'marked for review', 'not visited'].map(state => (
                        <li key={state} className="flex items-center gap-2"><span className={`h-3.5 w-3.5 shrink-0 rounded ${TILE[state]}`} /><span className="first-letter:uppercase">{state}</span></li>
                      ))}
                    </ul>
                    <button type="button" onClick={() => { moved.current = true; setStage('result'); }} className={`${buttonPrimary} mt-6 w-full !rounded-xl py-3 text-sm`}>Submit test</button>
                  </aside>
                </div>
              </>
            )}

            {stage === 'result' && (
              <div className="p-5 sm:p-8">
                <div className="flex flex-col items-center gap-6 border-b border-white/[0.07] pb-7 text-center sm:flex-row sm:justify-between sm:text-left light:border-gray-700">
                  <div>
                    <h3 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-white outline-none">You scored {marking ? `${(correct * 4 - wrong).toString().replace('-', '−')} out of ${QUESTIONS.length * 4}` : `${Math.round((correct / QUESTIONS.length) * 100)}%`}</h3>
                    <p className="mt-1 text-gray-400">Your students see their result like this, straight after submitting.</p>
                  </div>
                  <dl className="flex gap-7">
                    {([['Correct', correct, 'text-emerald-300'], ['Wrong', wrong, 'text-rose-300'], ['Skipped', skipped, 'text-gray-300']] as const).map(([k, v, c]) => (
                      <div key={k} className="text-center"><dd className={`text-2xl font-bold tabular-nums ${c}`}>{v}</dd><dt className="text-sm text-gray-400">{k}</dt></div>
                    ))}
                  </dl>
                </div>
                <ol className="divide-y divide-white/[0.07] light:divide-gray-700">
                  {QUESTIONS.map((q, i) => {
                    const mine = answers[i];
                    const right = mine === q.answer;
                    const Icon = mine === null ? MinusCircleIcon : right ? CheckCircleIcon : XCircleIcon;
                    return (
                      <li key={q.q} className="flex gap-3.5 py-4">
                        <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${mine === null ? 'text-gray-500' : right ? 'text-emerald-400' : 'text-rose-400'}`} aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-gray-200">{q.q}</p>
                          <p className="mt-1 text-sm text-gray-400">
                            {mine === null ? 'Skipped' : <>Your answer: <span className={right ? 'font-semibold text-emerald-300' : 'font-semibold text-rose-300'}>{q.options[mine]}</span></>}
                            {!right && <> · Correct answer: <span className="font-semibold text-emerald-300">{q.options[q.answer]}</span></>}
                          </p>
                        </div>
                        {marking && <span className={`shrink-0 font-bold tabular-nums ${mine === null ? 'text-gray-500' : right ? 'text-emerald-300' : 'text-rose-300'}`}>{mine === null ? '0' : right ? '+4' : '−1'}</span>}
                      </li>
                    );
                  })}
                </ol>
                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:justify-end">
                  <button type="button" onClick={start} className={`${buttonSecondary} px-6 py-3 text-sm`}>Try again</button>
                  <button type="button" onClick={onBookDemo} className={`${buttonPrimary} px-6 py-3 text-sm`}>Book a Demo</button>
                </div>
              </div>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
};

export default SampleTest;
