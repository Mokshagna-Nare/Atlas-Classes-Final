import React, { useEffect, useMemo, useRef, useState } from 'react';
import { InputRule, Node, mergeAttributes } from '@tiptap/core';
import { EditorContent, NodeViewWrapper, ReactNodeViewRenderer, useEditor, type NodeViewProps } from '@tiptap/react';
import Document from '@tiptap/extension-document';
import Paragraph from '@tiptap/extension-paragraph';
import Text from '@tiptap/extension-text';
import { Placeholder, UndoRedo } from '@tiptap/extensions';
import { checkTex, findMathIssues, renderTex } from '../../utils/math/katex';
import { hasLatexMath } from '../../utils/math/mathText';
import { hasCaretNotation, hasLegacyMarkers } from '../../utils/math/legacy';
import FormulaDialog, { FormulaValue } from './FormulaDialog';
import { FORMULA_NODE, docToText, textToDoc } from './mathDoc';
import type { MathEditorProps } from './MathEditor';

type DialogState = { mode: 'new'; tab?: 'formula' | 'chemistry' } | { mode: 'edit'; pos: number; value: FormulaValue };

// Quick symbols typed straight into the text (no formula needed).
const SYMBOLS = ['α', 'β', 'γ', 'θ', 'λ', 'μ', 'π', 'σ', 'ω', 'Δ', 'Ω', '°', '±', '×', '÷', '≤', '≥', '≠', '≈', '∞', '→', '⇌', '√', '∠', '⊥', '∥', '′', '·'];

// ---- The formula chip ---------------------------------------------------------------------------
// Clicks and Enter on a formula are handled by the editor (handleClickOn / handleKeyDown below):
// ProseMirror selects the node on mousedown, so a click handler on the chip itself is unreliable.
const FormulaView: React.FC<NodeViewProps> = ({ node, selected }) => {
  const tex = String(node.attrs.tex || '');
  const display = Boolean(node.attrs.display);
  const ok = useMemo(() => checkTex(tex).ok, [tex]);
  return (
    <NodeViewWrapper
      as="span"
      className={`qg-formula ${display ? 'block my-1 text-center' : 'inline-block align-middle'} mx-0.5 max-w-full cursor-pointer overflow-x-auto overflow-y-hidden rounded-md px-1 py-0.5 transition-colors ${
        ok ? 'hover:bg-green-500/10' : 'bg-rose-500/10 ring-1 ring-rose-400/60'
      } ${selected ? 'bg-green-500/15 ring-1 ring-green-400/70' : ''}`}
      contentEditable={false}
      data-drag-handle=""
      title={ok ? 'Click to edit this formula' : 'This formula has an error — click to fix it'}
    >
      <span dangerouslySetInnerHTML={{ __html: renderTex(tex, display) }} />
    </NodeViewWrapper>
  );
};

const Formula = Node.create({
  name: FORMULA_NODE,
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  draggable: false,
  addAttributes: () => ({
    tex: { default: '' },
    display: { default: false },
  }),
  parseHTML: () => [{ tag: 'span[data-formula]', getAttrs: (el) => ({ tex: (el as HTMLElement).getAttribute('data-tex') || '', display: (el as HTMLElement).getAttribute('data-display') === 'true' }) }],
  renderHTML: ({ HTMLAttributes, node }) => ['span', mergeAttributes(HTMLAttributes, { 'data-formula': '', 'data-tex': node.attrs.tex, 'data-display': String(node.attrs.display) })],
  addNodeView: () => ReactNodeViewRenderer(FormulaView),
  // Typing $x^2$ turns it into a formula (prices like "$5 and $" don't match: no space inside the delimiters).
  addInputRules() {
    return [
      new InputRule({
        find: /(?:^|[^\\$])\$([^\s$](?:[^$]*[^\s$])?)\$$/,
        handler: ({ state, range, match }) => {
          const tex = match[1];
          if (!tex || !checkTex(tex).ok) return null;
          const start = range.from + (match[0].startsWith('$') ? 0 : 1);
          state.tr.replaceWith(start, range.to, this.type.create({ tex, display: false }));
        },
      }),
    ];
  },
});

