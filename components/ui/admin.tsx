import React, { useEffect, useState } from 'react';
import ModalPortal from '../ModalPortal';
import * as G from '../appIcons';
import { MiniTile, TileTone } from '../appIcons';

// Shared look for the admin console's forms and panels (Create Online Test, question editor,
// bulk upload, Manage Institutes): layered dark cards, emerald accents, soft rings and
// press feedback. Keep new admin screens on these so they stay consistent.

/** Named symbols for <Svg d={ICONS.x} /> and <IconTile icon={ICONS.x} />. Anything else given to Svg is drawn as an SVG path. */
export const ICONS = {
  check: 'symbol:check',
  close: 'symbol:close',
  edit: 'symbol:edit',
  trash: 'symbol:trash',
  plus: 'symbol:plus',
  minus: 'symbol:minus',
  upload: 'symbol:upload',
  doc: 'symbol:doc',
  photo: 'symbol:photo',
  flag: 'symbol:flag',
  warning: 'symbol:warning',
  alert: 'symbol:alert',
  done: 'symbol:done',
  undo: 'symbol:undo',
  refresh: 'symbol:refresh',
  swap: 'symbol:swap',
  sort: 'symbol:sort',
  filter: 'symbol:filter',
  book: 'symbol:book',
  building: 'symbol:building',
  sparkles: 'symbol:sparkles',
  key: 'symbol:key',
  lock: 'symbol:lock',
  shield: 'symbol:shield',
  mail: 'symbol:mail',
  search: 'symbol:search',
  calendar: 'symbol:calendar',
  clock: 'symbol:clock',
  mic: 'symbol:mic',
  tag: 'symbol:tag',
  bug: 'symbol:bug',
  other: 'symbol:other',
  grade: 'symbol:grade',
  list: 'symbol:list',
  rows: 'symbol:rows',
  chart: 'symbol:chart',
  skill: 'symbol:skill',
  stack: 'symbol:stack',
  layers: 'symbol:layers',
  link: 'symbol:link',
  user: 'symbol:user',
  users: 'symbol:users',
  camera: 'symbol:camera',
  sliders: 'symbol:sliders',
  eye: 'symbol:eye',
  eyeOff: 'symbol:eyeOff',
  clipboard: 'symbol:clipboard',
  arrowRight: 'symbol:arrowRight',
  arrowLeft: 'symbol:arrowLeft',
  chevronDown: 'symbol:chevronDown',
  pause: 'symbol:pause',
  ban: 'symbol:ban',
  bolt: 'symbol:bolt',
  beaker: 'symbol:beaker',
  heart: 'symbol:heart',
  maths: 'symbol:maths',
  rocket: 'symbol:rocket',
} as const;

