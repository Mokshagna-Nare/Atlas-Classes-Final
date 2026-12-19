import React, { Suspense } from 'react';

// The maths-aware text editor used wherever questions are edited. The heavy part (TipTap +
// MathLive) is downloaded only when an editor is first shown — students and other pages never
// load it. While it loads, or if it can't load (offline, blocked), a plain text box is shown so
// editing always works.

export interface MathEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Options and answers: Enter doesn't start a new line. */
  singleLine?: boolean;
  /** Minimum visible lines (multi-line fields). */
  rows?: number;
  /** Paper subject: picks the formula palette shown first (Physics / Maths). */
  subject?: string;
  disabled?: boolean;
  ariaLabel?: string;
}

const RichMathEditor = React.lazy(() => import('./RichMathEditor'));

const Plain: React.FC<MathEditorProps & { note?: string }> = ({ value, onChange, singleLine, rows = 3, disabled, placeholder, ariaLabel, note }) => (
  <div>
    {singleLine ? (
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="w-full rounded-xl border border-gray-700 bg-gray-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-green-500"
      />
    ) : (
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        rows={rows}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="w-full resize-y rounded-xl border border-gray-700 bg-gray-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-green-500"
      />
    )}
    {note && <p className="mt-1 text-[11px] text-gray-500">{note}</p>}
  </div>
);

class EditorBoundary extends React.Component<{ fallback: React.ReactNode; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn('Formula editor unavailable, using a plain text box:', error);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

const MathEditor: React.FC<MathEditorProps> = (props) => (
  <EditorBoundary fallback={<Plain {...props} note="The formula editor couldn't load — editing as plain text. Reload the page to try again." />}>
    <Suspense fallback={<Plain {...props} disabled />}>
      <RichMathEditor {...props} />
    </Suspense>
  </EditorBoundary>
);

export default MathEditor;
