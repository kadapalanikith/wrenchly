"""Phone + password auth with rotating refresh tokens.

Deviation from docs/05-api-spec.md (OTP): OTP needs an SMS/DLT provider that isn't
configured. Endpoints /auth/register and /auth/login replace /auth/otp/* for now;
/auth/refresh, /auth/logout and /me follow the spec. Proposed API change recorded in
docs/IMPLEMENTATION-STATUS.md.
"""

from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.db import get_db
from app.core.deps import ROLE_PERMS, Ctx, current_user
from app.core.errors import AppError
from app.core.ids import uuid7
from app.core.security import create_access_token, hash_password, hash_token, new_opaque_token, verify_password
from app.lib.normalize import normalize_phone
from app.models import Garage, RefreshToken, User

router = APIRouter(prefix="/auth", tags=["auth"])
me_router = APIRouter(tags=["auth"])

MAX_FAILED = 5
LOCK_MINUTES = 15


class RegisterIn(BaseModel):
    phone: str
    name: str = Field(min_length=1, max_length=80)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: str) -> str:
        return normalize_phone(v)


class LoginIn(BaseModel):
    phone: str
    password: str = Field(min_length=1, max_length=128)

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: str) -> str:
        return normalize_phone(v)


class RefreshIn(BaseModel):
    refresh_token: str = Field(min_length=10, max_length=200)


def user_out(u: User) -> dict:
    return {"id": str(u.id), "phone": u.phone, "name": u.name, "role": u.role, "garage_id": str(u.garage_id) if u.garage_id else None}


def garage_out(g: Garage | None) -> dict | None:
    if g is None:
        return None
    return {
        "id": str(g.id), "name": g.name, "phone": g.phone, "address_line": g.address_line, "city": g.city,
        "state_code": g.state_code, "gstin": g.gstin, "gst_registered": bool(g.gstin),
        "invoice_prefix": g.invoice_prefix, "ui_language": g.ui_language, "voice_language": g.voice_language,
        "settings": g.settings or {}, "plan": g.plan,
    }


def issue_tokens(db: Session, user: User, family_id: UUID | None = None) -> dict:
    token, h = new_opaque_token()
    rt = RefreshToken(
        user_id=user.id, family_id=family_id or uuid7(), token_hash=h,
        expires_at=datetime.now(UTC) + timedelta(days=get_settings().refresh_token_days),
    )
    db.add(rt)
    db.flush()
    garage = db.get(Garage, user.garage_id) if user.garage_id else None
    return {
        "access_token": create_access_token(user.id, user.garage_id, user.role, user.token_version),
        "refresh_token": token,
        "token_type": "bearer",
        "user": user_out(user),
        "garage": garage_out(garage),
        "_rt_id": rt.id,
    }


def _public(tokens: dict) -> dict:
    tokens.pop("_rt_id", None)
    return tokens


@router.post("/register", status_code=201)
def register(body: RegisterIn, db: Session = Depends(get_db, scope="function")):
    if db.scalar(select(User).where(User.phone == body.phone)):
        raise AppError(409, "auth.phone_taken", "This number already has an account", "Sign in instead.")
    user = User(phone=body.phone, name=body.name.strip(), password_hash=hash_password(body.password))
    db.add(user)
    db.flush()
    return _public(issue_tokens(db, user))


@router.post("/login")
def login(body: LoginIn, db: Session = Depends(get_db, scope="function")):
    user = db.scalar(select(User).where(User.phone == body.phone))
    bad = AppError(401, "auth.bad_credentials", "Wrong mobile number or password")
    if user is None:
        verify_password(body.password, "$2b$12$" + "x" * 53)  # equalise timing
        raise bad
    now = datetime.now(UTC)
    if user.locked_until and user.locked_until > now:
        raise AppError(429, "auth.locked", "Too many tries", "Try again in a few minutes.")
    if not verify_password(body.password, user.password_hash):
        user.failed_logins += 1
        if user.failed_logins >= MAX_FAILED:
            user.locked_until = now + timedelta(minutes=LOCK_MINUTES)
            user.failed_logins = 0
        db.commit()
        raise bad
    if not user.is_active:
        raise AppError(403, "auth.inactive", "This account has been turned off by the garage owner")
    user.failed_logins = 0
    user.locked_until = None
    return _public(issue_tokens(db, user))


@router.post("/refresh")
def refresh(body: RefreshIn, db: Session = Depends(get_db, scope="function")):
    rt = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_token(body.refresh_token)))
    invalid = AppError(401, "auth.invalid_refresh", "Please sign in again")
    if rt is None:
        raise invalid
    now = datetime.now(UTC)
    if rt.revoked_at is not None:
        # Reuse of a rotated token: revoke the whole family (possible theft).
        db.execute(update(RefreshToken).where(RefreshToken.family_id == rt.family_id, RefreshToken.revoked_at.is_(None)).values(revoked_at=now))
        db.commit()
        raise invalid
    user = db.get(User, rt.user_id)
    if rt.expires_at < now or user is None or not user.is_active:
        raise invalid
    tokens = issue_tokens(db, user, family_id=rt.family_id)
    rt.revoked_at = now
    rt.replaced_by = tokens["_rt_id"]
    return _public(tokens)


@router.post("/logout", status_code=204)
def logout(body: RefreshIn, ctx: Ctx = Depends(current_user)):
    rt = ctx.db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_token(body.refresh_token)))
    if rt and rt.user_id == ctx.user.id:
        ctx.db.execute(update(RefreshToken).where(RefreshToken.family_id == rt.family_id, RefreshToken.revoked_at.is_(None)).values(revoked_at=datetime.now(UTC)))


@me_router.get("/me")
def me(ctx: Ctx = Depends(current_user)):
    garage = ctx.db.get(Garage, ctx.user.garage_id) if ctx.user.garage_id else None
    from app.modules.garages.onboarding import onboarding_state

    perms = sorted(p for p in {p for s in ROLE_PERMS.values() for p in s} if ctx.can(p)) if garage else []
    g = garage_out(garage)
    if g is not None and garage is not None:
        g["onboarding"] = onboarding_state(ctx.db, garage)
    return {"user": user_out(ctx.user), "garage": g, "permissions": perms}
