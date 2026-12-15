"""
Bulk upload: reads an Atlas question Word file (one two-column table per
question: #Grade*, #Subject*, … #Question*, #Option 1-4*, #Key*, …) into
question-bank rows.

Same table format and row shape as the original parser service
(docx-parser-service/), with one upgrade: equations typed in Word's equation
editor come through as LaTeX formulas ($…$) — fractions, roots, limits,
integrals, sums, matrices, vectors, accents and brackets kept exactly —
instead of being flattened to text. A formula that can't be converted falls
back to the older readable text, so nothing is ever lost.
"""

import base64
import io
import os
import re

from docx import Document

import qpg_core as core
from omml_latex import omml_to_latex

R_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
W_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
M_NS = "http://schemas.openxmlformats.org/officeDocument/2006/math"

MIME = {
    "png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg", "gif": "image/gif",
    "svg": "image/svg+xml", "webp": "image/webp", "bmp": "image/bmp", "wmf": "image/wmf",
    "emf": "image/emf", "bin": "application/octet-stream",
}
SKILL_TYPES = ["Understanding", "Knowledge Based", "Application", "Analytical"]


def _local(element):
    tag = element.tag if isinstance(element.tag, str) else ""
    return tag.split("}", 1)[-1]


def _data_url(blob, ext):
    ext = (ext or "png").lower().replace(".", "")
    return f"data:{MIME.get(ext, f'image/{ext}')};base64,{base64.b64encode(blob).decode('ascii')}"


def clean_key(raw):
    return (raw or "").replace("\xa0", " ").strip().lstrip("#").rstrip("*").strip().lower()


def parse_option_number(key):
    match = re.search(r"option\s*(\d+)", key, re.I)
    return int(match.group(1)) - 1 if match else None


def _dedupe(items):
    seen, out = set(), []

    for item in items:
        if item and item not in seen:
            seen.add(item)
            out.append(item)

    return out


def image_map(document):
    """Relationship id -> data URL for every image in the file (incl. MathType previews)."""

    found = {}

    for part in document.part.package.iter_parts():
        for rel_id, rel in part.rels.items():
            try:
                if "image" in rel.reltype and rel_id not in found:
                    target = rel.target_part
                    ext = os.path.splitext(target.partname)[1].replace(".", "").lower() or "png"
                    found[rel_id] = _data_url(target.blob, ext)
            except Exception:  # noqa: BLE001 — external / broken image links are skipped
                continue

    return found


# ── Formulas ──────────────────────────────────────────────────────────────────

def _legacy_math_text(node):
    """The original parser's readable text for a formula (fallback)."""

    tag = _local(node)
    m = lambda name: node.find(f"{{{M_NS}}}{name}")  # noqa: E731
    text = lambda child: _legacy_math_text(child) if child is not None else ""  # noqa: E731

    if tag == "f":
        return f"[FRAC]{text(m('num'))}[SEP]{text(m('den'))}[/FRAC]"
    if tag == "sSup":
        return f"{text(m('e'))}[SUP]{text(m('sup'))}[/SUP]"
    if tag == "sSub":
        return f"{text(m('e'))}[SUB]{text(m('sub'))}[/SUB]"
    if tag == "sSubSup":
        return f"{text(m('e'))}[SUB]{text(m('sub'))}[/SUB][SUP]{text(m('sup'))}[/SUP]"
    if tag == "rad":
        degree = text(m("deg")).strip()
        return f"[SUP]{degree}[/SUP]√({text(m('e'))})" if degree else f"√({text(m('e'))})"
    if tag == "r":
        return "".join(t.text or "" for t in node.iter(f"{{{M_NS}}}t"))

    return "".join(_legacy_math_text(child) for child in node if isinstance(child.tag, str) and not _local(child).endswith("Pr"))


def formula_text(node):
    """$LaTeX$ for a Word equation (checked), else the older readable text."""

    display = _local(node) == "oMathPara"
    latex = omml_to_latex(node)

    if latex and core.check_latex(latex):
        return f"$${latex}$$" if display else f"${latex}$"

    maths = node.findall(f"{{{M_NS}}}oMath") if display else [node]
    return " ".join(_legacy_math_text(math).strip() for math in maths).strip()


# ── Cells ─────────────────────────────────────────────────────────────────────