const EDITOR_CSS = `
.qg-math-editor .ProseMirror{min-height:inherit;line-height:1.75}
.qg-math-editor .ProseMirror p{margin:0}
.qg-math-editor .ProseMirror p.is-editor-empty:first-child::before{content:attr(data-placeholder);color:#6b7280;float:left;height:0;pointer-events:none}
.qg-math-editor .ProseMirror-selectednode{outline:none}
`;

// ---- The editor ---------------------------------------------------------------------------------
const RichMathEditor: React.FC<MathEditorProps> = ({ value, onChange, placeholder, singleLine, rows = 3, subject, disabled, ariaLabel }) => {
  const [dialog, setDialog] = useState<DialogState | null>(null);
  const [symbolsOpen, setSymbolsOpen] = useState(false);
  const emitted = useRef<string>(value || '');
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const disabledRef = useRef(Boolean(disabled));
  disabledRef.current = Boolean(disabled);


  const editor = useEditor({
    immediatelyRender: true,
    shouldRerenderOnTransaction: false,
    editable: !disabled,
    extensions: [
      Document,
      Paragraph,
      Text,
      UndoRedo,
      Placeholder.configure({ placeholder: placeholder || (singleLine ? 'Type here…' : 'Type the text — insert formulas with Ctrl+M') }),
      Formula,
    ],
    content: textToDoc(value),
    editorProps: {
      attributes: {
        class: 'outline-none whitespace-pre-wrap break-words',
        role: 'textbox',
        'aria-multiline': singleLine ? 'false' : 'true',
        ...(ariaLabel ? { 'aria-label': ariaLabel } : {}),
      },
      handleClickOn: (_view, pos, node) => {
        if (node.type.name !== FORMULA_NODE || disabledRef.current) return false;
        setDialog({ mode: 'edit', pos, value: { tex: String(node.attrs.tex || ''), display: Boolean(node.attrs.display) } });
        return true;
      },
      handleKeyDown: (view, event) => {
        const selectedNode = (view.state.selection as { node?: { type: { name: string }; attrs: Record<string, unknown> } }).node;
        if (event.key === 'Enter' && selectedNode?.type.name === FORMULA_NODE) {
          event.preventDefault();
          setDialog({
            mode: 'edit',
            pos: view.state.selection.from,
            value: { tex: String(selectedNode.attrs.tex || ''), display: Boolean(selectedNode.attrs.display) },
          });
          return true;
        }
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'm') {
          event.preventDefault();
          setDialog({ mode: 'new', tab: event.shiftKey ? 'chemistry' : 'formula' });
          return true;
        }
        if (singleLine && event.key === 'Enter') return true; // options stay on one line
        return false;
      },
      // Pasted text with formulas (any notation) keeps them as formulas.
      handlePaste: (view, event) => {
        const text = event.clipboardData?.getData('text/plain') || '';
        if (!text || !(hasLatexMath(text) || hasLegacyMarkers(text) || hasCaretNotation(text))) return false;
        const doc = textToDoc(singleLine ? text.replace(/\s*\n\s*/g, ' ') : text);
        const content = singleLine ? doc.content?.[0]?.content || [] : doc.content || [];
        editorRef.current?.chain().focus().insertContent(content).run();
        event.preventDefault();
        return true;
      },
    },
    onUpdate: ({ editor: current }) => {
      const next = docToText(current.getJSON());
      if (next !== emitted.current) {
        emitted.current = next;
        onChangeRef.current(next);
      }
    },
  });
  const editorRef = useRef(editor);
  editorRef.current = editor;

  // Value changed from outside (reset, another field): show it, without echoing it back.
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const incoming = value || '';
    if (incoming !== emitted.current) {
      emitted.current = incoming;
      editor.commands.setContent(textToDoc(incoming), { emitUpdate: false });
    }
  }, [value, editor]);

  // When the formula dialog closes, put the cursor back in this field (after the dialog has been
  // removed — otherwise the browser drops focus along with the dialog).
  const dialogOpen = Boolean(dialog);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !dialogOpen && editor && !editor.isDestroyed) {
      wasOpen.current = false;
      const frame = window.requestAnimationFrame(() => editor.commands.focus());
      return () => window.cancelAnimationFrame(frame);
    }
    wasOpen.current = dialogOpen;
  }, [dialogOpen, editor]);

  useEffect(() => {
    // false = not an edit: opening or locking the editor must never change the stored text.
    if (editor && !editor.isDestroyed && editor.isEditable === Boolean(disabled)) editor.setEditable(!disabled, false);
  }, [disabled, editor]);

  const saveFormula = (formula: FormulaValue) => {
    if (!editor) return;
    if (dialog?.mode === 'edit') {
      const { tr } = editor.state;
      editor.view.dispatch(tr.setNodeMarkup(dialog.pos, undefined, formula));
      editor.commands.focus();
    } else {
      editor.chain().focus().insertContent({ type: FORMULA_NODE, attrs: formula }).run();
    }
    setDialog(null);
  };

  const removeFormula = () => {
    if (!editor || dialog?.mode !== 'edit') return;
    editor.chain().focus().deleteRange({ from: dialog.pos, to: dialog.pos + 1 }).run();
    setDialog(null);
  };

  const issues = useMemo(() => findMathIssues(value), [value]);
  const minHeight = singleLine ? undefined : `${Math.max(1, rows) * 1.6 + 0.4}rem`;
  const toolButton =
    'inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs font-bold text-gray-300 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-40';

  return (
    <div className={`group rounded-xl border bg-gray-900 transition-colors focus-within:border-green-500 ${issues.length ? 'border-rose-500/60' : 'border-gray-700'} ${disabled ? 'opacity-60' : ''}`}>
      {/* One-line fields (options, answers) show the toolbar only while being edited. */}
      <div className={`${singleLine && !symbolsOpen ? 'hidden group-focus-within:flex' : 'flex'} flex-wrap items-center gap-0.5 border-b border-gray-800 px-1.5 py-1`}>
        <button type="button" className={toolButton} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={() => setDialog({ mode: 'new', tab: 'formula' })} title="Insert formula (Ctrl+M)">
          <span className="font-serif italic">∑</span> Formula
        </button>
        <button type="button" className={toolButton} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={() => setDialog({ mode: 'new', tab: 'chemistry' })} title="Insert chemical equation (Ctrl+Shift+M)">
          ⚗ Chemistry
        </button>
        <div className="relative">
          <button type="button" className={toolButton} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={() => setSymbolsOpen((open) => !open)} aria-expanded={symbolsOpen} title="Insert a symbol">
            Ω Symbols ▾
          </button>
          {symbolsOpen && (
            <div className="absolute left-0 top-8 z-30 grid w-64 grid-cols-7 gap-1 rounded-xl border border-gray-700 bg-gray-900 p-2 shadow-2xl" onMouseLeave={() => setSymbolsOpen(false)}>
              {SYMBOLS.map((symbol) => (
                <button
                  key={symbol}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    editor?.chain().focus().insertContent(symbol).run();
                    setSymbolsOpen(false);
                  }}
                  className="h-8 rounded-md text-base text-gray-100 hover:bg-green-500/15"
                >
                  {symbol}
                </button>
              ))}
            </div>
          )}
        </div>
        <span className="ml-auto hidden pr-1 text-[10px] text-gray-500 sm:inline">Click a formula to edit it</span>
      </div>
      <style>{EDITOR_CSS}</style>
      <div className="qg-math-editor qtext font-question px-3.5 py-2.5 text-base text-white" style={{ minHeight }}>
        <EditorContent editor={editor} />
      </div>
      {issues.length > 0 && (
        <p role="alert" className="border-t border-rose-500/30 px-3.5 py-1.5 text-xs font-semibold text-rose-300">
          {issues.length === 1 ? 'A formula has an error' : `${issues.length} formulas have errors`} — click the red formula to fix it ({issues[0].error}).
        </p>
      )}
      {dialog && (
        <FormulaDialog
          initial={dialog.mode === 'edit' ? dialog.value : null}
          startIn={dialog.mode === 'new' ? dialog.tab : undefined}
          subject={subject}
          onSave={saveFormula}
          onRemove={dialog.mode === 'edit' ? removeFormula : undefined}
          onClose={() => {
            setDialog(null);
            editor?.commands.focus();
          }}
        />
      )}
    </div>
  );
};

export default RichMathEditor;
