"""Voice drafts: create -> upload audio -> submit -> (process) -> review -> confirm/discard.

Nothing becomes a job card until POST /confirm, which goes through the normal job validation.
Dev stand-ins (documented): audio is uploaded to this API (PUT .../audio) and stored on local
disk instead of a signed object-storage URL; processing runs as a FastAPI background task
instead of the Postgres job queue.
"""

import logging
import os
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, Request
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core import db as dbmod
from app.core.config import get_settings
from app.core.deps import Ctx, garage_ctx
from app.core.errors import AppError, not_found
from app.models import AIUsage, Part, Vehicle, VehicleModel, VoiceDraft
from app.modules.jobs import service as jobsvc
from app.modules.jobs.router import ItemIn, JobIn, create_job, job_out
from app.modules.voice import grounding
from app.modules.voice.providers import Context, ProviderError, get_extractor, get_stt

log = logging.getLogger("wrenchly.voice")
router = APIRouter(prefix="/voice", tags=["voice"])
MAX_AUDIO_BYTES = 3 * 1024 * 1024
ALLOWED_MIME = {"audio/mp4", "audio/m4a", "audio/aac", "audio/x-m4a", "audio/mpeg", "audio/ogg", "audio/webm", "audio/wav", "audio/3gpp"}


class DraftIn(BaseModel):
    job_card_id: UUID | None = None
    language_hint: Literal["en", "te", "ta", "hi"] | None = None
    duration_s: float = Field(gt=0, le=600)
    mime: str = Field(default="audio/mp4", max_length=40)


class SubmitIn(BaseModel):
    dev_transcript: str | None = Field(default=None, max_length=4000)


class ConfirmIn(BaseModel):
    vehicle_id: UUID | None = None
    complaints: str | None = Field(default=None, max_length=2000)
    odometer_km: int | None = Field(default=None, ge=0)
    assigned_to: UUID | None = None
    items: list[ItemIn] = Field(default_factory=list, max_length=50)


def _get(ctx: Ctx, draft_id: UUID) -> VoiceDraft:
    d = ctx.db.get(VoiceDraft, draft_id)
    if d is None or d.garage_id != ctx.garage_id or (ctx.role == "mechanic" and d.user_id != ctx.user.id):
        raise not_found("draft")
    return d


def draft_out(d: VoiceDraft) -> dict:
    return {"id": str(d.id), "status": d.status, "job_card_id": str(d.job_card_id) if d.job_card_id else None,
            "transcript": d.transcript, "draft": (d.extraction or {}).get("draft"),
            "warnings": (d.extraction or {}).get("warnings", []), "error_code": d.error_code,
            "stt_provider": d.stt_provider, "llm_model": d.llm_model}


@router.post("/drafts", status_code=201)
def create_draft(body: DraftIn, request: Request, ctx: Ctx = Depends(garage_ctx)):
    ctx.require("job:write")
    s = get_settings()
    if body.duration_s > s.voice_max_seconds + 1:
        raise AppError(422, "voice.too_long", "Recordings can be up to 90 seconds")
    since = datetime.now(UTC) - timedelta(days=1)
    n = ctx.db.scalar(select(func.count()).where(VoiceDraft.garage_id == ctx.garage_id, VoiceDraft.created_at >= since)) or 0
    if n >= s.voice_daily_cap:
        raise AppError(429, "voice.daily_cap", "Today's voice limit is used", "Type the job instead.")
    if body.job_card_id:
        jobsvc.get_job(ctx.db, ctx.garage_id, body.job_card_id)
    d = VoiceDraft(garage_id=ctx.garage_id, user_id=ctx.user.id, job_card_id=body.job_card_id, audio_seconds=Decimal(str(body.duration_s)),
                   language_hint=body.language_hint or ctx.garage().voice_language, status="awaiting_upload",
                   purge_after=datetime.now(UTC) + timedelta(days=30))
    ctx.db.add(d)
    ctx.db.flush()
    return {"draft_id": str(d.id), "upload_url": f"/v1/voice/drafts/{d.id}/audio", "upload_method": "PUT"}


