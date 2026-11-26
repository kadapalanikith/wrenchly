"""Structured extraction contract. Every value must carry the transcript text it came from."""

from typing import Literal

from pydantic import BaseModel, Field


class Grounded(BaseModel):
    value: str = Field(description="Normalised value, e.g. 'AP39AB1234', 'Royal Enfield Classic 350', '500'")
    evidence: str = Field(description="Exact words copied from the transcript that support the value")


class WorkItem(BaseModel):
    kind: Literal["labour", "part"]
    description: Grounded
    qty: Grounded | None = Field(default=None, description="Only if a quantity was spoken")
    price_rupees: Grounded | None = Field(default=None, description="Only if a price for THIS item was spoken. Never guess.")


class Extraction(BaseModel):
    """What the extractor (rules or LLM) returns, before server validation."""
    reg_no: Grounded | None = None
    make_model: Grounded | None = None
    customer_name: Grounded | None = None
    customer_phone: Grounded | None = None
    odometer_km: Grounded | None = None
    complaints: list[Grounded] = Field(default_factory=list)
    work_items: list[WorkItem] = Field(default_factory=list)
