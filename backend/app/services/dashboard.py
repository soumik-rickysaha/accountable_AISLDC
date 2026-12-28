from __future__ import annotations

from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import Engine, select

from app.schema import activities, contacts, deals, organizations
from app.services.common import (
    FUNNEL_STAGES,
    OPEN_STAGES,
    exact_expected_revenue,
    is_deal_late,
    round_usd,
)

MONTH_ABBR = (
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
)


def _last_12_months(today: date) -> list[tuple[str, str]]:
    """Return 12 (YYYY-MM, 'Mon YY') tuples ending on today's month, oldest first."""
    months: list[tuple[str, str]] = []
    for offset in range(11, -1, -1):
        idx = (today.year * 12 + (today.month - 1)) - offset
        year = idx // 12
        month = idx % 12 + 1
        key = f"{year:04d}-{month:02d}"
        label = f"{MONTH_ABBR[month - 1]} {str(year)[-2:]}"
        months.append((key, label))
    return months


def _enrich_activity(row_map: dict) -> dict:
    if row_map["deal_id"] is not None:
        target_type = "deal"
        target_id = row_map["deal_id"]
        target_name = row_map["deal_name"]
        org_name = row_map["deal_org_name"]
    else:
        target_type = "contact"
        target_id = row_map["contact_id"]
        target_name = row_map["contact_name"]
        org_name = row_map["contact_org_name"]

    return {
        "id": row_map["id"],
        "type": row_map["type"],
        "description": row_map["description"],
        "occurred_at": row_map["occurred_at"],
        "follow_up_date": row_map["follow_up_date"],
        "follow_up_done": bool(row_map["follow_up_done"]),
        "is_system": bool(row_map["is_system"]),
        "target_type": target_type,
        "target_id": target_id,
        "target_name": target_name,
        "organization_name": org_name,
    }


def get_dashboard(engine: Engine, today: date) -> dict:
    today_str = today.isoformat()
    upcoming_end_str = (today + timedelta(days=14)).isoformat()
    months = _last_12_months(today)
    month_buckets = {
        key: {"month": key, "label": label, "deal_count": 0, "revenue": 0}
        for key, label in months
    }
    valid_month_keys = set(month_buckets.keys())

    with engine.connect() as conn:
        all_deals = [dict(r._mapping) for r in conn.execute(select(deals)).all()]

        deal_org = organizations.alias("deal_org")
        contact_org = organizations.alias("contact_org")

        base_act_select = (
            select(
                activities.c.id,
                activities.c.type,
                activities.c.contact_id,
                activities.c.deal_id,
                activities.c.description,
                activities.c.occurred_at,
                activities.c.follow_up_date,
                activities.c.follow_up_done,
                activities.c.is_system,
                deals.c.name.label("deal_name"),
                deal_org.c.name.label("deal_org_name"),
                contacts.c.name.label("contact_name"),
                contact_org.c.name.label("contact_org_name"),
            )
            .outerjoin(deals, activities.c.deal_id == deals.c.id)
            .outerjoin(deal_org, deals.c.organization_id == deal_org.c.id)
            .outerjoin(contacts, activities.c.contact_id == contacts.c.id)
            .outerjoin(contact_org, contacts.c.organization_id == contact_org.c.id)
        )

        follow_up_rows = conn.execute(
            base_act_select.where(
                activities.c.follow_up_done.is_(False),
                activities.c.follow_up_date.is_not(None),
                activities.c.follow_up_date <= upcoming_end_str,
            ).order_by(
                activities.c.follow_up_date.asc(),
                activities.c.id.asc(),
            )
        ).all()

        recent_rows = conn.execute(
            base_act_select.order_by(
                activities.c.occurred_at.desc(),
                activities.c.id.desc(),
            ).limit(15)
        ).all()

    open_deal_count = 0
    open_pipeline_value = 0
    open_expected_exact = Decimal("0")
    late_deal_count = 0
    won_12m_count = 0
    won_12m_revenue = 0
    lost_deal_count = 0
    lost_deal_value = 0

    funnel_map: dict[str, dict] = {
        stage: {
            "stage": stage,
            "deal_count": 0,
            "total_value": 0,
            "expected_exact": Decimal("0"),
        }
        for stage in FUNNEL_STAGES
    }

    for d in all_deals:
        stage = d["stage"]
        val = int(d["value"])
        prob = int(d["probability"])
        close_d = d["close_date"]

        if stage in OPEN_STAGES:
            open_deal_count += 1
            open_pipeline_value += val
            open_expected_exact += exact_expected_revenue(stage, val, prob)
            if is_deal_late(stage, close_d, today):
                late_deal_count += 1
        elif stage == "Lost":
            lost_deal_count += 1
            lost_deal_value += val

        if stage in funnel_map:
            bucket = funnel_map[stage]
            bucket["deal_count"] += 1
            bucket["total_value"] += val
            if stage in OPEN_STAGES:
                bucket["expected_exact"] += exact_expected_revenue(stage, val, prob)

        if stage == "Won" and close_d and len(close_d) >= 7:
            month_key = close_d[:7]
            if month_key in valid_month_keys:
                month_buckets[month_key]["deal_count"] += 1
                month_buckets[month_key]["revenue"] += val
                won_12m_count += 1
                won_12m_revenue += val

    funnel = []
    for stage in FUNNEL_STAGES:
        b = funnel_map[stage]
        funnel.append(
            {
                "stage": stage,
                "deal_count": b["deal_count"],
                "total_value": b["total_value"],
                "expected_revenue": (
                    round_usd(b["expected_exact"]) if stage in OPEN_STAGES else None
                ),
            }
        )

    overdue_follow_ups = []
    upcoming_follow_ups = []
    for r in follow_up_rows:
        item = _enrich_activity(dict(r._mapping))
        if item["follow_up_date"] < today_str:
            overdue_follow_ups.append(item)
        else:
            upcoming_follow_ups.append(item)

    recent_activity = [_enrich_activity(dict(r._mapping)) for r in recent_rows]

    return {
        "today": today_str,
        "summary": {
            "open_deal_count": open_deal_count,
            "open_pipeline_value": open_pipeline_value,
            "expected_revenue": round_usd(open_expected_exact),
            "late_deal_count": late_deal_count,
            "won_12m_count": won_12m_count,
            "won_12m_revenue": won_12m_revenue,
            "overdue_follow_up_count": len(overdue_follow_ups),
            "upcoming_follow_up_count": len(upcoming_follow_ups),
            "lost_deal_count": lost_deal_count,
            "lost_deal_value": lost_deal_value,
        },
        "monthly_won": [month_buckets[key] for key, _ in months],
        "funnel": funnel,
        "overdue_follow_ups": overdue_follow_ups,
        "upcoming_follow_ups": upcoming_follow_ups,
        "recent_activity": recent_activity,
    }
