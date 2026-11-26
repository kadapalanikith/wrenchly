"""Customers, vehicles and the global vehicle-model catalogue."""

from uuid import UUID

from fastapi import APIRouter, Depends, Header, Query
from pydantic import BaseModel, Field, field_validator, model_validator
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.deps import Ctx, garage_ctx
from app.core.errors import AppError, forbidden, not_found
from app.lib.normalize import format_reg, normalize_phone, normalize_reg, reg_looks_valid
from app.models import Customer, Invoice, JobCard, Vehicle, VehicleModel

router = APIRouter(tags=["customers & vehicles"])


# ---------- helpers ----------

def get_customer(db: Session, garage_id: UUID, cid: UUID) -> Customer:
    c = db.get(Customer, cid)
    if c is None or c.garage_id != garage_id or c.deleted_at is not None:
        raise not_found("customer")
    return c


def get_vehicle(db: Session, garage_id: UUID, vid: UUID) -> Vehicle:
    v = db.get(Vehicle, vid)
    if v is None or v.garage_id != garage_id or v.deleted_at is not None:
        raise not_found("vehicle")
    return v


def find_or_create_customer(db: Session, garage_id: UUID, phone: str, name: str | None) -> Customer:
    c = db.scalar(select(Customer).where(Customer.garage_id == garage_id, Customer.phone == phone, Customer.deleted_at.is_(None)))
    if c:
        if name and not c.name:
            c.name = name
        return c
    c = Customer(garage_id=garage_id, phone=phone, name=name)
    db.add(c)
    db.flush()
    return c


def dues_for_customer(db: Session, garage_id: UUID, cid: UUID) -> int:
    return int(db.scalar(
        select(func.coalesce(func.sum(Invoice.total_paise - Invoice.paid_paise), 0)).where(
            Invoice.garage_id == garage_id, Invoice.customer_id == cid, Invoice.status.in_(("issued", "partially_paid"))
        )
    ) or 0)


def vehicle_out(v: Vehicle) -> dict:
    vm = v.vehicle_model
    return {
        "id": str(v.id), "reg_no": v.reg_no, "reg_display": format_reg(v.reg_no), "reg_format_ok": reg_looks_valid(v.reg_no),
        "customer_id": str(v.customer_id), "customer_name": v.customer.name if v.customer else None,
        "customer_phone": v.customer.phone if v.customer else None,
        "vehicle_model_id": v.vehicle_model_id,
        "make": vm.make if vm else v.make_text, "model": vm.model if vm else v.model_text,
        "segment": vm.segment if vm else None, "is_ev": bool(vm and vm.segment.startswith("ev_")),
        "year": v.year, "last_odometer_km": v.last_odometer_km, "version": v.version,
    }


def customer_out(c: Customer, db: Session | None = None, with_dues: bool = False) -> dict:
    out = {
        "id": str(c.id), "phone": c.phone, "name": c.name, "notes": c.notes, "version": c.version,
        "vehicles": [{"id": str(v.id), "reg_no": v.reg_no, "reg_display": format_reg(v.reg_no)} for v in c.vehicles if v.deleted_at is None],
    }
    if with_dues and db is not None:
        out["dues_paise"] = dues_for_customer(db, c.garage_id, c.id)
    return out


def _check_version(current: int, if_match: str | None) -> None:
    if if_match is not None and if_match.strip('"') != str(current):
        raise AppError(409, "conflict.stale", "Someone updated this a moment ago", "Refresh to see the latest.")


# ---------- customers ----------

class CustomerIn(BaseModel):
    id: UUID | None = None
    phone: str
    name: str | None = Field(default=None, max_length=80)
    notes: str | None = Field(default=None, max_length=1000)

    @field_validator("phone")
    @classmethod
    def _p(cls, v: str) -> str:
        return normalize_phone(v)


class CustomerPatch(BaseModel):
    phone: str | None = None
    name: str | None = Field(default=None, max_length=80)
    notes: str | None = Field(default=None, max_length=1000)

    @field_validator("phone")
    @classmethod
    def _p(cls, v: str | None) -> str | None:
        return normalize_phone(v) if v else v


