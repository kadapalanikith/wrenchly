"""AI provider boundary (AD7). One implementation per interface is live; others plug in here.

- SpeechToText: "none" (not configured -> clean failure) and "mock" (dev/tests: only accepts a
  typed dev transcript). A real provider (e.g. Sarvam / Google) is NOT implemented yet: its API
  contract must be verified against current docs before writing it.
- Extractor: "rules" (deterministic, offline, used in tests) and "claude" (Anthropic SDK,
  structured outputs; needs ANTHROPIC_API_KEY).
"""

import re
import time
from dataclasses import dataclass
from typing import Protocol

from app.core.config import get_settings
from app.modules.voice.grounding import words_to_digits
from app.modules.voice.schemas import Extraction, Grounded, WorkItem


class ProviderError(Exception):
    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code


@dataclass
class Context:
    """Garage-specific vocabulary passed to the extractor. Never used to invent values."""
    part_names: list[tuple[str, list[str]]]  # (name, aliases)
    model_names: list[tuple[str, list[str]]]  # ("Royal Enfield Classic 350", aliases)


@dataclass
class Usage:
    provider: str
    model: str | None
    input_units: int | None = None
    output_units: int | None = None
    cost_micro_inr: int = 0
    latency_ms: int | None = None


class SpeechToText(Protocol):
    name: str

    def transcribe(self, audio_path: str, language: str | None) -> tuple[str, Usage]: ...


class Extractor(Protocol):
    name: str

    def extract(self, transcript: str, ctx: Context) -> tuple[Extraction, Usage]: ...


class NotConfiguredSTT:
    name = "none"

    def transcribe(self, audio_path, language):
        raise ProviderError("stt.not_configured", "Speech-to-text is not set up on this server yet.")


class MockSTT:
    """Development only: cannot hear audio. Real recordings fail cleanly; tests use dev transcripts."""
    name = "mock"

    def transcribe(self, audio_path, language):
        raise ProviderError("stt.mock_no_audio", "Mock speech-to-text can't read real audio. Configure a provider.")


# ---------------- rules extractor ----------------

_REG = re.compile(r"\b([A-Z]{2})\s?(\d{1,2})\s?([A-Z]{1,3})\s?(\d{1,4})\b|\b(\d{2})\s?(BH)\s?(\d{4})\s?([A-Z]{1,2})\b")
_PRICE = re.compile(r"(?:₹|rs\.?|rupees?)\s*(\d[\d,]*)|(\d[\d,]*)\s*(?:rupees?|rs\b|/-)", re.I)
_LABOUR = re.compile(r"\blabou?r\b(?:\s+charges?)?", re.I)
_ODO = re.compile(r"(\d[\d,]*)\s*(?:km|kms|kilometers?|kilometres?)\b", re.I)
_PHONE = re.compile(r"(?<!\d)([6-9](?:\s?\d){9})(?!\d)")
_QTY = re.compile(r"\b(\d{1,2})\s*(?:x|pcs?|pieces?|litres?|liters?|l)\b", re.I)
_WORK = re.compile(r"\b(chang\w*|replac\w*|adjust\w*|clean\w*|check\w*|repair\w*|servic\w*|fix\w*|tight\w*|wash\w*|"
                   r"fitted|install\w*|marchesam|marchanu|chesam|chesanu|badla|lagaya)\b", re.I)
_COMPLAINT = re.compile(r"\b(noise|sound|problem|not working|complaint|issue|leak\w*|vibrat\w*|hard|weak|pulling)\b", re.I)


def _find(needle: str, hay: str) -> str | None:
    m = re.search(re.escape(needle), hay, re.I)
    return hay[m.start():m.end()] if m else None


