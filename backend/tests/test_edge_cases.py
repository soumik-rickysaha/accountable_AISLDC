from __future__ import annotations

from datetime import date, timedelta


def test_nonexistent_ids_return_404(empty_client):
    assert empty_client.get("/api/organizations/99999").status_code == 404
    assert (
        empty_client.put("/api/organizations/99999", json={"name": "Missing"}).status_code
        == 404
    )
    assert empty_client.delete("/api/organizations/99999").status_code == 404

    assert empty_client.get("/api/contacts/99999").status_code == 404
    assert (
        empty_client.put("/api/contacts/99999", json={"name": "Missing"}).status_code
        == 404
    )
    assert empty_client.delete("/api/contacts/99999").status_code == 404

    assert empty_client.get("/api/deals/99999").status_code == 404
    assert (
        empty_client.put(
            "/api/deals/99999",
            json={
                "name": "Missing",
                "organization_id": 1,
                "stage": "New",
                "value": 100,
                "probability": 10,
            },
        ).status_code
        == 404
    )
    assert (
        empty_client.post(
            "/api/deals/99999/move", json={"stage": "Won", "position": 0}
        ).status_code
        == 404
    )
    assert empty_client.delete("/api/deals/99999").status_code == 404

    assert (
        empty_client.put(
            "/api/activities/99999",
            json={
                "type": "note",
                "description": "Missing",
                "occurred_at": "2026-06-01T10:00:00Z",
            },
        ).status_code
        == 404
    )
    assert (
        empty_client.patch(
            "/api/activities/99999/follow-up", json={"follow_up_done": True}
        ).status_code
        == 404
    )
    assert empty_client.delete("/api/activities/99999").status_code == 404


def test_invalid_query_params_return_400(empty_client):
    assert empty_client.get("/api/dashboard", params={"today": "not-a-date"}).status_code == 400
    assert empty_client.get("/api/pipeline", params={"today": "2026-13-45"}).status_code == 400
    assert empty_client.get("/api/deals", params={"today": "bad"}).status_code == 400
    assert empty_client.get("/api/deals", params={"stage": "Archive"}).status_code == 400
    assert empty_client.get("/api/contacts", params={"status": "vip"}).status_code == 400


def test_nonexistent_foreign_keys_return_400(empty_client):
    assert (
        empty_client.post(
            "/api/contacts", json={"name": "Ghost Org", "organization_id": 99999}
        ).status_code
        == 400
    )
    assert (
        empty_client.post(
            "/api/deals",
            json={"name": "Ghost Org Deal", "organization_id": 99999, "value": 1000},
        ).status_code
        == 400
    )

    org = empty_client.post("/api/organizations", json={"name": "Real Org"}).json()
    assert (
        empty_client.post(
            "/api/deals",
            json={
                "name": "Ghost Contact Deal",
                "organization_id": org["id"],
                "contact_id": 99999,
                "value": 1000,
            },
        ).status_code
        == 400
    )
    assert (
        empty_client.post(
            "/api/activities",
            json={
                "type": "note",
                "contact_id": 99999,
                "description": "Orphan note",
                "occurred_at": "2026-06-01T10:00:00Z",
            },
        ).status_code
        == 400
    )
    assert (
        empty_client.post(
            "/api/activities",
            json={
                "type": "call",
                "deal_id": 99999,
                "description": "Orphan call",
                "occurred_at": "2026-06-01T10:00:00Z",
            },
        ).status_code
        == 400
    )


