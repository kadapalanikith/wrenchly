"""Request context: authenticated user, garage scoping and RBAC (docs/05-api-spec.md §3)."""

from dataclasses import dataclass
from uuid import UUID

import jwt
from fastapi import Depends, Header
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.errors import AppError, forbidden
from app.core.security import decode_access_token
from app.models import Garage, User

# Permission matrix. "*" settings are toggled per garage in garage.settings.
ROLE_PERMS: dict[str, set[str]] = {
    "owner": {
        "job:write", "price:see", "price:edit", "invoice:write", "invoice:void", "inventory:write",
        "purchase_price:see", "customer:read", "report:read", "garage:admin",
    },
    "manager": {"job:write", "price:see", "price:edit", "invoice:write", "inventory:write", "customer:read"},
    "mechanic": {"job:write"},
}


@dataclass
class Ctx:
    user: User
    db: Session

    @property
    def garage_id(self) -> UUID:
        if self.user.garage_id is None:
            raise AppError(409, "garage.not_set_up", "Set up your garage first")
        return self.user.garage_id

    @property
    def role(self) -> str:
        return self.user.role or ""

    def garage(self) -> Garage:
        g = self.db.get(Garage, self.garage_id)
        assert g is not None
        return g

    def can(self, perm: str) -> bool:
        if perm in ROLE_PERMS.get(self.role, set()):
            return True
        if self.user.garage_id is None:
            return False
        settings = self.garage().settings or {}
        if perm == "price:see" and self.role == "mechanic" and settings.get("mechanic_can_see_prices"):
            return True
        if perm == "report:read" and self.role == "manager" and settings.get("manager_can_see_revenue"):
            return True
        return False

    def require(self, perm: str) -> None:
        if not self.can(perm):
            raise forbidden()


def _auth_error() -> AppError:
    return AppError(401, "auth.invalid_token", "Please sign in again")


def current_user(authorization: str | None = Header(default=None), db: Session = Depends(get_db, scope="function")) -> Ctx:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise _auth_error()
    try:
        payload = decode_access_token(authorization.split(" ", 1)[1])
    except jwt.PyJWTError:
        raise _auth_error()
    user = db.get(User, UUID(payload["sub"]))
    if user is None or not user.is_active or user.token_version != payload.get("ver"):
        raise _auth_error()
    if user.garage_id is not None:
        # Defence in depth for future RLS policies (docs/03-architecture.md AD2).
        db.execute(text("SELECT set_config('app.garage_id', :g, true)"), {"g": str(user.garage_id)})
    return Ctx(user=user, db=db)


def garage_ctx(ctx: Ctx = Depends(current_user)) -> Ctx:
    _ = ctx.garage_id  # raises if the user hasn't created/joined a garage
    return ctx