const SYMBOLS: Record<string, G.IconComponent> = {
  [ICONS.check]: G.CheckIcon,
  [ICONS.close]: G.XIcon,
  [ICONS.edit]: G.PencilSquareIcon,
  [ICONS.trash]: G.TrashIcon,
  [ICONS.plus]: G.PlusIcon,
  [ICONS.minus]: G.MinusIcon,
  [ICONS.upload]: G.ArrowUpTrayIcon,
  [ICONS.doc]: G.DocumentTextIcon,
  [ICONS.photo]: G.PhotoIcon,
  [ICONS.flag]: G.FlagIcon,
  [ICONS.warning]: G.ExclamationTriangleIcon,
  [ICONS.alert]: G.ExclamationCircleIcon,
  [ICONS.done]: G.CheckCircleIcon,
  [ICONS.undo]: G.ArrowUturnLeftIcon,
  [ICONS.refresh]: G.ArrowPathIcon,
  [ICONS.swap]: G.ArrowsRightLeftIcon,
  [ICONS.sort]: G.ArrowsUpDownIcon,
  [ICONS.filter]: G.FunnelIcon,
  [ICONS.book]: G.BookOpenIcon,
  [ICONS.building]: G.BuildingOffice2Icon,
  [ICONS.sparkles]: G.SparklesIcon,
  [ICONS.key]: G.KeyIcon,
  [ICONS.lock]: G.LockIcon,
  [ICONS.shield]: G.ShieldCheckIcon,
  [ICONS.mail]: G.EnvelopeIcon,
  [ICONS.search]: G.MagnifyingGlassIcon,
  [ICONS.calendar]: G.CalendarDaysIcon,
  [ICONS.clock]: G.ClockIcon,
  [ICONS.mic]: G.MicrophoneIcon,
  [ICONS.tag]: G.TagIcon,
  [ICONS.bug]: G.BugAntIcon,
  [ICONS.other]: G.EllipsisHorizontalCircleIcon,
  [ICONS.grade]: G.AcademicCapIcon,
  [ICONS.list]: G.ListBulletIcon,
  [ICONS.rows]: G.QueueListIcon,
  [ICONS.chart]: G.ChartBarIcon,
  [ICONS.skill]: G.PuzzlePieceIcon,
  [ICONS.stack]: G.CircleStackIcon,
  [ICONS.layers]: G.Square3Stack3DIcon,
  [ICONS.link]: G.LinkIcon,
  [ICONS.user]: G.UserIcon,
  [ICONS.users]: G.UsersIcon,
  [ICONS.camera]: G.CameraIcon,
  [ICONS.sliders]: G.AdjustmentsHorizontalIcon,
  [ICONS.eye]: G.EyeIcon,
  [ICONS.eyeOff]: G.EyeSlashIcon,
  [ICONS.clipboard]: G.ClipboardIcon,
  [ICONS.arrowRight]: G.ArrowRightIcon,
  [ICONS.arrowLeft]: G.ArrowLeftIcon,
  [ICONS.chevronDown]: G.ChevronDownIcon,
  [ICONS.pause]: G.PauseCircleIcon,
  [ICONS.ban]: G.NoSymbolIcon,
  [ICONS.bolt]: G.BoltIcon,
  [ICONS.beaker]: G.BeakerIcon,
  [ICONS.heart]: G.HeartIcon,
  [ICONS.maths]: G.VariableIcon,
  [ICONS.rocket]: G.RocketLaunchIcon,
};

/** A named symbol on a small gradient tile, the same look as the sidebar. */
export const IconTile: React.FC<{ icon: string; tone?: TileTone; className?: string }> = ({ icon, tone, className }) => (
  <MiniTile icon={SYMBOLS[icon] ?? G.DocumentTextIcon} tone={tone} className={className} />
);

export const Svg: React.FC<{ d: string; className?: string }> = ({ d, className = 'h-4 w-4' }) => {
  const Symbol = SYMBOLS[d];
  if (Symbol) return <Symbol className={`shrink-0 ${className}`} />;
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d={d} />
    </svg>
  );
};

/** The question filters, shared by the Question Bank and Create Online Test. Colours group them: what it's about, how it's asked, where it stands. */
export const FILTER_TILES: Record<string, { icon: string; tone: TileTone }> = {
  grade: { icon: ICONS.grade, tone: 'sky' },
  subject: { icon: ICONS.book, tone: 'emerald' },
  topic: { icon: ICONS.tag, tone: 'emerald' },
  sub_topic: { icon: ICONS.list, tone: 'emerald' },
  difficulty: { icon: ICONS.chart, tone: 'amber' },
  question_type: { icon: ICONS.rows, tone: 'violet' },
  skill_type: { icon: ICONS.skill, tone: 'violet' },
  source: { icon: ICONS.stack, tone: 'slate' },
  status: { icon: ICONS.flag, tone: 'rose' },
};

export const SUBJECT_TILES: Record<string, { icon: string; tone: TileTone }> = {
  physics: { icon: ICONS.bolt, tone: 'sky' },
  chemistry: { icon: ICONS.beaker, tone: 'amber' },
  biology: { icon: ICONS.heart, tone: 'emerald' },
  mathematics: { icon: ICONS.maths, tone: 'violet' },
};

