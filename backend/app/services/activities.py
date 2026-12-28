from __future__ import annotations

from fastapi import HTTPException
from sqlalchemy import Engine, delete, insert, select, update

from app.schema import activities, contacts, deals
from app.schemas import ActivityCreate, ActivityUpdate
from app.services.common import utc_now_iso


def create_activity(engine: Engine, payload: ActivityCreate) -> dict:
    now_iso = utc_now_iso()
    with engine.begin() as conn:
        if payload.contact_id is not None:
            exists = conn.execute(
                select(contacts.c.id).where(contacts.c.id == payload.contact_id)
            ).first()
            if exists is None:
                raise HTTPException(status_code=400, detail="Selected contact does not exist.")
        if payload.deal_id is not None:
            exists = conn.execute(
                select(deals.c.id).where(deals.c.id == payload.deal_id)
            ).first()
            if exists is None:
                raise HTTPException(status_code=400, detail="Selected deal does not exist.")

        res = conn.execute(
            insert(activities).values(
                type=payload.type,
                contact_id=payload.contact_id,
                deal_id=payload.deal_id,
                description=payload.description,
                occurred_at=payload.occurred_at,
                follow_up_date=payload.follow_up_date,
                follow_up_done=False,
                is_system=False,
                created_at=now_iso,
                updated_at=now_iso,
            )
        )
        new_id = int(res.inserted_primary_key[0])
        row = conn.execute(
            select(activities).where(activities.c.id == new_id)
        ).first()
    return dict(row._mapping)


def update_activity(
    engine: Engine, activity_id: int, payload: ActivityUpdate
) -> dict:
    now_iso = utc_now_iso()
    with engine.begin() as conn:
        existing_row = conn.execute(
            select(activities).where(activities.c.id == activity_id)
        ).first()
        if existing_row is None:
            raise HTTPException(status_code=404, detail="Activity not found.")
        existing = dict(existing_row._mapping)
        if existing["is_system"]:
            raise HTTPException(
                status_code=409,
                detail="System stage-change entries are read-only.",
            )

        if payload.follow_up_date is None:
            follow_up_done = False
        elif payload.follow_up_done is not None:
            follow_up_done = bool(payload.follow_up_done)
        else:
            follow_up_done = bool(existing["follow_up_done"])

        conn.execute(
            update(activities)
            .where(activities.c.id == activity_id)
            .values(
                type=payload.type,
                description=payload.description,
                occurred_at=payload.occurred_at,
                follow_up_date=payload.follow_up_date,
                follow_up_done=follow_up_done,
                updated_at=now_iso,
            )
        )
        row = conn.execute(
            select(activities).where(activities.c.id == activity_id)
        ).first()
    return dict(row._mapping)


def toggle_follow_up(
    engine: Engine, activity_id: int, follow_up_done: bool
) -> dict:
    now_iso = utc_now_iso()
    with engine.begin() as conn:
        existing_row = conn.execute(
            select(activities).where(activities.c.id == activity_id)
        ).first()
        if existing_row is None:
            raise HTTPException(status_code=404, detail="Activity not found.")
        existing = dict(existing_row._mapping)
        if existing["is_system"]:
            raise HTTPException(
                status_code=409,
                detail="System stage-change entries cannot be toggled.",
            )
        if not existing["follow_up_date"]:
            raise HTTPException(
                status_code=409,
                detail="This activity does not have a follow-up date.",
            )

        conn.execute(
            update(activities)
            .where(activities.c.id == activity_id)
            .values(follow_up_done=bool(follow_up_done), updated_at=now_iso)
        )
        row = conn.execute(
            select(activities).where(activities.c.id == activity_id)
        ).first()
    return dict(row._mapping)


def delete_activity(engine: Engine, activity_id: int) -> None:
    with engine.begin() as conn:
        existing_row = conn.execute(
            select(activities.c.id, activities.c.is_system).where(
                activities.c.id == activity_id
            )
        ).first()
        if existing_row is None:
            raise HTTPException(status_code=404, detail="Activity not found.")
        if existing_row._mapping["is_system"]:
            raise HTTPException(
                status_code=409,
                detail="System stage-change entries are read-only.",
            )
        conn.execute(delete(activities).where(activities.c.id == activity_id))