@router.get("/customers")
def list_customers(q: str | None = Query(default=None, max_length=50), limit: int = Query(50, le=200), ctx: Ctx = Depends(garage_ctx)):
    ctx.require("customer:read")
    stmt = select(Customer).where(Customer.garage_id == ctx.garage_id, Customer.deleted_at.is_(None))
    if q:
        digits = "".join(ch for ch in q if ch.isdigit())
        reg = "".join(ch for ch in q if ch.isalnum()).upper()
        conds = [Customer.name.ilike(f"%{q}%")]
        if len(digits) >= 3:
            conds.append(Customer.phone.like(f"%{digits}%"))
        if len(reg) >= 3:
            conds.append(Customer.id.in_(select(Vehicle.customer_id).where(Vehicle.garage_id == ctx.garage_id, Vehicle.reg_no.like(f"%{reg}%"))))
        stmt = stmt.where(or_(*conds))
    rows = ctx.db.scalars(stmt.order_by(Customer.updated_at.desc()).limit(limit)).all()
    return {"items": [customer_out(c, ctx.db, with_dues=True) for c in rows], "next_cursor": None}


@router.post("/customers", status_code=201)
def create_customer(body: CustomerIn, ctx: Ctx = Depends(garage_ctx)):
    ctx.require("customer:read")
    if ctx.db.scalar(select(Customer).where(Customer.garage_id == ctx.garage_id, Customer.phone == body.phone, Customer.deleted_at.is_(None))):
        raise AppError(409, "customer.phone_exists", "A customer with this number already exists")
    c = Customer(garage_id=ctx.garage_id, phone=body.phone, name=body.name, notes=body.notes, **({"id": body.id} if body.id else {}))
    ctx.db.add(c)
    ctx.db.flush()
    ctx.db.refresh(c)
    return customer_out(c, ctx.db, with_dues=True)


@router.get("/customers/{cid}")
def read_customer(cid: UUID, ctx: Ctx = Depends(garage_ctx)):
    ctx.require("customer:read")
    return customer_out(get_customer(ctx.db, ctx.garage_id, cid), ctx.db, with_dues=True)


@router.patch("/customers/{cid}")
def patch_customer(cid: UUID, body: CustomerPatch, if_match: str | None = Header(default=None), ctx: Ctx = Depends(garage_ctx)):
    ctx.require("customer:read")
    c = get_customer(ctx.db, ctx.garage_id, cid)
    _check_version(c.version, if_match)
    data = body.model_dump(exclude_unset=True)
    if data.get("phone") and data["phone"] != c.phone:
        if ctx.db.scalar(select(Customer).where(Customer.garage_id == ctx.garage_id, Customer.phone == data["phone"], Customer.deleted_at.is_(None))):
            raise AppError(409, "customer.phone_exists", "A customer with this number already exists")
    for k, v in data.items():
        setattr(c, k, v)
    c.version += 1
    return customer_out(c, ctx.db, with_dues=True)


@router.get("/customers/{cid}/invoices")
def customer_invoices(cid: UUID, ctx: Ctx = Depends(garage_ctx)):
    ctx.require("customer:read")
    get_customer(ctx.db, ctx.garage_id, cid)
    from app.modules.billing.router import invoice_summary  # local import avoids cycle

    rows = ctx.db.scalars(select(Invoice).where(Invoice.garage_id == ctx.garage_id, Invoice.customer_id == cid).order_by(Invoice.issued_at.desc())).all()
    return {"items": [invoice_summary(i) for i in rows], "next_cursor": None}


# ---------- vehicles ----------

class NewCustomer(BaseModel):
    phone: str
    name: str | None = Field(default=None, max_length=80)

    @field_validator("phone")
    @classmethod
    def _p(cls, v: str) -> str:
        return normalize_phone(v)


class VehicleIn(BaseModel):
    id: UUID | None = None
    reg_no: str
    customer_id: UUID | None = None
    customer: NewCustomer | None = None
    vehicle_model_id: int | None = None
    make_text: str | None = Field(default=None, max_length=60)
    model_text: str | None = Field(default=None, max_length=60)
    year: int | None = Field(default=None, ge=1970, le=2100)
    odometer_km: int | None = Field(default=None, ge=0, le=2_000_000)

    @field_validator("reg_no")
    @classmethod
    def _r(cls, v: str) -> str:
        return normalize_reg(v)

    @model_validator(mode="after")
    def _owner_and_model(self):
        if not self.customer_id and not self.customer:
            raise ValueError("Add the customer's mobile number")
        if not self.vehicle_model_id and not (self.model_text and self.model_text.strip()):
            raise ValueError("Choose the bike model")
        return self


class VehiclePatch(BaseModel):
    vehicle_model_id: int | None = None
    make_text: str | None = Field(default=None, max_length=60)
    model_text: str | None = Field(default=None, max_length=60)
    year: int | None = Field(default=None, ge=1970, le=2100)
    last_odometer_km: int | None = Field(default=None, ge=0)


