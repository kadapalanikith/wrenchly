from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from html import escape
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import Ctx, garage_ctx
from app.core.errors import AppError, not_found
from app.core.security import hash_token
from app.lib.audit import audit
from app.lib.money import rupees
from app.lib.normalize import format_reg
from app.models import Customer, Garage, Invoice, InvoiceLine, JobCard, Payment, ServiceReminder, ShareLink
from app.modules.billing.calc import CalcError
from app.modules.jobs import service as jobsvc
from app.modules.share.service import create_share, dues_message, invoice_message

router = APIRouter(tags=["billing"])
public_router = APIRouter(prefix="/public", tags=["public"], include_in_schema=False)

DEFAULT_REMINDER_DAYS = 90


def financial_year(d: date) -> str:
    start = d.year if d.month >= 4 else d.year - 1
    return f"{start}-{str(start + 1)[-2:]}"


def invoice_summary(i: Invoice) -> dict:
    return {
        "id": str(i.id), "invoice_no": i.invoice_no, "status": i.status, "doc_kind": i.doc_kind,
        "job_card_id": str(i.job_card_id) if i.job_card_id else None, "customer_id": str(i.customer_id),
        "customer_name": i.customer_snapshot.get("name"), "reg_no": (i.vehicle_snapshot or {}).get("reg_no"),
        "total_paise": i.total_paise, "paid_paise": i.paid_paise, "due_paise": 0 if i.status == "void" else i.total_paise - i.paid_paise,
        "issued_at": i.issued_at.isoformat() if i.issued_at else None,
    }


def invoice_out(i: Invoice) -> dict:
    return {
        **invoice_summary(i),
        "garage": i.garage_snapshot, "customer": i.customer_snapshot, "vehicle": i.vehicle_snapshot,
        "subtotal_paise": i.subtotal_paise, "discount_paise": i.discount_paise, "cgst_paise": i.cgst_paise,
        "sgst_paise": i.sgst_paise, "round_off_paise": i.round_off_paise, "void_reason": i.void_reason,
        "lines": [{"kind": ln.kind, "description": ln.description, "qty": str(ln.qty), "unit_price_paise": ln.unit_price_paise,
                   "discount_paise": ln.discount_paise, "taxable_paise": ln.taxable_paise, "gst_rate_bp": ln.gst_rate_bp,
                   "tax_paise": ln.tax_paise, "line_total_paise": ln.line_total_paise} for ln in i.lines],
        "payments": [{"id": str(p.id), "amount_paise": p.amount_paise, "method": p.method, "reference": p.reference,
                      "received_at": p.received_at.isoformat()} for p in i.payments],
    }


def get_invoice(db: Session, garage_id: UUID, iid: UUID, lock: bool = False) -> Invoice:
    stmt = select(Invoice).where(Invoice.id == iid, Invoice.garage_id == garage_id)
    if lock:
        stmt = stmt.with_for_update(of=Invoice)
    inv = db.scalars(stmt).first()
    if inv is None:
        raise not_found("invoice")
    return inv


class Discount(BaseModel):
    type: Literal["amount", "percent"]
    value: Decimal = Field(ge=0)


class InvoiceIn(BaseModel):
    invoice_discount: Discount | None = None
    reminder_days: int | None = Field(default=DEFAULT_REMINDER_DAYS, ge=0, le=730)


class PreviewIn(BaseModel):
    invoice_discount: Discount | None = None


class PaymentIn(BaseModel):
    amount_paise: int = Field(gt=0, le=100_000_000)
    method: Literal["cash", "upi", "card", "bank", "other"]
    reference: str | None = Field(default=None, max_length=60)
    received_at: datetime | None = None


class VoidIn(BaseModel):
    reason: str = Field(min_length=3, max_length=300)


def _discount_args(d: Discount | None) -> dict:
    if d is None:
        return {}
    if d.type == "percent":
        return {"invoice_discount_percent": d.value}
    return {"invoice_discount_paise": int(d.value)}


@router.post("/jobs/{job_id}/invoice/preview")
def preview_invoice(job_id: UUID, body: PreviewIn, ctx: Ctx = Depends(garage_ctx)):
    """Server-computed totals for the bill screen (clients never compute totals).
    Proposed addition to docs/05-api-spec.md; see IMPLEMENTATION-STATUS."""
    ctx.require("invoice:write")
    j = jobsvc.get_job(ctx.db, ctx.garage_id, job_id)
    if body.invoice_discount and not ctx.can("price:edit"):
        raise AppError(403, "auth.forbidden", "Not allowed to give discounts")
    try:
        t = jobsvc.job_totals_preview(ctx.db, j, **_discount_args(body.invoice_discount))
    except CalcError as e:
        raise AppError(422, "invoice.bad_discount", str(e))
    return {"subtotal_paise": t.subtotal_paise, "discount_paise": t.discount_paise, "cgst_paise": t.cgst_paise,
            "sgst_paise": t.sgst_paise, "round_off_paise": t.round_off_paise, "total_paise": t.total_paise,
            "gst_registered": bool(ctx.garage().gstin)}


