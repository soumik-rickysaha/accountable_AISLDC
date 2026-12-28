from __future__ import annotations

from fastapi import APIRouter, Query

from app.db import get_engine
from app.services.common import resolve_today
from app.services.dashboard import get_dashboard

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("")
def read_dashboard(today: str | None = Query(default=None)) -> dict:
    ref_today = resolve_today(today)
    return get_dashboard(get_engine(), ref_today)
