"""Garage onboarding state and the idempotent starter-parts template.

State lives in garage.settings (no schema change):
  onboarding_completed_at     ISO timestamp, set by "Add these parts" or "Skip"
  parts_template_applied_at   ISO timestamp, set when the template was applied

Garages created before this state existed are treated as onboarded when they already
have parts or jobs (they finished the old single-request flow).
"""

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Garage, JobCard, Part
from app.modules.inventory.templates import TWO_WHEELER_BASIC

TEMPLATES = {"2w_basic": TWO_WHEELER_BASIC}


def onboarding_state(db: Session, g: Garage) -> dict:
    s = g.settings or {}
    applied = bool(s.get("parts_template_applied_at"))
    completed = bool(s.get("onboarding_completed_at"))
    if not completed:
        has_parts = (db.scalar(select(func.count()).select_from(Part).where(Part.garage_id == g.id, Part.deleted_at.is_(None))) or 0) > 0
        has_jobs = (db.scalar(select(func.count()).select_from(JobCard).where(JobCard.garage_id == g.id)) or 0) > 0
        completed = has_parts or has_jobs
    return {"completed": completed, "parts_template_applied": applied}


def _stamp(g: Garage, *keys: str) -> None:
    s = dict(g.settings or {})
    now = datetime.now(UTC).isoformat()
    for k in keys:
        s.setdefault(k, now)
    g.settings = s  # reassign so SQLAlchemy sees the JSONB change


def apply_parts_template(db: Session, garage_id: UUID, template: str = "2w_basic") -> dict:
    """Add the template's parts that the garage doesn't already have (by name, case-insensitive).

    Idempotent and safe under concurrent calls: the garage row is locked for the duration.
    Existing parts (including ones the owner already priced/stocked) are never modified.
    """
    g = db.execute(select(Garage).where(Garage.id == garage_id).with_for_update()).scalar_one()
    existing = {n.strip().lower() for n in db.scalars(select(Part.name).where(Part.garage_id == garage_id, Part.deleted_at.is_(None)))}
    added = 0
    for name, unit, price, aliases in TEMPLATES[template]:
        if name.lower() in existing:
            continue
        db.add(Part(garage_id=garage_id, name=name, unit=unit, sale_price_paise=price, aliases=aliases, stock_qty=0))
        added += 1
    _stamp(g, "parts_template_applied_at", "onboarding_completed_at")
    db.flush()
    return {"added": added, "skipped": len(TEMPLATES[template]) - added}


def complete_onboarding(db: Session, garage_id: UUID) -> None:
    g = db.execute(select(Garage).where(Garage.id == garage_id).with_for_update()).scalar_one()
    _stamp(g, "onboarding_completed_at")
    db.flush()