@router.put("/drafts/{draft_id}/audio", status_code=204)
async def upload_audio(draft_id: UUID, request: Request, ctx: Ctx = Depends(garage_ctx)):
    d = _get(ctx, draft_id)
    if d.status != "awaiting_upload":
        raise AppError(409, "voice.already_uploaded", "Audio already uploaded")
    mime = (request.headers.get("content-type") or "").split(";")[0].strip()
    if mime not in ALLOWED_MIME:
        raise AppError(415, "voice.bad_type", "Unsupported audio format")
    data = await request.body()
    if not data or len(data) > MAX_AUDIO_BYTES:
        raise AppError(413, "voice.bad_size", "Recording is empty or too large")
    folder = os.path.join(get_settings().storage_dir, "audio", str(ctx.garage_id))
    os.makedirs(folder, exist_ok=True)
    path = os.path.join(folder, f"{d.id}.bin")
    with open(path, "wb") as f:
        f.write(data)
    d.audio_key = path


def _context(db: Session, garage_id: UUID) -> Context:
    parts = db.execute(select(Part.name, Part.aliases).where(Part.garage_id == garage_id, Part.deleted_at.is_(None))).all()
    models = db.execute(select(VehicleModel.make, VehicleModel.model, VehicleModel.aliases)).all()
    return Context(part_names=[(n, list(a or [])) for n, a in parts],
                   model_names=[(f"{mk} {md}", list(al or [])) for mk, md, al in models])


def _match(db: Session, garage_id: UUID, ex, dropped: list[str]) -> dict:
    """Turn a validated Extraction into the review payload (docs/05-api-spec.md ExtractedJob)."""
    warnings: list[str] = []
    out: dict = {"vehicle": {}, "customer": {}, "complaints": [], "work_items": [], "odometer_km": None}

    def g(x, **extra):
        return {"value": x.value, "evidence": x.evidence, "source": "heard", **extra} if x else None

    out["vehicle"]["reg_no"] = g(ex.reg_no)
    if ex.reg_no:
        v = db.scalar(select(Vehicle).where(Vehicle.garage_id == garage_id, Vehicle.reg_no == ex.reg_no.value, Vehicle.deleted_at.is_(None)))
        if v:
            out["vehicle"]["matched_vehicle_id"] = str(v.id)
            out["vehicle"]["matched_customer"] = {"id": str(v.customer_id), "name": v.customer.name, "phone": v.customer.phone}
    else:
        warnings.append("Bike number not mentioned")
    mm = None
    if ex.make_model:
        parts = ex.make_model.value.split(" ")
        for i in range(1, len(parts)):
            mm = db.scalar(select(VehicleModel).where(VehicleModel.make == " ".join(parts[:i]), VehicleModel.model == " ".join(parts[i:])))
            if mm:
                break
    out["vehicle"]["make_model"] = g(ex.make_model, vehicle_model_id=mm.id if mm else None)
    out["customer"]["name"] = g(ex.customer_name)
    out["customer"]["phone"] = g(ex.customer_phone)
    out["odometer_km"] = g(ex.odometer_km)
    out["complaints"] = [g(c) for c in ex.complaints]
    parts = {p.name.lower(): p for p in db.scalars(select(Part).where(Part.garage_id == garage_id, Part.deleted_at.is_(None)))}
    for w in ex.work_items:
        item = {"kind": w.kind, "description": g(w.description), "matched_part_id": None, "qty": g(w.qty), "unit_price_paise": None}
        part = parts.get(w.description.value.lower()) if w.kind == "part" else None
        if part:
            item["matched_part_id"] = str(part.id)
            item["stock_qty"] = str(part.stock_qty)
        if w.price_rupees:
            item["unit_price_paise"] = {"value": int(w.price_rupees.value) * 100, "evidence": w.price_rupees.evidence, "source": "heard"}
        elif part and part.sale_price_paise > 0:
            item["unit_price_paise"] = {"value": part.sale_price_paise, "evidence": None, "source": "parts_list"}
        else:
            warnings.append(f"Price not mentioned for {w.description.value}")
        if w.qty is None and w.kind == "part":
            warnings.append(f"Quantity not mentioned for {w.description.value}")
        out["work_items"].append(item)
    if not ex.work_items and not ex.complaints:
        warnings.append("No work or complaint was recognised")
    if dropped:
        warnings.append("Some words couldn't be matched to the recording and were left out: " + ", ".join(sorted(set(dropped))))
    return {"draft": out, "warnings": warnings}


