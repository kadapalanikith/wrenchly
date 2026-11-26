from datetime import UTC, datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Header, Query
from pydantic import BaseModel, Field
from sqlalchemy import select

from app.core.deps import Ctx, garage_ctx
from app.core.errors import AppError, forbidden, not_found
from app.lib.normalize import format_reg
from app.models import Invoice, JobCard, JobCardItem, User
from app.modules.crm.router import get_vehicle
from app.modules.jobs import service as svc

router = APIRouter(prefix="/jobs", tags=["jobs"])


class ItemIn(BaseModel):
    kind: Literal["labour", "part"]
    part_id: UUID | None = None
    description: str | None = Field(default=None, max_length=200)
    qty: Decimal = Field(default=Decimal(1), gt=0, le=1000)
    unit_price_paise: int | None = Field(default=None, ge=0, le=10_000_000)


class ItemPatch(BaseModel):
    qty: Decimal | None = Field(default=None, gt=0, le=1000)
    unit_price_paise: int | None = Field(default=None, ge=0, le=10_000_000)
    description: str | None = Field(default=None, min_length=1, max_length=200)
    is_done: bool | None = None


class JobIn(BaseModel):
    id: UUID | None = None
    vehicle_id: UUID
    complaints: str | None = Field(default=None, max_length=2000)
    odometer_km: int | None = Field(default=None, ge=0, le=2_000_000)
    assigned_to: UUID | None = None
    promised_at: datetime | None = None
    items: list[ItemIn] = Field(default_factory=list, max_length=50)
    source: Literal["manual", "voice"] = "manual"


class JobPatch(BaseModel):
    complaints: str | None = Field(default=None, max_length=2000)
    inspection_notes: str | None = Field(default=None, max_length=2000)
    assigned_to: UUID | None = None
    promised_at: datetime | None = None
    odometer_km: int | None = Field(default=None, ge=0)


class TransitionIn(BaseModel):
    to: Literal["open", "in_progress", "ready", "delivered", "cancelled"]
    reason: str | None = Field(default=None, max_length=300)


class ApproveIn(BaseModel):
    via: Literal["in_person", "phone"]


def item_out(i: JobCardItem, show_money: bool) -> dict:
    return {
        "id": str(i.id), "kind": i.kind, "part_id": str(i.part_id) if i.part_id else None, "description": i.description,
        "qty": str(i.qty), "unit_price_paise": i.unit_price_paise if show_money else None,
        "amount_paise": int((Decimal(i.qty) * i.unit_price_paise).quantize(Decimal(1))) if show_money else None,
        "is_done": i.is_done,
    }


def job_out(ctx: Ctx, j: JobCard, warnings: list[str] | None = None) -> dict:
    show = ctx.can("price:see")
    totals = svc.job_totals_preview(ctx.db, j) if show else None
    assignee = ctx.db.get(User, j.assigned_to) if j.assigned_to else None
    inv = ctx.db.scalar(select(Invoice).where(Invoice.job_card_id == j.id, Invoice.status != "void"))
    v = j.vehicle
    vm = v.vehicle_model
    return {
        "id": str(j.id), "job_no": j.job_no, "status": j.status, "source": j.source, "version": j.version,
        "complaints": j.complaints, "inspection_notes": j.inspection_notes, "odometer_km": j.odometer_km,
        "vehicle": {"id": str(v.id), "reg_no": v.reg_no, "reg_display": format_reg(v.reg_no),
                    "model": (f"{vm.make} {vm.model}" if vm else " ".join(x for x in [v.make_text, v.model_text] if x)) or None,
                    "is_ev": bool(vm and vm.segment.startswith("ev_"))},
        "customer": {"id": str(j.customer.id), "name": j.customer.name, "phone": j.customer.phone},
        "assigned_to": {"id": str(assignee.id), "name": assignee.name} if assignee else None,
        "items": [item_out(i, show) for i in j.items],
        "totals": {"subtotal_paise": totals.subtotal_paise, "discount_paise": totals.discount_paise,
                   "tax_paise": totals.cgst_paise + totals.sgst_paise, "total_paise": totals.total_paise} if totals else None,
        "estimate_shared_at": j.estimate_shared_at.isoformat() if j.estimate_shared_at else None,
        "estimate_approved_at": j.estimate_approved_at.isoformat() if j.estimate_approved_at else None,
        "promised_at": j.promised_at.isoformat() if j.promised_at else None,
        "ready_at": j.ready_at.isoformat() if j.ready_at else None,
        "delivered_at": j.delivered_at.isoformat() if j.delivered_at else None,
        "created_at": j.created_at.isoformat() if j.created_at else None,
        "invoice": {"id": str(inv.id), "invoice_no": inv.invoice_no, "status": inv.status} if inv else None,
        "warnings": warnings or [],
    }