/** Section card. With `step` it shows a numbered badge (wizard-style forms); `icon` shows an icon badge instead. */
export const Card: React.FC<{
  step?: number;
  /** A named symbol, or a ready-made tile. */
  icon?: React.ReactNode;
  title: string;
  subtitle?: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
  raised?: boolean;
  /** Form sections: a tinted title strip with the hint on its right. */
  banded?: boolean;
  /** With `banded`: the hint goes under the title instead. */
  hintBelow?: boolean;
  /** With `banded` and `step`: a filled step number and a larger title, for the main steps of a page. */
  prominent?: boolean;
  className?: string;
  bodyClassName?: string;
}> = ({ step, icon, title, subtitle, aside, children, raised, banded, hintBelow, prominent, className = '', bodyClassName = 'p-5 sm:p-6' }) => (
  <section
    className={`relative rounded-2xl bg-gradient-to-b from-gray-900/80 to-gray-900/50 ring-1 ring-inset ring-white/[0.07] shadow-[0_20px_50px_-24px_rgb(var(--shadow-rgb)/calc(0.9*var(--shadow-k))),inset_0_1px_0_rgba(255,255,255,0.04)] light:rounded-[1.25rem] light:from-paper light:to-paper light:ring-gray-700 light:shadow-[0_1px_2px_rgba(16,24,40,0.04),0_12px_32px_-12px_rgba(16,24,40,0.10)] ${raised ? 'z-10' : ''} ${className}`}
  >
    <header className={`flex flex-wrap items-center justify-between border-b px-5 sm:px-6 ${banded
      ? 'gap-x-6 gap-y-1.5 rounded-t-2xl border-emerald-400/15 bg-gradient-to-r from-emerald-400/[0.16] via-emerald-400/[0.08] to-emerald-400/[0.03] py-3 shadow-[inset_0_1px_0_rgba(110,231,183,0.14)] light:rounded-t-[1.25rem] light:border-brand-line/40 light:from-brand-pale light:via-brand-pale/60 light:to-paper light:shadow-none'
      : 'gap-3 border-white/[0.06] py-4 light:border-gray-700'}`}>
      <div className="flex items-center gap-3">
        {step !== undefined && prominent ? (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-emerald-400 to-emerald-500 text-base font-black text-gray-950 shadow-[0_0_20px_-4px_rgba(16,185,129,0.8),inset_0_1px_0_rgba(255,255,255,0.35)] light:from-brand-pale light:to-brand-pale light:text-brand-deep light:shadow-none light:ring-[1.5px] light:ring-inset light:ring-atlas-primary/70">{step}</span>
        ) : step !== undefined ? (
          <span className={`flex h-8 w-8 shrink-0 items-center justify-center bg-emerald-400/10 text-sm font-black text-emerald-300 ring-inset light:text-brand-deep light:ring-brand-line ${banded ? 'rounded-full ring-[1.5px] ring-emerald-400/70 shadow-[0_0_16px_-4px_rgba(16,185,129,0.7)] light:bg-paper light:shadow-none' : 'rounded-xl ring-1 ring-emerald-400/30 light:bg-brand-pale'}`}>{step}</span>
        ) : typeof icon === 'string' ? (
          <IconTile icon={icon} className="h-8 w-8" />
        ) : icon}
        <div>
          <h3 className={`${prominent ? 'text-xl' : 'text-lg'} font-bold tracking-tight`}>{title}</h3>
          {subtitle && (!banded || hintBelow) && <p className={`text-xs ${banded ? 'mt-0.5 text-gray-400' : 'text-gray-500'}`}>{subtitle}</p>}
        </div>
      </div>
      {banded && subtitle && !hintBelow ? (
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
          <p className="min-w-0 break-words text-xs text-gray-400">{subtitle}</p>
          {aside}
        </div>
      ) : aside}
    </header>
    <div className={bodyClassName}>{children}</div>
  </section>
);

export const Field: React.FC<{ label: string; required?: boolean; optional?: boolean; hint?: React.ReactNode; children: React.ReactNode; className?: string }> = ({
  label, required, optional, hint, children, className = '',
}) => (
  <div className={`flex flex-col gap-2 ${className}`}>
    <span className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-gray-400">
      <span>
        {label} {required && <span className="text-rose-400">*</span>}
        {optional && <span className="ml-1 normal-case tracking-normal font-medium text-gray-600">optional</span>}
      </span>
      {hint}
    </span>
    {children}
  </div>
);

