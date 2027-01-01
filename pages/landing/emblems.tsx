import React, { useId } from 'react';
import { CheckIcon } from '@heroicons/react/24/solid';

/** Paints for one emblem: `s` bright-to-deep stroke, `f` translucent fill, `h` highlight. */
interface Paint { s: string; f: string; h: string }

const HI = 'var(--hi)';

/** Atlas's own symbols for the public site, drawn on a 48-unit grid: outline, soft fill and one bright detail. */
const ART = {
  plan: ({ f }: Paint) => (<>
    <rect x="7" y="10" width="34" height="31" rx="7" fill={f} /><path d="M7 19h34M16 6v8M32 6v8" />
    <path d="M14 26h4M22 26h4M14 33h4" opacity=".7" /><path d="M24 33.5l4 4 8.5-9.5" stroke={HI} strokeWidth="3.2" />
  </>),
  build: ({ f }: Paint) => (<>
    <path d="M15 7h17a5 5 0 0 1 5 5v9M30 42H15a5 5 0 0 1-5-5V12a5 5 0 0 1 5-5" /><path d="M10 12a5 5 0 0 1 5-5h17a5 5 0 0 1 5 5v13L25 42H15a5 5 0 0 1-5-5z" fill={f} stroke="none" />
    <path d="M17 16h13M17 23h9M17 30h5" opacity=".75" /><path d="M38.2 25.3a3 3 0 0 1 4.3 4.3L31.5 40.5 26 42l1.4-5.6z" stroke={HI} fill={f} />
  </>),
  exam: ({ f }: Paint) => (<>
    <rect x="7" y="8" width="34" height="24" rx="5" fill={f} /><path d="M4 39h40M19 32l-1.5 7M29 32l1.5 7" />
    <circle cx="15" cy="16" r="2.3" opacity=".75" /><path d="M21 16h13M21 24h9" opacity=".75" /><circle cx="15" cy="24" r="3" fill={HI} stroke={HI} />
  </>),
  results: ({ f }: Paint) => (<>
    <rect x="7" y="28" width="8" height="13" rx="2.5" fill={f} /><rect x="20" y="21" width="8" height="20" rx="2.5" fill={f} /><rect x="33" y="24" width="8" height="17" rx="2.5" fill={f} opacity=".9" />
    <path d="M7 19l10-8 9 5L40 6M32.5 6H40v7.5" stroke={HI} strokeWidth="2.9" />
  </>),
  focus: ({ f }: Paint) => (<>
    <circle cx="21" cy="21" r="14" fill={f} /><path d="M31.5 31.5L41 41" strokeWidth="4" /><path d="M14 25v-3M21 25V14" opacity=".8" /><path d="M28 25v-7" stroke={HI} strokeWidth="3.4" />
  </>),
  shield: ({ f }: Paint) => (<>
    <path d="M24 5l15 5.5V23c0 9.6-6.2 16.3-15 20C15.2 39.3 9 32.6 9 23V10.5z" fill={f} /><path d="M24 11l9.5 3.5V23c0 6.2-3.7 10.7-9.5 13.5" opacity=".45" /><path d="M16.5 23.5l5.5 5.5 10-11" stroke={HI} strokeWidth="3.4" />
  </>),
  paper: ({ f }: Paint) => (<>
    <path d="M10 11a5 5 0 0 1 5-5h12l11 11v20a5 5 0 0 1-5 5H15a5 5 0 0 1-5-5z" fill={f} /><path d="M27 6v7a4 4 0 0 0 4 4h7" /><path d="M17 17h4" opacity=".7" /><path d="M24 22v12M18.5 29l5.5 5.5 5.5-5.5" stroke={HI} strokeWidth="3" />
  </>),
  crest: ({ f }: Paint) => (<>
    <path d="M10 8h28v15c0 9-5.5 15-14 19C15.5 38 10 32 10 23z" fill={f} /><path d="M10 17h28" opacity=".7" /><path d="M24 21.5l2.1 4.3 4.7.7-3.4 3.3.8 4.7-4.2-2.2-4.2 2.2.8-4.7-3.4-3.3 4.7-.7z" stroke={HI} fill={HI} fillOpacity=".3" strokeWidth="2" />
  </>),
  sets: ({ f }: Paint) => (<>
    <path d="M17 8h19a5 5 0 0 1 5 5v21" opacity=".55" /><rect x="7" y="14" width="27" height="28" rx="5" fill={f} /><path d="M14.5 34.5l6-14 6 14M16.7 30h7.6" stroke={HI} strokeWidth="2.8" />
  </>),
  chat: ({ f }: Paint) => (<>
    <path d="M12 8h24a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6H22l-9 8v-8h-1a6 6 0 0 1-6-6V14a6 6 0 0 1 6-6z" fill={f} /><path d="M15 26v-4M33 26v-3" opacity=".8" /><path d="M21 26V15M27 26v-7" stroke={HI} strokeWidth="3.2" />
  </>),
  students: ({ f }: Paint) => (<>
    <path d="M33 21a5.5 5.5 0 1 0-3-10M35 28c5 .8 8 4.2 8 9.5" opacity=".65" /><circle cx="19" cy="16" r="8" fill={f} /><path d="M5 41c0-8 5.6-13 14-13s14 5 14 13z" fill={f} /><path d="M14 35.5l3.5 3.5 6.5-7" stroke={HI} strokeWidth="2.9" />
  </>),
  timer: ({ f }: Paint) => (<>
    <circle cx="24" cy="27" r="15" fill={f} /><path d="M19 5h10M24 5v7M36.5 13.5l2.5-2.5" /><path d="M24 17.5V27l6.5 4" stroke={HI} strokeWidth="3.2" />
  </>),
  review: ({ f }: Paint) => (<>
    <rect x="8" y="6" width="32" height="36" rx="7" fill={f} /><path d="M26 16.5h7M26 31.5h7" opacity=".75" /><path d="M14.5 16.5l2.8 2.8 4.8-5.3" stroke={HI} strokeWidth="2.9" /><path d="M15.5 29l5 5M20.5 29l-5 5" />
  </>),
  target: ({ f }: Paint) => (<>
    <circle cx="22" cy="26" r="16" fill={f} /><circle cx="22" cy="26" r="8.5" opacity=".75" /><path d="M22 26L37 11M37 11V5l6 6h-6z" stroke={HI} strokeWidth="2.9" /><circle cx="22" cy="26" r="1.8" fill={HI} stroke={HI} />
  </>),
  devices: ({ f }: Paint) => (<>
    <path d="M27 36H10a4 4 0 0 1-4-4V13a4 4 0 0 1 4-4h26a4 4 0 0 1 4 4v3" /><path d="M6 13a4 4 0 0 1 4-4h26a4 4 0 0 1 4 4v23H10a4 4 0 0 1-4-4z" fill={f} stroke="none" /><path d="M12 42h14" opacity=".7" /><rect x="29" y="19" width="14" height="23" rx="4" stroke={HI} fill={f} /><path d="M34.5 37h3" stroke={HI} />
  </>),
  ready: ({ f }: Paint) => (<>
    <path d="M24 17l17 8-17 8-17-8z" fill={f} /><path d="M7 33l17 8 17-8" opacity=".65" /><path d="M24 4l1.8 5.2L31 11l-5.2 1.8L24 18l-1.8-5.2L17 11l5.2-1.8z" stroke={HI} fill={HI} fillOpacity=".35" strokeWidth="2" />
  </>),
  home: ({ f }: Paint) => (<>
    <path d="M24 44S9 31.5 9 20a15 15 0 0 1 30 0c0 11.5-15 24-15 24z" fill={f} /><path d="M16.5 20.5L24 14l7.5 6.5M19 19.5V28h10v-8.5" stroke={HI} strokeWidth="2.7" />
  </>),
  school: ({ f }: Paint) => (<>
    <path d="M8 41V25l16-9 16 9v16z" fill={f} /><path d="M4 41h40M15 30v4M33 30v4" /><path d="M20 41v-7a4 4 0 0 1 8 0v7" /><path d="M24 16V5l9 3.5-9 3.5" stroke={HI} fill={HI} fillOpacity=".35" strokeWidth="2.6" />
  </>),
  mail: ({ f }: Paint) => (<>
    <rect x="6" y="10" width="36" height="28" rx="7" fill={f} /><path d="M8 15l12.5 10.5a5.5 5.5 0 0 0 7 0L40 15" stroke={HI} strokeWidth="2.9" />
  </>),
  pin: ({ f }: Paint) => (<>
    <path d="M24 44S9 31.5 9 20a15 15 0 0 1 30 0c0 11.5-15 24-15 24z" fill={f} /><circle cx="24" cy="20" r="5.5" stroke={HI} strokeWidth="2.9" />
  </>),
  compass: ({ f }: Paint) => (<>
    <circle cx="24" cy="24" r="18.5" fill={f} /><path d="M24 5.5v4M24 38.5v4M5.5 24h4M38.5 24h4" opacity=".7" /><path d="M33.5 14.5l-5.8 13.2-13.2 5.8 5.8-13.2z" stroke={HI} fill={HI} fillOpacity=".25" strokeWidth="2.6" /><circle cx="24" cy="24" r="1.6" fill={HI} stroke="none" />
  </>),
  medical: ({ f }: Paint) => (<>
    <path d="M24 42S6 31.5 6 18.5A9.8 9.8 0 0 1 24 13a9.8 9.8 0 0 1 18 5.5C42 31.5 24 42 24 42z" fill={f} /><path d="M6.5 24H16l3.5-7 6 13 3.5-6h12.5" stroke={HI} strokeWidth="2.9" />
  </>),
  nexus: ({ f }: Paint) => (<>
    <path d="M14.5 14.5l19 19M33.5 14.5l-19 19" opacity=".75" /><circle cx="11" cy="11" r="5" fill={f} /><circle cx="37" cy="11" r="5" fill={f} /><circle cx="11" cy="37" r="5" fill={f} /><circle cx="37" cy="37" r="5" fill={f} /><circle cx="24" cy="24" r="7" fill={HI} fillOpacity=".3" stroke={HI} strokeWidth="2.8" />
  </>),
  physics: () => (<>
    {[0, 60, 120].map(r => <ellipse key={r} cx="24" cy="24" rx="19" ry="7.5" transform={`rotate(${r + 30} 24 24)`} />)}<circle cx="24" cy="24" r="3.4" fill={HI} stroke="none" /><circle cx="40.5" cy="33.5" r="2.2" fill={HI} stroke="none" />
  </>),
  chemistry: ({ f }: Paint) => (<>
    <path d="M14 29.5h20l4.2 7.3A4 4 0 0 1 34.7 43H13.3a4 4 0 0 1-3.5-6.2z" fill={f} stroke="none" /><path d="M17.5 6h13M20 6v13.5L9.8 36.8A4 4 0 0 0 13.3 43h21.4a4 4 0 0 0 3.5-6.2L28 19.5V6" /><path d="M14 29.5h20" stroke={HI} /><circle cx="20.5" cy="36" r="2" fill={HI} stroke="none" /><circle cx="28" cy="34.5" r="1.5" fill={HI} stroke="none" /><circle cx="25" cy="24" r="1.4" fill={HI} stroke="none" />
  </>),
  biology: ({ f }: Paint) => (<>
    <path d="M41 7C22 7 10 14 10 27a11 11 0 0 0 11 11c14 0 20-13 20-31z" fill={f} /><path d="M7 43c3-10.5 11-19 22-23.5" stroke={HI} strokeWidth="2.9" /><path d="M18 27.5l-.5-7M24 23l8 1.5" opacity=".8" />
  </>),
  mathematics: () => (<>
    <path d="M36 14.5V8H12l14 16-14 16h24v-6.5" strokeWidth="4" /><path d="M36 14.5V8H12" stroke={HI} strokeWidth="4" />
  </>),
};

