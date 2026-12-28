from __future__ import annotations

from datetime import date, timedelta

from sqlalchemy import delete, func, select, text

from app.db import get_engine, init_db
from app.schema import activities, app_meta, contacts, deals, organizations
from app.seed import seed_database


def test_health_endpoint(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}


def test_sqlite_foreign_keys_enabled(client):
    engine = get_engine()
    with engine.connect() as conn:
        value = conn.execute(text("PRAGMA foreign_keys")).scalar()
    assert value == 1


def test_auto_seed_counts_and_meta(client):
    engine = get_engine()
    with engine.connect() as conn:
        org_count = conn.execute(select(func.count(organizations.c.id))).scalar()
        contact_count = conn.execute(select(func.count(contacts.c.id))).scalar()
        deal_count = conn.execute(select(func.count(deals.c.id))).scalar()
        activity_count = conn.execute(select(func.count(activities.c.id))).scalar()
        initialized = conn.execute(
            select(app_meta.c.value).where(app_meta.c.key == "initialized")
        ).scalar()

    assert org_count == 10
    assert contact_count == 25
    assert deal_count == 25
    assert activity_count == 50
    assert initialized is not None


def test_restart_does_not_reseed_emptied_db(client):
    engine = get_engine()
    with engine.begin() as conn:
        conn.execute(delete(activities))
        conn.execute(delete(deals))
        conn.execute(delete(contacts))
        conn.execute(delete(organizations))

    # Re-run startup init; app_meta.initialized is still set.
    init_db(engine)

    with engine.connect() as conn:
        org_count = conn.execute(select(func.count(organizations.c.id))).scalar()
    assert org_count == 0


def test_seed_reset_uses_relative_dates(client):
    fixed_today = date(2026, 6, 15)
    engine = get_engine()
    counts = seed_database(engine, reset=True, today=fixed_today)
    assert counts == {
        "organizations": 10,
        "contacts": 25,
        "deals": 25,
        "activities": 50,
    }

    dash = client.get("/api/dashboard", params={"today": fixed_today.isoformat()}).json()
    assert dash["summary"]["overdue_follow_up_count"] == 4
    assert dash["summary"]["upcoming_follow_up_count"] == 5
    assert dash["summary"]["late_deal_count"] == 3
    assert dash["summary"]["won_12m_count"] == 8
    assert dash["summary"]["open_deal_count"] == 14

    # Verify a deal is due strictly on fixed_today (not flagged late).
    all_deals = client.get("/api/deals", params={"today": fixed_today.isoformat()}).json()
    due_today = [d for d in all_deals if d["close_date"] == fixed_today.isoformat()]
    assert len(due_today) >= 1
    assert all(d["is_late"] is False for d in due_today if d["stage"] != "Won")

    # Verify undone follow-ups >14 days out exist in DB but not on dashboard.
    with engine.connect() as conn:
        cutoff = (fixed_today + timedelta(days=14)).isoformat()
        far_future = conn.execute(
            select(func.count(activities.c.id)).where(
                activities.c.follow_up_done.is_(False),
                activities.c.follow_up_date > cutoff,
            )
        ).scalar()
    assert far_future == 3