const fieldBase =
  'w-full rounded-xl bg-black/25 px-4 text-sm text-white placeholder-gray-500 ring-1 ring-inset ring-white/10 outline-none transition-all duration-200 hover:ring-white/20 focus:bg-black/35 focus:ring-emerald-400/60 focus:shadow-[0_0_0_4px_rgba(16,185,129,0.1)] light:bg-paper light:ring-field-line/40 light:shadow-[0_1px_2px_rgba(16,24,40,0.04)] light:hover:ring-field-line/70 light:focus:bg-paper light:focus:ring-atlas-primary/70 light:focus:shadow-[0_0_0_4px_rgba(21,128,90,0.12)]';

export const inputCls = `h-11 ${fieldBase}`;
export const textareaCls = `py-3 leading-relaxed resize-y ${fieldBase}`;

export const primaryBtn =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-500 font-bold text-gray-950 shadow-[0_12px_30px_-12px_rgba(16,185,129,0.9),inset_0_1px_0_rgba(255,255,255,0.35)] transition hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none light:from-atlas-primary light:to-atlas-primary light:text-on-accent light:shadow-[0_1px_2px_rgba(16,24,40,0.08),0_8px_20px_-8px_rgba(21,128,90,0.55)] light:hover:from-brand-deep light:hover:to-brand-deep light:hover:brightness-100';

export const secondaryBtn =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-white/[0.04] font-semibold text-gray-200 ring-1 ring-inset ring-white/10 transition hover:bg-white/[0.08] hover:text-white hover:ring-white/20 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 light:bg-paper light:ring-gray-700 light:text-gray-200 light:shadow-[0_1px_2px_rgba(16,24,40,0.05)] light:hover:bg-gray-800 light:hover:ring-gray-700';

export const dangerBtn =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-rose-500/10 font-semibold text-rose-300 ring-1 ring-inset ring-rose-400/30 transition hover:bg-rose-500/20 hover:text-rose-200 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40';

