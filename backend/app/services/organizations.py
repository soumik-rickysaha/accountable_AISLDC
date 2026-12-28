from __future__ import annotations

from datetime import date

from fastapi import HTTPException
from sqlalchemy import Engine, and_, case, delete, func, or_, select, update, insert

from app.schema import activities, contacts, deals, organizations
from app.schemas import OrganizationCreate, OrganizationUpdate
from app.services.common import (
    OPEN_STAGES,
    exact_expected_revenue,
    is_deal_late,
    round_usd,
    utc_now_iso,
)


def list_organizations(
    engine: Engine,
    *,
    q: str = "",
    sort: str = "name",
    order: str = "asc",
) -> list[dict]:
    with engine.connect() as conn:
        contact_counts = (
            select(
                contacts.c.organization_id,
                func.count(contacts.c.id).label("contact_count"),
            )
            .where(contacts.c.organization_id.is_not(None))
            .group_by(contacts.c.organization_id)
            .subquery()
        )
        deal_stats = (
            select(
                deals.c.organization_id,
                func.count(deals.c.id).label("deal_count"),
                func.coalesce(
                    func.sum(
                        case(
                            (deals.c.stage.in_(OPEN_STAGES), deals.c.value),
                            else_=0,
                        )
                    ),
                    0,
                ).label("open_deal_value"),
            )
            .group_by(deals.c.organization_id)
            .subquery()
        )

        stmt = (
            select(
                organizations.c.id,
                organizations.c.name,
                organizations.c.website,
                organizations.c.industry,
                organizations.c.notes,
                organizations.c.created_at,
                organizations.c.updated_at,
                func.coalesce(contact_counts.c.contact_count, 0).label("contact_count"),
                func.coalesce(deal_stats.c.deal_count, 0).label("deal_count"),
                func.coalesce(deal_stats.c.open_deal_value, 0).label("open_deal_value"),
            )
            .outerjoin(
                contact_counts, organizations.c.id == contact_counts.c.organization_id
            )
            .outerjoin(deal_stats, organizations.c.id == deal_stats.c.organization_id)
        )

        term = q.strip()
        if term:
            pattern = f"%{term}%"
            stmt = stmt.where(
                or_(
                    organizations.c.name.ilike(pattern),
                    organizations.c.industry.ilike(pattern),
                    organizations.c.website.ilike(pattern),
                )
            )

        rows = [dict(row._mapping) for row in conn.execute(stmt).all()]

    reverse = order.lower() == "desc"
    sort_keys = {
        "name": lambda r: (r["name"] or "").lower(),
        "industry": lambda r: (r["industry"] or "").lower(),
        "contact_count": lambda r: r["contact_count"],
        "deal_count": lambda r: r["deal_count"],
        "open_deal_value": lambda r: r["open_deal_value"],
        "created_at": lambda r: r["created_at"],
    }
    key_fn = sort_keys.get(sort, sort_keys["name"])
    rows.sort(key=key_fn, reverse=reverse)
    return rows


def get_organization(engine: Engine, org_id: int, today: date) -> dict:
    with engine.connect() as conn:
        org_row = conn.execute(
            select(organizations).where(organizations.c.id == org_id)
        ).first()
        if org_row is None:
            raise HTTPException(status_code=404, detail="Organization not found.")

        org = dict(org_row._mapping)

        org_contacts = [
            dict(r._mapping)
            for r in conn.execute(
                select(contacts)
                .where(contacts.c.organization_id == org_id)
                .order_by(contacts.c.name.asc(), contacts.c.id.asc())
            ).all()
        ]
        contact_id_list = [c["id"] for c in org_contacts]

        contact_names = {c["id"]: c["name"] for c in org_contacts}
        org_deals_raw = conn.execute(
            select(deals)
            .where(deals.c.organization_id == org_id)
            .order_by(deals.c.created_at.desc(), deals.c.id.desc())
        ).all()
        org_deals = []
        deal_id_list = []
        for r in org_deals_raw:
            d = dict(r._mapping)
            deal_id_list.append(d["id"])
            d["organization_name"] = org["name"]
            d["contact_name"] = (
                contact_names.get(d["contact_id"]) if d["contact_id"] else None
            )
            d["expected_revenue"] = (
                round_usd(exact_expected_revenue(d["stage"], d["value"], d["probability"]))
                if d["stage"] in OPEN_STAGES
                else None
            )
            d["is_late"] = is_deal_late(d["stage"], d["close_date"], today)
            org_deals.append(d)

        act_clauses = []
        if contact_id_list:
            act_clauses.append(activities.c.contact_id.in_(contact_id_list))
        if deal_id_list:
            act_clauses.append(activities.c.deal_id.in_(deal_id_list))

        activity_count = 0
        if act_clauses:
            activity_count = (
                conn.execute(
                    select(func.count(activities.c.id)).where(or_(*act_clauses))
                ).scalar()
                or 0
            )

        open_deal_value = sum(
            d["value"] for d in org_deals if d["stage"] in OPEN_STAGES
        )

        return {
            **org,
            "contact_count": len(org_contacts),
            "deal_count": len(org_deals),
            "open_deal_value": open_deal_value,
            "contacts": org_contacts,
            "deals": org_deals,
            "delete_impact": {
                "contact_count": len(org_contacts),
                "deal_count": len(org_deals),
                "activity_count": int(activity_count),
            },
        }


