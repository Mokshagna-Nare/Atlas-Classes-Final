import React from 'react';
import { createPortal } from 'react-dom';
import SelectMenu from '../../../../../components/ui/SelectMenu';
import { IconTile, inputCls, primaryBtn, secondaryBtn, textareaCls } from '../../../../../components/ui/admin';

// Small building blocks for the generator, on the admin console's shared fields and buttons.

const surface =
  'rounded-2xl bg-gradient-to-b from-gray-900/80 to-gray-900/50 ring-1 ring-inset ring-white/[0.07] shadow-[0_20px_50px_-24px_rgb(var(--shadow-rgb)/calc(0.9*var(--shadow-k))),inset_0_1px_0_rgba(255,255,255,0.04)] light:rounded-[1.25rem] light:from-paper light:to-paper light:ring-gray-700 light:shadow-[0_1px_2px_rgba(16,24,40,0.04),0_12px_32px_-12px_rgba(16,24,40,0.10)]';

export const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <div className={`${surface} p-5 sm:p-6 ${className || ''}`}>{children}</div>
);

/** One panel holding a whole setup form; its PanelSections are separated by thin lines. */
export const Panel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className={`${surface} divide-y divide-white/[0.07] light:divide-gray-700`}>{children}</div>
);

export const PanelSection: React.FC<{ icon: string; title: string; children: React.ReactNode }> = ({ icon, title, children }) => (
  <section className="p-5 sm:p-6">
    <h3 className="mb-4 flex items-center gap-3 text-lg font-bold tracking-tight text-white">
      <IconTile icon={icon} className="h-9 w-9" />
      {title}
    </h3>
    {children}
  </section>
);

/** Styles the browser's own "Choose file" control as an Atlas button. */
export const fileInputCls =
  'block w-full cursor-pointer rounded-xl border border-dashed border-emerald-400/30 bg-emerald-400/[0.03] p-3 text-sm text-gray-300 outline-none transition hover:border-emerald-400/60 hover:bg-emerald-400/[0.07] focus-visible:ring-2 focus-visible:ring-emerald-400/60 disabled:cursor-not-allowed disabled:opacity-50 light:border-brand-line light:bg-brand-pale/40 file:mr-4 file:cursor-pointer file:rounded-xl file:border-0 file:bg-emerald-500 file:px-5 file:py-2.5 file:font-bold file:text-gray-950 hover:file:brightness-110 light:file:bg-atlas-primary light:file:text-on-accent';

export const Label: React.FC<{ children: React.ReactNode; hint?: string }> = ({ children, hint }) => (
  <label className="mb-2 block text-[11px] font-bold uppercase tracking-[0.14em] text-gray-400" title={hint}>
    {children}
  </label>
);

export const Select: React.FC<{
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  disabled?: boolean;
  hint?: string;
  optionLabel?: (value: string) => string;
}> = ({ label, value, options, onChange, disabled, hint, optionLabel }) => (
  <div>
    <Label hint={hint}>{label}</Label>
    <SelectMenu
      title={label}
      ariaLabel={label}
      value={value}
      onChange={onChange}
      disabled={disabled}
      placeholder="Choose"
      options={options.map((option) => ({ value: option, label: optionLabel ? optionLabel(option) : option }))}
    />
  </div>
);

export const TextInput: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  type?: string;
  min?: number;
  max?: number;
}> = ({ label, value, onChange, placeholder, disabled, type = 'text', min, max }) => (
  <div>
    <Label>{label}</Label>
    <input
      type={type}
      value={value}
      min={min}
      max={max}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      aria-label={label}
      className={`${inputCls} disabled:opacity-50`}
    />
  </div>
);

