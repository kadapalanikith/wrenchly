"""Normalisation and validation of Indian phone numbers and registration numbers."""

import re

_PHONE_RE = re.compile(r"^[6-9]\d{9}$")
# Standard: AP39AB1234, DL3CAB1234, KA01A1234; BH series: 22BH1234AB
_REG_STD = re.compile(r"^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{1,4}$")
_REG_BH = re.compile(r"^\d{2}BH\d{4}[A-Z]{1,2}$")


def normalize_phone(raw: str) -> str:
    """Return E.164 (+91XXXXXXXXXX) or raise ValueError."""
    digits = re.sub(r"\D", "", raw or "")
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    if not _PHONE_RE.match(digits):
        raise ValueError("Enter a 10-digit mobile number")
    return "+91" + digits


def normalize_reg(raw: str) -> str:
    reg = re.sub(r"[^A-Za-z0-9]", "", raw or "").upper()
    if not 4 <= len(reg) <= 15:
        raise ValueError("Registration number looks too short or too long")
    return reg


def reg_looks_valid(reg: str) -> bool:
    return bool(_REG_STD.match(reg) or _REG_BH.match(reg))


def format_reg(reg: str) -> str:
    """AP39AB1234 -> 'AP 39 AB 1234' (display only)."""
    m = re.match(r"^([A-Z]{2})(\d{1,2})([A-Z]{0,3})(\d{1,4})$", reg)
    if m:
        return " ".join(p for p in m.groups() if p)
    m = re.match(r"^(\d{2})(BH)(\d{4})([A-Z]{1,2})$", reg)
    if m:
        return " ".join(m.groups())
    return reg
