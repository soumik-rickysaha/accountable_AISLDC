from __future__ import annotations

from datetime import date

from fastapi import HTTPException
from sqlalchemy import Engine, delete, func, insert, or_, select, update

from app.schema import activities, contacts, deals, organizations
from app.schemas import ContactCreate, ContactUpdate
from app.services.common import (
    CONTACT_STATUSES,
    OPEN_STAGES,
    exact_expected_revenue,
    is_deal_late,
    round_usd,
    utc_now_iso,
)


def list_contacts(
    engine: Engine,
    *,
    q: str = "",
    status: str = "",
    sort: str = "name",
    order: str = "asc",
) -> list[dict]:
    with engine.connect() as conn:
        deal_counts = (
            select(deals.c.contact_id, func.count(deals.c.id).label("deal_count"))
            .where(deals.c.contact_id.is_not(None))
            .group_by(deals.c.contact_id)
            .subquery()
        )

        stmt = (
            select(
                contacts.c.id,
                contacts.c.name,
                contacts.c.email,
                contacts.c.phone,
                contacts.c.job_title,
                contacts.c.organization_id,
                contacts.c.status,
                contacts.c.created_at,
                contacts.c.updated_at,
                organizations.c.name.label("organization_name"),
                func.coalesce(deal_counts.c.deal_count, 0).label("deal_count"),
            )
            .outerjoin(
                organizations, contacts.c.organization_id == organizations.c.id
            )
            .outerjoin(deal_counts, contacts.c.id == deal_counts.c.contact_id)
        )

        status_clean = status.strip().lower()
        if status_clean and status_clean != "all":
            if status_clean not in CONTACT_STATUSES:
                raise HTTPException(
                    status_code=400,
                    detail="Invalid status filter. Use lead, qualified, or customer.",
                )
            stmt = stmt.where(contacts.c.status == status_clean)

        term = q.strip()
        if term:
            pattern = f"%{term}%"
            stmt = stmt.where(
                or_(
                    contacts.c.name.ilike(pattern),
                    contacts.c.email.ilike(pattern),
                    contacts.c.phone.ilike(pattern),
                    contacts.c.job_title.ilike(pattern),
                    organizations.c.name.ilike(pattern),
                )
            )

        rows = [dict(r._mapping) for r in conn.execute(stmt).all()]

    reverse = order.lower() == "desc"
    sort_keys = {
        "name": lambda r: (r["name"] or "").lower(),
        "status": lambda r: (r["status"] or "").lower(),
        "organization_name": lambda r: (r["organization_name"] or "").lower(),
        "email": lambda r: (r["email"] or "").lower(),
        "phone": lambda r: (r["phone"] or "").lower(),
        "job_title": lambda r: (r["job_title"] or "").lower(),
        "deal_count": lambda r: r["deal_count"],
        "created_at": lambda r: r["created_at"],
    }
    key_fn = sort_keys.get(sort, sort_keys["name"])
    rows.sort(key=key_fn, reverse=reverse)
    return rows


def get_contact(engine: Engine, contact_id: int, today: date) -> dict:
    with engine.connect() as conn:
        contact_row = conn.execute(
            select(contacts).where(contacts.c.id == contact_id)
        ).first()
        if contact_row is None:
            raise HTTPException(status_code=404, detail="Contact not found.")

        contact = dict(contact_row._mapping)

        org_summary = None
        if contact["organization_id"] is not None:
            org_row = conn.execute(
                select(
                    organizations.c.id,
                    organizations.c.name,
                    organizations.c.industry,
                ).where(organizations.c.id == contact["organization_id"])
            ).first()
            if org_row is not None:
                org_summary = dict(org_row._mapping)

        linked_deals_raw = conn.execute(
            select(deals)
            .where(deals.c.contact_id == contact_id)
            .order_by(deals.c.created_at.desc(), deals.c.id.desc())
        ).all()

        linked_deals = []
        deal_id_to_name: dict[int, str] = {}
        for r in linked_deals_raw:
            d = dict(r._mapping)
            deal_id_to_name[d["id"]] = d["name"]
            d["organization_name"] = org_summary["name"] if org_summary else None
            d["contact_name"] = contact["name"]
            d["expected_revenue"] = (
                round_usd(exact_expected_revenue(d["stage"], d["value"], d["probability"]))
                if d["stage"] in OPEN_STAGES
                else None
            )
            d["is_late"] = is_deal_late(d["stage"], d["close_date"], today)
            linked_deals.append(d)

        timeline_clauses = [activities.c.contact_id == contact_id]
        deal_ids = list(deal_id_to_name.keys())
        if deal_ids:
            timeline_clauses.append(activities.c.deal_id.in_(deal_ids))

        timeline_rows = conn.execute(
            select(activities)
            .where(or_(*timeline_clauses))
            .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
        ).all()

        timeline = []
        for r in timeline_rows:
            item = dict(r._mapping)
            if item["deal_id"] is not None:
                item["source_type"] = "deal"
                item["source_deal_id"] = item["deal_id"]
                item["source_deal_name"] = deal_id_to_name.get(item["deal_id"])
            else:
                item["source_type"] = "contact"
                item["source_deal_id"] = None
                item["source_deal_name"] = None
            timeline.append(item)

        direct_activity_count = (
            conn.execute(
                select(func.count(activities.c.id)).where(
                    activities.c.contact_id == contact_id
                )
            ).scalar()
            or 0
        )

        return {
            **contact,
            "organization_name": org_summary["name"] if org_summary else None,
            "organization": org_summary,
            "deal_count": len(linked_deals),
            "deals": linked_deals,
            "timeline": timeline,
            "delete_impact": {
                "linked_deal_count": len(linked_deals),
                "direct_activity_count": int(direct_activity_count),
            },
        }


