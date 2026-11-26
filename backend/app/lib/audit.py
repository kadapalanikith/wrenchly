from uuid import UUID

from sqlalchemy.orm import Session

from app.models import AuditLog


def audit(db: Session, garage_id: UUID, user_id: UUID | None, action: str, entity_type: str,
          entity_id: UUID | None, before: dict | None = None, after: dict | None = None) -> None:
    db.add(AuditLog(garage_id=garage_id, user_id=user_id, action=action, entity_type=entity_type,
                    entity_id=entity_id, before=before, after=after))
