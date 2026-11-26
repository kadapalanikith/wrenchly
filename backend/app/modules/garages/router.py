import re
from datetime import UTC, datetime, timedelta
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select

from app.core.deps import Ctx, current_user, garage_ctx
from app.core.errors import AppError, forbidden, not_found
from app.core.security import hash_password
from app.lib.audit import audit
from app.lib.normalize import normalize_phone
from app.models import Garage, User
from app.modules.auth.router import garage_out, issue_tokens, user_out
from app.modules.garages.onboarding import apply_parts_template, complete_onboarding, onboarding_state

router = APIRouter(tags=["garage"])

_GSTIN = re.compile(r"^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$")
_GST_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"


def gstin_valid(g: str) -> bool:
    if not _GSTIN.match(g):
        return False
    total = 0
    for i, ch in enumerate(g[:14]):
        v = _GST_CHARS.index(ch) * (2 if i % 2 else 1)
        total += v // 36 + v % 36
    return _GST_CHARS[(36 - total % 36) % 36] == g[14]


class GarageIn(BaseModel):
    name: str = Field(min_length=2, max_length=60)
    city: str = Field(min_length=2, max_length=80)
    address_line: str | None = Field(default=None, max_length=200)
    phone: str | None = None
    gstin: str | None = None
    ui_language: Literal["en", "te", "ta", "hi"] = "en"
    voice_language: Literal["en", "te", "ta", "hi"] | None = None
    seed_parts_template: Literal["2w_basic"] | None = None

    @field_validator("gstin")
    @classmethod
    def _gstin(cls, v: str | None) -> str | None:
        if not v:
            return None
        v = v.strip().upper()
        if not gstin_valid(v):
            raise ValueError("GSTIN doesn't look right. Check the 15 characters.")
        return v


class GaragePatch(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=60)
    city: str | None = Field(default=None, max_length=80)
    address_line: str | None = Field(default=None, max_length=200)
    phone: str | None = None
    gstin: str | None = None
    invoice_prefix: str | None = Field(default=None, pattern=r"^[A-Z]{1,6}$")
    ui_language: Literal["en", "te", "ta", "hi"] | None = None
    voice_language: Literal["en", "te", "ta", "hi"] | None = None
    mechanic_can_see_prices: bool | None = None
    manager_can_see_revenue: bool | None = None
    onboarding_complete: Literal[True] | None = None  # "Skip" on the parts step

    _g = field_validator("gstin")(GarageIn._gstin.__func__)


class PartsTemplateIn(BaseModel):
    template: Literal["2w_basic"] = "2w_basic"


def garage_with_onboarding(ctx: Ctx, g: Garage) -> dict:
    return {**garage_out(g), "onboarding": onboarding_state(ctx.db, g)}


@router.post("/garages", status_code=201)
def create_garage(body: GarageIn, ctx: Ctx = Depends(current_user)):
    db, user = ctx.db, ctx.user
    # Lock the user row so two concurrent requests (double tap, retry) can't create two garages.
    db.refresh(user, with_for_update=True)
    if user.garage_id is not None:
        raise AppError(409, "garage.already_set_up", "You already belong to a garage",
                       "Your garage is already set up. Refresh your session to continue.")
    g = Garage(
        name=body.name.strip(), city=body.city.strip(), address_line=body.address_line,
        phone=normalize_phone(body.phone) if body.phone else user.phone, gstin=body.gstin,
        state_code=body.gstin[:2] if body.gstin else None, ui_language=body.ui_language,
        voice_language=body.voice_language or body.ui_language, settings={},
        trial_ends_at=datetime.now(UTC) + timedelta(days=30),
    )
    db.add(g)
    db.flush()
    user.garage_id, user.role = g.id, "owner"
    user.token_version += 1  # old tokens carry no garage
    db.flush()
    if body.seed_parts_template:
        apply_parts_template(db, g.id, body.seed_parts_template)
    audit(db, g.id, user.id, "garage.create", "garage", g.id)
    tokens = issue_tokens(db, user)
    tokens.pop("_rt_id", None)
    return tokens


@router.get("/garage")
def get_garage(ctx: Ctx = Depends(garage_ctx)):
    return garage_with_onboarding(ctx, ctx.garage())