def _assert_org_exists(conn, org_id: int | None) -> None:
    if org_id is None:
        return
    exists = conn.execute(
        select(organizations.c.id).where(organizations.c.id == org_id)
    ).first()
    if exists is None:
        raise HTTPException(status_code=400, detail="Selected organization does not exist.")


def create_contact(engine: Engine, payload: ContactCreate) -> dict:
    now_iso = utc_now_iso()
    with engine.begin() as conn:
        _assert_org_exists(conn, payload.organization_id)
        res = conn.execute(
            insert(contacts).values(
                name=payload.name,
                email=payload.email,
                phone=payload.phone,
                job_title=payload.job_title,
                organization_id=payload.organization_id,
                status=payload.status,
                created_at=now_iso,
                updated_at=now_iso,
            )
        )
        new_id = int(res.inserted_primary_key[0])
        row = conn.execute(
            select(
                contacts,
                organizations.c.name.label("organization_name"),
            )
            .outerjoin(
                organizations, contacts.c.organization_id == organizations.c.id
            )
            .where(contacts.c.id == new_id)
        ).first()
    return {**dict(row._mapping), "deal_count": 0}


def update_contact(engine: Engine, contact_id: int, payload: ContactUpdate) -> dict:
    now_iso = utc_now_iso()
    unlinked_deal_count = 0
    with engine.begin() as conn:
        existing = conn.execute(
            select(contacts.c.id, contacts.c.organization_id).where(
                contacts.c.id == contact_id
            )
        ).first()
        if existing is None:
            raise HTTPException(status_code=404, detail="Contact not found.")

        _assert_org_exists(conn, payload.organization_id)
        old_org_id = existing._mapping["organization_id"]

        # Unlink any deals whose org no longer matches when changing or clearing org.
        if old_org_id != payload.organization_id:
            if payload.organization_id is None:
                unlink_stmt = (
                    update(deals)
                    .where(deals.c.contact_id == contact_id)
                    .values(contact_id=None, updated_at=now_iso)
                )
            else:
                unlink_stmt = (
                    update(deals)
                    .where(
                        deals.c.contact_id == contact_id,
                        deals.c.organization_id != payload.organization_id,
                    )
                    .values(contact_id=None, updated_at=now_iso)
                )
            unlink_res = conn.execute(unlink_stmt)
            unlinked_deal_count = int(unlink_res.rowcount or 0)

        conn.execute(
            update(contacts)
            .where(contacts.c.id == contact_id)
            .values(
                name=payload.name,
                email=payload.email,
                phone=payload.phone,
                job_title=payload.job_title,
                organization_id=payload.organization_id,
                status=payload.status,
                updated_at=now_iso,
            )
        )

        row = conn.execute(
            select(
                contacts,
                organizations.c.name.label("organization_name"),
            )
            .outerjoin(
                organizations, contacts.c.organization_id == organizations.c.id
            )
            .where(contacts.c.id == contact_id)
        ).first()
        deal_count = (
            conn.execute(
                select(func.count(deals.c.id)).where(deals.c.contact_id == contact_id)
            ).scalar()
            or 0
        )

    return {
        **dict(row._mapping),
        "deal_count": int(deal_count),
        "unlinked_deal_count": unlinked_deal_count,
    }


def delete_contact(engine: Engine, contact_id: int) -> None:
    with engine.begin() as conn:
        existing = conn.execute(
            select(contacts.c.id).where(contacts.c.id == contact_id)
        ).first()
        if existing is None:
            raise HTTPException(status_code=404, detail="Contact not found.")

        now_iso = utc_now_iso()
        # Unlink deals (preserving deals & deal-owned activities).
        conn.execute(
            update(deals)
            .where(deals.c.contact_id == contact_id)
            .values(contact_id=None, updated_at=now_iso)
        )
        # Delete only activities logged directly on this contact.
        conn.execute(
            delete(activities).where(activities.c.contact_id == contact_id)
        )
        conn.execute(delete(contacts).where(contacts.c.id == contact_id))
