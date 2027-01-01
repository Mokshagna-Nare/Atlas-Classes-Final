import React from 'react';

/** Outline symbols for the paper builder, drawn for Atlas on a 24-unit grid. */
const GLYPHS = {
  physics: (
    <>
      <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(30 12 12)" />
      <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(90 12 12)" />
      <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(150 12 12)" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </>
  ),
  chemistry: (
    <>
      <path d="M7.35 14.5h9.3l2.1 3.55A1.95 1.95 0 0 1 17.07 21H6.93a1.95 1.95 0 0 1-1.68-2.95z" fill="currentColor" fillOpacity="0.28" stroke="none" />
      <path d="M8.75 3h6.5M10 3v7L5.25 18.05A1.95 1.95 0 0 0 6.93 21h10.14a1.95 1.95 0 0 0 1.68-2.95L14 10V3M7.35 14.5h9.3" />
    </>
  ),
  biology: (
    <>
      <path d="M20.5 3.5C11.5 3.5 5 7 5 13.5A5.5 5.5 0 0 0 10.5 19c7 0 10-6.5 10-15.5z" fill="currentColor" fillOpacity="0.16" />
      <path d="M3.5 21c1.6-5 5.2-8.9 10.5-11" />
    </>
  ),
  mathematics: <path d="M18 7.5V4H6l7 8-7 8h12v-3.5" strokeWidth="2.3" />,
  total: (
    <>
      <path d="M12 3l9 4.6-9 4.6-9-4.6z" fill="currentColor" fillOpacity="0.16" />
      <path d="M3 12.1l9 4.6 9-4.6M3 16.5l9 4.6 9-4.6" />
    </>
  ),
  duration: (
    <>
      <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.1" />
      <path d="M12 6.8V12l3.4 2.1" />
    </>
  ),
  other: <path d="M12 6.5C10 5 7.2 4.5 3.5 4.5v14c3.7 0 6.5.5 8.5 2 2-1.5 4.8-2 8.5-2v-14c-3.7 0-6.5.5-8.5 2zm0 0v14" />,
};

const tileCls = 'inline-flex shrink-0 items-center justify-center rounded-[28%] bg-gradient-to-br from-emerald-500/40 via-emerald-700/30 to-emerald-950/50 text-emerald-300 ring-1 ring-inset ring-emerald-400/25 shadow-[inset_0_1px_0_rgba(167,243,208,0.18),0_6px_18px_-8px_rgba(16,185,129,0.65)] light:from-paper light:via-brand-pale light:to-brand-pale light:text-brand-deep light:ring-brand-line light:shadow-[0_1px_2px_rgba(16,24,40,0.06)]';
const symbolCls = 'h-[58%] w-[58%] drop-shadow-[0_0_5px_rgba(52,211,153,0.5)] light:drop-shadow-none';

/** A glowing green outline symbol on a deep green gradient tile (soft mint in the light theme). Subjects are matched by name. */
export const GlowTile: React.FC<{ name: string; className?: string }> = ({ name, className = 'h-11 w-11' }) => (
  <span aria-hidden="true" className={`${tileCls} ${className}`}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={symbolCls}>
      {GLYPHS[name.toLowerCase() as keyof typeof GLYPHS] ?? GLYPHS.other}
    </svg>
  </span>
);

/** The same tile around any outline icon. */
export const GlowIcon: React.FC<{ icon: React.ComponentType<React.SVGProps<SVGSVGElement>>; className?: string }> = ({ icon: Icon, className = 'h-12 w-12' }) => (
  <span aria-hidden="true" className={`${tileCls} ${className}`}>
    <Icon strokeWidth={1.9} className={symbolCls} />
  </span>
);