def create_organization(engine: Engine, payload: OrganizationCreate) -> dict:
    now_iso = utc_now_iso()
    with engine.begin() as conn:
        res = conn.execute(
            insert(organizations).values(
                name=payload.name,
                website=payload.website,
                industry=payload.industry,
                notes=payload.notes,
                created_at=now_iso,
                updated_at=now_iso,
            )
        )
        new_id = int(res.inserted_primary_key[0])
        row = conn.execute(
            select(organizations).where(organizations.c.id == new_id)
        ).first()
    return {
        **dict(row._mapping),
        "contact_count": 0,
        "deal_count": 0,
        "open_deal_value": 0,
    }


def update_organization(
    engine: Engine, org_id: int, payload: OrganizationUpdate
) -> dict:
    now_iso = utc_now_iso()
    with engine.begin() as conn:
        existing = conn.execute(
            select(organizations.c.id).where(organizations.c.id == org_id)
        ).first()
        if existing is None:
            raise HTTPException(status_code=404, detail="Organization not found.")

        conn.execute(
            update(organizations)
            .where(organizations.c.id == org_id)
            .values(
                name=payload.name,
                website=payload.website,
                industry=payload.industry,
                notes=payload.notes,
                updated_at=now_iso,
            )
        )
        row = conn.execute(
            select(organizations).where(organizations.c.id == org_id)
        ).first()
        contact_count = (
            conn.execute(
                select(func.count(contacts.c.id)).where(
                    contacts.c.organization_id == org_id
                )
            ).scalar()
            or 0
        )
        deal_count = (
            conn.execute(
                select(func.count(deals.c.id)).where(deals.c.organization_id == org_id)
            ).scalar()
            or 0
        )
        open_deal_value = (
            conn.execute(
                select(func.coalesce(func.sum(deals.c.value), 0)).where(
                    and_(
                        deals.c.organization_id == org_id,
                        deals.c.stage.in_(OPEN_STAGES),
                    )
                )
            ).scalar()
            or 0
        )

    return {
        **dict(row._mapping),
        "contact_count": int(contact_count),
        "deal_count": int(deal_count),
        "open_deal_value": int(open_deal_value),
    }


def delete_organization(engine: Engine, org_id: int) -> None:
    with engine.begin() as conn:
        existing = conn.execute(
            select(organizations.c.id).where(organizations.c.id == org_id)
        ).first()
        if existing is None:
            raise HTTPException(status_code=404, detail="Organization not found.")

        contact_ids = [
            r[0]
            for r in conn.execute(
                select(contacts.c.id).where(contacts.c.organization_id == org_id)
            ).all()
        ]
        deal_ids = [
            r[0]
            for r in conn.execute(
                select(deals.c.id).where(deals.c.organization_id == org_id)
            ).all()
        ]

        # Explicit transactional cascade (in addition to FK ON DELETE CASCADE).
        if contact_ids:
            conn.execute(
                delete(activities).where(activities.c.contact_id.in_(contact_ids))
            )
        if deal_ids:
            conn.execute(delete(activities).where(activities.c.deal_id.in_(deal_ids)))
            conn.execute(delete(deals).where(deals.c.id.in_(deal_ids)))
        if contact_ids:
            conn.execute(delete(contacts).where(contacts.c.id.in_(contact_ids)))
        conn.execute(delete(organizations).where(organizations.c.id == org_id))
