"""
Word equations (OMML) -> LaTeX, for importing teachers' Word files.

A question typed in Word's equation editor arrives as Office Math Markup. This
turns it into the LaTeX the Atlas formula editor, KaTeX and the exporters use,
so fractions, roots, limits, integrals, sums, matrices, vectors, accents,
brackets and chemistry come through exactly (not flattened to plain text).

    omml_to_latex(<m:oMath> element) -> "\\frac{a}{b}"   (or None if it can't)

The caller checks the result (qpg_core.check_latex) and falls back to the older
readable text when a formula can't be converted.
"""

import re

M_NS = "http://schemas.openxmlformats.org/officeDocument/2006/math"
W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"


def _m(tag):
    return "{%s}%s" % (M_NS, tag)


def _local(element):
    tag = element.tag if isinstance(element.tag, str) else ""
    return tag.split("}", 1)[-1]


def _child(element, tag):
    return element.find(_m(tag)) if element is not None else None


def _prop(element, pr_tag, tag, default=None):
    pr = _child(element, pr_tag)
    node = _child(pr, tag) if pr is not None else None

    if node is None:
        return default

    return node.get(_m("val"), default if default is not None else "")


def _on(element, pr_tag, tag):
    """An OMML on/off property: present without val, or val 1/on/true."""

    pr = _child(element, pr_tag)
    node = _child(pr, tag) if pr is not None else None

    if node is None:
        return False

    return node.get(_m("val"), "1").lower() in ("1", "on", "true")


# Unicode symbols Word writes as text -> LaTeX commands.
SYMBOLS = {
    "α": r"\alpha", "β": r"\beta", "γ": r"\gamma", "δ": r"\delta", "ε": r"\varepsilon", "ϵ": r"\epsilon",
    "ζ": r"\zeta", "η": r"\eta", "θ": r"\theta", "ϑ": r"\vartheta", "ι": r"\iota", "κ": r"\kappa",
    "λ": r"\lambda", "μ": r"\mu", "ν": r"\nu", "ξ": r"\xi", "π": r"\pi", "ϖ": r"\varpi", "ρ": r"\rho",
    "ϱ": r"\varrho", "σ": r"\sigma", "ς": r"\varsigma", "τ": r"\tau", "υ": r"\upsilon", "φ": r"\varphi",
    "ϕ": r"\phi", "χ": r"\chi", "ψ": r"\psi", "ω": r"\omega",
    "Γ": r"\Gamma", "Δ": r"\Delta", "Θ": r"\Theta", "Λ": r"\Lambda", "Ξ": r"\Xi", "Π": r"\Pi",
    "Σ": r"\Sigma", "Υ": r"\Upsilon", "Φ": r"\Phi", "Ψ": r"\Psi", "Ω": r"\Omega",
    "×": r"\times", "÷": r"\div", "±": r"\pm", "∓": r"\mp", "·": r"\cdot", "⋅": r"\cdot", "∙": r"\cdot",
    "−": "-", "–": "-", "≤": r"\leq", "≥": r"\geq", "≠": r"\neq", "≈": r"\approx", "≅": r"\cong",
    "≡": r"\equiv", "∝": r"\propto", "∼": r"\sim", "≪": r"\ll", "≫": r"\gg", "∞": r"\infty",
    "∂": r"\partial", "∇": r"\nabla", "ℏ": r"\hbar", "∠": r"\angle", "△": r"\triangle", "°": r"^{\circ}",
    "′": r"'", "″": r"''", "∈": r"\in", "∉": r"\notin", "∋": r"\ni", "⊂": r"\subset", "⊆": r"\subseteq",
    "⊃": r"\supset", "⊇": r"\supseteq", "∪": r"\cup", "∩": r"\cap", "∅": r"\emptyset", "∀": r"\forall",
    "∃": r"\exists", "∄": r"\nexists", "¬": r"\neg", "∧": r"\wedge", "∨": r"\vee", "⊕": r"\oplus",
    "⊗": r"\otimes", "⊥": r"\perp", "∥": r"\parallel", "∣": r"\mid", "∴": r"\therefore", "∵": r"\because",
    "→": r"\rightarrow", "←": r"\leftarrow", "↔": r"\leftrightarrow", "⇒": r"\Rightarrow",
    "⇐": r"\Leftarrow", "⇔": r"\Leftrightarrow", "⟶": r"\longrightarrow", "⟵": r"\longleftarrow",
    "⇌": r"\rightleftharpoons", "⇋": r"\leftrightharpoons", "↑": r"\uparrow", "↓": r"\downarrow",
    "↦": r"\mapsto", "…": r"\ldots", "⋯": r"\cdots", "⋮": r"\vdots", "⋱": r"\ddots",
    "ℝ": r"\mathbb{R}", "ℕ": r"\mathbb{N}", "ℤ": r"\mathbb{Z}", "ℚ": r"\mathbb{Q}", "ℂ": r"\mathbb{C}",
    "⌊": r"\lfloor", "⌋": r"\rfloor", "⌈": r"\lceil", "⌉": r"\rceil", "⟨": r"\langle", "⟩": r"\rangle",
    "∑": r"\sum", "∏": r"\prod", "∫": r"\int", "∬": r"\iint", "∭": r"\iiint", "∮": r"\oint",
    "√": r"\surd", "%": r"\%", "#": r"\#", "&": r"\&", "$": r"\$", "_": r"\_", "{": r"\{", "}": r"\}",
    "~": r"\sim", "\\": r"\backslash", "\u2061": "", "\u2062": "", "\u2063": "", "\u200b": "",
    "\u00a0": " ", "\u2009": r"\,", "\u2005": r"\:", "\u2002": r"\;", "\u2003": r"\quad",
}

