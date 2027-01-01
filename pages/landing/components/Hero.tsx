import React from 'react';
import { ArrowRightIcon } from '@heroicons/react/24/solid';
import { Emblem, EmblemName, Tick } from '../emblems';
import { useFeatures } from '../features';
import { buttonPrimary, buttonSecondary, cardStatic } from '../ui';

interface HeroProps {
  scrollToSection: (id: string) => void;
}

const POINTS = ['No test software to buy', 'Works on phones and computers', 'Your teachers keep teaching'];

const SUBJECTS: { icon: EmblemName; name: string; topics: string }[] = [
  { icon: 'physics', name: 'Physics', topics: 'JEE, NEET & Foundation' },
  { icon: 'chemistry', name: 'Chemistry', topics: 'JEE, NEET & Foundation' },
  { icon: 'biology', name: 'Biology', topics: 'NEET & Foundation' },
  { icon: 'mathematics', name: 'Mathematics', topics: 'JEE & Foundation' },
];

/** Sample question-palette states, as in the real test screen. */
const PALETTE = ['a', 'a', 'f', 'a', 'a', 'n', 'a', 'c', 'v', 'v', 'v', 'v'];
const PALETTE_CLS: Record<string, string> = {
  a: 'bg-emerald-500 text-gray-950',
  f: 'bg-violet-500 text-[#fff]',
  n: 'bg-rose-500/80 text-[#fff]',
  c: 'bg-white/[0.06] text-white ring-2 ring-inset ring-emerald-400 light:bg-paper',
  v: 'bg-white/[0.06] text-gray-400 ring-1 ring-inset ring-white/10 light:bg-gray-900 light:ring-gray-700',
};
const WEAK = [{ name: 'Laws of motion', pct: 82 }, { name: 'Chemical bonding', pct: 64 }, { name: 'Ray optics', pct: 41 }];

/** The two things an institute gets, drawn with sample data: the exam students take and the report that follows. */
const ProductPreview: React.FC = () => {
  const { marking } = useFeatures();
  return (
  <div className="relative mx-auto w-full max-w-lg lg:max-w-none" role="img" aria-label="Sample of the Atlas test screen with a question palette, and a class report showing accuracy by topic">
    <div aria-hidden="true">
      <div className="absolute -inset-10 rounded-full bg-emerald-500/10 blur-3xl light:bg-emerald-300/25" />
      <div className={`${cardStatic} relative overflow-hidden`}>
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] bg-gradient-to-r from-emerald-400/[0.14] to-emerald-400/[0.03] px-5 py-3 light:border-brand-line/50 light:from-brand-pale light:to-paper">
          <span className="truncate text-sm font-bold text-white">{marking ? 'NEET Mock Test' : 'Foundation Weekly Test'}</span>
          <span className="rounded-lg bg-black/30 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-300 ring-1 ring-inset ring-white/10 light:bg-paper light:text-brand-deep light:ring-brand-line">42:18</span>
        </div>
        <div className="grid gap-5 p-5 sm:grid-cols-[1fr_8.5rem]">
          <div>
            <p className="text-xs font-semibold text-emerald-300 light:text-brand-deep">Question 8 · Physics</p>
            <p className="mt-2 text-[15px] font-semibold leading-snug text-white">Two 6 Ω resistors are connected in parallel. What is their combined resistance?</p>
            <div className="mt-4 space-y-2">
              {['12 Ω', '6 Ω', '3 Ω', '2 Ω'].map((option, i) => (
                <div key={option} className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm ring-1 ring-inset ${i === 2 ? 'bg-emerald-400/[0.12] font-semibold text-white ring-emerald-400/60 light:bg-brand-pale' : 'bg-black/20 text-gray-300 ring-white/[0.08] light:bg-paper light:ring-gray-700'}`}>
                  <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${i === 2 ? 'bg-emerald-500 text-gray-950' : 'bg-white/[0.07] text-gray-300 light:bg-gray-800'}`}>{'ABCD'[i]}</span>
                  {option}
                </div>
              ))}
            </div>
          </div>
          <div className="hidden sm:block">
            <p className="mb-2.5 text-xs font-semibold text-gray-400">Questions</p>
            <div className="grid grid-cols-4 gap-1.5">
              {PALETTE.map((state, i) => (
                <span key={i} className={`flex h-7 items-center justify-center rounded-md text-[11px] font-bold ${PALETTE_CLS[state]}`}>{i + 1}</span>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className={`${cardStatic} relative -mt-3 ml-auto w-[88%] p-5 sm:w-[72%] lg:-mr-3`}>
        <div className="mb-3.5 flex items-center justify-between">
          <span className="text-sm font-bold text-white">{marking ? 'Student report' : 'Class report'}</span>
          <span className="text-xs text-gray-400">Accuracy by topic</span>
        </div>
        {marking && (
          <div className="mb-4 flex gap-8 border-b border-white/[0.07] pb-4 light:border-gray-700">
            {[['Score', '512', ' / 720'], ['Rank', '4', ' of 86']].map(([k, v, of]) => (
              <div key={k}><p className="text-xs text-gray-400">{k}</p><p className="text-xl font-bold tabular-nums text-white">{v}<span className="text-sm font-semibold text-gray-400">{of}</span></p></div>
            ))}
          </div>
        )}
        <div className="space-y-3">
          {WEAK.map(({ name, pct }) => (
            <div key={name}>
              <div className="mb-1 flex justify-between text-xs"><span className="text-gray-300">{name}</span><span className={`font-bold tabular-nums ${pct < 50 ? 'text-amber-300' : 'text-emerald-300'}`}>{pct}%</span></div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.08] light:bg-gray-800"><div className={`h-full rounded-full ${pct < 50 ? 'bg-amber-400' : 'bg-emerald-400'}`} style={{ width: `${pct}%` }} /></div>
            </div>
          ))}
        </div>
      </div>
      <Emblem name="physics" className="!absolute -left-3 -top-11 z-10 h-14 w-14 -rotate-6 sm:-left-11 sm:-top-14 sm:h-20 sm:w-20" />
      <Emblem name="chemistry" className="!absolute right-7 top-[14.5rem] z-10 hidden h-[5.5rem] w-[5.5rem] rotate-6 sm:inline-flex" />
      <Emblem name="biology" className="!absolute bottom-16 left-[4%] z-10 hidden h-20 w-20 rotate-6 sm:inline-flex" />
    </div>
    <p className="relative mt-4 text-center text-xs text-gray-500">Shown with sample data</p>
  </div>
  );
};

