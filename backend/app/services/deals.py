from __future__ import annotations

from datetime import date
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy import Engine, delete, func, insert, or_, select, update

from app.schema import activities, contacts, deals, organizations
from app.schemas import DealCreate, DealMoveRequest, DealUpdate
from app.services.common import (
    CLOSED_STAGES,
    OPEN_STAGES,
    STAGE_DEFAULT_PROB,
    STAGE_ORDER,
    exact_expected_revenue,
    is_deal_late,
    resolve_today,
    round_usd,
    utc_now_iso,
)


def _validate_deal_relations(
    conn, organization_id: int, contact_id: int | None
) -> None:
    org_exists = conn.execute(
        select(organizations.c.id).where(organizations.c.id == organization_id)
    ).first()
    if org_exists is None:
        raise HTTPException(
            status_code=400, detail="Selected organization does not exist."
        )

    if contact_id is not None:
        contact_row = conn.execute(
            select(contacts.c.id, contacts.c.organization_id).where(
                contacts.c.id == contact_id
            )
        ).first()
        if contact_row is None:
            raise HTTPException(
                status_code=400, detail="Selected contact does not exist."
            )
        if contact_row._mapping["organization_id"] != organization_id:
            raise HTTPException(
                status_code=400,
                detail="Main contact must belong to the deal's organization.",
            )


def _reindex_stage(conn, stage: str) -> None:
    rows = conn.execute(
        select(deals.c.id)
        .where(deals.c.stage == stage)
        .order_by(deals.c.position.asc(), deals.c.id.asc())
    ).all()
    for idx, row in enumerate(rows):
        conn.execute(
            update(deals).where(deals.c.id == row[0]).values(position=idx)
        )


def _serialize_deal_row(mapping: dict, today: date) -> dict:
    stage = mapping["stage"]
    is_open = stage in OPEN_STAGES
    exp = (
        round_usd(exact_expected_revenue(stage, mapping["value"], mapping["probability"]))
        if is_open
        else None
    )
    return {
        **mapping,
        "expected_revenue": exp,
        "is_late": is_deal_late(stage, mapping["close_date"], today),
    }


def _fetch_enriched_deal(conn, deal_id: int, today: date) -> dict:
    row = conn.execute(
        select(
            deals,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
        )
        .join(organizations, deals.c.organization_id == organizations.c.id)
        .outerjoin(contacts, deals.c.contact_id == contacts.c.id)
        .where(deals.c.id == deal_id)
    ).first()
    if row is None:
        raise HTTPException(status_code=404, detail="Deal not found.")
    return _serialize_deal_row(dict(row._mapping), today)


def _insert_stage_change(
    conn, deal_id: int, old_stage: str, new_stage: str, now_iso: str
) -> dict:
    desc = f"Moved from {old_stage} to {new_stage}"
    res = conn.execute(
        insert(activities).values(
            type="stage_change",
            contact_id=None,
            deal_id=deal_id,
            description=desc,
            occurred_at=now_iso,
            follow_up_date=None,
            follow_up_done=False,
            is_system=True,
            created_at=now_iso,
            updated_at=now_iso,
        )
    )
    act_id = int(res.inserted_primary_key[0])
    row = conn.execute(select(activities).where(activities.c.id == act_id)).first()
    return dict(row._mapping)


def _build_pipeline_payload(conn, today: date) -> dict:
    rows = conn.execute(
        select(
            deals,
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("contact_name"),
        )
        .join(organizations, deals.c.organization_id == organizations.c.id)
        .outerjoin(contacts, deals.c.contact_id == contacts.c.id)
        .order_by(deals.c.position.asc(), deals.c.id.asc())
    ).all()

    by_stage: dict[str, list[dict]] = {s: [] for s in STAGE_ORDER}
    open_deal_count = 0
    open_total_value = 0
    open_expected_exact = Decimal("0")
    late_deal_count = 0

    for r in rows:
        item = _serialize_deal_row(dict(r._mapping), today)
        by_stage[item["stage"]].append(item)
        if item["stage"] in OPEN_STAGES:
            open_deal_count += 1
            open_total_value += item["value"]
            open_expected_exact += exact_expected_revenue(
                item["stage"], item["value"], item["probability"]
            )
            if item["is_late"]:
                late_deal_count += 1

    columns = []
    for stage in STAGE_ORDER:
        stage_deals = by_stage[stage]
        total_value = sum(d["value"] for d in stage_deals)
        is_open = stage in OPEN_STAGES
        col_exp = None
        if is_open:
            exact_sum = sum(
                (
                    exact_expected_revenue(stage, d["value"], d["probability"])
                    for d in stage_deals
                ),
                Decimal("0"),
            )
            col_exp = round_usd(exact_sum)
        columns.append(
            {
                "stage": stage,
                "is_open": is_open,
                "deal_count": len(stage_deals),
                "total_value": total_value,
                "expected_revenue": col_exp,
                "deals": stage_deals,
            }
        )

    return {
        "open_deal_count": open_deal_count,
        "open_total_value": open_total_value,
        "open_expected_revenue": round_usd(open_expected_exact),
        "late_deal_count": late_deal_count,
        "columns": columns,
    }


