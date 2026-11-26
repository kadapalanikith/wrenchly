from datetime import UTC, datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from app.core.errors import AppError, not_found
from app.lib.audit import audit
from app.models import DocCounter, Garage, Invoice, JobCard, JobCardItem, Part, StockMovement
from app.modules.billing.calc import LineIn, Totals, compute

# Allowed transitions (docs/05-api-spec.md). "delivered" has extra rules in the router.
TRANSITIONS: dict[str, set[str]] = {
    "draft": {"open", "cancelled"},
    "open": {"in_progress", "cancelled"},
    "in_progress": {"ready", "cancelled"},
    "ready": {"in_progress", "delivered"},
    "delivered": set(),
    "cancelled": set(),
}
EDITABLE = {"draft", "open", "in_progress", "ready"}


def next_number(db: Session, garage_id: UUID, doc_type: str, period: str) -> int:
    db.execute(
        pg_insert(DocCounter).values(garage_id=garage_id, doc_type=doc_type, period=period, next_value=1)
        .on_conflict_do_nothing(index_elements=["garage_id", "doc_type", "period"])
    )
    row = db.execute(
        select(DocCounter).where(DocCounter.garage_id == garage_id, DocCounter.doc_type == doc_type, DocCounter.period == period)
        .with_for_update()
    ).scalar_one()
    value = row.next_value
    row.next_value = value + 1
    db.flush()
    return value


def get_job(db: Session, garage_id: UUID, job_id: UUID, lock: bool = False) -> JobCard:
    stmt = select(JobCard).where(JobCard.id == job_id, JobCard.garage_id == garage_id)
    if lock:
        stmt = stmt.with_for_update(of=JobCard)
    job = db.scalars(stmt).unique().first()
    if job is None:
        raise not_found("job")
    return job


def get_part(db: Session, garage_id: UUID, part_id: UUID, lock: bool = False) -> Part:
    stmt = select(Part).where(Part.id == part_id, Part.garage_id == garage_id, Part.deleted_at.is_(None))
    if lock:
        stmt = stmt.with_for_update()
    p = db.scalars(stmt).first()
    if p is None:
        raise not_found("part")
    return p


def move_stock(db: Session, part: Part, delta: Decimal, reason: str, user_id: UUID, item_id: UUID | None = None,
               unit_cost_paise: int | None = None, supplier_id: UUID | None = None, note: str | None = None) -> None:
    """Append a ledger row and update the cached quantity in the same transaction (AD4)."""
    if delta == 0:
        return
    db.add(StockMovement(garage_id=part.garage_id, part_id=part.id, qty_delta=delta, reason=reason, created_by=user_id,
                         job_card_item_id=item_id, unit_cost_paise=unit_cost_paise, supplier_id=supplier_id, note=note))
    part.stock_qty = Decimal(part.stock_qty) + delta
    part.version += 1


def require_editable(job: JobCard) -> None:
    if job.status not in EDITABLE:
        raise AppError(409, "job.not_editable", "This job can't be changed", f"The job is {job.status}.")
    db = Session.object_session(job)
    if db is not None and db.scalar(select(Invoice.id).where(Invoice.job_card_id == job.id, Invoice.status != "void")):
        raise AppError(409, "job.billed", "This job has a bill", "Items are frozen after billing. Void the bill to change them.")


