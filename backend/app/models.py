"""SQLAlchemy models. Mirrors docs/04-database-schema.md.

Documented deviations (see docs/IMPLEMENTATION-STATUS.md):
- users.password_hash added and users.garage_id nullable: auth is phone + password
  for the MVP build (OTP needs an SMS/DLT provider that isn't configured yet), and a
  user exists before they create their garage during onboarding.
"""

from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    LargeBinary,
    Numeric,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base
from app.core.ids import uuid7

TS = DateTime(timezone=True)
QTY = Numeric(10, 3)


def _pk() -> Mapped[UUID]:
    return mapped_column(primary_key=True, default=uuid7)


def _gid() -> Mapped[UUID]:
    return mapped_column(ForeignKey("garages.id"), nullable=False, index=True)


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(TS, server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(TS, server_default=func.now(), onupdate=func.now(), nullable=False)


class VehicleModel(Base):
    __tablename__ = "vehicle_models"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    make: Mapped[str] = mapped_column(Text)
    model: Mapped[str] = mapped_column(Text)
    variant: Mapped[str | None] = mapped_column(Text)
    segment: Mapped[str] = mapped_column(Text)
    aliases: Mapped[list[str]] = mapped_column(ARRAY(Text), server_default="{}", default=list)
    __table_args__ = (
        UniqueConstraint("make", "model", "variant"),
        CheckConstraint("segment IN ('motorcycle','scooter','moped','ev_scooter','ev_motorcycle')"),
    )


class Garage(TimestampMixin, Base):
    __tablename__ = "garages"
    id: Mapped[UUID] = _pk()
    name: Mapped[str] = mapped_column(Text)
    phone: Mapped[str] = mapped_column(Text)
    address_line: Mapped[str | None] = mapped_column(Text)
    city: Mapped[str | None] = mapped_column(Text)
    state_code: Mapped[str | None] = mapped_column(String(2))
    gstin: Mapped[str | None] = mapped_column(String(15))
    invoice_prefix: Mapped[str] = mapped_column(String(6), server_default="INV", default="INV")
    ui_language: Mapped[str] = mapped_column(String(5), server_default="en", default="en")
    voice_language: Mapped[str] = mapped_column(String(5), server_default="en", default="en")
    settings: Mapped[dict] = mapped_column(JSONB, server_default="{}", default=dict)
    plan: Mapped[str] = mapped_column(Text, server_default="trial", default="trial")
    trial_ends_at: Mapped[datetime | None] = mapped_column(TS)


class User(TimestampMixin, Base):
    __tablename__ = "users"
    id: Mapped[UUID] = _pk()
    garage_id: Mapped[UUID | None] = mapped_column(ForeignKey("garages.id"), index=True)
    phone: Mapped[str] = mapped_column(Text, unique=True)
    name: Mapped[str] = mapped_column(Text)
    password_hash: Mapped[str] = mapped_column(Text)
    role: Mapped[str | None] = mapped_column(Text)
    is_active: Mapped[bool] = mapped_column(Boolean, server_default=text("true"), default=True)
    token_version: Mapped[int] = mapped_column(Integer, server_default="0", default=0)
    failed_logins: Mapped[int] = mapped_column(Integer, server_default="0", default=0)
    locked_until: Mapped[datetime | None] = mapped_column(TS)
    __table_args__ = (CheckConstraint("role IS NULL OR role IN ('owner','manager','mechanic')"),)


class RefreshToken(Base):
    __tablename__ = "refresh_tokens"
    id: Mapped[UUID] = _pk()
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id"), index=True)
    family_id: Mapped[UUID] = mapped_column(index=True)
    token_hash: Mapped[bytes] = mapped_column(LargeBinary, unique=True)
    expires_at: Mapped[datetime] = mapped_column(TS)
    revoked_at: Mapped[datetime | None] = mapped_column(TS)
    replaced_by: Mapped[UUID | None] = mapped_column()
    created_at: Mapped[datetime] = mapped_column(TS, server_default=func.now())


class Customer(TimestampMixin, Base):
    __tablename__ = "customers"
    id: Mapped[UUID] = _pk()
    garage_id: Mapped[UUID] = _gid()
    phone: Mapped[str] = mapped_column(Text)
    name: Mapped[str | None] = mapped_column(Text)
    notes: Mapped[str | None] = mapped_column(Text)
    version: Mapped[int] = mapped_column(Integer, server_default="1", default=1)
    deleted_at: Mapped[datetime | None] = mapped_column(TS)
    vehicles: Mapped[list["Vehicle"]] = relationship(back_populates="customer", lazy="selectin")
    __table_args__ = (
        Index("ux_customers_phone", "garage_id", "phone", unique=True, postgresql_where=text("deleted_at IS NULL")),
    )


class Vehicle(TimestampMixin, Base):
    __tablename__ = "vehicles"
    id: Mapped[UUID] = _pk()
    garage_id: Mapped[UUID] = _gid()
    customer_id: Mapped[UUID] = mapped_column(ForeignKey("customers.id"), index=True)
    reg_no: Mapped[str] = mapped_column(String(15))
    vehicle_model_id: Mapped[int | None] = mapped_column(ForeignKey("vehicle_models.id"))
    make_text: Mapped[str | None] = mapped_column(Text)
    model_text: Mapped[str | None] = mapped_column(Text)
    year: Mapped[int | None] = mapped_column(SmallInteger)
    last_odometer_km: Mapped[int | None] = mapped_column(Integer)
    version: Mapped[int] = mapped_column(Integer, server_default="1", default=1)
    deleted_at: Mapped[datetime | None] = mapped_column(TS)
    customer: Mapped[Customer] = relationship(back_populates="vehicles", lazy="joined")
    vehicle_model: Mapped[VehicleModel | None] = relationship(lazy="joined")
    __table_args__ = (
        Index("ux_vehicles_reg", "garage_id", "reg_no", unique=True, postgresql_where=text("deleted_at IS NULL")),
    )


class Supplier(TimestampMixin, Base):
    __tablename__ = "suppliers"
    id: Mapped[UUID] = _pk()
    garage_id: Mapped[UUID] = _gid()
    name: Mapped[str] = mapped_column(Text)
    phone: Mapped[str | None] = mapped_column(Text)
    notes: Mapped[str | None] = mapped_column(Text)


class Part(TimestampMixin, Base):
    __tablename__ = "parts"
    id: Mapped[UUID] = _pk()
    garage_id: Mapped[UUID] = _gid()
    name: Mapped[str] = mapped_column(Text)
    aliases: Mapped[list[str]] = mapped_column(ARRAY(Text), server_default="{}", default=list)
    part_no: Mapped[str | None] = mapped_column(Text)
    brand: Mapped[str | None] = mapped_column(Text)
    unit: Mapped[str] = mapped_column(Text, server_default="pc", default="pc")
    sale_price_paise: Mapped[int] = mapped_column(BigInteger)
    purchase_price_paise: Mapped[int | None] = mapped_column(BigInteger)
    gst_rate_bp: Mapped[int | None] = mapped_column(Integer)
    hsn_code: Mapped[str | None] = mapped_column(String(8))
    reorder_level: Mapped[Decimal] = mapped_column(QTY, server_default="0", default=Decimal(0))
    stock_qty: Mapped[Decimal] = mapped_column(QTY, server_default="0", default=Decimal(0))
    version: Mapped[int] = mapped_column(Integer, server_default="1", default=1)
    deleted_at: Mapped[datetime | None] = mapped_column(TS)
    __table_args__ = (
        CheckConstraint("sale_price_paise >= 0"),
        CheckConstraint("purchase_price_paise IS NULL OR purchase_price_paise >= 0"),
        CheckConstraint("gst_rate_bp IS NULL OR gst_rate_bp BETWEEN 0 AND 4000"),
    )


class StockMovement(Base):
    __tablename__ = "stock_movements"
    id: Mapped[UUID] = _pk()
    garage_id: Mapped[UUID] = _gid()
    part_id: Mapped[UUID] = mapped_column(ForeignKey("parts.id"))
    qty_delta: Mapped[Decimal] = mapped_column(QTY)
    reason: Mapped[str] = mapped_column(Text)
    unit_cost_paise: Mapped[int | None] = mapped_column(BigInteger)
    supplier_id: Mapped[UUID | None] = mapped_column(ForeignKey("suppliers.id"))
    job_card_item_id: Mapped[UUID | None] = mapped_column(ForeignKey("job_card_items.id", ondelete="SET NULL"))
    note: Mapped[str | None] = mapped_column(Text)
    created_by: Mapped[UUID] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(TS, server_default=func.now())
    __table_args__ = (
        CheckConstraint("qty_delta <> 0"),
        CheckConstraint(
            "reason IN ('opening','stock_in','job_consume','job_return','adjustment','void_restore')"
        ),
        Index("ix_stock_part", "garage_id", "part_id", "created_at"),
    )


JOB_STATUSES = ("draft", "open", "in_progress", "ready", "delivered", "cancelled")


class JobCard(TimestampMixin, Base):
    __tablename__ = "job_cards"
    id: Mapped[UUID] = _pk()
    garage_id: Mapped[UUID] = _gid()
    job_no: Mapped[int] = mapped_column(Integer)
    vehicle_id: Mapped[UUID] = mapped_column(ForeignKey("vehicles.id"))
    customer_id: Mapped[UUID] = mapped_column(ForeignKey("customers.id"))
    status: Mapped[str] = mapped_column(Text)
    complaints: Mapped[str | None] = mapped_column(Text)
    inspection_notes: Mapped[str | None] = mapped_column(Text)
    odometer_km: Mapped[int | None] = mapped_column(Integer)
    assigned_to: Mapped[UUID | None] = mapped_column(ForeignKey("users.id"))
    source: Mapped[str] = mapped_column(Text, server_default="manual", default="manual")
    estimate_shared_at: Mapped[datetime | None] = mapped_column(TS)
    estimate_approved_at: Mapped[datetime | None] = mapped_column(TS)
    estimate_approved_via: Mapped[str | None] = mapped_column(Text)
    promised_at: Mapped[datetime | None] = mapped_column(TS)
    ready_at: Mapped[datetime | None] = mapped_column(TS)
    delivered_at: Mapped[datetime | None] = mapped_column(TS)
    version: Mapped[int] = mapped_column(Integer, server_default="1", default=1)
    created_by: Mapped[UUID] = mapped_column(ForeignKey("users.id"))
    items: Mapped[list["JobCardItem"]] = relationship(
        back_populates="job", lazy="selectin", order_by="JobCardItem.sort_order", cascade="all, delete-orphan"
    )
    vehicle: Mapped[Vehicle] = relationship(lazy="joined")
    customer: Mapped[Customer] = relationship(lazy="joined")
    __table_args__ = (
        UniqueConstraint("garage_id", "job_no"),
        CheckConstraint(f"status IN {JOB_STATUSES}"),
        CheckConstraint("source IN ('manual','voice')"),
        Index("ix_jobs_status", "garage_id", "status", "created_at"),
        Index("ix_jobs_vehicle", "garage_id", "vehicle_id", "created_at"),
    )


class JobCardItem(TimestampMixin, Base):
    __tablename__ = "job_card_items"
    id: Mapped[UUID] = _pk()
    garage_id: Mapped[UUID] = _gid()
    job_card_id: Mapped[UUID] = mapped_column(ForeignKey("job_cards.id"), index=True)
    kind: Mapped[str] = mapped_column(Text)
    part_id: Mapped[UUID | None] = mapped_column(ForeignKey("parts.id"))
    description: Mapped[str] = mapped_column(Text)
    qty: Mapped[Decimal] = mapped_column(QTY, server_default="1", default=Decimal(1))
    unit_price_paise: Mapped[int] = mapped_column(BigInteger)
    discount_paise: Mapped[int] = mapped_column(BigInteger, server_default="0", default=0)
    gst_rate_bp: Mapped[int | None] = mapped_column(Integer)
    is_done: Mapped[bool] = mapped_column(Boolean, server_default=text("false"), default=False)
    sort_order: Mapped[int] = mapped_column(Integer, server_default="0", default=0)
    created_by: Mapped[UUID] = mapped_column(ForeignKey("users.id"))
    job: Mapped[JobCard] = relationship(back_populates="items")
    __table_args__ = (
        CheckConstraint("kind IN ('labour','part')"),
        CheckConstraint("qty > 0"),
        CheckConstraint("unit_price_paise >= 0"),
        CheckConstraint("discount_paise >= 0"),
        CheckConstraint("kind = 'part' OR part_id IS NULL"),
    )


class DocCounter(Base):
    __tablename__ = "doc_counters"
    garage_id: Mapped[UUID] = mapped_column(ForeignKey("garages.id"), primary_key=True)
    doc_type: Mapped[str] = mapped_column(Text, primary_key=True)
    period: Mapped[str] = mapped_column(Text, primary_key=True)
    next_value: Mapped[int] = mapped_column(Integer)


class Invoice(Base):
    __tablename__ = "invoices"
    id: Mapped[UUID] = _pk()
    garage_id: Mapped[UUID] = _gid()
    invoice_no: Mapped[str] = mapped_column(String(16))
    fy: Mapped[str] = mapped_column(String(7))
    job_card_id: Mapped[UUID | None] = mapped_column(ForeignKey("job_cards.id"))
    customer_id: Mapped[UUID] = mapped_column(ForeignKey("customers.id"))
    doc_kind: Mapped[str] = mapped_column(Text)
    garage_snapshot: Mapped[dict] = mapped_column(JSONB)
    customer_snapshot: Mapped[dict] = mapped_column(JSONB)
    vehicle_snapshot: Mapped[dict | None] = mapped_column(JSONB)
    subtotal_paise: Mapped[int] = mapped_column(BigInteger)
    discount_paise: Mapped[int] = mapped_column(BigInteger, server_default="0", default=0)
    cgst_paise: Mapped[int] = mapped_column(BigInteger, server_default="0", default=0)
    sgst_paise: Mapped[int] = mapped_column(BigInteger, server_default="0", default=0)
    round_off_paise: Mapped[int] = mapped_column(BigInteger, server_default="0", default=0)
    total_paise: Mapped[int] = mapped_column(BigInteger)
    paid_paise: Mapped[int] = mapped_column(BigInteger, server_default="0", default=0)
    status: Mapped[str] = mapped_column(Text)
    void_reason: Mapped[str | None] = mapped_column(Text)
    issued_by: Mapped[UUID] = mapped_column(ForeignKey("users.id"))
    issued_at: Mapped[datetime] = mapped_column(TS, server_default=func.now())
    created_at: Mapped[datetime] = mapped_column(TS, server_default=func.now())
    lines: Mapped[list["InvoiceLine"]] = relationship(lazy="selectin", order_by="InvoiceLine.sort_order")
    payments: Mapped[list["Payment"]] = relationship(lazy="selectin", order_by="Payment.received_at")
    __table_args__ = (
        UniqueConstraint("garage_id", "invoice_no"),
        CheckConstraint("doc_kind IN ('tax_invoice','bill_of_supply')"),
        CheckConstraint("status IN ('issued','partially_paid','paid','void')"),
        CheckConstraint("total_paise >= 0"),
        CheckConstraint("paid_paise <= total_paise"),
        Index("ux_invoice_per_job", "job_card_id", unique=True, postgresql_where=text("status <> 'void'")),
        Index("ix_invoices_due", "garage_id", "status"),
    )


class InvoiceLine(Base):
    __tablename__ = "invoice_lines"
    id: Mapped[UUID] = _pk()
    invoice_id: Mapped[UUID] = mapped_column(ForeignKey("invoices.id"), index=True)
    garage_id: Mapped[UUID] = mapped_column(index=True)
    kind: Mapped[str] = mapped_column(Text)
    description: Mapped[str] = mapped_column(Text)
    hsn_sac: Mapped[str | None] = mapped_column(String(8))
    qty: Mapped[Decimal] = mapped_column(QTY)
    unit_price_paise: Mapped[int] = mapped_column(BigInteger)
    discount_paise: Mapped[int] = mapped_column(BigInteger, server_default="0", default=0)
    taxable_paise: Mapped[int] = mapped_column(BigInteger)
    gst_rate_bp: Mapped[int] = mapped_column(Integer, server_default="0", default=0)
    tax_paise: Mapped[int] = mapped_column(BigInteger, server_default="0", default=0)
    line_total_paise: Mapped[int] = mapped_column(BigInteger)
    sort_order: Mapped[int] = mapped_column(Integer)


class Payment(Base):
    __tablename__ = "payments"
    id: Mapped[UUID] = _pk()
    garage_id: Mapped[UUID] = _gid()
    invoice_id: Mapped[UUID] = mapped_column(ForeignKey("invoices.id"), index=True)
    amount_paise: Mapped[int] = mapped_column(BigInteger)
    method: Mapped[str] = mapped_column(Text)
    reference: Mapped[str | None] = mapped_column(Text)
    received_at: Mapped[datetime] = mapped_column(TS, server_default=func.now())
    recorded_by: Mapped[UUID] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(TS, server_default=func.now())
    __table_args__ = (
        CheckConstraint("amount_paise > 0"),
        CheckConstraint("method IN ('cash','upi','card','bank','other')"),
        Index("ix_payments_day", "garage_id", "received_at"),
    )


class ServiceReminder(Base):
    __tablename__ = "service_reminders"
    id: Mapped[UUID] = _pk()
    garage_id: Mapped[UUID] = _gid()
    vehicle_id: Mapped[UUID] = mapped_column(ForeignKey("vehicles.id"))
    source_invoice_id: Mapped[UUID | None] = mapped_column(ForeignKey("invoices.id"))
    kind: Mapped[str] = mapped_column(Text)
    due_on: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(Text, server_default="pending", default="pending")
    sent_at: Mapped[datetime | None] = mapped_column(TS)
    returned_job_id: Mapped[UUID | None] = mapped_column(ForeignKey("job_cards.id"))
    created_at: Mapped[datetime] = mapped_column(TS, server_default=func.now())
    vehicle: Mapped[Vehicle] = relationship(lazy="joined")
    __table_args__ = (
        CheckConstraint("status IN ('pending','sent','returned','dismissed')"),
        Index("ix_reminders_due", "garage_id", "status", "due_on"),
    )


class ShareLink(Base):
    __tablename__ = "share_links"
    id: Mapped[UUID] = _pk()
    garage_id: Mapped[UUID] = _gid()
    token_hash: Mapped[bytes] = mapped_column(LargeBinary, unique=True)
    target_type: Mapped[str] = mapped_column(Text)
    target_id: Mapped[UUID] = mapped_column()
    expires_at: Mapped[datetime] = mapped_column(TS)
    revoked_at: Mapped[datetime | None] = mapped_column(TS)
    view_count: Mapped[int] = mapped_column(Integer, server_default="0", default=0)
    created_at: Mapped[datetime] = mapped_column(TS, server_default=func.now())
    __table_args__ = (CheckConstraint("target_type IN ('estimate','invoice')"),)


class DeviceToken(Base):
    __tablename__ = "device_tokens"
    id: Mapped[UUID] = _pk()
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id"))
    fcm_token: Mapped[str] = mapped_column(Text, unique=True)
    platform: Mapped[str] = mapped_column(Text, server_default="android", default="android")
    updated_at: Mapped[datetime] = mapped_column(TS, server_default=func.now(), onupdate=func.now())


class VoiceDraft(TimestampMixin, Base):
    __tablename__ = "voice_drafts"
    id: Mapped[UUID] = _pk()
    garage_id: Mapped[UUID] = _gid()
    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id"))
    job_card_id: Mapped[UUID | None] = mapped_column(ForeignKey("job_cards.id"))
    audio_key: Mapped[str | None] = mapped_column(Text)
    audio_seconds: Mapped[Decimal | None] = mapped_column(Numeric(6, 2))
    language_hint: Mapped[str | None] = mapped_column(String(5))
    status: Mapped[str] = mapped_column(Text)
    transcript: Mapped[str | None] = mapped_column(Text)
    extraction: Mapped[dict | None] = mapped_column(JSONB)
    confirmed_payload: Mapped[dict | None] = mapped_column(JSONB)
    error_code: Mapped[str | None] = mapped_column(Text)
    stt_provider: Mapped[str | None] = mapped_column(Text)
    llm_model: Mapped[str | None] = mapped_column(Text)
    purge_after: Mapped[datetime] = mapped_column(TS)
    __table_args__ = (
        CheckConstraint(
            "status IN ('awaiting_upload','queued','processing','ready','failed','confirmed','discarded')"
        ),
    )


class AIUsage(Base):
    __tablename__ = "ai_usage"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    garage_id: Mapped[UUID] = mapped_column(index=True)
    voice_draft_id: Mapped[UUID | None] = mapped_column(ForeignKey("voice_drafts.id"))
    provider: Mapped[str] = mapped_column(Text)
    operation: Mapped[str] = mapped_column(Text)
    model: Mapped[str | None] = mapped_column(Text)
    input_units: Mapped[int | None] = mapped_column(Integer)
    output_units: Mapped[int | None] = mapped_column(Integer)
    cost_micro_inr: Mapped[int] = mapped_column(BigInteger, server_default="0", default=0)
    latency_ms: Mapped[int | None] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(TS, server_default=func.now())


class IdempotencyKey(Base):
    __tablename__ = "idempotency_keys"
    garage_id: Mapped[UUID] = mapped_column(primary_key=True)
    key: Mapped[str] = mapped_column(Text, primary_key=True)
    request_hash: Mapped[bytes] = mapped_column(LargeBinary)
    response_code: Mapped[int | None] = mapped_column(Integer)
    response_body: Mapped[dict | None] = mapped_column(JSONB)
    created_at: Mapped[datetime] = mapped_column(TS, server_default=func.now())


class AuditLog(Base):
    __tablename__ = "audit_log"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    garage_id: Mapped[UUID] = mapped_column()
    user_id: Mapped[UUID | None] = mapped_column()
    action: Mapped[str] = mapped_column(Text)
    entity_type: Mapped[str] = mapped_column(Text)
    entity_id: Mapped[UUID | None] = mapped_column()
    before: Mapped[dict | None] = mapped_column(JSONB)
    after: Mapped[dict | None] = mapped_column(JSONB)
    created_at: Mapped[datetime] = mapped_column(TS, server_default=func.now())
    __table_args__ = (Index("ix_audit_entity", "garage_id", "entity_type", "entity_id"), Index("ix_audit_recent", "garage_id", "created_at"))