/** Square icon button for row actions. */
export const IconButton: React.FC<{ icon: string; label: string; onClick: () => void; tone?: 'default' | 'danger' | 'accent'; disabled?: boolean }> = ({
  icon, label, onClick, tone = 'default', disabled,
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title={label}
    aria-label={label}
    className={`flex h-9 w-9 items-center justify-center rounded-xl ring-1 ring-inset transition-all active:scale-95 disabled:opacity-40 ${
      tone === 'danger'
        ? 'text-gray-400 ring-white/10 hover:bg-rose-500/10 hover:text-rose-300 hover:ring-rose-400/30'
        : tone === 'accent'
          ? 'text-emerald-300 ring-emerald-400/30 bg-emerald-400/10 hover:bg-emerald-400/20'
          : 'text-gray-400 ring-white/10 hover:bg-white/[0.06] hover:text-white hover:ring-white/20'
    }`}
  >
    <Svg d={icon} />
  </button>
);

/** iOS-style switch. */
export const Toggle: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: React.ReactNode; tone?: 'emerald' | 'rose' }> = ({ checked, onChange, label, tone = 'emerald' }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onChange(!checked)}
    className="group inline-flex items-center gap-3 rounded-xl text-left text-sm font-semibold text-gray-300 outline-none transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-emerald-400/60 focus-visible:ring-offset-4 focus-visible:ring-offset-atlas-dark light:focus-visible:ring-offset-paper"
  >
    {/* Track (a real box: inline spans ignore width/height) */}
    <span
      aria-hidden="true"
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 ring-1 ring-inset transition-colors duration-300 ${
        checked
          ? tone === 'rose' ? 'bg-rose-500 ring-rose-400/60' : 'bg-emerald-500 ring-emerald-400/60 shadow-[0_0_12px_-2px_rgba(16,185,129,0.6)] light:bg-atlas-primary light:ring-atlas-primary'
          : 'bg-white/15 ring-white/10 group-hover:bg-white/20 light:bg-gray-700 light:ring-gray-600/50 light:group-hover:ring-gray-600'
      }`}
    >
      {/* Knob */}
      <span
        className={`block h-5 w-5 rounded-full bg-paper shadow-[0_1px_3px_rgba(0,0,0,0.35)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-active:scale-90 ${checked ? 'translate-x-5' : 'translate-x-0'}`}
      />
    </span>
    <span className="min-w-0">{label}</span>
  </button>
);

/** Segmented control with a gliding highlight. */
export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode }[] }) {
  const index = Math.max(0, options.findIndex(o => o.value === value));
  return (
    <div className="relative inline-grid rounded-xl bg-black/30 p-1 ring-1 ring-inset ring-white/10 light:bg-gray-800 light:ring-gray-700" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      <span
        aria-hidden="true"
        className="absolute top-1 bottom-1 left-1 rounded-lg bg-gradient-to-b from-emerald-400/25 to-emerald-500/10 ring-1 ring-inset ring-emerald-400/40 light:from-paper light:to-brand-pale light:ring-emerald-500/30 light:shadow-[0_2px_6px_-2px_rgba(16,24,40,0.12)] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
        style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
      />
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={`relative z-10 px-4 py-2 text-sm font-bold transition-colors ${o.value === value ? 'text-white light:text-brand-deep' : 'text-gray-500 hover:text-gray-300'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Small coloured tag (subject, difficulty, source…). */
export const Chip: React.FC<{ children: React.ReactNode; tone?: 'gray' | 'emerald' | 'sky' | 'amber' | 'rose' | 'violet' | 'cyan' | 'teal'; className?: string; title?: string }> = ({
  children, tone = 'gray', className = '', title,
}) => {
  const tones: Record<string, string> = {
    gray: 'bg-white/[0.05] text-gray-300 ring-white/10',
    emerald: 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/25',
    sky: 'bg-sky-400/10 text-sky-300 ring-sky-400/25',
    amber: 'bg-amber-400/10 text-amber-300 ring-amber-400/25',
    rose: 'bg-rose-400/10 text-rose-300 ring-rose-400/25',
    violet: 'bg-violet-400/10 text-violet-300 ring-violet-400/25',
    cyan: 'bg-cyan-400/10 text-cyan-300 ring-cyan-400/25',
    teal: 'bg-teal-400/10 text-teal-300 ring-teal-400/25',
  };
  return (
    <span title={title} className={`inline-flex max-w-full items-center gap-1 truncate rounded-lg px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${tones[tone]} ${className}`}>
      {children}
    </span>
  );
};

export const SUBJECT_TONE: Record<string, 'sky' | 'amber' | 'emerald' | 'violet'> = {
  physics: 'sky', chemistry: 'amber', biology: 'emerald', mathematics: 'violet',
};
export const DIFFICULTY_TONE: Record<string, 'emerald' | 'amber' | 'rose'> = { easy: 'emerald', medium: 'amber', hard: 'rose' };

/** Page title row used at the top of dashboard sections. `icon` is the section's sidebar tile. */
export const PageHeader: React.FC<{ icon?: React.FC<{ className?: string }>; eyebrow?: string; title: string; subtitle?: React.ReactNode; aside?: React.ReactNode }> = ({ icon: Icon, eyebrow, title, subtitle, aside }) => (
  <div className="flex flex-wrap items-center justify-between gap-4 animate-fade-in-up">
    <div className="flex min-w-0 flex-1 basis-72 items-center gap-4">
      {Icon && <Icon className="hidden h-14 w-14 shrink-0 sm:inline-flex" />}
      <div className="min-w-0">
        {eyebrow && <p className="mb-1.5 text-[10px] font-black uppercase tracking-[0.3em] text-emerald-400">{eyebrow}</p>}
        <h2 className="text-2xl font-black tracking-tight text-white sm:text-3xl">{title}</h2>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-gray-400">{subtitle}</p>}
      </div>
    </div>
    {aside}
  </div>
);

/**
 * Premium dialog: blurred backdrop, raised panel that pops in, sticky header and footer,
 * Escape / backdrop click to close.
 */
export const AdminModal: React.FC<{
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: string | React.ReactNode;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
  width?: string;
  tone?: 'emerald' | 'rose' | 'amber';
}> = ({ title, subtitle, icon, onClose, footer, children, width = 'max-w-2xl', tone = 'emerald' }) => {
  useEffect(() => {
    // An open dropdown inside the dialog handles its own Escape (and marks it handled).
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !e.defaultPrevented && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  const toneRing = tone === 'rose' ? 'bg-rose-400/10 text-rose-300 ring-rose-400/30' : tone === 'amber' ? 'bg-amber-400/10 text-amber-300 ring-amber-400/30' : 'bg-emerald-400/10 text-emerald-300 ring-emerald-400/30';
  const glow = tone === 'rose' ? 'via-rose-400/50' : tone === 'amber' ? 'via-amber-400/50' : 'via-emerald-400/50';
  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[80] flex items-center justify-center bg-scrim/70 p-4 backdrop-blur-md animate-fade-in" onMouseDown={e => e.target === e.currentTarget && onClose()}>
        <div
          role="dialog"
          aria-modal="true"
          className={`relative flex max-h-[90vh] w-full ${width} flex-col overflow-hidden rounded-3xl bg-gradient-to-b from-atlas-raised to-atlas-dark text-white ring-1 ring-white/10 light:from-paper light:to-paper light:ring-gray-700 shadow-[0_40px_100px_-20px_rgb(var(--shadow-rgb)/calc(0.95*var(--shadow-k)))] animate-success-pop`}
        >
          <div className={`pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent ${glow} to-transparent`} />
          <header className="flex items-start justify-between gap-4 border-b border-white/[0.06] light:border-gray-700 px-6 py-5">
            <div className="flex items-center gap-3 min-w-0">
              {typeof icon === 'string'
                ? <IconTile icon={icon} tone={tone} className="h-10 w-10" />
                : icon && <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ring-1 ring-inset ${toneRing}`}>{icon}</span>}
              <div className="min-w-0">
                <h3 className="truncate text-lg font-bold tracking-tight">{title}</h3>
                {subtitle && <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p>}
              </div>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-gray-400 ring-1 ring-inset ring-white/10 transition hover:bg-white/[0.06] hover:text-white">
              <Svg d={ICONS.close} />
            </button>
          </header>
          <div className="flex-1 overflow-y-auto custom-scrollbar px-6 py-5">{children}</div>
          {footer && <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-white/[0.06] bg-black/20 light:border-gray-700 light:bg-gray-950 px-6 py-4">{footer}</footer>}
        </div>
      </div>
    </ModalPortal>
  );
};

/** An institute's own logo on a white tile; falls back to its initials if there's no logo or it fails to load. */
export const InstituteAvatar: React.FC<{ name: string; logoUrl?: string | null; size?: 'sm' | 'lg' }> = ({ name, logoUrl, size = 'sm' }) => {
  const [failed, setFailed] = useState(false);
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
  const box = `shrink-0 ${size === 'lg' ? 'h-14 w-14 rounded-2xl text-base' : 'h-7 w-7 rounded-lg text-[10px]'}`;
  if (logoUrl && !failed) {
    return (
      <span className={`flex ${box} items-center justify-center overflow-hidden bg-paper p-0.5 ring-1 ring-white/20`}>
        {/* keep-original-colors: styles.css otherwise hue-shifts any img whose URL contains "logo". */}
        <img src={logoUrl} alt="" className="keep-original-colors h-full w-full object-contain" onError={() => setFailed(true)} loading="lazy" />
      </span>
    );
  }
  return (
    <span className={`flex ${box} items-center justify-center bg-gradient-to-br from-emerald-400/30 to-emerald-600/20 font-black text-emerald-100 ring-1 ring-inset ring-emerald-400/30`}>
      {initials || '?'}
    </span>
  );
};