def get_pipeline(engine: Engine, today: date) -> dict:
    with engine.connect() as conn:
        return _build_pipeline_payload(conn, today)


def list_deals(
    engine: Engine,
    *,
    q: str = "",
    stage: str = "",
    sort: str = "name",
    order: str = "asc",
    today: date,
) -> list[dict]:
    with engine.connect() as conn:
        stmt = (
            select(
                deals,
                organizations.c.name.label("organization_name"),
                contacts.c.name.label("contact_name"),
            )
            .join(organizations, deals.c.organization_id == organizations.c.id)
            .outerjoin(contacts, deals.c.contact_id == contacts.c.id)
        )

        stage_clean = stage.strip()
        if stage_clean and stage_clean.lower() != "all":
            matched = next(
                (s for s in STAGE_ORDER if s.lower() == stage_clean.lower()), None
            )
            if matched is None:
                raise HTTPException(status_code=400, detail="Invalid stage filter.")
            stmt = stmt.where(deals.c.stage == matched)

        term = q.strip()
        if term:
            pattern = f"%{term}%"
            stmt = stmt.where(
                or_(
                    deals.c.name.ilike(pattern),
                    organizations.c.name.ilike(pattern),
                    contacts.c.name.ilike(pattern),
                )
            )

        rows = [
            _serialize_deal_row(dict(r._mapping), today)
            for r in conn.execute(stmt).all()
        ]

    stage_rank = {s: idx for idx, s in enumerate(STAGE_ORDER)}
    reverse = order.lower() == "desc"
    sort_keys = {
        "name": lambda r: (r["name"] or "").lower(),
        "organization_name": lambda r: (r["organization_name"] or "").lower(),
        "contact_name": lambda r: (r["contact_name"] or "").lower(),
        "stage": lambda r: stage_rank.get(r["stage"], 99),
        "value": lambda r: r["value"],
        "probability": lambda r: r["probability"],
        "expected_revenue": lambda r: r["expected_revenue"] or 0,
        "close_date": lambda r: (r["close_date"] is None, r["close_date"] or ""),
        "created_at": lambda r: r["created_at"],
    }
    key_fn = sort_keys.get(sort, sort_keys["name"])
    rows.sort(key=key_fn, reverse=reverse)
    return rows


def get_deal(engine: Engine, deal_id: int, today: date) -> dict:
    with engine.connect() as conn:
        deal = _fetch_enriched_deal(conn, deal_id, today)
        org_row = conn.execute(
            select(
                organizations.c.id,
                organizations.c.name,
                organizations.c.industry,
            ).where(organizations.c.id == deal["organization_id"])
        ).first()
        contact_summary = None
        if deal["contact_id"] is not None:
            c_row = conn.execute(
                select(
                    contacts.c.id,
                    contacts.c.name,
                    contacts.c.email,
                    contacts.c.job_title,
                    contacts.c.status,
                ).where(contacts.c.id == deal["contact_id"])
            ).first()
            if c_row is not None:
                contact_summary = dict(c_row._mapping)

        timeline = [
            {
                **dict(r._mapping),
                "source_type": "deal",
                "source_deal_id": deal_id,
                "source_deal_name": deal["name"],
            }
            for r in conn.execute(
                select(activities)
                .where(activities.c.deal_id == deal_id)
                .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
            ).all()
        ]

        return {
            **deal,
            "organization": dict(org_row._mapping) if org_row else None,
            "contact": contact_summary,
            "timeline": timeline,
            "delete_impact": {"activity_count": len(timeline)},
        }


def create_deal(engine: Engine, payload: DealCreate, today: date) -> dict:
    ref_today = resolve_today(payload.today) if payload.today else today
    now_iso = utc_now_iso()
    probability = (
        payload.probability
        if payload.probability is not None
        else STAGE_DEFAULT_PROB[payload.stage]
    )
    close_date = payload.close_date
    if payload.stage in CLOSED_STAGES and not close_date:
        close_date = ref_today.isoformat()

    with engine.begin() as conn:
        _validate_deal_relations(conn, payload.organization_id, payload.contact_id)
        max_pos = conn.execute(
            select(func.max(deals.c.position)).where(deals.c.stage == payload.stage)
        ).scalar()
        next_pos = 0 if max_pos is None else int(max_pos) + 1

        res = conn.execute(
            insert(deals).values(
                name=payload.name,
                organization_id=payload.organization_id,
                contact_id=payload.contact_id,
                stage=payload.stage,
                value=payload.value,
                probability=probability,
                close_date=close_date,
                position=next_pos,
                created_at=now_iso,
                updated_at=now_iso,
            )
        )
        new_id = int(res.inserted_primary_key[0])
        return _fetch_enriched_deal(conn, new_id, ref_today)