@router.post("/jobs/{job_id}/invoice", status_code=201)
def create_invoice(job_id: UUID, body: InvoiceIn, ctx: Ctx = Depends(garage_ctx)):
    ctx.require("invoice:write")
    db, g = ctx.db, ctx.garage()
    j = jobsvc.get_job(db, ctx.garage_id, job_id, lock=True)
    if j.status not in ("in_progress", "ready", "delivered"):
        raise AppError(409, "invoice.job_not_ready", "Start or finish the work before billing", f"The job is {j.status}.")
    if db.scalar(select(Invoice.id).where(Invoice.job_card_id == j.id, Invoice.status != "void")):
        raise AppError(409, "invoice.already_issued", "This job already has a bill")
    if not j.items:
        raise AppError(422, "invoice.no_items", "Add work or parts before creating a bill")
    try:
        t = jobsvc.job_totals_preview(db, j, **_discount_args(body.invoice_discount))
    except CalcError as e:
        raise AppError(422, "invoice.bad_discount", str(e))
    today = datetime.now(UTC).date()
    fy = financial_year(today)
    n = jobsvc.next_number(db, ctx.garage_id, "invoice", fy)
    invoice_no = f"{g.invoice_prefix}/{fy[2:4]}-{fy[-2:]}/{n:04d}"
    v = j.vehicle
    vm = v.vehicle_model
    inv = Invoice(
        garage_id=g.id, invoice_no=invoice_no, fy=fy, job_card_id=j.id, customer_id=j.customer_id,
        doc_kind="tax_invoice" if g.gstin else "bill_of_supply",
        garage_snapshot={"name": g.name, "phone": g.phone, "address_line": g.address_line, "city": g.city, "gstin": g.gstin},
        customer_snapshot={"name": j.customer.name, "phone": j.customer.phone},
        vehicle_snapshot={"reg_no": v.reg_no, "model": f"{vm.make} {vm.model}" if vm else (v.model_text or None), "odometer_km": j.odometer_km},
        subtotal_paise=t.subtotal_paise, discount_paise=t.discount_paise, cgst_paise=t.cgst_paise, sgst_paise=t.sgst_paise,
        round_off_paise=t.round_off_paise, total_paise=t.total_paise, paid_paise=0,
        status="paid" if t.total_paise == 0 else "issued", issued_by=ctx.user.id,
    )
    db.add(inv)
    db.flush()
    for idx, (item, lo) in enumerate(zip(j.items, t.lines, strict=True)):
        db.add(InvoiceLine(invoice_id=inv.id, garage_id=g.id, kind=item.kind, description=item.description, qty=item.qty,
                           unit_price_paise=item.unit_price_paise, discount_paise=lo.line_discount_paise + lo.alloc_discount_paise,
                           taxable_paise=lo.taxable_paise, gst_rate_bp=(item.gst_rate_bp or 0) if g.gstin else 0,
                           tax_paise=lo.tax_paise, line_total_paise=lo.line_total_paise, sort_order=idx))
    if body.reminder_days:
        db.add(ServiceReminder(garage_id=g.id, vehicle_id=v.id, source_invoice_id=inv.id, kind="general_service",
                               due_on=today + timedelta(days=body.reminder_days)))
    # A returning customer closes any pending reminder for this bike.
    for r in db.scalars(select(ServiceReminder).where(ServiceReminder.garage_id == g.id, ServiceReminder.vehicle_id == v.id,
                                                      ServiceReminder.status.in_(("pending", "sent")), ServiceReminder.source_invoice_id != inv.id)):
        r.status, r.returned_job_id = "returned", j.id
    audit(db, g.id, ctx.user.id, "invoice.issue", "invoice", inv.id, after={"invoice_no": invoice_no, "total_paise": t.total_paise})
    db.flush()
    db.refresh(inv)
    return invoice_out(inv)