def test_invalid_dates_timestamps_and_blank_strings_return_422(empty_client):
    org = empty_client.post("/api/organizations", json={"name": "Org"}).json()
    contact = empty_client.post(
        "/api/contacts", json={"name": "C", "organization_id": org["id"]}
    ).json()

    assert empty_client.post("/api/contacts", json={"name": "   "}).status_code == 422
    assert (
        empty_client.post(
            "/api/deals",
            json={"name": "   ", "organization_id": org["id"], "value": 100},
        ).status_code
        == 422
    )
    assert (
        empty_client.post(
            "/api/deals",
            json={
                "name": "Bad Close",
                "organization_id": org["id"],
                "close_date": "06/01/2026",
            },
        ).status_code
        == 422
    )
    assert (
        empty_client.post(
            "/api/activities",
            json={
                "type": "note",
                "contact_id": contact["id"],
                "description": "   ",
                "occurred_at": "2026-06-01T10:00:00Z",
            },
        ).status_code
        == 422
    )
    assert (
        empty_client.post(
            "/api/activities",
            json={
                "type": "note",
                "contact_id": contact["id"],
                "description": "Bad occurred",
                "occurred_at": "not-a-timestamp",
            },
        ).status_code
        == 422
    )
    assert (
        empty_client.post(
            "/api/activities",
            json={
                "type": "note",
                "contact_id": contact["id"],
                "description": "Bad follow-up",
                "occurred_at": "2026-06-01T10:00:00Z",
                "follow_up_date": "2026-99-99",
            },
        ).status_code
        == 422
    )
    assert (
        empty_client.post(
            "/api/organizations",
            json={"name": "Bad URL", "website": "data:text/html,oops"},
        ).status_code
        == 422
    )
    assert (
        empty_client.post(
            "/api/organizations",
            json={"name": "Space URL", "website": "https://bad host.com"},
        ).status_code
        == 422
    )


def test_empty_dashboard_and_org_rename_propagation(empty_client):
    today = date(2026, 6, 15).isoformat()
    empty_dash = empty_client.get("/api/dashboard", params={"today": today}).json()
    assert empty_dash["summary"]["open_pipeline_value"] == 0
    assert empty_dash["summary"]["expected_revenue"] == 0
    assert empty_dash["summary"]["won_12m_revenue"] == 0
    assert empty_dash["summary"]["late_deal_count"] == 0
    assert empty_dash["overdue_follow_ups"] == []
    assert empty_dash["upcoming_follow_ups"] == []
    assert empty_dash["recent_activity"] == []
    assert len(empty_dash["monthly_won"]) == 12
    assert len(empty_dash["funnel"]) == 5

    org = empty_client.post("/api/organizations", json={"name": "Old Name"}).json()
    empty_client.post(
        "/api/contacts", json={"name": "Person", "organization_id": org["id"]}
    )
    empty_client.post(
        "/api/deals",
        json={
            "name": "Big Deal",
            "organization_id": org["id"],
            "stage": "Proposal",
            "value": 50000,
        },
    )
    empty_client.put(f"/api/organizations/{org['id']}", json={"name": "New Name"})

    assert empty_client.get("/api/contacts").json()[0]["organization_name"] == "New Name"
    assert empty_client.get("/api/deals").json()[0]["organization_name"] == "New Name"
    pipe = empty_client.get("/api/pipeline").json()
    prop_col = next(c for c in pipe["columns"] if c["stage"] == "Proposal")
    assert prop_col["deals"][0]["organization_name"] == "New Name"


def test_follow_up_14_vs_15_day_boundary_update(empty_client):
    base = date(2026, 6, 15)
    contact = empty_client.post("/api/contacts", json={"name": "Boundary"}).json()
    act = empty_client.post(
        "/api/activities",
        json={
            "type": "call",
            "contact_id": contact["id"],
            "description": "Edge follow-up",
            "occurred_at": "2026-06-15T09:00:00Z",
            "follow_up_date": (base + timedelta(days=15)).isoformat(),
        },
    ).json()

    dash15 = empty_client.get("/api/dashboard", params={"today": base.isoformat()}).json()
    assert dash15["upcoming_follow_ups"] == []

    empty_client.put(
        f"/api/activities/{act['id']}",
        json={
            "type": "call",
            "description": "Edge follow-up",
            "occurred_at": "2026-06-15T09:00:00Z",
            "follow_up_date": (base + timedelta(days=14)).isoformat(),
        },
    )
    dash14 = empty_client.get("/api/dashboard", params={"today": base.isoformat()}).json()
    assert [f["description"] for f in dash14["upcoming_follow_ups"]] == ["Edge follow-up"]
