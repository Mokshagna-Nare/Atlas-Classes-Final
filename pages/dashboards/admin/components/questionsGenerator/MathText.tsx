import React from 'react';
import { RichMathText, stripMathMarkers } from '../../../../../utils/renderMath';
import { toMathText } from '../../../../../utils/math/legacy';

// Shows generator text the same way the question bank and the student test page do: the
// generator's x^{2} / H_{2}O (and any "Atlas Math Text" $…$ formulas) are typeset with KaTeX
// through the shared renderer, so what the admin reviews is exactly what students will see.
const MathText: React.FC<{ text?: string | null; className?: string }> = ({ text, className }) => (
  <span className={`whitespace-pre-wrap ${className || ''}`}>
    <RichMathText text={toMathText(String(text ?? ''))} />
  </span>
);

// Regex for the old caret notation (kept for plainMath below).
const TOKEN = /\^\{([^{}]*)\}|_\{([^{}]*)\}|\^(-?[A-Za-z0-9+]+)|_([A-Za-z0-9]+)/g;

const SUPERSCRIPT: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '(': '⁽', ')': '⁾', n: 'ⁿ',
};
const SUBSCRIPT: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '+': '₊', '-': '₋', '(': '₍', ')': '₎',
};
const mapChars = (chars: string, table: Record<string, string>) => Array.from(chars).map((c) => table[c] ?? c).join('');

// Plain-text version for places that can't hold markup (dropdown options).
export const plainMath = (text?: string | null) =>
  stripMathMarkers(toMathText(String(text ?? ''))) || legacyPlain(text);

const legacyPlain = (text?: string | null) =>
  String(text ?? '').replace(TOKEN, (_m, supBraced, subBraced, sup, sub) =>
    supBraced !== undefined || sup !== undefined
      ? mapChars(supBraced ?? sup, SUPERSCRIPT)
      : mapChars(subBraced ?? sub, SUBSCRIPT),
  );

export default MathText;