def _assignee_ok(ctx: Ctx, uid: UUID | None) -> None:
    if uid is None:
        return
    u = ctx.db.get(User, uid)
    if u is None or u.garage_id != ctx.garage_id or not u.is_active:
        raise AppError(422, "job.bad_assignee", "That mechanic isn't in this garage")


def _visible(ctx: Ctx, j: JobCard) -> None:
    if ctx.role == "mechanic" and j.assigned_to != ctx.user.id:
        raise not_found("job")


@router.get("")
def list_jobs(status: str | None = Query(default=None), assigned_to: str | None = Query(default=None),
              q: str | None = Query(default=None, max_length=30), limit: int = Query(100, le=200), ctx: Ctx = Depends(garage_ctx)):
    stmt = select(JobCard).where(JobCard.garage_id == ctx.garage_id)
    if status:
        stmt = stmt.where(JobCard.status.in_(status.split(",")))
    if ctx.role == "mechanic" or assigned_to == "me":
        stmt = stmt.where(JobCard.assigned_to == ctx.user.id)
    if q:
        from app.models import Customer, Vehicle
        frag = "".join(ch for ch in q if ch.isalnum()).upper()
        stmt = stmt.join(Vehicle, Vehicle.id == JobCard.vehicle_id).join(Customer, Customer.id == JobCard.customer_id).where(
            (Vehicle.reg_no.like(f"%{frag}%")) | (Customer.name.ilike(f"%{q}%")))
    jobs = ctx.db.scalars(stmt.order_by(JobCard.created_at.desc()).limit(limit)).unique().all()
    return {"items": [job_out(ctx, j) for j in jobs], "next_cursor": None}


@router.post("", status_code=201)
def create_job(body: JobIn, ctx: Ctx = Depends(garage_ctx)):
    ctx.require("job:write")
    if body.id and ctx.db.get(JobCard, body.id):
        existing = ctx.db.get(JobCard, body.id)
        if existing.garage_id != ctx.garage_id:
            raise AppError(409, "job.id_conflict", "ID already used")
        return job_out(ctx, existing)  # offline replay: idempotent by client id
    v = get_vehicle(ctx.db, ctx.garage_id, body.vehicle_id)
    _assignee_ok(ctx, body.assigned_to)
    if body.odometer_km is not None and v.last_odometer_km and body.odometer_km < v.last_odometer_km:
        warn = [f"Odometer is lower than last visit ({v.last_odometer_km} km)."]
    else:
        warn = []
    job = JobCard(garage_id=ctx.garage_id, job_no=svc.next_number(ctx.db, ctx.garage_id, "job", "all"),
                  vehicle_id=v.id, customer_id=v.customer_id, status="open", complaints=body.complaints,
                  odometer_km=body.odometer_km, assigned_to=body.assigned_to or (ctx.user.id if ctx.role == "mechanic" else None),
                  promised_at=body.promised_at, source=body.source, created_by=ctx.user.id,
                  **({"id": body.id} if body.id else {}))
    ctx.db.add(job)
    ctx.db.flush()
    if body.odometer_km is not None and (v.last_odometer_km or 0) < body.odometer_km:
        v.last_odometer_km = body.odometer_km
    for it in body.items:
        if it.unit_price_paise is not None and not ctx.can("price:edit") and it.part_id is None:
            pass  # mechanics may enter labour amounts they quote; overriding part prices needs price:edit
        if it.part_id and it.unit_price_paise is not None and not ctx.can("price:edit"):
            raise forbidden("Only the owner or manager can change part prices.")
        _, w = svc.add_item(ctx.db, job, ctx.user.id, kind=it.kind, description=it.description, qty=it.qty,
                            part_id=it.part_id, unit_price_paise=it.unit_price_paise)
        warn += w
    from app.lib.audit import audit
    audit(ctx.db, ctx.garage_id, ctx.user.id, "job.create", "job", job.id, after={"job_no": job.job_no, "source": body.source})
    ctx.db.flush()
    ctx.db.refresh(job)
    return job_out(ctx, job, warn)


@router.get("/{job_id}")
def read_job(job_id: UUID, ctx: Ctx = Depends(garage_ctx)):
    j = svc.get_job(ctx.db, ctx.garage_id, job_id)
    _visible(ctx, j)
    return job_out(ctx, j)