def _run_text(run):
    parts = []

    for child in run:
        name = _local(child)

        if name == "t" and child.text:
            parts.append(child.text)
        elif name == "tab":
            parts.append(" ")
        elif name in ("br", "cr"):
            parts.append("\n")

    text = "".join(parts)
    vert = run.find(f"{{{W_NS}}}rPr/{{{W_NS}}}vertAlign")
    align = vert.get(f"{{{W_NS}}}val") if vert is not None else None

    if text.strip() and align == "superscript":
        return f"[SUP]{text}[/SUP]"
    if text.strip() and align == "subscript":
        return f"[SUB]{text}[/SUB]"

    return text


def _run_images(run, images):
    found = []

    for node in run.iter():
        name = _local(node)
        rid = None

        if name == "blip":
            rid = node.get(f"{{{R_NS}}}embed")
        elif name == "imagedata":
            rid = node.get(f"{{{R_NS}}}id")

        if rid and rid in images:
            found.append(images[rid])

    return found


def _walk_parts(container, images, state):
    """[(kind, text)] of a paragraph (or any run container), in order; kind is text/formula."""

    parts = []

    for child in container:
        name = _local(child)

        if name == "r":
            parts.append(("text", _run_text(child)))
            state["images"].extend(_run_images(child, images))

            if child.xpath(".//*[local-name()='OLEObject' or local-name()='object']"):
                state["has_object"] = True
        elif name in ("oMath", "oMathPara"):
            state["has_omml"] = True
            parts.append(("formula", formula_text(child)))
        elif name in ("hyperlink", "ins", "smartTag", "sdt", "sdtContent", "fldSimple", "customXml"):
            parts.extend(_walk_parts(child, images, state))

    return parts


def _walk(container, images, state):
    """
    Text of a paragraph. Dollar signs the teacher typed are kept as typed when
    they already mark LaTeX formulas ("$\\frac{a}{b}$"); otherwise they are
    real dollar signs (prices) and are escaped, so they can't pair up with
    the $…$ of a converted Word equation.
    """

    parts = _walk_parts(container, images, state)
    typed = "".join(text for kind, text in parts if kind == "text")

    if "$" in typed and not core.has_latex_math(typed):
        parts = [(kind, text.replace("$", "\\$") if kind == "text" else text) for kind, text in parts]

    return "".join(text for _, text in parts)


def _nested_table_text(table, images, state):
    rows = []

    for row in table.findall(f"{{{W_NS}}}tr"):
        cells = []

        for cell in row.findall(f"{{{W_NS}}}tc"):
            paragraphs = [_walk(p, images, state).strip() for p in cell.findall(f".//{{{W_NS}}}p")]
            cells.append(" ".join(p for p in paragraphs if p))

        cells = [c for c in cells if c.strip()]

        if cells:
            rows.append(" | ".join(cells))

    return "\n".join(rows)


def cell_content(cell, images):
    state = {"images": [], "has_omml": False, "has_object": False}
    lines = []

    for paragraph in cell.paragraphs:
        text = re.sub(r" {2,}", " ", _walk(paragraph._p, images, state)).strip()

        if text:
            lines.append(text)

    for nested in cell._tc.findall(f".//{{{W_NS}}}tbl"):
        text = _nested_table_text(nested, images, state)

        if text.strip():
            lines.append(text)

    text = "\n".join(lines).strip()
    found = _dedupe(state["images"])
    warnings = []

    if state["has_omml"] and not text and not found:
        warnings.append("Math equation detected but could not be extracted as text.")

    if state["has_object"] and not text and not found:
        warnings.append(
            "Embedded MathType object detected but could not be extracted. "
            "Consider retyping using Word's native equation editor."
        )

    return {"text": text, "images": found, "has_object": state["has_object"], "has_omml": state["has_omml"], "warnings": warnings}


def _merge_markers(text):
    return (text or "").replace("[/SUP][SUP]", "").replace("[/SUB][SUB]", "")


def _tidy(value):
    return _merge_markers(re.sub(r" {2,}", " ", (value or "").replace(" ", " ")).strip())


# ── Tables -> rows ────────────────────────────────────────────────────────────

