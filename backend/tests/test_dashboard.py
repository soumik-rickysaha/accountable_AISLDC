from __future__ import annotations


def test_dashboard_metrics_funnel_monthly_and_rounding(empty_client):
    org = empty_client.post("/api/organizations", json={"name": "Acme"}).json()
    contact = empty_client.post(
        "/api/contacts", json={"name": "Lee", "organization_id": org["id"]}
    ).json()

    # Open deals exercising exact unrounded expected revenue:
    # 1001 * 25% = 250.25, 1001 * 25% = 250.25 -> sum = 500.50 -> rounds to 501
    empty_client.post(
        "/api/deals",
        json={
            "name": "Rounding A",
            "organization_id": org["id"],
            "stage": "Qualified",
            "value": 1001,
            "probability": 25,
            "close_date": "2026-05-01",  # late relative to 2026-06-15
        },
    )
    empty_client.post(
        "/api/deals",
        json={
            "name": "Rounding B",
            "organization_id": org["id"],
            "stage": "Qualified",
            "value": 1001,
            "probability": 25,
            "close_date": "2026-06-15",  # due today (not late)
        },
    )

    # Won deal in current month, won deal 13 months ago (excluded from 12m chart), Lost deal
    empty_client.post(
        "/api/deals",
        json={
            "name": "Won Recent",
            "organization_id": org["id"],
            "stage": "Won",
            "value": 30000,
            "close_date": "2026-06-10",
        },
    )
    empty_client.post(
        "/api/deals",
        json={
            "name": "Won Too Old",
            "organization_id": org["id"],
            "stage": "Won",
            "value": 99000,
            "close_date": "2025-05-01",
        },
    )
    empty_client.post(
        "/api/deals",
        json={
            "name": "Lost Deal",
            "organization_id": org["id"],
            "stage": "Lost",
            "value": 15000,
            "close_date": "2026-06-05",
        },
    )

    # Follow-ups: overdue, upcoming (day 0 & day 14), >14 days (day 15 excluded), done excluded
    empty_client.post(
        "/api/activities",
        json={
            "type": "call",
            "contact_id": contact["id"],
            "description": "Overdue task",
            "occurred_at": "2026-06-01T09:00:00Z",
            "follow_up_date": "2026-06-14",
        },
    )
    empty_client.post(
        "/api/activities",
        json={
            "type": "email",
            "contact_id": contact["id"],
            "description": "Due today",
            "occurred_at": "2026-06-02T09:00:00Z",
            "follow_up_date": "2026-06-15",
        },
    )
    empty_client.post(
        "/api/activities",
        json={
            "type": "note",
            "contact_id": contact["id"],
            "description": "Due day 14",
            "occurred_at": "2026-06-03T09:00:00Z",
            "follow_up_date": "2026-06-29",
        },
    )
    empty_client.post(
        "/api/activities",
        json={
            "type": "note",
            "contact_id": contact["id"],
            "description": "Due day 15 hidden",
            "occurred_at": "2026-06-04T09:00:00Z",
            "follow_up_date": "2026-06-30",
        },
    )
    done_act = empty_client.post(
        "/api/activities",
        json={
            "type": "note",
            "contact_id": contact["id"],
            "description": "Already done",
            "occurred_at": "2026-06-05T09:00:00Z",
            "follow_up_date": "2026-06-10",
        },
    ).json()
    empty_client.patch(
        f"/api/activities/{done_act['id']}/follow-up",
        json={"follow_up_done": True},
    )

    dash = empty_client.get("/api/dashboard", params={"today": "2026-06-15"}).json()
    s = dash["summary"]
    assert s["open_deal_count"] == 2
    assert s["open_pipeline_value"] == 2002
    assert s["expected_revenue"] == 501
    assert s["late_deal_count"] == 1
    assert s["won_12m_count"] == 1
    assert s["won_12m_revenue"] == 30000
    assert s["overdue_follow_up_count"] == 1
    assert s["upcoming_follow_up_count"] == 2
    assert s["lost_deal_count"] == 1
    assert s["lost_deal_value"] == 15000

    assert len(dash["monthly_won"]) == 12
    assert dash["monthly_won"][0]["month"] == "2025-07"
    assert dash["monthly_won"][-1]["month"] == "2026-06"
    assert dash["monthly_won"][-1]["revenue"] == 30000

    assert [f["stage"] for f in dash["funnel"]] == [
        "New",
        "Qualified",
        "Proposal",
        "Negotiation",
        "Won",
    ]
    assert [f["description"] for f in dash["overdue_follow_ups"]] == ["Overdue task"]
    assert [f["description"] for f in dash["upcoming_follow_ups"]] == [
        "Due today",
        "Due day 14",
    ]


def test_dashboard_recent_activity_capped_at_15(empty_client):
    contact = empty_client.post("/api/contacts", json={"name": "Busy"}).json()
    for i in range(18):
        empty_client.post(
            "/api/activities",
            json={
                "type": "note",
                "contact_id": contact["id"],
                "description": f"Activity {i}",
                "occurred_at": f"2026-06-{i + 1:02d}T10:00:00Z",
            },
        )

    dash = empty_client.get("/api/dashboard", params={"today": "2026-06-20"}).json()
    assert len(dash["recent_activity"]) == 15
    assert dash["recent_activity"][0]["description"] == "Activity 17"
