from decimal import Decimal

import pytest

from app.lib.money import rupees
from app.lib.normalize import format_reg, normalize_phone, normalize_reg, reg_looks_valid
from app.modules.billing.calc import CalcError, LineIn, compute


def L(qty, price, disc=0, gst=0):
    return LineIn(Decimal(qty), price, disc, gst)


def test_simple_total_no_gst():
    t = compute([L(1, 42000), L(1, 35000), L(1, 50000)], gst_registered=False)
    assert t.subtotal_paise == 127000 and t.total_paise == 127000 and t.cgst_paise == 0


def test_invoice_discount_amount_and_allocation_sums_exactly():
    t = compute([L(1, 42000), L(1, 35000), L(1, 50000)], gst_registered=False, invoice_discount_paise=7000)
    assert t.total_paise == 120000
    assert sum(ln.alloc_discount_paise for ln in t.lines) == 7000
    assert sum(ln.taxable_paise for ln in t.lines) == 120000


def test_percent_discount():
    t = compute([L(2, 10000)], gst_registered=False, invoice_discount_percent=Decimal(10))
    assert t.discount_paise == 2000 and t.total_paise == 18000


def test_gst_split_and_round_off():
    # 18% on ₹333.33 => 59.9994 -> 60.00 tax; total 393.33 -> round to 393
    t = compute([L(1, 33333, gst=1800)], gst_registered=True)
    assert t.cgst_paise + t.sgst_paise == 6000
    assert t.sgst_paise - t.cgst_paise in (0, 1)
    assert t.total_paise % 100 == 0
    assert t.total_paise == t.taxable_paise + t.cgst_paise + t.sgst_paise + t.round_off_paise


def test_gst_ignored_for_unregistered_garage():
    t = compute([L(1, 10000, gst=1800)], gst_registered=False)
    assert t.total_paise == 10000


def test_fractional_qty_litres():
    t = compute([L("1.5", 40000)], gst_registered=False)
    assert t.subtotal_paise == 60000


def test_round_half_up_at_total():
    t = compute([L(1, 10050)], gst_registered=False)  # ₹100.50 -> ₹101
    assert t.total_paise == 10100 and t.round_off_paise == 50


@pytest.mark.parametrize("kwargs", [{"invoice_discount_paise": 200000}, {"invoice_discount_percent": Decimal(101)}])
def test_discount_cannot_exceed_bill(kwargs):
    with pytest.raises(CalcError):
        compute([L(1, 10000)], gst_registered=False, **kwargs)


def test_invariants_many_lines():
    import random

    rnd = random.Random(7)
    for _ in range(300):
        lines = [L(rnd.choice([1, 2, 3, "0.5", "1.25"]), rnd.randint(0, 500000), 0, rnd.choice([0, 500, 1200, 1800, 2800])) for _ in range(rnd.randint(1, 8))]
        base = sum(int((Decimal(ln.qty) * ln.unit_price_paise).quantize(Decimal(1))) for ln in lines)
        disc = rnd.randint(0, base)
        t = compute(lines, gst_registered=True, invoice_discount_paise=disc)
        assert sum(ln.alloc_discount_paise for ln in t.lines) == disc
        assert t.total_paise == t.taxable_paise + t.cgst_paise + t.sgst_paise + t.round_off_paise
        assert t.total_paise % 100 == 0 and abs(t.round_off_paise) <= 50 and t.total_paise >= 0


def test_rupees_indian_grouping():
    assert rupees(12345600) == "₹1,23,456"
    assert rupees(49950) == "₹499.50"
    assert rupees(100000000) == "₹10,00,000"
    assert rupees(0) == "₹0"


def test_phone_and_reg_normalisation():
    assert normalize_phone("98765 43210") == "+919876543210"
    assert normalize_phone("+91-98765-43210") == "+919876543210"
    with pytest.raises(ValueError):
        normalize_phone("12345")
    assert normalize_reg("ap 39 ab-1234") == "AP39AB1234"
    assert reg_looks_valid("AP39AB1234") and reg_looks_valid("22BH1234AB") and not reg_looks_valid("1234")
    assert format_reg("AP39AB1234") == "AP 39 AB 1234" and format_reg("22BH6517A") == "22 BH 6517 A"
