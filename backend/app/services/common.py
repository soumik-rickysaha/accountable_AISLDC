from __future__ import annotations

import re
from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from urllib.parse import urlparse

from fastapi import HTTPException

STAGE_ORDER: tuple[str, ...] = (
    "New",
    "Qualified",
    "Proposal",
    "Negotiation",
    "Won",
    "Lost",
)

OPEN_STAGES: tuple[str, ...] = (
    "New",
    "Qualified",
    "Proposal",
    "Negotiation",
)

CLOSED_STAGES: tuple[str, ...] = ("Won", "Lost")

FUNNEL_STAGES: tuple[str, ...] = (
    "New",
    "Qualified",
    "Proposal",
    "Negotiation",
    "Won",
)

STAGE_DEFAULT_PROB: dict[str, int] = {
    "New": 10,
    "Qualified": 25,
    "Proposal": 50,
    "Negotiation": 75,
    "Won": 100,
    "Lost": 0,
}

CONTACT_STATUSES: tuple[str, ...] = ("lead", "qualified", "customer")
MANUAL_ACTIVITY_TYPES: tuple[str, ...] = ("note", "call", "email")
ALL_ACTIVITY_TYPES: tuple[str, ...] = ("note", "call", "email", "stage_change")


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def resolve_today(today_str: str | None = None) -> date:
    if not today_str:
        return date.today()
    try:
        return date.fromisoformat(today_str)
    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail="Invalid today date. Use YYYY-MM-DD format.",
        ) from exc


def validate_iso_date(value: str | None, field_name: str = "date") -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    try:
        parsed = date.fromisoformat(cleaned)
    except ValueError as exc:
        raise ValueError(f"Invalid {field_name}. Use YYYY-MM-DD format.") from exc
    return parsed.isoformat()


_SCHEME_RE = re.compile(r"^([a-zA-Z][a-zA-Z0-9+.-]*):(.*)$")


def normalize_website_url(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if "://" not in cleaned:
        match = _SCHEME_RE.match(cleaned)
        if match and not match.group(2).isdigit():
            raise ValueError("Website must use http:// or https://.")
        cleaned = f"https://{cleaned}"
    parsed = urlparse(cleaned)
    if parsed.scheme.lower() not in ("http", "https") or not parsed.netloc:
        raise ValueError("Website must use http:// or https://.")
    if any(ch.isspace() for ch in cleaned):
        raise ValueError("Website URL must not contain spaces.")
    return cleaned


def exact_expected_revenue(stage: str, value: int, probability: int) -> Decimal:
    if stage not in OPEN_STAGES:
        return Decimal("0")
    return (Decimal(value) * Decimal(probability)) / Decimal("100")


def round_usd(amount: Decimal) -> int:
    return int(amount.quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def is_deal_late(stage: str, close_date: str | None, today: date) -> bool:
    if stage not in OPEN_STAGES or not close_date:
        return False
    return close_date < today.isoformat()


def clean_optional_text(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned if cleaned else None
