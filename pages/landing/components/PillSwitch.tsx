import React, { useRef } from 'react';
import { focusRing } from '../ui';

interface Props<T extends string> {
  label: string;
  /** `short` replaces the label on phones when space is tight. */
  options: { value: T; label: string; short?: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Set when the switch shows and hides panels: each panel's id is `${panelId}-${value}`. */
  panelId?: string;
  size?: 'lg' | 'sm';
  className?: string;
}

/** A row of choices with one emerald pill that slides to the chosen one. Arrow keys move it too. */
function PillSwitch<T extends string>({ label, options, value, onChange, panelId, size = 'sm', className = '' }: Props<T>) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const index = options.findIndex(o => o.value === value);
  const go = (i: number) => {
    const next = (i + options.length) % options.length;
    onChange(options[next].value);
    buttons.current[next]?.focus({ preventScroll: true });
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const to = { ArrowRight: index + 1, ArrowDown: index + 1, ArrowLeft: index - 1, ArrowUp: index - 1, Home: 0, End: options.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    go(to);
  };
  return (
    <div
      role={panelId ? 'tablist' : 'radiogroup'}
      aria-label={label}
      onKeyDown={onKeyDown}
      className={`relative grid rounded-full bg-black/30 p-1.5 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1),inset_0_2px_8px_rgba(0,0,0,0.35)] light:bg-brand-pale light:shadow-[inset_0_0_0_1px_#c9e9d9] ${className}`}
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-1.5 left-1.5 rounded-full bg-gradient-to-b from-emerald-300 to-emerald-500 shadow-[0_6px_20px_-6px_rgba(16,185,129,0.8),inset_0_1px_0_rgba(255,255,255,0.4)] transition-transform duration-500 ease-premium motion-reduce:transition-none light:from-atlas-primary light:to-brand-deep light:shadow-[0_8px_18px_-8px_rgba(16,107,77,0.7)]"
        style={{ width: `calc((100% - 0.75rem) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
      />
      {options.map((option, i) => {
        const on = i === index;
        return (
          <button
            key={option.value}
            ref={el => { buttons.current[i] = el; }}
            type="button"
            role={panelId ? 'tab' : 'radio'}
            id={panelId && `${panelId}-tab-${option.value}`}
            aria-controls={panelId && `${panelId}-${option.value}`}
            {...(panelId ? { 'aria-selected': on } : { 'aria-checked': on })}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={`relative min-w-0 rounded-full px-1 font-bold transition-colors duration-300 ${size === 'lg' ? 'min-h-[52px] text-base' : 'min-h-[44px] text-xs sm:text-sm'} ${focusRing} ${on ? 'text-gray-950 light:text-on-accent' : 'text-gray-300 hover:text-white'}`}
          >
            {option.short ? <><span className="sm:hidden" aria-hidden="true">{option.short}</span><span className="max-sm:sr-only">{option.label}</span></> : option.label}
          </button>
        );
      })}
    </div>
  );
}

export default PillSwitch;
