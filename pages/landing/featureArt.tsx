import React from 'react';
import { Emblem } from './emblems';

/** Small product pictures for the feature cards. All names and numbers are sample data. */
const panel = 'rounded-xl bg-atlas-raised/95 ring-1 ring-inset ring-white/10 shadow-[0_18px_34px_-18px_rgba(0,0,0,0.9)] light:bg-paper light:ring-gray-700 light:shadow-[0_14px_28px_-16px_rgba(16,24,40,0.35)]';
const line = 'block h-1.5 rounded-full bg-white/[0.13] light:bg-gray-700';

const Avatar: React.FC<{ letter: string }> = ({ letter }) => (
  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-300 to-emerald-600 text-[11px] font-black text-gray-950 light:text-[#fff]">{letter}</span>
);

const Sheet: React.FC<{ className?: string; back?: boolean; children?: React.ReactNode }> = ({ className = '', back, children }) => (
  <div className={`absolute w-28 rounded-lg bg-gradient-to-b ${back ? 'from-emerald-300 to-emerald-700 light:from-emerald-500 light:to-emerald-700' : 'from-[#f6fffb] to-[#cfeee0]'} p-3 shadow-[0_18px_34px_-14px_rgba(0,0,0,0.75)] ring-1 ring-[#ffffff] light:ring-[#b9e6d2] light:shadow-[0_16px_28px_-14px_rgba(5,120,85,0.5)] ${className}`}>{children}</div>
);
const ink = 'block h-1 rounded-full bg-[#0f5f46]/25';

export const FEATURE_ART = {
  tests: () => (
    <div className={`${panel} absolute left-1/2 top-1/2 w-[20rem] max-w-[88%] -translate-x-1/2 -translate-y-1/2 p-4`}>
      <div className="mb-2.5 flex items-center justify-between text-xs"><b className="text-white">Weekly Test 6</b><span className="rounded-full bg-emerald-400/15 px-2 py-0.5 font-semibold text-emerald-300 light:bg-brand-pale light:text-brand-deep">Class 10 A</span></div>
      {([['physics', 'Physics', '82%'], ['chemistry', 'Chemistry', '64%'], ['mathematics', 'Maths', '74%']] as const).map(([icon, name, w]) => (
        <div key={name} className="mt-2 flex items-center gap-2.5"><Emblem name={icon} className="h-6 w-6" /><span className="w-16 text-xs text-gray-300">{name}</span><span className="h-1.5 flex-1 rounded-full bg-white/10 light:bg-gray-800"><span className="block h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-300 light:to-emerald-500" style={{ width: w }} /></span></div>
      ))}
    </div>
  ),
  insight: () => (
    <div className={`${panel} absolute left-1/2 top-1/2 w-[20rem] max-w-[88%] -translate-x-1/2 -translate-y-1/2 p-4`}>
      <div className="flex items-center justify-between text-xs"><b className="text-white">Class average</b><span className="font-bold text-emerald-300">+12%</span></div>
      <svg viewBox="0 0 240 78" className="mt-2 w-full overflow-visible" fill="none">
        <defs><linearGradient id="artArea" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#34d399" stopOpacity=".45" /><stop offset="1" stopColor="#34d399" stopOpacity="0" /></linearGradient></defs>
        <path d="M0 62C25 58 35 48 60 50s35 10 60-4 35-10 60-20 40-14 60-20v72H0z" fill="url(#artArea)" />
        <path d="M0 62C25 58 35 48 60 50s35 10 60-4 35-10 60-20 40-14 60-20" stroke="#34d399" strokeWidth="3" strokeLinecap="round" className="drop-shadow-[0_0_6px_rgba(52,211,153,0.9)] light:drop-shadow-none" />
        <circle cx="240" cy="6" r="5" fill="#ecfdf5" stroke="#10b981" strokeWidth="3" />
      </svg>
      <div className="mt-2 flex items-center justify-between rounded-lg bg-amber-400/10 px-2.5 py-1.5 text-xs"><span className="text-gray-300">Ray optics</span><b className="text-amber-300">Needs help</b></div>
    </div>
  ),
  trust: () => (
    <div className="absolute left-1/2 top-1/2 w-[20rem] max-w-[88%] -translate-x-1/2 -translate-y-1/2 space-y-2">
      {([['A', 'Ananya', 'Clean'], ['R', 'Rahul', 'Flagged'], ['S', 'Sana', 'Clean']] as const).map(([l, name, state]) => (
        <div key={name} className={`${panel} flex items-center gap-2.5 px-3 py-1.5`}><Avatar letter={l} /><span className="flex-1 text-xs font-semibold text-white">{name}</span><span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${state === 'Clean' ? 'bg-emerald-400/15 text-emerald-300 light:bg-brand-pale light:text-brand-deep' : 'bg-amber-400/15 text-amber-300'}`}>{state}</span></div>
      ))}
    </div>
  ),
  papers: () => (<>
    <Sheet back className="left-1/2 top-11 h-36 -translate-x-[88%] -rotate-12" />
    <Sheet back className="left-1/2 top-11 h-36 -translate-x-[12%] rotate-12" />
    <Sheet className="left-1/2 top-6 h-44 -translate-x-1/2"><b className="block text-center text-[10px] font-black text-[#0b5a41]">QUESTION PAPER</b><i className={`${ink} mt-2.5`} /><i className={`${ink} mt-1.5 w-4/5`} /><span className="my-2 block text-center font-question text-sm text-[#0b5a41]">E = mc²</span><i className={ink} /><i className={`${ink} mt-1.5 w-3/5`} /></Sheet>
  </>),
  students: () => (
    <div className="absolute left-1/2 top-1/2 w-[20rem] max-w-[88%] -translate-x-1/2 -translate-y-1/2 space-y-2">
      {([['A', 'Ananya R', '10 A · 01'], ['K', 'Kiran M', '10 A · 02'], ['S', 'Sana P', '10 B · 01']] as const).map(([l, name, roll]) => (
        <div key={name} className={`${panel} flex items-center gap-2.5 px-3 py-1.5`}><Avatar letter={l} /><span className="flex-1 text-xs font-semibold text-white">{name}</span><span className="text-[11px] tabular-nums text-gray-400">{roll}</span></div>
      ))}
    </div>
  ),
  plan: () => (
    <div className={`${panel} absolute left-1/2 top-1/2 w-[20rem] max-w-[88%] -translate-x-1/2 -translate-y-1/2 p-4`}>
      <b className="text-xs text-white">This week</b>
      <div className="mt-3 grid grid-cols-6 gap-1.5">
        {['M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i} className={`flex h-14 flex-col items-center justify-between rounded-lg py-2 text-[11px] font-bold ${i === 5 ? 'bg-gradient-to-b from-emerald-300 to-emerald-500 text-gray-950 light:from-emerald-500 light:text-[#fff]' : 'bg-white/[0.07] text-gray-300 light:bg-gray-900'}`}>{d}<i className={`h-1.5 w-1.5 rounded-full ${i === 5 ? 'bg-gray-950 light:bg-[#fff]' : i < 3 ? 'bg-emerald-400' : 'bg-white/20 light:bg-gray-600'}`} /></span>)}
      </div>
      <span className={`${line} mt-3 w-2/3`} />
    </div>
  ),
  logo: () => (<Sheet className="left-1/2 top-6 h-44 w-36 -translate-x-1/2"><span className="flex items-center gap-2 border-b border-[#0f5f46]/20 pb-2"><Emblem name="crest" className="h-8 w-8" /><b className="text-[11px] leading-tight text-[#0b5a41]">Your School</b></span><i className={`${ink} mt-3`} /><i className={`${ink} mt-1.5 w-4/5`} /><i className={`${ink} mt-3`} /><i className={`${ink} mt-1.5 w-3/5`} /></Sheet>),
  sets: () => (<>
    {['A', 'B', 'C', 'D'].map((set, i) => (
      <span key={set} className="absolute left-1/2 top-6" style={{ transform: `translateX(${(i - 1.5) * 46 - 56}px) translateY(${[10, 0, 0, 10][i]}px) rotate(${(i - 1.5) * 7}deg)` }}>
        <Sheet className="h-40"><b className="block text-2xl font-black leading-none text-[#0b5a41]">{set}</b><i className={`${ink} mt-4`} /><i className={`${ink} mt-1.5 w-4/5`} /><i className={`${ink} mt-4`} /></Sheet>
      </span>
    ))}
  </>),
  parents: () => (
    <div className={`${panel} absolute left-1/2 top-1/2 w-[20rem] max-w-[88%] -translate-x-1/2 -translate-y-1/2 rounded-tl-sm p-4`}>
      <p className="text-xs text-gray-300">Ananya’s result: <b className="text-white">Weekly Test 6</b></p>
      <div className="mt-3 grid grid-cols-2 gap-2">{[['Score', '79%'], ['Rank', '4 of 42']].map(([k, v]) => <span key={k} className="rounded-lg bg-emerald-400/10 px-2.5 py-2 text-[11px] text-gray-400 light:bg-brand-pale">{k}<b className="block text-sm text-white">{v}</b></span>)}</div>
    </div>
  ),
  examScreen: () => (
    <div className={`${panel} absolute left-1/2 top-1/2 w-[21rem] max-w-[88%] -translate-x-1/2 -translate-y-1/2 p-4`}>
      <div className="flex items-center justify-between text-xs"><b className="text-white">Physics · Question 7</b><span className="rounded-full bg-emerald-400/15 px-2.5 py-1 font-mono font-medium text-emerald-300 light:bg-brand-pale light:text-brand-deep">42:18</span></div>
      <div className="mt-3 grid grid-cols-[1fr_auto] gap-4">
        <div className="space-y-2">{['A', 'B', 'C'].map((o, i) => <span key={o} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-[11px] font-bold ring-1 ring-inset ${i === 1 ? 'bg-emerald-400/15 text-emerald-300 ring-emerald-400/60 light:bg-brand-pale light:text-brand-deep' : 'text-gray-400 ring-white/10 light:ring-gray-700'}`}>{o}<i className={`${line} ${['w-20', 'w-24', 'w-16'][i]}`} /></span>)}</div>
        <div className="grid grid-cols-3 content-start gap-1.5">{Array.from({ length: 12 }, (_, i) => <i key={i} className={`h-5 w-5 rounded-md ${i < 5 ? 'bg-emerald-400' : i === 5 ? 'bg-amber-400' : i === 6 ? 'ring-2 ring-inset ring-emerald-400' : 'bg-white/10 light:bg-gray-800'}`} />)}</div>
      </div>
    </div>
  ),
  answerReview: () => (
    <div className={`${panel} absolute left-1/2 top-1/2 w-[20rem] max-w-[88%] -translate-x-1/2 -translate-y-1/2 p-4`}>
      <b className="text-xs text-white">Which gas do plants take in?</b>
      <div className="mt-3 space-y-2 text-xs font-semibold">
        <span className="flex justify-between rounded-lg bg-rose-400/10 px-3 py-2 text-white ring-1 ring-inset ring-rose-400/40">Oxygen<b className="text-rose-300 light:text-rose-700">Your answer ✕</b></span>
        <span className="flex justify-between rounded-lg bg-emerald-400/15 px-3 py-2 text-white ring-1 ring-inset ring-emerald-400/50 light:bg-brand-pale">Carbon dioxide<b className="text-emerald-300 light:text-brand-deep">Correct ✓</b></span>
        <span className="block rounded-lg px-3 py-2 text-gray-400 ring-1 ring-inset ring-white/10 light:ring-gray-700">Nitrogen</span>
      </div>
    </div>
  ),
  topics: () => (
    <div className={`${panel} absolute left-1/2 top-1/2 w-[20rem] max-w-[88%] -translate-x-1/2 -translate-y-1/2 p-4`}>
      <div className="mb-3 flex items-center justify-between text-xs"><b className="text-white">Your topics</b><span className="rounded-full bg-emerald-400/15 px-2 py-0.5 font-semibold text-emerald-300 light:bg-brand-pale light:text-brand-deep">Rank 4 of 42</span></div>
      {([['Laws of motion', 88], ['Cell structure', 81], ['Ray optics', 42]] as const).map(([name, pct]) => (
        <div key={name} className="mt-2.5 text-xs"><div className="mb-1 flex justify-between text-gray-300"><span>{name}</span><b className={pct < 50 ? 'text-amber-300 light:text-amber-700' : 'text-white'}>{pct < 50 ? 'Study this next' : `${pct}%`}</b></div><span className="block h-1.5 rounded-full bg-white/10 light:bg-gray-800"><span className={`block h-full rounded-full ${pct < 50 ? 'bg-amber-400' : 'bg-gradient-to-r from-emerald-500 to-emerald-300 light:to-emerald-500'}`} style={{ width: `${pct}%` }} /></span></div>
      ))}
    </div>
  ),
  devices: () => (
    <div className="absolute left-1/2 top-1/2 h-40 w-72 -translate-x-1/2 -translate-y-1/2">
      <div className={`${panel} absolute left-0 top-0 h-32 w-52 p-3`}><b className="text-[11px] text-white">Weekly Test 6</b><i className={`${line} mt-3 w-4/5`} /><i className={`${line} mt-2 w-3/5`} /><span className="mt-3 grid grid-cols-2 gap-1.5">{[0, 1, 2, 3].map(i => <i key={i} className={`h-[1.1rem] rounded-md ring-1 ring-inset ${i === 1 ? 'bg-emerald-400/25 ring-emerald-400/70' : 'ring-white/10 light:ring-gray-700'}`} />)}</span></div>
      <i className="absolute -left-4 top-[8.25rem] h-2 w-60 rounded-full bg-gradient-to-b from-white/25 to-white/10 light:from-gray-600 light:to-gray-700" />
      <div className={`${panel} absolute bottom-0 right-2 h-36 w-[4.75rem] !rounded-2xl p-2 pt-4 ring-2 ring-emerald-400/50 light:ring-emerald-500/50`}><i className={`${line} w-4/5`} /><i className={`${line} mt-1.5 w-3/5`} /><span className="mt-3 block space-y-1.5">{[0, 1, 2].map(i => <i key={i} className={`block h-4 rounded ring-1 ring-inset ${i === 1 ? 'bg-emerald-400/25 ring-emerald-400/70' : 'ring-white/10 light:ring-gray-700'}`} />)}</span><i className="mt-3 block h-4 rounded bg-gradient-to-b from-emerald-300 to-emerald-500" /></div>
    </div>
  ),
};

export type FeatureArtName = keyof typeof FEATURE_ART;
