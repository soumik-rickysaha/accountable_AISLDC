from __future__ import annotations

from fastapi import APIRouter, Query, Response, status

from app.db import get_engine
from app.schemas import ContactCreate, ContactUpdate
from app.services import contacts as contact_service
from app.services.common import resolve_today

router = APIRouter(prefix="/api/contacts", tags=["contacts"])


@router.get("")
def list_contacts(
    q: str = Query(default=""),
    status_filter: str = Query(default="", alias="status"),
    sort: str = Query(default="name"),
    order: str = Query(default="asc"),
) -> list[dict]:
    return contact_service.list_contacts(
        get_engine(),
        q=q,
        status=status_filter,
        sort=sort,
        order=order,
    )


@router.post("", status_code=status.HTTP_201_CREATED)
def create_contact(payload: ContactCreate) -> dict:
    return contact_service.create_contact(get_engine(), payload)


@router.get("/{contact_id}")
def get_contact(
    contact_id: int,
    today: str | None = Query(default=None),
) -> dict:
    return contact_service.get_contact(get_engine(), contact_id, resolve_today(today))


@router.put("/{contact_id}")
def update_contact(contact_id: int, payload: ContactUpdate) -> dict:
    return contact_service.update_contact(get_engine(), contact_id, payload)


@router.delete("/{contact_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_contact(contact_id: int) -> Response:
    contact_service.delete_contact(get_engine(), contact_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