def update_deal(engine: Engine, deal_id: int, payload: DealUpdate, today: date) -> dict:
    ref_today = resolve_today(payload.today) if payload.today else today
    now_iso = utc_now_iso()

    with engine.begin() as conn:
        existing_row = conn.execute(
            select(deals).where(deals.c.id == deal_id)
        ).first()
        if existing_row is None:
            raise HTTPException(status_code=404, detail="Deal not found.")
        existing = dict(existing_row._mapping)

        _validate_deal_relations(conn, payload.organization_id, payload.contact_id)

        old_stage = existing["stage"]
        new_stage = payload.stage
        stage_changed = old_stage != new_stage

        new_prob = payload.probability
        new_close_date = payload.close_date
        new_position = existing["position"]

        if stage_changed:
            if not payload.probability_overridden:
                new_prob = STAGE_DEFAULT_PROB[new_stage]
            if new_stage in CLOSED_STAGES and (
                payload.close_date is None
                or payload.close_date == existing["close_date"]
            ):
                new_close_date = ref_today.isoformat()
            max_pos = conn.execute(
                select(func.max(deals.c.position)).where(deals.c.stage == new_stage)
            ).scalar()
            new_position = 0 if max_pos is None else int(max_pos) + 1

        conn.execute(
            update(deals)
            .where(deals.c.id == deal_id)
            .values(
                name=payload.name,
                organization_id=payload.organization_id,
                contact_id=payload.contact_id,
                stage=new_stage,
                value=payload.value,
                probability=new_prob,
                close_date=new_close_date,
                position=new_position,
                updated_at=now_iso,
            )
        )

        created_activity = None
        if stage_changed:
            _reindex_stage(conn, old_stage)
            _reindex_stage(conn, new_stage)
            created_activity = _insert_stage_change(
                conn, deal_id, old_stage, new_stage, now_iso
            )

        updated = _fetch_enriched_deal(conn, deal_id, ref_today)
        if created_activity is not None:
            updated["created_activity"] = created_activity
        return updated


def move_deal(
    engine: Engine, deal_id: int, payload: DealMoveRequest, today: date
) -> dict:
    ref_today = resolve_today(payload.today) if payload.today else today
    now_iso = utc_now_iso()

    with engine.begin() as conn:
        existing_row = conn.execute(
            select(deals).where(deals.c.id == deal_id)
        ).first()
        if existing_row is None:
            raise HTTPException(status_code=404, detail="Deal not found.")
        existing = dict(existing_row._mapping)

        old_stage = existing["stage"]
        target_stage = payload.stage
        stage_changed = old_stage != target_stage

        # Gather target column ids excluding the moved deal.
        target_ids = [
            r[0]
            for r in conn.execute(
                select(deals.c.id)
                .where(deals.c.stage == target_stage, deals.c.id != deal_id)
                .order_by(deals.c.position.asc(), deals.c.id.asc())
            ).all()
        ]
        insert_at = max(0, min(payload.position, len(target_ids)))
        target_ids.insert(insert_at, deal_id)

        update_values: dict[str, object] = {
            "stage": target_stage,
            "updated_at": now_iso,
        }
        if stage_changed:
            update_values["probability"] = STAGE_DEFAULT_PROB[target_stage]
            if target_stage in CLOSED_STAGES:
                update_values["close_date"] = ref_today.isoformat()

        conn.execute(
            update(deals).where(deals.c.id == deal_id).values(**update_values)
        )

        # Write dense 0..n-1 positions in target stage.
        for idx, d_id in enumerate(target_ids):
            conn.execute(
                update(deals).where(deals.c.id == d_id).values(position=idx)
            )

        created_activity = None
        if stage_changed:
            _reindex_stage(conn, old_stage)
            created_activity = _insert_stage_change(
                conn, deal_id, old_stage, target_stage, now_iso
            )

        moved_deal = _fetch_enriched_deal(conn, deal_id, ref_today)
        board = _build_pipeline_payload(conn, ref_today)

        return {
            "deal": moved_deal,
            "created_activity": created_activity,
            "board": board,
        }


def delete_deal(engine: Engine, deal_id: int) -> None:
    with engine.begin() as conn:
        existing_row = conn.execute(
            select(deals.c.id, deals.c.stage).where(deals.c.id == deal_id)
        ).first()
        if existing_row is None:
            raise HTTPException(status_code=404, detail="Deal not found.")
        stage = existing_row._mapping["stage"]

        conn.execute(delete(activities).where(activities.c.deal_id == deal_id))
        conn.execute(delete(deals).where(deals.c.id == deal_id))
        _reindex_stage(conn, stage)