const Hero: React.FC<HeroProps> = ({ scrollToSection }) => (
  <section className="relative overflow-hidden pb-20 pt-32 md:pb-28 md:pt-40 light:bg-paper">
    <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_60%_at_80%_20%,rgba(16,185,129,0.14),transparent_70%)] light:bg-[radial-gradient(45%_55%_at_82%_22%,rgba(167,243,208,0.45),transparent_72%),radial-gradient(40%_45%_at_8%_80%,rgba(209,250,229,0.6),transparent_72%)]" aria-hidden="true" />
    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-gradient-to-b from-transparent to-canvas-cool" aria-hidden="true" />
    <div className="container relative z-10 mx-auto grid items-center gap-14 px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
      <div className="text-center lg:text-left">
        <p className="mb-5 text-sm font-semibold text-emerald-300 animate-fade-in-up light:text-brand-deep">For schools and coaching institutes</p>
        <h1 className="text-balance text-4xl font-extrabold leading-[1.08] tracking-tight text-white animate-fade-in-up sm:text-5xl xl:text-6xl" style={{ animationDelay: '0.1s' }}>
          JEE, NEET &amp; Foundation tests for your school, <span className="bg-gradient-to-r from-atlas-primary to-emerald-400 bg-clip-text text-transparent light:from-brand-deep light:to-atlas-primary">run by Atlas.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-gray-400 animate-fade-in-up lg:mx-0" style={{ animationDelay: '0.2s' }}>
          We prepare the papers, run the online exams and show you where every student stands.
        </p>
        <div className="mx-auto mt-9 flex max-w-sm flex-col gap-3 animate-fade-in-up sm:max-w-none sm:flex-row sm:justify-center lg:justify-start" style={{ animationDelay: '0.3s' }}>
          <button type="button" onClick={() => scrollToSection('contact')} className={`group ${buttonPrimary} px-8 py-4 text-base`}>
            Book a Demo
            <ArrowRightIcon className="h-5 w-5 transition-transform duration-300 ease-premium group-hover:translate-x-1" />
          </button>
          <button type="button" onClick={() => scrollToSection('sample')} className={`${buttonSecondary} px-8 py-4 text-base`}>Try a Sample Test</button>
        </div>
        <ul className="mt-8 flex flex-col items-center gap-x-6 gap-y-2.5 text-sm text-gray-300 animate-fade-in-up sm:flex-row sm:flex-wrap sm:justify-center lg:justify-start" style={{ animationDelay: '0.4s' }}>
          {POINTS.map(point => (
            <li key={point} className="flex items-center gap-2"><Tick className="" />{point}</li>
          ))}
        </ul>
      </div>
      <div className="min-w-0 animate-fade-in-up" style={{ animationDelay: '0.3s' }}><ProductPreview /></div>
    </div>
    <div className="container relative z-10 mx-auto mt-16 px-6 md:mt-24">
      <p className="text-center text-sm font-semibold text-gray-400">Tests in every JEE and NEET subject</p>
      <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-7 rounded-3xl border border-emerald-300/10 bg-gradient-to-b from-emerald-400/[0.09] to-transparent px-5 py-7 sm:px-8 lg:grid-cols-4 light:border-brand-line/70 light:from-brand-pale light:to-paper">
        {SUBJECTS.map(({ icon, name, topics }) => (
          <li key={name} className="flex flex-col items-center gap-3 text-center sm:flex-row sm:justify-center sm:gap-4 sm:text-left">
            <Emblem name={icon} className="h-16 w-16" />
            <span><b className="block text-lg font-bold tracking-tight text-white">{name}</b><span className="text-sm text-gray-400">{topics}</span></span>
          </li>
        ))}
      </ul>
    </div>
  </section>
);

export default Hero;