FUNCTIONS = {
    "sin", "cos", "tan", "cot", "sec", "csc", "sinh", "cosh", "tanh", "coth", "arcsin", "arccos",
    "arctan", "log", "ln", "lg", "exp", "lim", "max", "min", "sup", "inf", "det", "gcd", "deg", "arg",
    "dim", "ker", "Pr", "limsup", "liminf",
}

NARY = {
    "∑": r"\sum", "∏": r"\prod", "∐": r"\coprod", "∫": r"\int", "∬": r"\iint", "∭": r"\iiint",
    "∮": r"\oint", "⋃": r"\bigcup", "⋂": r"\bigcap", "⋁": r"\bigvee", "⋀": r"\bigwedge",
}

ACCENTS = {
    "\u20d7": r"\vec", "\u20d1": r"\vec", "\u0302": r"\hat", "\u0303": r"\tilde", "\u0307": r"\dot",
    "\u0308": r"\ddot", "\u0304": r"\bar", "\u0305": r"\bar", "\u030c": r"\check", "\u0301": r"\acute",
    "\u0300": r"\grave", "\u0306": r"\breve", "\u030a": r"\mathring", "→": r"\vec", "^": r"\hat",
    "~": r"\tilde", "¯": r"\bar", "˙": r"\dot", "¨": r"\ddot",
}

FENCES = {
    "(": "(", ")": ")", "[": "[", "]": "]", "{": r"\{", "}": r"\}", "|": "|", "‖": r"\|",
    "⟨": r"\langle", "⟩": r"\rangle", "〈": r"\langle", "〉": r"\rangle", "⌊": r"\lfloor",
    "⌋": r"\rfloor", "⌈": r"\lceil", "⌉": r"\rceil", "": ".",
}


def _text_latex(text, upright):
    """One run's text."""

    if not text:
        return ""

    stripped = text.strip()

    # Function names are upright operators whether or not Word marked them so.
    if stripped in FUNCTIONS and stripped not in ("deg", "arg", "Pr") or (upright and stripped in FUNCTIONS):
        return "\\" + stripped + " "

    if upright and re.fullmatch(r"[A-Za-z][A-Za-z ]*", stripped) and len(stripped) > 1:
        return r"\text{%s}" % text

    out = []

    for ch in text:
        mapped = SYMBOLS.get(ch)

        if mapped is not None:
            out.append(mapped + (" " if mapped.startswith("\\") and mapped[-1].isalpha() else ""))
        elif ch == " ":
            out.append(r"\ " if upright else " ")
        else:
            out.append(ch)

    latex = "".join(out)

    if upright and re.fullmatch(r"[A-Za-z]+", stripped):
        return r"\mathrm{%s}" % latex

    return latex


def _run(element):
    text = "".join(t.text or "" for t in element.iter(_m("t")))
    rpr = _child(element, "rPr")
    upright = False

    if rpr is not None:
        if _child(rpr, "nor") is not None:
            upright = True
        sty = _child(rpr, "sty")
        if sty is not None and sty.get(_m("val")) in ("p", "b"):
            upright = True

    return _text_latex(text, upright)


def _group(latex):
    latex = latex.strip()
    return "{%s}" % latex


def _arg(element, tag):
    return _children(_child(element, tag))


def _children(element):
    if element is None:
        return ""

    parts = []

    for child in element:
        if not isinstance(child.tag, str) or _local(child).endswith("Pr"):
            continue

        parts.append(convert(child))

    return "".join(parts)


def _base_is_function(latex):
    return latex.strip().lstrip("\\").strip() in FUNCTIONS