@router.post("/garage/parts-template")
def add_parts_template(body: PartsTemplateIn, ctx: Ctx = Depends(garage_ctx)):
    """Onboarding step 3 for an existing garage. Idempotent: repeats add nothing new.
    Proposed addition to docs/05-api-spec.md."""
    ctx.require("garage:admin")
    result = apply_parts_template(ctx.db, ctx.garage_id, body.template)
    audit(ctx.db, ctx.garage_id, ctx.user.id, "garage.parts_template", "garage", ctx.garage_id, after=result)
    return {**result, "garage": garage_with_onboarding(ctx, ctx.garage())}


@router.patch("/garage")
def patch_garage(body: GaragePatch, ctx: Ctx = Depends(garage_ctx)):
    ctx.require("garage:admin")
    g = ctx.garage()
    data = body.model_dump(exclude_unset=True)
    if data.pop("onboarding_complete", None):
        complete_onboarding(ctx.db, g.id)
    settings = dict(g.settings or {})
    for k in ("mechanic_can_see_prices", "manager_can_see_revenue"):
        if k in data:
            settings[k] = data.pop(k)
    g.settings = settings
    if "phone" in data and data["phone"]:
        data["phone"] = normalize_phone(data["phone"])
    if "gstin" in data:
        g.state_code = data["gstin"][:2] if data["gstin"] else None
    for k, v in data.items():
        setattr(g, k, v)
    audit(ctx.db, g.id, ctx.user.id, "garage.update", "garage", g.id, after={k: str(v) for k, v in data.items()})
    return garage_with_onboarding(ctx, g)


# ---- staff ----

class StaffIn(BaseModel):
    phone: str
    name: str = Field(min_length=1, max_length=80)
    role: Literal["manager", "mechanic"]
    password: str = Field(min_length=8, max_length=128, description="Temporary password the owner shares with the staff member")

    @field_validator("phone")
    @classmethod
    def _p(cls, v: str) -> str:
        return normalize_phone(v)


class StaffPatch(BaseModel):
    role: Literal["owner", "manager", "mechanic"] | None = None
    is_active: bool | None = None
    name: str | None = Field(default=None, min_length=1, max_length=80)


def staff_out(u: User) -> dict:
    return {**user_out(u), "is_active": u.is_active}


@router.get("/staff")
def list_staff(ctx: Ctx = Depends(garage_ctx)):
    if ctx.role not in ("owner", "manager"):
        raise forbidden()
    users = ctx.db.scalars(select(User).where(User.garage_id == ctx.garage_id).order_by(User.created_at)).all()
    return {"items": [staff_out(u) for u in users]}


@router.post("/staff", status_code=201)
def add_staff(body: StaffIn, ctx: Ctx = Depends(garage_ctx)):
    ctx.require("garage:admin")
    if ctx.db.scalar(select(User).where(User.phone == body.phone)):
        raise AppError(409, "staff.phone_taken", "This number is already used in another account")
    u = User(phone=body.phone, name=body.name.strip(), password_hash=hash_password(body.password),
             garage_id=ctx.garage_id, role=body.role)
    ctx.db.add(u)
    ctx.db.flush()
    audit(ctx.db, ctx.garage_id, ctx.user.id, "staff.add", "user", u.id, after={"role": body.role})
    return staff_out(u)


@router.patch("/staff/{user_id}")
def patch_staff(user_id: UUID, body: StaffPatch, ctx: Ctx = Depends(garage_ctx)):
    ctx.require("garage:admin")
    u = ctx.db.get(User, user_id)
    if u is None or u.garage_id != ctx.garage_id:
        raise not_found("staff")
    data = body.model_dump(exclude_unset=True)
    demoting_owner = u.role == "owner" and (data.get("role", "owner") != "owner" or data.get("is_active") is False)
    if demoting_owner:
        owners = ctx.db.scalars(select(User).where(User.garage_id == ctx.garage_id, User.role == "owner", User.is_active)).all()
        if len(owners) <= 1:
            raise AppError(409, "staff.last_owner", "A garage needs at least one owner")
    for k, v in data.items():
        setattr(u, k, v)
    if "role" in data or data.get("is_active") is False:
        u.token_version += 1  # revoke existing access tokens
    audit(ctx.db, ctx.garage_id, ctx.user.id, "staff.update", "user", u.id, after={k: str(v) for k, v in data.items()})
    return staff_out(u)