@router.get("/vehicles")
def list_vehicles(reg_no: str | None = Query(default=None, max_length=20), q: str | None = Query(default=None, max_length=20),
                  ctx: Ctx = Depends(garage_ctx)):
    stmt = select(Vehicle).where(Vehicle.garage_id == ctx.garage_id, Vehicle.deleted_at.is_(None))
    if reg_no:
        stmt = stmt.where(Vehicle.reg_no == normalize_reg(reg_no))
    elif q:
        frag = "".join(ch for ch in q if ch.isalnum()).upper()
        stmt = stmt.where(Vehicle.reg_no.like(f"%{frag}%"))
    rows = ctx.db.scalars(stmt.order_by(Vehicle.updated_at.desc()).limit(50)).unique().all()
    return {"items": [vehicle_out(v) for v in rows], "next_cursor": None}


@router.post("/vehicles", status_code=201)
def create_vehicle(body: VehicleIn, ctx: Ctx = Depends(garage_ctx)):
    db = ctx.db
    if db.scalar(select(Vehicle).where(Vehicle.garage_id == ctx.garage_id, Vehicle.reg_no == body.reg_no, Vehicle.deleted_at.is_(None))):
        raise AppError(409, "vehicle.exists", "This bike is already registered", "Search for it instead.")
    if body.customer_id:
        cust = get_customer(db, ctx.garage_id, body.customer_id)
    else:
        assert body.customer
        cust = find_or_create_customer(db, ctx.garage_id, body.customer.phone, body.customer.name)
    if body.vehicle_model_id and db.get(VehicleModel, body.vehicle_model_id) is None:
        raise AppError(422, "vehicle.model_unknown", "Unknown bike model")
    v = Vehicle(garage_id=ctx.garage_id, customer_id=cust.id, reg_no=body.reg_no, vehicle_model_id=body.vehicle_model_id,
                make_text=body.make_text, model_text=body.model_text, year=body.year, last_odometer_km=body.odometer_km,
                **({"id": body.id} if body.id else {}))
    db.add(v)
    db.flush()
    db.refresh(v)
    return vehicle_out(v)


@router.get("/vehicles/{vid}")
def read_vehicle(vid: UUID, ctx: Ctx = Depends(garage_ctx)):
    return vehicle_out(get_vehicle(ctx.db, ctx.garage_id, vid))


@router.patch("/vehicles/{vid}")
def patch_vehicle(vid: UUID, body: VehiclePatch, if_match: str | None = Header(default=None), ctx: Ctx = Depends(garage_ctx)):
    if ctx.role not in ("owner", "manager"):
        raise forbidden()
    v = get_vehicle(ctx.db, ctx.garage_id, vid)
    _check_version(v.version, if_match)
    for k, val in body.model_dump(exclude_unset=True).items():
        setattr(v, k, val)
    v.version += 1
    ctx.db.flush()
    ctx.db.refresh(v)
    return vehicle_out(v)


@router.get("/vehicles/{vid}/history")
def vehicle_history(vid: UUID, ctx: Ctx = Depends(garage_ctx)):
    from app.modules.jobs.service import job_totals_preview

    get_vehicle(ctx.db, ctx.garage_id, vid)
    show_money = ctx.can("price:see")
    jobs = ctx.db.scalars(select(JobCard).where(JobCard.garage_id == ctx.garage_id, JobCard.vehicle_id == vid).order_by(JobCard.created_at.desc()).limit(100)).unique().all()
    items = []
    for j in jobs:
        items.append({
            "job_id": str(j.id), "job_no": j.job_no, "status": j.status, "created_at": j.created_at.isoformat(),
            "odometer_km": j.odometer_km, "complaints": j.complaints,
            "items": [i.description for i in j.items][:5],
            "total_paise": job_totals_preview(ctx.db, j).total_paise if show_money else None,
        })
    return {"items": items}


# ---------- catalogue ----------

@router.get("/catalog/vehicle-models")
def catalog(q: str | None = Query(default=None, max_length=40), ctx: Ctx = Depends(garage_ctx)):
    stmt = select(VehicleModel)
    if q:
        like = f"%{q.strip()}%"
        stmt = stmt.where(or_(VehicleModel.model.ilike(like), VehicleModel.make.ilike(like),
                              func.array_to_string(VehicleModel.aliases, " ").ilike(like)))
    rows = ctx.db.scalars(stmt.order_by(VehicleModel.make, VehicleModel.model).limit(30)).all()
    return {"items": [{"id": m.id, "make": m.make, "model": m.model, "variant": m.variant, "segment": m.segment} for m in rows]}