def convert(element):
    name = _local(element)

    if name == "r":
        return _run(element)

    if name in ("oMath", "e", "num", "den", "sub", "sup", "deg", "lim", "fName", "box", "borderBox_inner"):
        return _children(element)

    if name == "oMathPara":
        return r" \\ ".join(convert(math) for math in element.findall(_m("oMath")))

    if name == "f":
        num, den = _arg(element, "num"), _arg(element, "den")
        kind = _prop(element, "fPr", "type", "bar")

        if kind == "noBar":
            return r"{%s \atop %s}" % (num.strip(), den.strip())

        if kind == "lin":
            return "%s/%s" % (_group(num), _group(den))

        return r"\frac%s%s" % (_group(num), _group(den))

    if name == "sSup":
        return "%s^%s" % (_group(_arg(element, "e")), _group(_arg(element, "sup")))

    if name == "sSub":
        return "%s_%s" % (_group(_arg(element, "e")), _group(_arg(element, "sub")))

    if name == "sSubSup":
        return "%s_%s^%s" % (
            _group(_arg(element, "e")), _group(_arg(element, "sub")), _group(_arg(element, "sup"))
        )

    if name == "sPre":
        return "{}_%s^%s%s" % (
            _group(_arg(element, "sub")), _group(_arg(element, "sup")), _group(_arg(element, "e"))
        )

    if name == "rad":
        degree = _arg(element, "deg").strip()
        body = _arg(element, "e")

        if _on(element, "radPr", "degHide") or not degree:
            return r"\sqrt%s" % _group(body)

        return r"\sqrt[%s]%s" % (degree, _group(body))

    if name == "d":
        begin = _prop(element, "dPr", "begChr", "(")
        end = _prop(element, "dPr", "endChr", ")")
        separator = _prop(element, "dPr", "sepChr", "|")
        items = [_children(e) for e in element.findall(_m("e"))]
        separator_latex = FENCES.get(separator, separator) if separator != "|" else r"\mid "
        inner = separator_latex.join(items) if len(items) > 1 else (items[0] if items else "")
        return r"\left%s %s \right%s" % (FENCES.get(begin, begin or "."), inner, FENCES.get(end, end or "."))

    if name == "nary":
        symbol = _prop(element, "naryPr", "chr", "∫")
        command = NARY.get(symbol, SYMBOLS.get(symbol, symbol))
        latex = command

        if not _on(element, "naryPr", "subHide"):
            sub = _arg(element, "sub").strip()
            if sub:
                latex += "_" + _group(sub)

        if not _on(element, "naryPr", "supHide"):
            sup = _arg(element, "sup").strip()
            if sup:
                latex += "^" + _group(sup)

        return latex + " " + _arg(element, "e")

    if name == "func":
        return _arg(element, "fName").strip() + " " + _arg(element, "e")

    if name == "limLow":
        base = _arg(element, "e").strip()
        limit = _arg(element, "lim")

        if _base_is_function(base):
            return "%s_%s" % (base.rstrip(), _group(limit))

        return r"\underset%s%s" % (_group(limit), _group(base))

    if name == "limUpp":
        return r"\overset%s%s" % (_group(_arg(element, "lim")), _group(_arg(element, "e")))

    if name == "acc":
        symbol = _prop(element, "accPr", "chr", "\u0302")
        base = _arg(element, "e")
        command = ACCENTS.get(symbol, r"\hat")

        if command == r"\vec" and len(re.sub(r"\\[A-Za-z]+|[{}\s]", "x", base)) > 1:
            return r"\overrightarrow%s" % _group(base)

        if command in (r"\hat", r"\tilde", r"\bar") and len(base.strip()) > 1 and not base.strip().startswith("\\"):
            command = {r"\hat": r"\widehat", r"\tilde": r"\widetilde", r"\bar": r"\overline"}[command]

        return command + _group(base)

    if name == "bar":
        position = _prop(element, "barPr", "pos", "bot")
        return (r"\overline" if position == "top" else r"\underline") + _group(_arg(element, "e"))

    if name == "groupChr":
        symbol = _prop(element, "groupChrPr", "chr", "⏟")
        position = _prop(element, "groupChrPr", "pos", "bot")
        base = _arg(element, "e")

        if symbol == "⏟":
            return r"\underbrace" + _group(base)

        if symbol == "⏞":
            return r"\overbrace" + _group(base)

        mark = SYMBOLS.get(symbol, symbol)
        return (r"\overset" if position == "top" else r"\underset") + _group(mark) + _group(base)

    if name == "m":
        rows = []

        for row in element.findall(_m("mr")):
            rows.append(" & ".join(_children(cell) for cell in row.findall(_m("e"))))

        return r"\begin{matrix}%s\end{matrix}" % r" \\ ".join(rows)

    if name == "eqArr":
        rows = [_children(e) for e in element.findall(_m("e"))]
        return r"\begin{matrix}%s\end{matrix}" % r" \\ ".join(rows)

    if name == "borderBox":
        return r"\boxed" + _group(_arg(element, "e"))

    if name == "phant":
        hidden = _child(_child(element, "phantPr"), "show") is not None and not _on(element, "phantPr", "show")
        return "" if hidden else _arg(element, "e")

    if name in ("ctrlPr", "argPr") or name.endswith("Pr"):
        return ""

    # Anything else (w:r inside math, smartTags, …): its text / children.
    if name == "t":
        return _text_latex(element.text or "", False)

    return _children(element)


def omml_to_latex(element):
    """LaTeX for one <m:oMath> / <m:oMathPara>, or None on failure."""

    try:
        latex = convert(element)
    except Exception:  # noqa: BLE001 — unknown structures fall back to text
        return None

    latex = re.sub(r"\s+", " ", latex).strip()
    return latex or None
