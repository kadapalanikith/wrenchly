from datetime import UTC, date, datetime, time, timedelta
from typing import Literal
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import func, select

from app.core.deps import Ctx, garage_ctx
from app.core.errors import forbidden, not_found
from app.lib.normalize import format_reg
from app.models import AuditLog, Customer, Invoice, JobCard, Part, Payment, ServiceReminder, User, Vehicle
from app.modules.share.service import reminder_message

router = APIRouter(tags=["dashboard"])
IST = ZoneInfo("Asia/Kolkata")


def _today_bounds() -> tuple[datetime, datetime, date]:
    today = datetime.now(IST).date()
    start = datetime.combine(today, time.min, tzinfo=IST).astimezone(UTC)
    return start, start + timedelta(days=1), today


_ACTION_TEXT = {
    "job.create": "Job created", "job.transition": "Status changed", "invoice.issue": "Bill created",
    "payment.record": "Payment received", "invoice.void": "Bill voided", "stock.adjust": "Stock adjusted",
    "price.update": "Price changed", "staff.add": "Staff added",
}


@router.get("/dashboard/today")
def today(ctx: Ctx = Depends(garage_ctx)):
    if ctx.role == "mechanic":
        raise forbidden()
    db, gid = ctx.db, ctx.garage_id
    start, end, today_ist = _today_bounds()
    by_status = dict(db.execute(select(JobCard.status, func.count()).where(JobCard.garage_id == gid,
                     JobCard.status.in_(("draft", "open", "in_progress", "ready"))).group_by(JobCard.status)).all())
    delivered_today = db.scalar(select(func.count()).where(JobCard.garage_id == gid, JobCard.status == "delivered",
                                JobCard.delivered_at >= start, JobCard.delivered_at < end)) or 0
    jobs_created_today = db.scalar(select(func.count()).where(JobCard.garage_id == gid, JobCard.created_at >= start, JobCard.created_at < end)) or 0
    dues = db.execute(select(func.coalesce(func.sum(Invoice.total_paise - Invoice.paid_paise), 0), func.count(func.distinct(Invoice.customer_id)))
                      .where(Invoice.garage_id == gid, Invoice.status.in_(("issued", "partially_paid")))).one()
    low_stock = db.scalar(select(func.count()).where(Part.garage_id == gid, Part.deleted_at.is_(None),
                          (Part.stock_qty < 0) | ((Part.reorder_level > 0) & (Part.stock_qty <= Part.reorder_level)))) or 0
    reminders_due = db.scalar(select(func.count()).where(ServiceReminder.garage_id == gid, ServiceReminder.status == "pending",
                              ServiceReminder.due_on <= today_ist)) or 0
    out = {
        "date": today_ist.isoformat(),
        "jobs_by_status": {s: int(by_status.get(s, 0)) for s in ("draft", "open", "in_progress", "ready")},
        "jobs_created_today": int(jobs_created_today),
        "delivered_today": int(delivered_today),
        "dues_total_paise": int(dues[0]), "dues_customers": int(dues[1]),
        "low_stock_count": int(low_stock), "reminders_due_count": int(reminders_due),
        "collected_paise_by_method": None, "collected_total_paise": None, "invoices_issued": None,
    }
    if ctx.can("report:read"):
        rows = db.execute(select(Payment.method, func.sum(Payment.amount_paise)).join(Invoice, Invoice.id == Payment.invoice_id)
                          .where(Payment.garage_id == gid, Payment.received_at >= start, Payment.received_at < end, Invoice.status != "void")
                          .group_by(Payment.method)).all()
        by_method = {m: int(v) for m, v in rows}
        out["collected_paise_by_method"] = by_method
        out["collected_total_paise"] = sum(by_method.values())
        out["invoices_issued"] = int(db.scalar(select(func.count()).where(Invoice.garage_id == gid, Invoice.issued_at >= start,
                                                                       Invoice.issued_at < end, Invoice.status != "void")) or 0)
    recent = db.scalars(select(AuditLog).where(AuditLog.garage_id == gid, AuditLog.action.in_(tuple(_ACTION_TEXT)))
                        .order_by(AuditLog.created_at.desc()).limit(10)).all()
    names = {u.id: u.name for u in db.scalars(select(User).where(User.garage_id == gid))}
    out["recent_activity"] = [{
        "action": a.action, "text": _ACTION_TEXT.get(a.action, a.action), "entity_type": a.entity_type,
        "entity_id": str(a.entity_id) if a.entity_id else None, "by": names.get(a.user_id),
        "detail": a.after, "at": a.created_at.isoformat()} for a in recent]
    return out


# ---------- reminders ----------

class ReminderPatch(BaseModel):
    status: Literal["dismissed", "pending"]


def _reminder_out(ctx: Ctx, r: ServiceReminder) -> dict:
    v: Vehicle = r.vehicle
    c: Customer = v.customer
    return {"id": str(r.id), "kind": r.kind, "due_on": r.due_on.isoformat(), "status": r.status,
            "vehicle_id": str(v.id), "reg_no": v.reg_no, "reg_display": format_reg(v.reg_no),
            "customer_name": c.name, "phone": c.phone,
            "whatsapp_text": reminder_message(ctx.garage(), c.name, v.reg_no, r.kind)}


@router.get("/reminders")
def list_reminders(status: str = Query("pending"), due_before: date | None = None, ctx: Ctx = Depends(garage_ctx)):
    if ctx.role == "mechanic":
        raise forbidden()
    stmt = select(ServiceReminder).where(ServiceReminder.garage_id == ctx.garage_id, ServiceReminder.status.in_(status.split(",")))
    if due_before:
        stmt = stmt.where(ServiceReminder.due_on <= due_before)
    rows = ctx.db.scalars(stmt.order_by(ServiceReminder.due_on).limit(200)).unique().all()
    return {"items": [_reminder_out(ctx, r) for r in rows]}


def _get_reminder(ctx: Ctx, rid: UUID) -> ServiceReminder:
    if ctx.role == "mechanic":
        raise forbidden()
    r = ctx.db.get(ServiceReminder, rid)
    if r is None or r.garage_id != ctx.garage_id:
        raise not_found("reminder")
    return r


@router.post("/reminders/{rid}/share")
def share_reminder(rid: UUID, ctx: Ctx = Depends(garage_ctx)):
    r = _get_reminder(ctx, rid)
    r.status, r.sent_at = "sent", datetime.now(UTC)
    out = _reminder_out(ctx, r)
    return {"text": out["whatsapp_text"], "phone": out["phone"], "reminder": out}


@router.patch("/reminders/{rid}")
def patch_reminder(rid: UUID, body: ReminderPatch, ctx: Ctx = Depends(garage_ctx)):
    r = _get_reminder(ctx, rid)
    r.status = body.status
    return _reminder_out(ctx, r)