def add_item(db: Session, job: JobCard, user_id: UUID, *, kind: str, description: str | None, qty: Decimal,
             part_id: UUID | None, unit_price_paise: int | None) -> tuple[JobCardItem, list[str]]:
    require_editable(job)
    warnings: list[str] = []
    part = None
    if part_id:
        if kind != "part":
            raise AppError(422, "item.part_on_labour", "Labour lines can't use a part")
        part = get_part(db, job.garage_id, part_id, lock=True)
        if unit_price_paise is None:
            unit_price_paise = part.sale_price_paise
        description = description or part.name
    if unit_price_paise is None:
        raise AppError(422, "item.price_required", "Add a price for this line")
    if not description:
        raise AppError(422, "item.description_required", "Describe the work or part")
    item = JobCardItem(garage_id=job.garage_id, job_card_id=job.id, kind=kind, part_id=part.id if part else None,
                       description=description.strip(), qty=qty, unit_price_paise=unit_price_paise,
                       gst_rate_bp=part.gst_rate_bp if part else None, sort_order=len(job.items), created_by=user_id)
    db.add(item)
    db.flush()
    if part:
        move_stock(db, part, -qty, "job_consume", user_id, item_id=item.id)
        if part.stock_qty < 0:
            warnings.append(f"Stock of {part.name} is now below zero. Record a stock-in when the part arrives.")
    job.items.append(item)
    job.version += 1
    return item, warnings


def update_item(db: Session, job: JobCard, item: JobCardItem, user_id: UUID, *, qty: Decimal | None,
                unit_price_paise: int | None, description: str | None, is_done: bool | None) -> list[str]:
    warnings: list[str] = []
    if qty is not None or unit_price_paise is not None or description is not None:
        require_editable(job)
    elif job.status not in EDITABLE:
        raise AppError(409, "job.not_editable", "This job can't be changed", f"The job is {job.status}.")
    if qty is not None and qty != item.qty:
        if item.part_id:
            part = get_part(db, job.garage_id, item.part_id, lock=True)
            delta = Decimal(item.qty) - qty  # positive = returned to stock
            move_stock(db, part, delta, "job_return" if delta > 0 else "job_consume", user_id, item_id=item.id)
            if part.stock_qty < 0:
                warnings.append(f"Stock of {part.name} is now below zero.")
        item.qty = qty
    if unit_price_paise is not None:
        item.unit_price_paise = unit_price_paise
    if description is not None:
        item.description = description.strip()
    if is_done is not None:
        item.is_done = is_done
    job.version += 1
    return warnings


def delete_item(db: Session, job: JobCard, item: JobCardItem, user_id: UUID) -> None:
    require_editable(job)
    if item.part_id:
        part = get_part(db, job.garage_id, item.part_id, lock=True)
        move_stock(db, part, Decimal(item.qty), "job_return", user_id, item_id=None, note=f"removed from job #{job.job_no}")
    # keep ledger rows; they reference the item via ON DELETE SET NULL
    job.items.remove(item)
    db.delete(item)
    job.version += 1


def return_all_stock(db: Session, job: JobCard, user_id: UUID) -> None:
    for item in job.items:
        if item.part_id:
            part = get_part(db, job.garage_id, item.part_id, lock=True)
            move_stock(db, part, Decimal(item.qty), "job_return", user_id, item_id=item.id, note=f"job #{job.job_no} cancelled")


def job_totals_preview(db: Session, job: JobCard, invoice_discount_paise: int = 0,
                       invoice_discount_percent: Decimal | None = None) -> Totals:
    garage = db.get(Garage, job.garage_id)
    lines = [LineIn(Decimal(i.qty), i.unit_price_paise, i.discount_paise, i.gst_rate_bp or 0) for i in job.items]
    return compute(lines, gst_registered=bool(garage and garage.gstin),
                   invoice_discount_paise=invoice_discount_paise, invoice_discount_percent=invoice_discount_percent)


def transition(db: Session, job: JobCard, to: str, user_id: UUID, reason: str | None) -> None:
    if to not in TRANSITIONS.get(job.status, set()):
        raise AppError(409, "job.invalid_transition", "This status change isn't allowed", f"{job.status} → {to}")
    now = datetime.now(UTC)
    if to == "ready" and not job.items:
        raise AppError(422, "job.no_items", "Add at least one work item before marking ready")
    if to == "cancelled":
        return_all_stock(db, job, user_id)
    if to == "ready":
        job.ready_at = now
    if to == "delivered":
        job.delivered_at = now
    before = job.status
    job.status = to
    job.version += 1
    audit(db, job.garage_id, user_id, "job.transition", "job", job.id, before={"status": before}, after={"status": to, "reason": reason})
