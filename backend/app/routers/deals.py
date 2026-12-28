from __future__ import annotations

from fastapi import APIRouter, Query, Response, status

from app.db import get_engine
from app.schemas import DealCreate, DealMoveRequest, DealUpdate
from app.services import deals as deal_service
from app.services.common import resolve_today

router = APIRouter(prefix="/api/deals", tags=["deals"])


@router.get("")
def list_deals(
    q: str = Query(default=""),
    stage: str = Query(default=""),
    sort: str = Query(default="name"),
    order: str = Query(default="asc"),
    today: str | None = Query(default=None),
) -> list[dict]:
    return deal_service.list_deals(
        get_engine(),
        q=q,
        stage=stage,
        sort=sort,
        order=order,
        today=resolve_today(today),
    )


@router.post("", status_code=status.HTTP_201_CREATED)
def create_deal(
    payload: DealCreate,
    today: str | None = Query(default=None),
) -> dict:
    return deal_service.create_deal(get_engine(), payload, resolve_today(today))


@router.get("/{deal_id}")
def get_deal(
    deal_id: int,
    today: str | None = Query(default=None),
) -> dict:
    return deal_service.get_deal(get_engine(), deal_id, resolve_today(today))


@router.put("/{deal_id}")
def update_deal(
    deal_id: int,
    payload: DealUpdate,
    today: str | None = Query(default=None),
) -> dict:
    return deal_service.update_deal(get_engine(), deal_id, payload, resolve_today(today))


@router.post("/{deal_id}/move")
def move_deal(
    deal_id: int,
    payload: DealMoveRequest,
    today: str | None = Query(default=None),
) -> dict:
    return deal_service.move_deal(get_engine(), deal_id, payload, resolve_today(today))


@router.delete("/{deal_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_deal(deal_id: int) -> Response:
    deal_service.delete_deal(get_engine(), deal_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