export type EmblemName = keyof typeof ART;

const tile =
  'relative isolate inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[28%] ring-1 ring-inset [--hi:#f0fdf6] [--g1:#d1fae5] [--g2:#34d399] light:[--hi:#065f46] light:[--g1:#34d399] light:[--g2:#059669] ' +
  'bg-[radial-gradient(110%_100%_at_25%_0%,rgba(52,211,153,0.85),rgba(5,122,85,0.8)_46%,rgba(4,64,50,1)_100%)] ring-emerald-200/25 shadow-[inset_0_1.5px_0_rgba(209,250,229,0.38),inset_0_-10px_18px_-10px_rgba(0,0,0,0.5),0_14px_34px_-12px_rgba(16,185,129,0.75)] ' +
  'light:bg-[radial-gradient(120%_110%_at_25%_0%,#ffffff,#e3f8ed_50%,#bfeed6_100%)] light:ring-[#9fdcc0] light:shadow-[inset_0_1.5px_0_#ffffff,0_14px_28px_-14px_rgba(5,150,105,0.55)]';

/** A glowing Atlas symbol on a lit green tile (bright mint in the light theme). Decorative: pair it with text. */
export const Emblem: React.FC<{ name: EmblemName; className?: string }> = ({ name, className = 'h-16 w-16' }) => {
  const id = useId().replace(/:/g, '');
  const paint = { s: `url(#${id}s)`, f: `url(#${id}f)`, h: HI };
  return (
    <span aria-hidden="true" className={`${tile} ${className}`}>
      <span className="absolute inset-x-[12%] top-0 -z-10 h-1/2 rounded-b-full bg-gradient-to-b from-[#ffffff]/20 to-transparent light:hidden" />
      <svg viewBox="0 0 48 48" fill="none" stroke={paint.s} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="h-[64%] w-[64%] drop-shadow-[0_0_7px_rgba(110,231,183,0.65)] light:drop-shadow-[0_2px_3px_rgba(4,120,87,0.25)]">
        <defs>
          <linearGradient id={`${id}s`} x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse"><stop stopColor="var(--g1)" /><stop offset="1" stopColor="var(--g2)" /></linearGradient>
          <linearGradient id={`${id}f`} x1="10" y1="4" x2="38" y2="44" gradientUnits="userSpaceOnUse"><stop stopColor="var(--g1)" stopOpacity=".42" /><stop offset="1" stopColor="var(--g2)" stopOpacity=".1" /></linearGradient>
        </defs>
        {ART[name](paint)}
      </svg>
    </span>
  );
};

