"""Share links (unguessable, hashed, expiring) and customer message templates.

Messages are sent from the garage's own WhatsApp via the device share intent; the
server only drafts the text. English templates only for now; regional templates
must be written/reviewed by native speakers (ACCESSIBILITY §3).
"""

from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import new_opaque_token
from app.lib.money import rupees
from app.lib.normalize import format_reg
from app.models import Garage, Invoice, JobCard, ShareLink

SHARE_DAYS = 30


def create_share(db: Session, garage_id: UUID, target_type: str, target_id: UUID) -> str:
    token, h = new_opaque_token()
    db.add(ShareLink(garage_id=garage_id, token_hash=h, target_type=target_type, target_id=target_id,
                     expires_at=datetime.now(UTC) + timedelta(days=SHARE_DAYS)))
    db.flush()
    prefix = "e" if target_type == "estimate" else "i"
    return f"{get_settings().public_base_url.rstrip('/')}/public/{prefix}/{token}"


def _hello(name: str | None) -> str:
    return f"Namaste {name}," if name else "Namaste,"


def estimate_message(g: Garage, job: JobCard, totals, url: str) -> str:
    return (f"{_hello(job.customer.name)} estimate for your bike {format_reg(job.vehicle.reg_no)} "
            f"from {g.name}: {rupees(totals.total_paise)}. Details: {url}")


def invoice_message(g: Garage, inv: Invoice, url: str) -> str:
    due = inv.total_paise - inv.paid_paise
    reg = (inv.vehicle_snapshot or {}).get("reg_no")
    bike = f" for {format_reg(reg)}" if reg else ""
    tail = f" Balance due: {rupees(due)}." if due > 0 and inv.status != "void" else " Paid in full. Thank you!"
    return (f"{_hello(inv.customer_snapshot.get('name'))} your bill {inv.invoice_no}{bike} from {g.name} "
            f"is {rupees(inv.total_paise)}.{tail} View: {url}")


def dues_message(g: Garage, name: str | None, due_paise: int) -> str:
    return (f"{_hello(name)} a gentle reminder from {g.name}: {rupees(due_paise)} is pending for your bike service. "
            f"You can pay by cash or UPI at the garage. Thank you!")


def reminder_message(g: Garage, name: str | None, reg_no: str, kind: str) -> str:
    what = "general service" if kind == "general_service" else kind.replace("_", " ")
    return (f"{_hello(name)} your bike {format_reg(reg_no)} is due for its {what} at {g.name}. "
            f"Reply or call us to book a time.")
