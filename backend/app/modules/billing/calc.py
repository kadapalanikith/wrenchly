"""Pure, deterministic bill calculation. All money is integer paise.

Rules (PRD D2/D3):
- line taxable = round(qty * unit_price) - line discount (never below 0)
- invoice-level discount is allocated across lines pro-rata by taxable value
  (largest remainder method) so per-line GST stays correct
- GST (registered garages): per line, rate in basis points, split equally CGST/SGST
  (intra-state only in MVP; odd paise go to SGST)
- round-off: total rounded half-up to the nearest rupee, only at invoice total
"""

from dataclasses import dataclass, field
from decimal import ROUND_HALF_UP, Decimal


@dataclass(frozen=True)
class LineIn:
    qty: Decimal
    unit_price_paise: int
    discount_paise: int = 0
    gst_rate_bp: int = 0


@dataclass
class LineOut:
    gross_paise: int
    line_discount_paise: int
    alloc_discount_paise: int
    taxable_paise: int
    tax_paise: int
    line_total_paise: int


@dataclass
class Totals:
    lines: list[LineOut] = field(default_factory=list)
    subtotal_paise: int = 0  # sum of gross
    discount_paise: int = 0  # line + invoice discounts
    taxable_paise: int = 0
    cgst_paise: int = 0
    sgst_paise: int = 0
    round_off_paise: int = 0
    total_paise: int = 0


class CalcError(ValueError):
    pass


def _round(d: Decimal) -> int:
    return int(d.quantize(Decimal(1), rounding=ROUND_HALF_UP))


def compute(
    lines: list[LineIn],
    *,
    gst_registered: bool,
    invoice_discount_paise: int = 0,
    invoice_discount_percent: Decimal | None = None,
) -> Totals:
    t = Totals()
    pre: list[tuple[int, int]] = []  # (gross, after line discount)
    for ln in lines:
        if ln.qty <= 0:
            raise CalcError("qty must be positive")
        if ln.unit_price_paise < 0 or ln.discount_paise < 0:
            raise CalcError("negative amounts are not allowed")
        gross = _round(Decimal(ln.qty) * ln.unit_price_paise)
        if ln.discount_paise > gross:
            raise CalcError("line discount exceeds line amount")
        pre.append((gross, gross - ln.discount_paise))

    base = sum(p[1] for p in pre)
    if invoice_discount_percent is not None:
        if not (0 <= invoice_discount_percent <= 100):
            raise CalcError("discount percent must be 0-100")
        inv_disc = _round(Decimal(base) * invoice_discount_percent / 100)
    else:
        inv_disc = invoice_discount_paise
    if inv_disc < 0 or inv_disc > base:
        raise CalcError("discount exceeds bill amount")

    # Largest-remainder allocation of invoice discount.
    allocs = [0] * len(pre)
    if inv_disc and base:
        exact = [Decimal(inv_disc) * p[1] / base for p in pre]
        allocs = [int(e) for e in exact]
        rem = inv_disc - sum(allocs)
        order = sorted(range(len(pre)), key=lambda i: exact[i] - allocs[i], reverse=True)
        for i in order[:rem]:
            allocs[i] += 1

    for (gross, after_line), ln, alloc in zip(pre, lines, allocs, strict=True):
        taxable = after_line - alloc
        rate = ln.gst_rate_bp if gst_registered else 0
        tax = _round(Decimal(taxable) * rate / 10000)
        t.lines.append(
            LineOut(gross, ln.discount_paise, alloc, taxable, tax, taxable + tax)
        )
        t.subtotal_paise += gross
        t.discount_paise += ln.discount_paise + alloc
        t.taxable_paise += taxable
        half = tax // 2
        t.cgst_paise += half
        t.sgst_paise += tax - half

    raw = t.taxable_paise + t.cgst_paise + t.sgst_paise
    rounded = _round(Decimal(raw) / 100) * 100
    t.round_off_paise = rounded - raw
    t.total_paise = rounded
    return t
