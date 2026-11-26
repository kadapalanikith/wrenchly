from decimal import Decimal
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select

from app.core.deps import Ctx, garage_ctx
from app.core.errors import AppError, not_found
from app.lib.audit import audit
from app.models import Part, StockMovement, Supplier
from app.modules.jobs.service import get_part, move_stock

router = APIRouter(tags=["inventory"])


class PartIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    aliases: list[str] = Field(default_factory=list, max_length=20)
    part_no: str | None = Field(default=None, max_length=40)
    brand: str | None = Field(default=None, max_length=40)
    unit: str = Field(default="pc", max_length=10)
    sale_price_paise: int = Field(ge=0, le=10_000_000)
    purchase_price_paise: int | None = Field(default=None, ge=0, le=10_000_000)
    gst_rate_bp: int | None = Field(default=None, ge=0, le=4000)
    hsn_code: str | None = Field(default=None, max_length=8)
    reorder_level: Decimal = Field(default=Decimal(0), ge=0)
    opening_stock: Decimal = Field(default=Decimal(0), ge=0, le=100000)


class PartPatch(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    aliases: list[str] | None = Field(default=None, max_length=20)
    part_no: str | None = Field(default=None, max_length=40)
    brand: str | None = Field(default=None, max_length=40)
    unit: str | None = Field(default=None, max_length=10)
    sale_price_paise: int | None = Field(default=None, ge=0, le=10_000_000)
    purchase_price_paise: int | None = Field(default=None, ge=0, le=10_000_000)
    gst_rate_bp: int | None = Field(default=None, ge=0, le=4000)
    reorder_level: Decimal | None = Field(default=None, ge=0)


class AdjustIn(BaseModel):
    qty_delta: Decimal = Field(ge=-100000, le=100000)
    note: str = Field(min_length=2, max_length=200)

    @field_validator("qty_delta")
    @classmethod
    def _nonzero(cls, v: Decimal) -> Decimal:
        if v == 0:
            raise ValueError("Change can't be zero")
        return v


class StockInItem(BaseModel):
    part_id: UUID
    qty: Decimal = Field(gt=0, le=100000)
    unit_cost_paise: int | None = Field(default=None, ge=0)


class StockIn(BaseModel):
    supplier_id: UUID | None = None
    items: list[StockInItem] = Field(min_length=1, max_length=100)
    note: str | None = Field(default=None, max_length=200)


class SupplierIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    phone: str | None = Field(default=None, max_length=20)
    notes: str | None = Field(default=None, max_length=500)


def part_out(ctx: Ctx, p: Part) -> dict:
    return {
        "id": str(p.id), "name": p.name, "aliases": p.aliases, "part_no": p.part_no, "brand": p.brand, "unit": p.unit,
        "sale_price_paise": p.sale_price_paise, "has_price": p.sale_price_paise > 0,
        "purchase_price_paise": p.purchase_price_paise if ctx.can("purchase_price:see") else None,
        "gst_rate_bp": p.gst_rate_bp, "hsn_code": p.hsn_code, "reorder_level": str(p.reorder_level),
        "stock_qty": str(p.stock_qty), "low_stock": Decimal(p.stock_qty) <= Decimal(p.reorder_level) and Decimal(p.reorder_level) > 0
        or Decimal(p.stock_qty) < 0, "version": p.version,
    }


@router.get("/parts")
def list_parts(q: str | None = Query(default=None, max_length=50), low_stock: bool = False, ctx: Ctx = Depends(garage_ctx)):
    stmt = select(Part).where(Part.garage_id == ctx.garage_id, Part.deleted_at.is_(None))
    if q:
        stmt = stmt.where(Part.name.ilike(f"%{q}%") | Part.part_no.ilike(f"%{q}%"))
    if low_stock:
        stmt = stmt.where((Part.stock_qty < 0) | ((Part.reorder_level > 0) & (Part.stock_qty <= Part.reorder_level)))
    rows = ctx.db.scalars(stmt.order_by(Part.name).limit(500)).all()
    return {"items": [part_out(ctx, p) for p in rows], "next_cursor": None}


@router.post("/parts", status_code=201)
def create_part(body: PartIn, ctx: Ctx = Depends(garage_ctx)):
    ctx.require("inventory:write")
    data = body.model_dump(exclude={"opening_stock"})
    p = Part(garage_id=ctx.garage_id, **data, stock_qty=Decimal(0))
    ctx.db.add(p)
    ctx.db.flush()
    if body.opening_stock:
        move_stock(ctx.db, p, body.opening_stock, "opening", ctx.user.id)
    return part_out(ctx, p)


@router.get("/parts/{part_id}")
def read_part(part_id: UUID, ctx: Ctx = Depends(garage_ctx)):
    return part_out(ctx, get_part(ctx.db, ctx.garage_id, part_id))


@router.patch("/parts/{part_id}")
def patch_part(part_id: UUID, body: PartPatch, ctx: Ctx = Depends(garage_ctx)):
    ctx.require("inventory:write")
    p = get_part(ctx.db, ctx.garage_id, part_id, lock=True)
    data = body.model_dump(exclude_unset=True)
    before = {k: str(getattr(p, k)) for k in data}
    for k, v in data.items():
        setattr(p, k, v)
    p.version += 1
    if "sale_price_paise" in data or "purchase_price_paise" in data:
        audit(ctx.db, ctx.garage_id, ctx.user.id, "price.update", "part", p.id, before=before, after={k: str(v) for k, v in data.items()})
    return part_out(ctx, p)


@router.post("/parts/{part_id}/adjust")
def adjust(part_id: UUID, body: AdjustIn, ctx: Ctx = Depends(garage_ctx)):
    ctx.require("inventory:write")
    p = get_part(ctx.db, ctx.garage_id, part_id, lock=True)
    if Decimal(p.stock_qty) + body.qty_delta < 0:
        raise AppError(422, "stock.negative", "Stock can't go below zero with an adjustment",
                       f"Current stock is {p.stock_qty.normalize()}.")
    move_stock(ctx.db, p, body.qty_delta, "adjustment", ctx.user.id, note=body.note)
    audit(ctx.db, ctx.garage_id, ctx.user.id, "stock.adjust", "part", p.id, after={"qty_delta": str(body.qty_delta), "note": body.note})
    return part_out(ctx, p)


@router.get("/parts/{part_id}/movements")
def movements(part_id: UUID, ctx: Ctx = Depends(garage_ctx)):
    ctx.require("inventory:write")
    get_part(ctx.db, ctx.garage_id, part_id)
    rows = ctx.db.scalars(select(StockMovement).where(StockMovement.garage_id == ctx.garage_id, StockMovement.part_id == part_id)
                          .order_by(StockMovement.created_at.desc()).limit(200)).all()
    return {"items": [{"id": str(m.id), "qty_delta": str(m.qty_delta), "reason": m.reason, "note": m.note,
                       "created_at": m.created_at.isoformat()} for m in rows]}


@router.post("/stock-in", status_code=201)
def stock_in(body: StockIn, ctx: Ctx = Depends(garage_ctx)):
    ctx.require("inventory:write")
    if body.supplier_id:
        s = ctx.db.get(Supplier, body.supplier_id)
        if s is None or s.garage_id != ctx.garage_id:
            raise not_found("supplier")
    out = []
    for it in body.items:
        p = get_part(ctx.db, ctx.garage_id, it.part_id, lock=True)
        move_stock(ctx.db, p, it.qty, "stock_in", ctx.user.id, unit_cost_paise=it.unit_cost_paise,
                   supplier_id=body.supplier_id, note=body.note)
        if it.unit_cost_paise is not None:
            p.purchase_price_paise = it.unit_cost_paise
        out.append(part_out(ctx, p))
    return {"items": out}


@router.get("/suppliers")
def list_suppliers(ctx: Ctx = Depends(garage_ctx)):
    ctx.require("inventory:write")
    rows = ctx.db.scalars(select(Supplier).where(Supplier.garage_id == ctx.garage_id).order_by(Supplier.name)).all()
    return {"items": [{"id": str(s.id), "name": s.name, "phone": s.phone, "notes": s.notes} for s in rows]}


@router.post("/suppliers", status_code=201)
def create_supplier(body: SupplierIn, ctx: Ctx = Depends(garage_ctx)):
    ctx.require("inventory:write")
    s = Supplier(garage_id=ctx.garage_id, **body.model_dump())
    ctx.db.add(s)
    ctx.db.flush()
    return {"id": str(s.id), "name": s.name, "phone": s.phone, "notes": s.notes}
