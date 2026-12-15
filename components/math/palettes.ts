// Ready-made formulas and symbols for the formula dialog, grouped by subject.
// `tex` is inserted into the visual editor (#0 / #? are MathLive placeholders the admin types into).

export interface PaletteItem {
  label: string; // shown on the button (rendered with KaTeX when `preview` is set)
  tex: string;
  preview?: string; // LaTeX to render on the button
  title: string; // tooltip / screen-reader name
}

export interface PaletteGroup {
  name: string;
  items: PaletteItem[];
}

const t = (title: string, tex: string, preview = tex.replace(/#[0?]/g, '\\square')): PaletteItem => ({ label: title, tex, preview, title });

export const MATHS: PaletteGroup[] = [
  {
    name: 'Structures',
    items: [
      t('Fraction', '\\frac{#0}{#?}'),
      t('Square root', '\\sqrt{#0}'),
      t('nth root', '\\sqrt[#?]{#0}'),
      t('Power', '#0^{#?}'),
      t('Subscript', '#0_{#?}'),
      t('Brackets', '\\left(#0\\right)'),
      t('Absolute value', '\\left|#0\\right|'),
      t('Integral', '\\int_{#?}^{#?} #0 \\, dx'),
      t('Sum', '\\sum_{#?}^{#?} #0'),
      t('Limit', '\\lim_{#? \\to #?} #0'),
      t('Derivative', '\\frac{d#0}{d#?}'),
      t('Matrix 2×2', '\\begin{bmatrix}#0 & #?\\\\ #? & #?\\end{bmatrix}'),
      t('Determinant', '\\begin{vmatrix}#0 & #?\\\\ #? & #?\\end{vmatrix}'),
      t('Log', '\\log_{#?} #0'),
      t('sin', '\\sin #0'),
      t('Binomial', '\\binom{#0}{#?}'),
    ],
  },
  {
    name: 'Symbols',
    items: ['\\pi', '\\theta', '\\alpha', '\\beta', '\\infty', '\\pm', '\\times', '\\div', '\\le', '\\ge', '\\ne', '\\approx', '\\propto', '\\angle', '\\perp', '\\parallel', '\\in', '\\cup', '\\cap', '\\Rightarrow'].map((tex) => t(tex.slice(1), tex)),
  },
];

export const PHYSICS: PaletteGroup[] = [
  {
    name: 'Physics',
    items: [
      t('Vector', '\\vec{#0}'),
      t('Unit vector', '\\hat{#0}'),
      t('Magnitude', '\\left|\\vec{#0}\\right|'),
      t('Dimensions', '[\\mathrm{M}^{#?}\\mathrm{L}^{#?}\\mathrm{T}^{#?}]'),
      t('Unit', '\\,\\mathrm{#0}'),
      t('m s⁻²', '\\,\\mathrm{m\\,s^{-2}}'),
      t('× 10ⁿ', '\\times 10^{#0}'),
      t('Δ', '\\Delta #0'),
      t('Partial', '\\frac{\\partial #0}{\\partial #?}'),
      t('Degree', '#0^{\\circ}'),
      t('ħ', '\\hbar'),
      t('λ', '\\lambda'),
      t('μ', '\\mu'),
      t('ω', '\\omega'),
      t('Ω', '\\Omega'),
      t('ε₀', '\\varepsilon_{0}'),
    ],
  },
];

/** Chemistry snippets for the chemistry tab (mhchem syntax, typed into a text box). */
export const CHEMISTRY: { label: string; insert: string; title: string }[] = [
  { label: '→', insert: ' -> ', title: 'Reaction arrow' },
  { label: '⇌', insert: ' <=> ', title: 'Equilibrium' },
  { label: '→ Δ', insert: ' ->[\\Delta] ', title: 'Arrow with heat' },
  { label: '→ cat', insert: ' ->[catalyst] ', title: 'Arrow with condition' },
  { label: '↑', insert: ' ^ ', title: 'Gas evolved' },
  { label: '↓', insert: ' v ', title: 'Precipitate' },
  { label: '(s)', insert: '(s)', title: 'Solid' },
  { label: '(l)', insert: '(l)', title: 'Liquid' },
  { label: '(g)', insert: '(g)', title: 'Gas' },
  { label: '(aq)', insert: '(aq)', title: 'Aqueous' },
  { label: 'X⁺', insert: '^+', title: 'Positive charge' },
  { label: 'X²⁻', insert: '^2-', title: 'Charge (e.g. 2−)' },
  { label: '·', insert: ' * ', title: 'Water of crystallisation (·)' },
  { label: 'ᴬ₂X', insert: '^{A}_{Z}', title: 'Isotope (mass / atomic number)' },
  { label: '+', insert: ' + ', title: 'Plus' },
  { label: 'e⁻', insert: 'e-', title: 'Electron' },
];

export const CHEMISTRY_EXAMPLES = ['2H2 + O2 -> 2H2O', 'N2 + 3H2 <=> 2NH3', 'CaCO3(s) ->[\\Delta] CaO(s) + CO2(g)', 'SO4^2-', 'CuSO4 * 5H2O'];

export const PALETTES = { Maths: MATHS, Physics: PHYSICS } as const;