@router.get("/invoices")
def list_invoices(status: str | None = None, customer_id: UUID | None = None, ctx: Ctx = Depends(garage_ctx)):
    ctx.require("invoice:write")
    stmt = select(Invoice).where(Invoice.garage_id == ctx.garage_id)
    if status:
        stmt = stmt.where(Invoice.status.in_(status.split(",")))
    if customer_id:
        stmt = stmt.where(Invoice.customer_id == customer_id)
    rows = ctx.db.scalars(stmt.order_by(Invoice.issued_at.desc()).limit(200)).all()
    return {"items": [invoice_summary(i) for i in rows], "next_cursor": None}


@router.get("/invoices/{iid}")
def read_invoice(iid: UUID, ctx: Ctx = Depends(garage_ctx)):
    ctx.require("invoice:write")
    return invoice_out(get_invoice(ctx.db, ctx.garage_id, iid))


@router.post("/invoices/{iid}/payments", status_code=201)
def add_payment(iid: UUID, body: PaymentIn, ctx: Ctx = Depends(garage_ctx)):
    ctx.require("invoice:write")
    inv = get_invoice(ctx.db, ctx.garage_id, iid, lock=True)
    if inv.status == "void":
        raise AppError(409, "invoice.void", "This bill was voided")
    due = inv.total_paise - inv.paid_paise
    if body.amount_paise > due:
        raise AppError(422, "payment.exceeds_due", "More than the due amount", f"Due is {rupees(due)}.")
    ctx.db.add(Payment(garage_id=ctx.garage_id, invoice_id=inv.id, amount_paise=body.amount_paise, method=body.method,
                       reference=body.reference, received_at=body.received_at or datetime.now(UTC), recorded_by=ctx.user.id))
    inv.paid_paise += body.amount_paise
    inv.status = "paid" if inv.paid_paise == inv.total_paise else "partially_paid"
    audit(ctx.db, ctx.garage_id, ctx.user.id, "payment.record", "invoice", inv.id, after={"amount_paise": body.amount_paise, "method": body.method})
    ctx.db.flush()
    ctx.db.refresh(inv)
    return invoice_out(inv)


@router.post("/invoices/{iid}/void")
def void_invoice(iid: UUID, body: VoidIn, ctx: Ctx = Depends(garage_ctx)):
    ctx.require("invoice:void")
    inv = get_invoice(ctx.db, ctx.garage_id, iid, lock=True)
    if inv.status == "void":
        raise AppError(409, "invoice.void", "Already voided")
    inv.status, inv.void_reason = "void", body.reason
    audit(ctx.db, ctx.garage_id, ctx.user.id, "invoice.void", "invoice", inv.id, after={"reason": body.reason})
    return invoice_out(inv)


@router.post("/invoices/{iid}/share")
def share_invoice(iid: UUID, ctx: Ctx = Depends(garage_ctx)):
    ctx.require("invoice:write")
    inv = get_invoice(ctx.db, ctx.garage_id, iid)
    url = create_share(ctx.db, ctx.garage_id, "invoice", inv.id)
    return {"url": url, "whatsapp_text": invoice_message(ctx.garage(), inv, url), "phone": inv.customer_snapshot.get("phone")}


@router.get("/dues")
def dues(ctx: Ctx = Depends(garage_ctx)):
    ctx.require("invoice:write")
    due = Invoice.total_paise - Invoice.paid_paise
    rows = ctx.db.execute(
        select(Customer.id, Customer.name, Customer.phone, func.sum(due).label("due"), func.min(Invoice.issued_at).label("oldest"),
               func.count(Invoice.id).label("n"))
        .join(Invoice, Invoice.customer_id == Customer.id)
        .where(Invoice.garage_id == ctx.garage_id, Invoice.status.in_(("issued", "partially_paid")))
        .group_by(Customer.id).order_by(func.sum(due).desc())
    ).all()
    g = ctx.garage()
    items = [{"customer_id": str(r.id), "name": r.name, "phone": r.phone, "due_paise": int(r.due), "bills": r.n,
              "oldest_bill_at": r.oldest.isoformat(), "whatsapp_text": dues_message(g, r.name, int(r.due))} for r in rows]
    return {"items": items, "total_paise": sum(i["due_paise"] for i in items)}


# ---------- public share pages (no auth; token in URL) ----------

def _resolve(db: Session, token: str, target: str) -> ShareLink:
    link = db.scalar(select(ShareLink).where(ShareLink.token_hash == hash_token(token), ShareLink.target_type == target))
    if link is None or link.revoked_at or link.expires_at < datetime.now(UTC):
        raise AppError(404, "share.not_found", "This link has expired")
    link.view_count += 1
    return link