// Grows with its text (never smaller than `rows`), so long questions and options are read in
// full without scrolling inside the box.
export const TextArea: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  className?: string;
}> = ({ label, value, onChange, rows = 3, className }) => {
  const ref = React.useRef<HTMLTextAreaElement>(null);

  const fit = React.useCallback(() => {
    const box = ref.current;
    // Hidden (e.g. inside a collapsed section): nothing to measure yet.
    if (!box || !box.offsetWidth) return;
    box.style.height = 'auto';
    box.style.height = `${box.scrollHeight + 2}px`;
  }, []);

  React.useLayoutEffect(fit, [value, fit]);

  // Re-fit when it becomes visible or its width changes (section opened, window resized).
  React.useEffect(() => {
    const box = ref.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    let width = box.offsetWidth;
    const observer = new ResizeObserver(() => {
      if (box.offsetWidth !== width) {
        width = box.offsetWidth;
        fit();
      }
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [fit]);

  return (
    <div>
      <Label>{label}</Label>
      <textarea
        ref={ref}
        value={value}
        rows={rows}
        onChange={(e) => onChange(e.target.value)}
        className={`${textareaCls} overflow-hidden ${className || ''}`}
      />
    </div>
  );
};

export const Checkbox: React.FC<{ label: React.ReactNode; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean }> = ({ label, checked, onChange, disabled }) => (
  <label className={`flex items-start gap-2.5 text-sm text-gray-300 select-none ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
    <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 accent-green-500 shrink-0" />
    <span>{label}</span>
  </label>
);

const noticeStyles = {
  info: 'bg-blue-500/10 border-blue-500/30 text-blue-300',
  success: 'bg-green-500/10 border-green-500/30 text-green-300',
  warning: 'bg-yellow-500/10 border-yellow-500/30 text-yellow-300',
  error: 'bg-red-500/10 border-red-500/30 text-red-300',
};

export const Notice: React.FC<{ kind?: keyof typeof noticeStyles; children: React.ReactNode }> = ({ kind = 'info', children }) => (
  <div className={`border rounded-xl px-4 py-3 text-sm ${noticeStyles[kind]}`}>{children}</div>
);

export const PrimaryButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className, children, ...props }) => (
  <button
    {...props}
    className={`${primaryBtn} min-h-[2.75rem] px-5 py-2.5 text-sm ${className || ''}`}
  >
    {children}
  </button>
);

export const SecondaryButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className, children, ...props }) => (
  <button
    {...props}
    className={`${secondaryBtn} min-h-[2.75rem] px-4 py-2.5 text-sm ${className || ''}`}
  >
    {children}
  </button>
);

// Clearly visible "working on it" panel: spinner, bold title, what's happening, a live elapsed
// timer and a moving stripe — instead of a faint blinking line that was easy to miss.
const BUSY_STYLE = `@keyframes qg-busy-slide { 0% { transform: translateX(-100%); } 100% { transform: translateX(350%); } }`;

export const BusyPanel: React.FC<{ title: string; detail?: React.ReactNode; compact?: boolean; className?: string }> = ({
  title,
  detail,
  compact,
  className,
}) => {
  const [seconds, setSeconds] = React.useState(0);

  React.useEffect(() => {
    const started = Date.now();
    const timer = window.setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const elapsed = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  const spinner = (
    <svg className={`${compact ? 'h-4 w-4' : 'h-6 w-6'} shrink-0 animate-spin text-green-400`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="3" className="opacity-20" />
      <path d="M21.5 12a9.5 9.5 0 00-9.5-9.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );

  if (compact) {
    return (
      <div role="status" aria-live="polite" className={`flex items-center gap-2.5 text-sm font-semibold text-green-300 ${className || ''}`}>
        {spinner}
        <span className="min-w-0 flex-1">{title}</span>
        <span className="font-mono text-xs font-medium text-gray-400">{elapsed}</span>
      </div>
    );
  }

  return (
    <div role="status" aria-live="polite" className={`overflow-hidden rounded-xl border border-green-500/40 bg-green-500/10 ${className || ''}`}>
      <style>{BUSY_STYLE}</style>
      <div className="flex items-start gap-3 px-4 py-3.5">
        {spinner}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-white">{title}</p>
          {detail && <p className="mt-0.5 text-xs text-gray-300">{detail}</p>}
        </div>
        <span className="rounded-md bg-black/30 px-2 py-0.5 text-xs font-mono text-green-300" title="Time elapsed">
          {elapsed}
        </span>
      </div>
      <div className="h-1 w-full bg-green-500/15">
        <div className="h-full w-1/4 rounded-full bg-green-400" style={{ animation: 'qg-busy-slide 1.4s ease-in-out infinite' }} />
      </div>
    </div>
  );
};

export const ProgressBar: React.FC<{ value: number; text?: string }> = ({ value, text }) => (
  <div>
    {text && <p className="text-sm text-gray-300 mb-2">{text}</p>}
    <div className="h-2.5 bg-gray-800 rounded-full overflow-hidden border border-gray-700">
      <div className="h-full bg-green-500 transition-all duration-500" style={{ width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` }} />
    </div>
  </div>
);

// Rendered into document.body (a portal) so the dashboard layout can never
// trap the overlay or draw its top bar over it.
export const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }> = ({ title, onClose, children, wide }) =>
  createPortal(
  <div className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
    <div
      className={`w-full ${wide ? 'max-w-5xl' : 'max-w-2xl'} max-h-[92vh] flex flex-col bg-gray-900 border border-gray-700 rounded-2xl shadow-2xl`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800 shrink-0">
        <h3 className="text-lg font-bold text-white">{title}</h3>
        <button onClick={onClose} className="text-gray-400 hover:text-white text-2xl leading-none" aria-label="Close">
          ×
        </button>
      </div>
      <div className="overflow-y-auto p-6 custom-scrollbar">{children}</div>
    </div>
  </div>,
    document.body,
  );