@router.patch("/{job_id}")
def patch_job(job_id: UUID, body: JobPatch, if_match: str | None = Header(default=None), ctx: Ctx = Depends(garage_ctx)):
    j = svc.get_job(ctx.db, ctx.garage_id, job_id, lock=True)
    _visible(ctx, j)
    if if_match is not None and if_match.strip('"') != str(j.version):
        raise AppError(409, "conflict.stale", "Someone updated this job a moment ago", "Refresh to see the latest.")
    data = body.model_dump(exclude_unset=True)
    if ctx.role == "mechanic" and set(data) - {"inspection_notes"}:
        raise forbidden("Mechanics can only add notes.")
    if "assigned_to" in data:
        _assignee_ok(ctx, data["assigned_to"])
    for k, v in data.items():
        setattr(j, k, v)
    j.version += 1
    return job_out(ctx, j)


def _price_guard(ctx: Ctx, body_price: int | None, part_id: UUID | None) -> None:
    # Mechanics may record labour amounts; changing part prices needs price:edit.
    if body_price is not None and part_id is not None and not ctx.can("price:edit"):
        raise forbidden("Only the owner or manager can change part prices.")


@router.post("/{job_id}/items", status_code=201)
def add_item(job_id: UUID, body: ItemIn, ctx: Ctx = Depends(garage_ctx)):
    ctx.require("job:write")
    j = svc.get_job(ctx.db, ctx.garage_id, job_id, lock=True)
    _visible(ctx, j)
    _price_guard(ctx, body.unit_price_paise, body.part_id)
    _, warnings = svc.add_item(ctx.db, j, ctx.user.id, kind=body.kind, description=body.description, qty=body.qty,
                               part_id=body.part_id, unit_price_paise=body.unit_price_paise)
    return job_out(ctx, j, warnings)


def _item(j: JobCard, item_id: UUID) -> JobCardItem:
    for i in j.items:
        if i.id == item_id:
            return i
    raise not_found("item")


@router.patch("/{job_id}/items/{item_id}")
def patch_item(job_id: UUID, item_id: UUID, body: ItemPatch, ctx: Ctx = Depends(garage_ctx)):
    j = svc.get_job(ctx.db, ctx.garage_id, job_id, lock=True)
    _visible(ctx, j)
    item = _item(j, item_id)
    _price_guard(ctx, body.unit_price_paise, item.part_id)
    warnings = svc.update_item(ctx.db, j, item, ctx.user.id, qty=body.qty, unit_price_paise=body.unit_price_paise,
                               description=body.description, is_done=body.is_done)
    return job_out(ctx, j, warnings)


@router.delete("/{job_id}/items/{item_id}")
def delete_item(job_id: UUID, item_id: UUID, ctx: Ctx = Depends(garage_ctx)):
    j = svc.get_job(ctx.db, ctx.garage_id, job_id, lock=True)
    _visible(ctx, j)
    svc.delete_item(ctx.db, j, _item(j, item_id), ctx.user.id)
    return job_out(ctx, j)


@router.post("/{job_id}/transition")
def transition(job_id: UUID, body: TransitionIn, ctx: Ctx = Depends(garage_ctx)):
    j = svc.get_job(ctx.db, ctx.garage_id, job_id, lock=True)
    _visible(ctx, j)
    if ctx.role == "mechanic" and body.to not in ("in_progress", "ready"):
        raise forbidden("Mechanics can start work or mark a job ready.")
    if body.to == "delivered":
        has_bill = ctx.db.scalar(select(Invoice.id).where(Invoice.job_card_id == j.id, Invoice.status != "void"))
        if not has_bill:
            if ctx.role != "owner" or not body.reason:
                raise AppError(409, "job.needs_bill", "Create the bill before delivery",
                               "Owners can deliver on credit without a bill by giving a reason.")
    svc.transition(ctx.db, j, body.to, ctx.user.id, body.reason)
    return job_out(ctx, j)


@router.post("/{job_id}/estimate/share")
def share_estimate(job_id: UUID, ctx: Ctx = Depends(garage_ctx)):
    from app.modules.share.service import create_share, estimate_message

    if ctx.role not in ("owner", "manager"):
        raise forbidden()
    j = svc.get_job(ctx.db, ctx.garage_id, job_id)
    url = create_share(ctx.db, ctx.garage_id, "estimate", j.id)
    j.estimate_shared_at = datetime.now(UTC)
    text = estimate_message(ctx.garage(), j, svc.job_totals_preview(ctx.db, j), url)
    return {"url": url, "whatsapp_text": text, "phone": j.customer.phone}


@router.post("/{job_id}/estimate/approve")
def approve_estimate(job_id: UUID, body: ApproveIn, ctx: Ctx = Depends(garage_ctx)):
    if ctx.role not in ("owner", "manager"):
        raise forbidden()
    j = svc.get_job(ctx.db, ctx.garage_id, job_id)
    j.estimate_approved_at = datetime.now(UTC)
    j.estimate_approved_via = body.via
    return job_out(ctx, j)
