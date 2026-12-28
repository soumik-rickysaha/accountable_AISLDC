from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.services.common import (
    clean_optional_text,
    normalize_website_url,
    validate_iso_date,
)

ContactStatus = Literal["lead", "qualified", "customer"]
DealStage = Literal["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
ManualActivityType = Literal["note", "call", "email"]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="ignore")


# ---------- Organizations ----------


class OrganizationBase(StrictModel):
    name: str = Field(..., min_length=1, max_length=200)
    website: str | None = Field(default=None, max_length=500)
    industry: str | None = Field(default=None, max_length=120)
    notes: str | None = None

    @field_validator("name")
    @classmethod
    def _strip_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Organization name is required.")
        return cleaned

    @field_validator("website")
    @classmethod
    def _check_website(cls, v: str | None) -> str | None:
        return normalize_website_url(v)

    @field_validator("industry", "notes")
    @classmethod
    def _strip_optional(cls, v: str | None) -> str | None:
        return clean_optional_text(v)


class OrganizationCreate(OrganizationBase):
    pass


class OrganizationUpdate(OrganizationBase):
    pass


# ---------- Contacts ----------


class ContactBase(StrictModel):
    name: str = Field(..., min_length=1, max_length=200)
    email: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, max_length=64)
    job_title: str | None = Field(default=None, max_length=120)
    organization_id: int | None = None
    status: ContactStatus = "lead"

    @field_validator("name")
    @classmethod
    def _strip_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Contact name is required.")
        return cleaned

    @field_validator("email", "phone", "job_title")
    @classmethod
    def _strip_optional(cls, v: str | None) -> str | None:
        return clean_optional_text(v)


class ContactCreate(ContactBase):
    pass


class ContactUpdate(ContactBase):
    pass


# ---------- Deals ----------


class DealCreate(StrictModel):
    name: str = Field(..., min_length=1, max_length=200)
    organization_id: int
    contact_id: int | None = None
    stage: DealStage = "New"
    value: int = Field(default=0, ge=0)
    probability: int | None = Field(default=None, ge=0, le=100)
    close_date: str | None = None
    today: str | None = None

    @field_validator("name")
    @classmethod
    def _strip_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Deal name is required.")
        return cleaned

    @field_validator("close_date")
    @classmethod
    def _check_close_date(cls, v: str | None) -> str | None:
        return validate_iso_date(v, "close_date")

    @field_validator("today")
    @classmethod
    def _check_today(cls, v: str | None) -> str | None:
        return validate_iso_date(v, "today")


class DealUpdate(StrictModel):
    name: str = Field(..., min_length=1, max_length=200)
    organization_id: int
    contact_id: int | None = None
    stage: DealStage
    value: int = Field(..., ge=0)
    probability: int = Field(..., ge=0, le=100)
    close_date: str | None = None
    probability_overridden: bool = False
    today: str | None = None

    @field_validator("name")
    @classmethod
    def _strip_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Deal name is required.")
        return cleaned

    @field_validator("close_date")
    @classmethod
    def _check_close_date(cls, v: str | None) -> str | None:
        return validate_iso_date(v, "close_date")

    @field_validator("today")
    @classmethod
    def _check_today(cls, v: str | None) -> str | None:
        return validate_iso_date(v, "today")


class DealMoveRequest(StrictModel):
    stage: DealStage
    position: int = Field(default=0, ge=0)
    today: str | None = None

    @field_validator("today")
    @classmethod
    def _check_today(cls, v: str | None) -> str | None:
        return validate_iso_date(v, "today")


# ---------- Activities ----------


def _validate_occurred_at(value: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError("occurred_at is required.")
    candidate = cleaned.replace("Z", "+00:00")
    try:
        datetime.fromisoformat(candidate)
    except ValueError as exc:
        raise ValueError("Invalid occurred_at timestamp.") from exc
    return cleaned


class ActivityCreate(StrictModel):
    type: ManualActivityType
    contact_id: int | None = None
    deal_id: int | None = None
    description: str = Field(..., min_length=1)
    occurred_at: str
    follow_up_date: str | None = None

    @field_validator("description")
    @classmethod
    def _strip_desc(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Activity description is required.")
        return cleaned

    @field_validator("occurred_at")
    @classmethod
    def _check_occurred(cls, v: str) -> str:
        return _validate_occurred_at(v)

    @field_validator("follow_up_date")
    @classmethod
    def _check_follow_up(cls, v: str | None) -> str | None:
        return validate_iso_date(v, "follow_up_date")

    @model_validator(mode="after")
    def _check_single_owner(self) -> "ActivityCreate":
        has_contact = self.contact_id is not None
        has_deal = self.deal_id is not None
        if has_contact == has_deal:
            raise ValueError("Activity must belong to either a contact or a deal.")
        return self


class ActivityUpdate(StrictModel):
    type: ManualActivityType
    description: str = Field(..., min_length=1)
    occurred_at: str
    follow_up_date: str | None = None
    follow_up_done: bool | None = None

    @field_validator("description")
    @classmethod
    def _strip_desc(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Activity description is required.")
        return cleaned

    @field_validator("occurred_at")
    @classmethod
    def _check_occurred(cls, v: str) -> str:
        return _validate_occurred_at(v)

    @field_validator("follow_up_date")
    @classmethod
    def _check_follow_up(cls, v: str | None) -> str | None:
        return validate_iso_date(v, "follow_up_date")


class FollowUpToggleRequest(StrictModel):
    follow_up_done: bool
