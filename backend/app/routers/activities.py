from __future__ import annotations

from fastapi import APIRouter, Response, status

from app.db import get_engine
from app.schemas import ActivityCreate, ActivityUpdate, FollowUpToggleRequest
from app.services import activities as activity_service

router = APIRouter(prefix="/api/activities", tags=["activities"])


@router.post("", status_code=status.HTTP_201_CREATED)
def create_activity(payload: ActivityCreate) -> dict:
    return activity_service.create_activity(get_engine(), payload)


@router.put("/{activity_id}")
def update_activity(activity_id: int, payload: ActivityUpdate) -> dict:
    return activity_service.update_activity(get_engine(), activity_id, payload)


@router.patch("/{activity_id}/follow-up")
def toggle_follow_up(activity_id: int, payload: FollowUpToggleRequest) -> dict:
    return activity_service.toggle_follow_up(
        get_engine(), activity_id, payload.follow_up_done
    )


@router.delete("/{activity_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_activity(activity_id: int) -> Response:
    activity_service.delete_activity(get_engine(), activity_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
