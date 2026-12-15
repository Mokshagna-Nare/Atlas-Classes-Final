import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MathfieldElement } from 'mathlive';
import { checkTex, renderTex } from '../../utils/math/katex';
import { CHEMISTRY, CHEMISTRY_EXAMPLES, MATHS, PHYSICS, PaletteGroup } from './palettes';

// Fonts come from KaTeX (already on the page) — nothing is fetched from another site — and no
// keypress sounds.
MathfieldElement.fontsDirectory = null;
MathfieldElement.soundsDirectory = null;

type Tab = 'formula' | 'chemistry' | 'latex';

export interface FormulaValue {
  tex: string;
  display: boolean;
}

const CE_RE = /^\\ce\{([\s\S]*)\}$/;

const Kbd: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <kbd className="rounded border border-gray-600 bg-gray-800 px-1.5 py-0.5 font-mono text-[10px] text-gray-300">{children}</kbd>
);

const FormulaDialog: React.FC<{
  initial: FormulaValue | null; // null = new formula
  startIn?: Tab;
  subject?: string;
  onSave: (value: FormulaValue) => void;
  onRemove?: () => void;
  onClose: () => void;
}> = ({ initial, startIn, subject, onSave, onRemove, onClose }) => {
  const initialChem = initial ? CE_RE.exec(initial.tex.trim())?.[1] ?? null : null;
  const [tab, setTab] = useState<Tab>(startIn || (initialChem !== null ? 'chemistry' : 'formula'));
  const [tex, setTex] = useState(initial && initialChem === null ? initial.tex : '');
  const [chem, setChem] = useState(initialChem ?? '');
  const [display, setDisplay] = useState(Boolean(initial?.display));
  const [palette, setPalette] = useState<'Maths' | 'Physics'>(/phys/i.test(subject || '') ? 'Physics' : 'Maths');
  const fieldHost = useRef<HTMLDivElement>(null);
  const field = useRef<MathfieldElement | null>(null);
  const chemInput = useRef<HTMLInputElement>(null);

  // Latest values for the visual editor's Enter handler (registered once).
  const displayRef = useRef(display);
  displayRef.current = display;
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;

  const current = tab === 'chemistry' ? (chem.trim() ? `\\ce{${chem.trim()}}` : '') : tex.trim();
  const check = useMemo(() => (current ? checkTex(current) : null), [current]);
  const canSave = Boolean(current) && Boolean(check?.ok);

  // The visual editor (a <math-field> web component), created once.
  useEffect(() => {
    if (!fieldHost.current || field.current) return;
    const mf = new MathfieldElement();
    mf.smartFence = true;
    mf.smartSuperscript = true;
    mf.style.cssText =
      'display:block;width:100%;min-height:64px;font-size:24px;padding:10px 14px;border-radius:12px;background:#030712;color:#fff;border:1px solid #374151;--caret-color:#4ade80;--selection-background-color:rgba(74,222,128,.25);--primary:#22c55e;';
    mf.value = tex;
    mf.addEventListener('input', () => setTex(mf.getValue('latex')));
    // Enter in the visual editor = insert.
    mf.addEventListener('change', () => {
      const value = mf.getValue('latex').trim();
      if (value && checkTex(value).ok) onSaveRef.current({ tex: value, display: displayRef.current });
    });
    fieldHost.current.appendChild(mf);
    field.current = mf;
    return () => {
      (window as any).mathVirtualKeyboard?.hide?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the visual editor in step when the LaTeX tab changed the formula.
  useEffect(() => {
    const mf = field.current;
    if (tab === 'formula' && mf) {
      if (mf.getValue('latex') !== tex) mf.value = tex;
      window.setTimeout(() => mf.focus(), 0);
    }
    if (tab === 'chemistry') window.setTimeout(() => chemInput.current?.focus(), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const insertSnippet = (snippet: string) => {
    const mf = field.current;
    if (tab !== 'formula') setTab('formula');
    if (!mf) return;
    mf.insert(snippet, { selectionMode: 'placeholder', focus: true });
    setTex(mf.getValue('latex'));
  };

  const insertChem = (snippet: string) => {
    const input = chemInput.current;
    if (!input) return setChem((value) => value + snippet);
    const start = input.selectionStart ?? chem.length;
    const end = input.selectionEnd ?? chem.length;
    const next = chem.slice(0, start) + snippet + chem.slice(end);
    setChem(next);
    window.setTimeout(() => {
      input.focus();
      input.setSelectionRange(start + snippet.length, start + snippet.length);
    }, 0);
  };

  const save = () => canSave && onSave({ tex: current, display });
  const groups: PaletteGroup[] = palette === 'Physics' ? PHYSICS : MATHS;
  const tabButton = (value: Tab, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === value}
      onClick={() => {
        if (value === 'latex' && tab === 'chemistry' && chem.trim()) setTex(`\\ce{${chem.trim()}}`);
        if (value === 'formula' && tab === 'chemistry' && chem.trim()) setTex(`\\ce{${chem.trim()}}`);
        setTab(value);
      }}
      className={`rounded-lg px-3.5 py-1.5 text-sm font-bold transition-colors ${tab === value ? 'bg-green-600 text-on-accent' : 'text-gray-400 hover:text-white'}`}
    >
      {label}
    </button>
  );

  return createPortal(
    <div className="fixed inset-0 z-[95] flex items-end justify-center bg-scrim/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={initial ? 'Edit formula' : 'Insert formula'}
        onMouseDown={(event) => event.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-gray-700 bg-gray-900 text-white shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-gray-800 px-5 py-3.5">
          <div className="inline-flex rounded-xl bg-black/30 p-1" role="tablist">
            {tabButton('formula', '∑ Formula')}
            {tabButton('chemistry', '⚗ Chemistry')}
            {tabButton('latex', 'LaTeX')}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg px-2 py-1 text-xl leading-none text-gray-400 hover:bg-white/5 hover:text-white">
            ×
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div className={tab === 'formula' ? 'space-y-3' : 'hidden'}>
            <div ref={fieldHost} />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
              <span>
                Type naturally: <Kbd>/</Kbd> fraction, <Kbd>^</Kbd> power, <Kbd>_</Kbd> subscript, <Kbd>sqrt</Kbd>, <Kbd>pi</Kbd>, <Kbd>alpha</Kbd>, <Kbd>int</Kbd>. <Kbd>Tab</Kbd> jumps to the next box.
              </span>
              <button
                type="button"
                onClick={() => {
                  const keyboard = (window as any).mathVirtualKeyboard;
                  field.current?.focus();
                  if (keyboard) keyboard.visible ? keyboard.hide() : keyboard.show();
                }}
                className="rounded-lg border border-gray-700 px-2.5 py-1 font-bold text-gray-300 hover:border-gray-500"
              >
                ⌨ Maths keyboard
              </button>
            </div>
            <div className="flex items-center gap-1">
              {(['Maths', 'Physics'] as const).map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setPalette(name)}
                  className={`rounded-lg px-3 py-1 text-xs font-bold ${palette === name ? 'bg-white/10 text-white' : 'text-gray-500 hover:text-gray-300'}`}
                >
                  {name}
                </button>
              ))}
            </div>
            {groups.map((group) => (
              <div key={group.name}>
                <p className="mb-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-gray-500">{group.name}</p>
                <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
                  {group.items.map((item) => (
                    <button
                      key={item.title + item.tex}
                      type="button"
                      title={item.title}
                      aria-label={item.title}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => insertSnippet(item.tex)}
                      className="flex h-11 items-center justify-center overflow-hidden rounded-lg border border-gray-700 bg-gray-800/60 px-1 text-sm text-gray-100 transition-colors hover:border-green-500/60 hover:bg-green-500/10"
                      dangerouslySetInnerHTML={{ __html: renderTex(item.preview || item.tex) }}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>

          {tab === 'chemistry' && (
            <div className="space-y-3">
              <input
                ref={chemInput}
                value={chem}
                onChange={(event) => setChem(event.target.value)}
                onKeyDown={(event) => event.key === 'Enter' && save()}
                placeholder="e.g. 2H2 + O2 -> 2H2O"
                spellCheck={false}
                className="w-full rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 font-mono text-lg text-white outline-none focus:border-green-500"
                aria-label="Chemical equation or formula"
              />
              <p className="text-xs text-gray-500">
                Numbers after an element become subscripts automatically (H2SO4 → H₂SO₄). Charges: <Kbd>^2-</Kbd>, <Kbd>^+</Kbd>.
              </p>
              <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
                {CHEMISTRY.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    title={item.title}
                    aria-label={item.title}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => insertChem(item.insert)}
                    className="h-10 rounded-lg border border-gray-700 bg-gray-800/60 text-sm font-semibold text-gray-100 hover:border-green-500/60 hover:bg-green-500/10"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <span className="text-[10px] font-black uppercase tracking-[0.18em] text-gray-500 self-center mr-1">Examples</span>
                {CHEMISTRY_EXAMPLES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => setChem(example)}
                    className="rounded-full border border-gray-700 px-2.5 py-1 text-xs text-gray-300 hover:border-gray-500"
                    dangerouslySetInnerHTML={{ __html: renderTex(`\\ce{${example}}`) }}
                  />
                ))}
              </div>
            </div>
          )}

          {tab === 'latex' && (
            <textarea
              value={tex}
              onChange={(event) => setTex(event.target.value)}
              rows={4}
              spellCheck={false}
              autoFocus
              placeholder="\frac{a}{b}"
              className="w-full rounded-xl border border-gray-700 bg-gray-950 px-4 py-3 font-mono text-sm text-white outline-none focus:border-green-500"
              aria-label="LaTeX source"
            />
          )}

          {/* What students will see */}
          <div className="rounded-2xl border border-gray-700/80 bg-[#ffffff] px-4 py-4 text-[#111827]">
            <p className="mb-1 text-[10px] font-black uppercase tracking-[0.18em] text-[#6b7280]">Preview — as students will see it</p>
            {current ? (
              <div className="min-h-[2.5rem] overflow-x-auto text-lg" dangerouslySetInnerHTML={{ __html: renderTex(current, display) }} />
            ) : (
              <p className="text-sm text-[#9ca3af]">Your formula appears here.</p>
            )}
          </div>
          {check && !check.ok && (
            <p role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm font-semibold text-rose-200">
              This formula can't be shown yet: {check.error}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-gray-800 px-5 py-3.5 sm:flex-row sm:items-center">
          <label className="flex flex-1 cursor-pointer items-center gap-2 text-sm text-gray-300">
            <input type="checkbox" checked={display} onChange={(event) => setDisplay(event.target.checked)} className="h-4 w-4 accent-green-500" />
            Show on its own line (centred)
          </label>
          {onRemove && (
            <button type="button" onClick={onRemove} className="rounded-xl px-4 py-2.5 text-sm font-bold text-rose-300 hover:bg-rose-500/10">
              Remove
            </button>
          )}
          <button type="button" onClick={onClose} className="rounded-xl border border-gray-700 px-4 py-2.5 text-sm font-bold text-gray-200 hover:border-gray-500">
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={!canSave}
            className="rounded-xl bg-green-600 px-5 py-2.5 text-sm font-bold text-on-accent hover:bg-green-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {initial ? 'Update formula' : 'Insert formula'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default FormulaDialog;
