"""Deterministic post-validation (docs/03-architecture.md §6): any value not supported by the
transcript is dropped. Money, phone, quantity and odometer digits must literally appear."""

import re

from app.modules.voice.schemas import Extraction, Grounded

_UNITS = {w: i for i, w in enumerate(
    "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen "
    "seventeen eighteen nineteen".split())}
_TENS = {w: 10 * (i + 2) for i, w in enumerate("twenty thirty forty fifty sixty seventy eighty ninety".split())}
_SCALES = {"hundred": 100, "thousand": 1000, "lakh": 100000}


def words_to_digits(text: str) -> str:
    """'labour five hundred rupees' -> 'labour 500 rupees' (English number words only)."""
    tokens = re.split(r"(\s+|-)", text)
    out: list[str] = []
    cur, total, in_num, pending_ws = 0, 0, False, ""

    def flush():
        nonlocal cur, total, in_num, pending_ws
        if in_num:
            out.append(str(total + cur) + pending_ws)
        cur, total, in_num, pending_ws = 0, 0, False, ""

    for tok in tokens:
        w = tok.lower().strip()
        if w in _UNITS or w in _TENS:
            cur += _UNITS.get(w, 0) + _TENS.get(w, 0)
            in_num = True
        elif w in _SCALES and in_num:
            if _SCALES[w] == 100:
                cur *= 100
            else:
                total += cur * _SCALES[w]
                cur = 0
        elif w in ("", "-") or (w == "and" and in_num):
            if not in_num:
                out.append(tok)
            elif w == "":
                pending_ws = tok
        else:
            flush()
            out.append(tok)
    flush()
    return re.sub(r"\s+", " ", "".join(out)).strip()


def normalise(text: str) -> str:
    return re.sub(r"\s+", " ", words_to_digits(text).lower()).strip()


def _digits(s: str) -> str:
    return re.sub(r"\D", "", s)


def _alnum(s: str) -> str:
    return re.sub(r"[^A-Za-z0-9]", "", s).upper()


class Grounder:
    def __init__(self, transcript: str):
        self.norm = normalise(transcript)
        self.alnum = _alnum(self.norm)
        self.digits_runs = [re.sub(r"[,\s]", "", m) for m in re.findall(r"\d[\d,\s]*\d|\d", self.norm)]
        self.dropped: list[str] = []

    def has_evidence(self, g: Grounded) -> bool:
        ev = normalise(g.evidence)
        return bool(ev) and ev in self.norm

    def text(self, g: Grounded | None, label: str) -> Grounded | None:
        if g is None:
            return None
        if not self.has_evidence(g):
            self.dropped.append(label)
            return None
        return g

    def number(self, g: Grounded | None, label: str) -> Grounded | None:
        if g is None:
            return None
        d = _digits(words_to_digits(g.value))
        if not d or not self.has_evidence(g) or d not in _digits(normalise(g.evidence)) or not any(d in r for r in self.digits_runs):
            self.dropped.append(label)
            return None
        return Grounded(value=d, evidence=g.evidence)

    def reg(self, g: Grounded | None) -> Grounded | None:
        if g is None:
            return None
        v = _alnum(g.value)
        if len(v) < 4 or v not in self.alnum:
            self.dropped.append("reg_no")
            return None
        return Grounded(value=v, evidence=g.evidence)


def validate(ex: Extraction, transcript: str) -> tuple[Extraction, list[str]]:
    gr = Grounder(transcript)
    out = Extraction(
        reg_no=gr.reg(ex.reg_no),
        make_model=gr.text(ex.make_model, "make_model"),
        customer_name=gr.text(ex.customer_name, "customer_name"),
        customer_phone=gr.number(ex.customer_phone, "customer_phone"),
        odometer_km=gr.number(ex.odometer_km, "odometer_km"),
        complaints=[c for c in (gr.text(c, "complaint") for c in ex.complaints) if c],
    )
    if out.customer_phone and not re.fullmatch(r"[6-9]\d{9}", out.customer_phone.value[-10:]):
        gr.dropped.append("customer_phone")
        out.customer_phone = None
    for w in ex.work_items:
        desc = gr.text(w.description, "work_item")
        if desc is None:
            continue
        w2 = w.model_copy(update={"description": desc, "qty": gr.number(w.qty, "qty"), "price_rupees": gr.number(w.price_rupees, "price")})
        out.work_items.append(w2)
    return out, gr.dropped