def process_draft(draft_id: UUID, dev_transcript: str | None) -> None:
    """Runs outside the request transaction with its own session."""
    dbmod.get_engine()
    db = dbmod._SessionLocal()  # type: ignore[misc]
    try:
        d = db.get(VoiceDraft, draft_id)
        if d is None:
            return
        d.status = "processing"
        db.commit()
        try:
            if dev_transcript is not None:
                transcript, d.stt_provider = dev_transcript, "dev_transcript"
            else:
                stt = get_stt()
                transcript, usage = stt.transcribe(d.audio_key or "", d.language_hint)
                d.stt_provider = stt.name
                db.add(AIUsage(garage_id=d.garage_id, voice_draft_id=d.id, provider=usage.provider, operation="stt", model=usage.model,
                               input_units=usage.input_units, output_units=usage.output_units, cost_micro_inr=usage.cost_micro_inr,
                               latency_ms=usage.latency_ms))
            d.transcript = transcript
            db.commit()
            if not transcript or not transcript.strip():
                raise ProviderError("voice.no_speech", "No words were heard")
            extractor = get_extractor()
            raw, usage = extractor.extract(transcript, _context(db, d.garage_id))
            db.add(AIUsage(garage_id=d.garage_id, voice_draft_id=d.id, provider=usage.provider, operation="extract", model=usage.model,
                           input_units=usage.input_units, output_units=usage.output_units, cost_micro_inr=usage.cost_micro_inr,
                           latency_ms=usage.latency_ms))
            validated, dropped = grounding.validate(raw, transcript)
            d.llm_model = usage.model or extractor.name
            d.extraction = {"raw": raw.model_dump(), **_match(db, d.garage_id, validated, dropped)}
            d.status = "ready"
        except ProviderError as e:
            d.status, d.error_code = "failed", e.code
        except Exception:
            log.exception("voice processing failed for draft %s", draft_id)
            d.status, d.error_code = "failed", "voice.processing_error"
        db.commit()
    finally:
        db.close()


@router.post("/drafts/{draft_id}/submit", status_code=202)
def submit(draft_id: UUID, body: SubmitIn, tasks: BackgroundTasks, ctx: Ctx = Depends(garage_ctx)):
    d = _get(ctx, draft_id)
    dev = body.dev_transcript
    if dev is not None and not get_settings().voice_dev_transcripts:
        raise AppError(403, "voice.dev_disabled", "Typed transcripts are disabled on this server")
    if d.status not in ("awaiting_upload", "failed"):
        raise AppError(409, "voice.already_submitted", "Already submitted")
    if dev is None and not d.audio_key:
        raise AppError(409, "voice.no_audio", "Upload the recording first")
    d.status, d.error_code = "queued", None
    ctx.db.commit()
    tasks.add_task(process_draft, d.id, dev)
    return draft_out(d)


@router.get("/drafts/{draft_id}")
def read_draft(draft_id: UUID, ctx: Ctx = Depends(garage_ctx)):
    d = _get(ctx, draft_id)
    ctx.db.refresh(d)
    return draft_out(d)


@router.post("/drafts/{draft_id}/confirm", status_code=201)
def confirm(draft_id: UUID, body: ConfirmIn, ctx: Ctx = Depends(garage_ctx)):
    d = _get(ctx, draft_id)
    if d.status != "ready":
        raise AppError(409, "voice.not_ready", "This voice job isn't ready to save", f"Status is {d.status}.")
    if d.job_card_id:
        job = jobsvc.get_job(ctx.db, ctx.garage_id, d.job_card_id, lock=True)
        warnings: list[str] = []
        for it in body.items:
            _, w = jobsvc.add_item(ctx.db, job, ctx.user.id, kind=it.kind, description=it.description, qty=it.qty,
                                   part_id=it.part_id, unit_price_paise=it.unit_price_paise)
            warnings += w
        result = job_out(ctx, job, warnings)
    else:
        if body.vehicle_id is None:
            raise AppError(422, "voice.vehicle_required", "Choose or add the bike before saving")
        if not body.items and not (body.complaints and body.complaints.strip()):
            raise AppError(422, "voice.empty", "Add at least one complaint or work item")
        result = create_job(JobIn(vehicle_id=body.vehicle_id, complaints=body.complaints, odometer_km=body.odometer_km,
                                  assigned_to=body.assigned_to, items=body.items, source="voice"), ctx)
    d.status = "confirmed"
    d.job_card_id = UUID(result["id"])
    d.confirmed_payload = body.model_dump(mode="json")
    return result


@router.post("/drafts/{draft_id}/discard", status_code=204)
def discard(draft_id: UUID, ctx: Ctx = Depends(garage_ctx)):
    d = _get(ctx, draft_id)
    if d.status == "confirmed":
        raise AppError(409, "voice.confirmed", "Already saved as a job")
    d.status = "discarded"
    if d.audio_key and os.path.exists(d.audio_key):
        os.remove(d.audio_key)
    d.audio_key = None
