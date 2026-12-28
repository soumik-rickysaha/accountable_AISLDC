from __future__ import annotations

from fastapi import APIRouter, Query

from app.db import get_engine
from app.services.common import resolve_today
from app.services.deals import get_pipeline

router = APIRouter(prefix="/api/pipeline", tags=["pipeline"])


@router.get("")
def read_pipeline(today: str | None = Query(default=None)) -> dict:
    return get_pipeline(get_engine(), resolve_today(today))
