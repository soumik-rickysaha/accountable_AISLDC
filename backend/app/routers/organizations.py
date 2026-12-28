from __future__ import annotations

from fastapi import APIRouter, Query, Response, status

from app.db import get_engine
from app.schemas import OrganizationCreate, OrganizationUpdate
from app.services import organizations as org_service
from app.services.common import resolve_today

router = APIRouter(prefix="/api/organizations", tags=["organizations"])


@router.get("")
def list_organizations(
    q: str = Query(default=""),
    sort: str = Query(default="name"),
    order: str = Query(default="asc"),
) -> list[dict]:
    return org_service.list_organizations(get_engine(), q=q, sort=sort, order=order)


@router.post("", status_code=status.HTTP_201_CREATED)
def create_organization(payload: OrganizationCreate) -> dict:
    return org_service.create_organization(get_engine(), payload)


@router.get("/{org_id}")
def get_organization(
    org_id: int,
    today: str | None = Query(default=None),
) -> dict:
    return org_service.get_organization(get_engine(), org_id, resolve_today(today))


@router.put("/{org_id}")
def update_organization(org_id: int, payload: OrganizationUpdate) -> dict:
    return org_service.update_organization(get_engine(), org_id, payload)


@router.delete("/{org_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_organization(org_id: int) -> Response:
    org_service.delete_organization(get_engine(), org_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