/** Lit tick for lists of benefits. */
export const Tick: React.FC<{ className?: string }> = ({ className = 'mt-0.5' }) => (
  <span aria-hidden="true" className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-emerald-300 to-emerald-500 text-gray-950 shadow-[0_0_12px_-1px_rgba(16,185,129,0.7)] light:from-atlas-primary light:to-atlas-primary light:text-on-accent light:shadow-none ${className}`}>
    <CheckIcon className="h-3 w-3" strokeWidth={1.5} stroke="currentColor" />
  </span>
);

/** Soft green light and a faint dotted field behind a section, so the page never sits on flat black. */
export const Aurora: React.FC<{ side?: 'left' | 'right' | 'center' }> = ({ side = 'center' }) => {
  const x = { left: '12%', right: '88%', center: '50%' }[side];
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <span className="absolute inset-0 light:opacity-60" style={{ background: `radial-gradient(50% 42% at ${x} 42%, rgba(16,185,129,0.16), transparent 100%)` }} />
      <span className="absolute inset-0 opacity-40 light:opacity-25" style={{ backgroundImage: 'radial-gradient(rgba(52,211,153,0.35) 1px, transparent 1.2px)', backgroundSize: '26px 26px', maskImage: `radial-gradient(40% 40% at ${x} 42%, #000, transparent)`, WebkitMaskImage: `radial-gradient(40% 40% at ${x} 42%, #000, transparent)` }} />
    </span>
  );
};