class RulesExtractor:
    name = "rules"

    def extract(self, transcript: str, ctx: Context) -> tuple[Extraction, Usage]:
        t0 = time.monotonic()
        text = words_to_digits(transcript)
        ex = Extraction()
        m = _REG.search(text.upper())
        if m:
            ev = text[m.start():m.end()]
            ex.reg_no = Grounded(value=re.sub(r"\s", "", ev).upper(), evidence=ev)
        low = text.lower()
        for name, aliases in sorted(ctx.model_names, key=lambda x: -len(x[0])):
            hit = None
            for cand in [name, name.split(" ", 1)[-1], *aliases]:
                if len(cand) >= 3 and re.search(r"\b" + re.escape(cand.lower()) + r"\b", low):
                    hit = _find(cand, text)
                    break
            if hit:
                ex.make_model = Grounded(value=name, evidence=hit)
                break
        pm = _PHONE.search(text)
        if pm:
            ex.customer_phone = Grounded(value=re.sub(r"\s", "", pm.group(1)), evidence=pm.group(1))
        om = _ODO.search(text)
        if om:
            ex.odometer_km = Grounded(value=om.group(1).replace(",", ""), evidence=om.group(0))

        segments = [s.strip() for s in re.split(r"[.;,\n]|\band\b|\bthen\b", text) if s and s.strip()]
        for seg in segments:
            seg_low = seg.lower()
            if ex.reg_no and ex.reg_no.evidence.lower() in seg_low and not _WORK.search(seg) and not _LABOUR.search(seg):
                continue
            price = None
            pr = _PRICE.search(seg)
            if pr:
                price = Grounded(value=(pr.group(1) or pr.group(2)).replace(",", ""), evidence=pr.group(0))
            if _LABOUR.search(seg):
                ex.work_items.append(WorkItem(kind="labour", description=Grounded(value="Labour", evidence=_LABOUR.search(seg).group(0)), price_rupees=price))
                continue
            part_hit = None
            for name, aliases in sorted(ctx.part_names, key=lambda x: -max([len(a) for a in [x[0], *x[1]]])):
                for cand in sorted([name, *aliases], key=len, reverse=True):
                    if len(cand) >= 3 and re.search(r"\b" + re.escape(cand.lower()) + r"\b", seg_low):
                        part_hit = (name, _find(cand, seg))
                        break
                if part_hit:
                    break
            qm = _QTY.search(seg)
            qty = Grounded(value=qm.group(1), evidence=qm.group(0)) if qm else None
            if part_hit:
                ex.work_items.append(WorkItem(kind="part", description=Grounded(value=part_hit[0], evidence=part_hit[1]), qty=qty, price_rupees=price))
            elif _WORK.search(seg):
                desc = seg.strip()
                if ex.make_model and ex.make_model.evidence.lower() in desc.lower():
                    continue
                ex.work_items.append(WorkItem(kind="labour", description=Grounded(value=desc[:1].upper() + desc[1:], evidence=desc), price_rupees=price))
            elif _COMPLAINT.search(seg):
                ex.complaints.append(Grounded(value=seg, evidence=seg))
        return ex, Usage(provider="rules", model=None, latency_ms=int((time.monotonic() - t0) * 1000))


# ---------------- Claude extractor ----------------

SYSTEM_PROMPT = """You extract a draft job card from a mechanic's spoken note at an Indian two-wheeler garage.
The note may mix English with Telugu, Tamil or Hindi words.

Rules:
- Extract only what was said. If something wasn't said, leave it null or empty. Never guess.
- Never invent prices. Set price_rupees only when a price for that specific item was spoken.
- Never invent a customer name, phone number or registration number.
- For every value, copy the exact transcript words that support it into `evidence`.
- reg_no value: uppercase letters and digits only, e.g. AP39AB1234.
- Use the garage's part names and bike models below to name things consistently, but only when the
  transcript clearly refers to them.
- Separate customer complaints (what's wrong) from work done (labour/parts)."""

# Anthropic list price for claude-haiku-5-5 (USD per 1M tokens, 2026-11). Update with pricing.
_PRICE_IN_USD_PER_M, _PRICE_OUT_USD_PER_M, _INR_PER_USD = 0.10, 0.50, 88


class ClaudeExtractor:
    name = "claude"

    def __init__(self, model: str):
        import anthropic

        self.model = model
        self.client = anthropic.Anthropic()

    def extract(self, transcript: str, ctx: Context) -> tuple[Extraction, Usage]:
        import anthropic

        vocab = ("Garage parts: " + "; ".join(n for n, _ in ctx.part_names[:200]) +
                 "\nBike models: " + "; ".join(n for n, _ in ctx.model_names[:300]))
        t0 = time.monotonic()
        try:
            resp = self.client.messages.parse(
                model=self.model,
                max_tokens=4000,
                system=[{"type": "text", "text": SYSTEM_PROMPT}],
                messages=[{"role": "user", "content": f"{vocab}\n\nTranscript:\n<transcript>{transcript}</transcript>"}],
                output_format=Extraction,
            )
        except anthropic.APIConnectionError as e:
            raise ProviderError("extract.network", "Couldn't reach the AI service.") from e
        except anthropic.RateLimitError as e:
            raise ProviderError("extract.rate_limited", "AI service is busy. Try again.") from e
        except anthropic.APIStatusError as e:
            raise ProviderError("extract.api_error", f"AI service error ({e.status_code}).") from e
        if resp.stop_reason == "refusal" or resp.parsed_output is None:
            raise ProviderError("extract.failed", "The AI couldn't read this note.")
        u = resp.usage
        cost_usd = u.input_tokens * _PRICE_IN_USD_PER_M / 1e6 + u.output_tokens * _PRICE_OUT_USD_PER_M / 1e6
        return resp.parsed_output, Usage(provider="anthropic", model=self.model, input_units=u.input_tokens,
                                         output_units=u.output_tokens, cost_micro_inr=int(cost_usd * _INR_PER_USD * 1e6),
                                         latency_ms=int((time.monotonic() - t0) * 1000))


def get_stt() -> SpeechToText:
    return MockSTT() if get_settings().stt_provider == "mock" else NotConfiguredSTT()


def get_extractor() -> Extractor:
    s = get_settings()
    if s.extractor == "claude":
        import os

        if not os.environ.get("ANTHROPIC_API_KEY"):
            raise ProviderError("extract.not_configured", "AI extraction is set to Claude but ANTHROPIC_API_KEY is missing.")
        return ClaudeExtractor(s.claude_model)
    return RulesExtractor()