def parse_bulk_docx(data):
    """(rows, errors, unresolved_object_count) — the original parser's response shape."""

    document = Document(io.BytesIO(data))
    images = image_map(document)
    rows, errors, unresolved = [], [], 0

    for table_index, table in enumerate(document.tables):
        item = {
            "grade": "", "subject": "", "topic": "", "sub_topic": "", "skill_type": "", "question_type": "",
            "difficulty": "Medium", "question": "", "inline_images": [], "imageUrl": None, "question_code": "",
            "marks": 4, "explanation": "", "options": [], "option_images": [], "option_inline_images": [],
            "answer": "", "answer_index": None, "source": "", "remarks": "",
            "parser_meta": {
                "unresolved_question_object": False, "unresolved_option_objects": [False] * 4,
                "unresolved_math_objects": 0, "has_omml": False, "option_has_omml": [False] * 4, "warnings": [],
            },
        }
        correct = None

        for row in table.rows:
            cells = row.cells

            if len(cells) < 2:
                continue

            key = clean_key(cell_content(cells[0], images)["text"])
            value = cell_content(cells[1], images)
            text, found = value["text"], value["images"]
            meta = item["parser_meta"]

            if key == "grade":
                item["grade"] = text
            elif key == "subject":
                item["subject"] = text
            elif key == "topic":
                item["topic"] = text
            elif key in ("sub-topic", "sub topic", "sub_topic"):
                item["sub_topic"] = text
            elif key == "skill type":
                item["skill_type"] = text
            elif key in ("question type", "question skill type"):
                item["question_type"] = text

                if not item["skill_type"] and text in SKILL_TYPES:
                    item["skill_type"] = text
            elif key in ("question difficulty", "difficulty"):
                item["difficulty"] = text or "Medium"
            elif key == "question":
                item["question"], item["inline_images"] = text, found
                item["imageUrl"] = found[0] if found else None
                meta["has_omml"] = bool(value["has_omml"])
                meta["warnings"].extend(value["warnings"])

                if (value["has_object"] or value["has_omml"]) and not text and not found:
                    meta["unresolved_question_object"] = True
                    unresolved += 1
            elif key == "explanation":
                item["explanation"] = text
            elif key == "source":
                item["source"] = text
            elif key in ("remarks", "remark"):
                item["remarks"] = text
            elif key in ("question id/code", "question id", "question_code", "question code"):
                item["question_code"] = text
            elif key == "marks":
                try:
                    item["marks"] = int(text)
                except ValueError:
                    item["marks"] = 4
            elif key.startswith("option"):
                index = parse_option_number(key)

                if index is not None and 0 <= index <= 3:
                    for field, blank in (("options", ""), ("option_images", None), ("option_inline_images", [])):
                        while len(item[field]) <= index:
                            item[field].append(list(blank) if isinstance(blank, list) else blank)

                    item["options"][index] = text
                    item["option_images"][index] = found[0] if found else None
                    item["option_inline_images"][index] = found
                    meta["option_has_omml"][index] = bool(value["has_omml"])
                    meta["warnings"].extend(f"Option {index + 1}: {w}" for w in value["warnings"])

                    if (value["has_object"] or value["has_omml"]) and not text and not found:
                        meta["unresolved_option_objects"][index] = True
                        unresolved += 1
            elif key in ("key", "answer key", "correct option"):
                try:
                    correct = int(re.sub(r"[^\d]", "", text) or "x") - 1
                except ValueError:
                    letter = text.strip().upper()
                    correct = "ABCD".index(letter) if letter in ("A", "B", "C", "D") else None

        size = max(len(item["options"]), len(item["option_images"]), len(item["option_inline_images"]), 4)

        while len(item["options"]) < size:
            item["options"].append("")
        while len(item["option_images"]) < size:
            item["option_images"].append(None)
        while len(item["option_inline_images"]) < size:
            item["option_inline_images"].append([])

        item["parser_meta"]["unresolved_math_objects"] = unresolved

        if correct is not None and 0 <= correct < len(item["options"]):
            item["answer_index"] = correct
            item["answer"] = item["options"][correct]
        else:
            errors.append(f"Table {table_index + 1}: Invalid/missing Key (correct option number).")

        item["parser_meta"]["warnings"] = _dedupe(item["parser_meta"]["warnings"])

        for field in ("question", "explanation", "answer", "source", "remarks"):
            item[field] = _tidy(item[field])

        item["options"] = [_tidy(option) if isinstance(option, str) else option for option in item["options"]]
        rows.append(item)

    return rows, errors, unresolved
