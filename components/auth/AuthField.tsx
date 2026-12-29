import React, { useState } from 'react';
import { EyeIcon, EyeSlashIcon } from '../appIcons';

type AuthFieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> & {
  label: string;
  icon: React.FC<{ className?: string }>;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
};

/** Labelled input in the sign-in pages' style. Password fields get a show/hide button. */
const AuthField: React.FC<AuthFieldProps> = ({ label, icon: Icon, value, onChange, hint, type = 'text', ...input }) => {
  const [show, setShow] = useState(false);
  const isPassword = type === 'password';
  return (
    <div>
      <label className="block">
        <span className="mb-2 block text-xs font-bold text-gray-400">{label}</span>
        <span className="group flex items-center gap-3 rounded-xl border border-white/10 bg-atlas-black/60 px-4 transition-all focus-within:border-atlas-primary/60 focus-within:ring-4 focus-within:ring-atlas-primary/10 light:border-field-line/40 light:bg-paper">
          <Icon className="h-5 w-5 shrink-0 text-gray-500 transition-colors group-focus-within:text-atlas-primary" />
          <input
            {...input}
            type={isPassword && show ? 'text' : type}
            value={value}
            onChange={e => onChange(e.target.value)}
            className="w-full min-w-0 bg-transparent py-3.5 text-base text-white placeholder-gray-500 outline-none sm:text-sm"
          />
          {isPassword && (
            <button type="button" onClick={() => setShow(s => !s)} className="shrink-0 p-1 text-gray-500 transition-colors hover:text-white" aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <EyeSlashIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
            </button>
          )}
        </span>
      </label>
      {hint && <p className="mt-2 text-[11px] text-gray-400">{hint}</p>}
    </div>
  );
};

export const AuthError: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div role="alert" className="animate-shake rounded-xl border border-red-500/25 bg-red-500/10 p-3.5 text-sm text-red-300">{children}</div>
);

export const AuthSubmit: React.FC<{ busy: boolean; busyLabel: string; children: React.ReactNode }> = ({ busy, busyLabel, children }) => (
  <button
    type="submit"
    disabled={busy}
    className="w-full rounded-xl bg-gradient-to-r from-atlas-primary to-emerald-400 py-3.5 text-sm font-black text-atlas-black transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_12px_40px_-12px_rgba(16,185,129,0.9)] active:scale-[0.99] disabled:cursor-wait"
  >
    <span className="inline-flex items-center justify-center gap-2">
      {busy ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-atlas-black/30 border-t-atlas-black" /> {busyLabel}</> : children}
    </span>
  </button>
);

export default AuthField;