_PAGE = """<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>{title}</title><style>
body{{margin:0;background:#EEF0EC;color:#172026;font:16px/1.5 system-ui,sans-serif}}main{{max-width:520px;margin:0 auto;padding:16px}}
.card{{background:#fff;border:1px solid #C9D0D4;border-radius:10px;padding:16px}}table{{width:100%;border-collapse:collapse}}
td{{padding:8px 0;border-bottom:1px solid #C9D0D4}}td.r{{text-align:right;font-variant-numeric:tabular-nums}}
.tot{{font-size:24px;font-weight:700}}.muted{{color:#4D5B66;font-size:14px}}.plate{{display:inline-block;border:2px solid #111;border-radius:4px;padding:0 8px;font-weight:700;letter-spacing:.5px}}
</style></head><body><main><div class="card">{body}</div><p class="muted">Sent by {garage} using Wrenchly.</p></main></body></html>"""


def _rows(lines) -> str:
    return "".join(f"<tr><td>{escape(d)}<div class='muted'>{escape(q)} × {rupees(u)}</div></td><td class='r'>{rupees(t)}</td></tr>"
                   for d, q, u, t in lines)


@public_router.get("/i/{token}", response_class=HTMLResponse)
def public_invoice(token: str, db: Session = Depends(get_db, scope="function")):
    link = _resolve(db, token, "invoice")
    inv = db.get(Invoice, link.target_id)
    if inv is None or inv.garage_id != link.garage_id:
        raise AppError(404, "share.not_found", "This link has expired")
    g = inv.garage_snapshot
    rows = _rows([(ln.description, str(ln.qty.normalize()), ln.unit_price_paise, ln.line_total_paise) for ln in inv.lines])
    reg = (inv.vehicle_snapshot or {}).get("reg_no")
    status = "VOID" if inv.status == "void" else ("Paid" if inv.status == "paid" else f"Due {rupees(inv.total_paise - inv.paid_paise)}")
    body = (f"<h1 style='margin:0 0 4px;font-size:22px'>{escape(g['name'])}</h1><div class='muted'>{escape(g.get('city') or '')}"
            f"{' · GSTIN ' + escape(g['gstin']) if g.get('gstin') else ''}</div>"
            f"<p><b>{'Tax invoice' if inv.doc_kind == 'tax_invoice' else 'Bill'} {escape(inv.invoice_no)}</b><br>"
            f"<span class='muted'>{inv.issued_at:%d %b %Y}</span></p>"
            f"{f'<p><span class=plate>{escape(format_reg(reg))}</span></p>' if reg else ''}<table>{rows}"
            f"<tr><td>Discount</td><td class='r'>-{rupees(inv.discount_paise)}</td></tr>"
            + (f"<tr><td>CGST + SGST</td><td class='r'>{rupees(inv.cgst_paise + inv.sgst_paise)}</td></tr>" if inv.doc_kind == "tax_invoice" else "")
            + f"<tr><td class='tot'>Total</td><td class='r tot'>{rupees(inv.total_paise)}</td></tr></table><p><b>{status}</b></p>")
    return HTMLResponse(_PAGE.format(title=f"Bill {escape(inv.invoice_no)}", body=body, garage=escape(g["name"])))


@public_router.get("/e/{token}", response_class=HTMLResponse)
def public_estimate(token: str, db: Session = Depends(get_db, scope="function")):
    link = _resolve(db, token, "estimate")
    j = db.get(JobCard, link.target_id)
    if j is None or j.garage_id != link.garage_id:
        raise AppError(404, "share.not_found", "This link has expired")
    g = db.get(Garage, j.garage_id)
    t = jobsvc.job_totals_preview(db, j)
    rows = _rows([(i.description, str(Decimal(i.qty).normalize()), i.unit_price_paise,
                   int(Decimal(i.qty) * i.unit_price_paise)) for i in j.items])
    body = (f"<h1 style='margin:0 0 4px;font-size:22px'>{escape(g.name)}</h1><p><b>Estimate for job #{j.job_no}</b></p>"
            f"<p><span class=plate>{escape(format_reg(j.vehicle.reg_no))}</span></p><table>{rows}"
            f"<tr><td class='tot'>Estimate</td><td class='r tot'>{rupees(t.total_paise)}</td></tr></table>"
            f"<p class='muted'>Final bill may change if more work is needed. The garage will confirm with you.</p>")
    return HTMLResponse(_PAGE.format(title=f"Estimate #{j.job_no}", body=body, garage=escape(g.name)))
