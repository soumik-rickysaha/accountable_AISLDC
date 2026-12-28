from __future__ import annotations


def test_deal_validation_and_defaults(empty_client):
    org1 = empty_client.post("/api/organizations", json={"name": "Org 1"}).json()
    org2 = empty_client.post("/api/organizations", json={"name": "Org 2"}).json()
    c_org2 = empty_client.post(
        "/api/contacts", json={"name": "Wrong Org Contact", "organization_id": org2["id"]}
    ).json()

    # Mismatched contact organization rejected
    bad_rel = empty_client.post(
        "/api/deals",
        json={
            "name": "Bad Deal",
            "organization_id": org1["id"],
            "contact_id": c_org2["id"],
            "value": 1000,
        },
    )
    assert bad_rel.status_code == 400

    # Negative value / out-of-range probability / invalid stage rejected
    assert (
        empty_client.post(
            "/api/deals",
            json={"name": "Neg", "organization_id": org1["id"], "value": -5},
        ).status_code
        == 422
    )
    assert (
        empty_client.post(
            "/api/deals",
            json={"name": "Prob", "organization_id": org1["id"], "probability": 101},
        ).status_code
        == 422
    )
    assert (
        empty_client.post(
            "/api/deals",
            json={"name": "Stage", "organization_id": org1["id"], "stage": "Archive"},
        ).status_code
        == 422
    )

    # Creating directly in Won sets close_date = today and probability = 100
    won = empty_client.post(
        "/api/deals",
        json={
            "name": "Instant Win",
            "organization_id": org1["id"],
            "stage": "Won",
            "value": 12500,
            "today": "2026-06-01",
        },
    )
    assert won.status_code == 201
    assert won.json()["probability"] == 100
    assert won.json()["close_date"] == "2026-06-01"
    assert won.json()["expected_revenue"] is None

    # Default probabilities on open stages
    for stage, expected_prob in [
        ("New", 10),
        ("Qualified", 25),
        ("Proposal", 50),
        ("Negotiation", 75),
        ("Lost", 0),
    ]:
        res = empty_client.post(
            "/api/deals",
            json={
                "name": f"Deal {stage}",
                "organization_id": org1["id"],
                "stage": stage,
                "value": 1000,
                "today": "2026-06-01",
            },
        ).json()
        assert res["probability"] == expected_prob


def test_deal_edit_stage_override_and_reopen_retains_close_date(empty_client):
    org = empty_client.post("/api/organizations", json={"name": "Org"}).json()
    deal = empty_client.post(
        "/api/deals",
        json={
            "name": "Core Deal",
            "organization_id": org["id"],
            "stage": "Qualified",
            "value": 20000,
            "probability": 40,
            "close_date": "2026-07-15",
        },
    ).json()

    # Non-stage edit preserves manual probability & logs no stage_change
    same_stage = empty_client.put(
        f"/api/deals/{deal['id']}",
        json={
            "name": "Core Deal Renamed",
            "organization_id": org["id"],
            "contact_id": None,
            "stage": "Qualified",
            "value": 22000,
            "probability": 40,
            "close_date": "2026-07-15",
            "today": "2026-06-01",
        },
    ).json()
    assert same_stage["probability"] == 40
    assert len(empty_client.get(f"/api/deals/{deal['id']}").json()["timeline"]) == 0

    # Stage change without override applies new default (50) and logs stage_change
    to_prop = empty_client.put(
        f"/api/deals/{deal['id']}",
        json={
            "name": "Core Deal Renamed",
            "organization_id": org["id"],
            "contact_id": None,
            "stage": "Proposal",
            "value": 22000,
            "probability": 40,
            "close_date": "2026-07-15",
            "probability_overridden": False,
            "today": "2026-06-01",
        },
    ).json()
    assert to_prop["probability"] == 50
    assert to_prop["created_activity"]["description"] == "Moved from Qualified to Proposal"
    assert to_prop["created_activity"]["is_system"] is True

    # Stage change WITH manual override keeps custom probability
    to_neg = empty_client.put(
        f"/api/deals/{deal['id']}",
        json={
            "name": "Core Deal Renamed",
            "organization_id": org["id"],
            "contact_id": None,
            "stage": "Negotiation",
            "value": 22000,
            "probability": 82,
            "close_date": "2026-07-15",
            "probability_overridden": True,
            "today": "2026-06-01",
        },
    ).json()
    assert to_neg["probability"] == 82

    # Move to Won sets close_date = today
    to_won = empty_client.put(
        f"/api/deals/{deal['id']}",
        json={
            "name": "Core Deal Renamed",
            "organization_id": org["id"],
            "contact_id": None,
            "stage": "Won",
            "value": 22000,
            "probability": 82,
            "close_date": "2026-07-15",
            "probability_overridden": False,
            "today": "2026-05-10",
        },
    ).json()
    assert to_won["probability"] == 100
    assert to_won["close_date"] == "2026-05-10"

    # Reopen from Won retains existing close_date and flags Late if before today
    reopened = empty_client.put(
        f"/api/deals/{deal['id']}",
        json={
            "name": "Core Deal Renamed",
            "organization_id": org["id"],
            "contact_id": None,
            "stage": "Proposal",
            "value": 22000,
            "probability": 100,
            "close_date": "2026-05-10",
            "probability_overridden": False,
            "today": "2026-06-01",
        },
    ).json()
    assert reopened["close_date"] == "2026-05-10"
    assert reopened["probability"] == 50
    assert reopened["is_late"] is True


def test_pipeline_move_reorder_late_boundary_and_delete(empty_client):
    org = empty_client.post("/api/organizations", json={"name": "Org"}).json()
    d1 = empty_client.post(
        "/api/deals",
        json={"name": "D1", "organization_id": org["id"], "stage": "New", "value": 1000, "close_date": "2026-05-31"},
    ).json()
    d2 = empty_client.post(
        "/api/deals",
        json={"name": "D2", "organization_id": org["id"], "stage": "New", "value": 2000, "close_date": "2026-06-01"},
    ).json()
    d3 = empty_client.post(
        "/api/deals",
        json={"name": "D3", "organization_id": org["id"], "stage": "New", "value": 3000, "close_date": None},
    ).json()

    # Reorder D3 to top of New: no stage_change, preserves positions 0,1,2
    reord = empty_client.post(
        f"/api/deals/{d3['id']}/move",
        json={"stage": "New", "position": 0, "today": "2026-06-01"},
    ).json()
    assert reord["created_activity"] is None
    new_col = next(c for c in reord["board"]["columns"] if c["stage"] == "New")
    assert [d["name"] for d in new_col["deals"]] == ["D3", "D1", "D2"]
    assert [d["position"] for d in new_col["deals"]] == [0, 1, 2]

    # Strict late boundary: < today true, == today false, None false
    late_map = {d["name"]: d["is_late"] for d in new_col["deals"]}
    assert late_map == {"D1": True, "D2": False, "D3": False}

    # Cross-column move to Won updates prob, close_date, totals, logs stage_change
    moved = empty_client.post(
        f"/api/deals/{d1['id']}/move",
        json={"stage": "Won", "position": 0, "today": "2026-06-01"},
    ).json()
    assert moved["deal"]["stage"] == "Won"
    assert moved["deal"]["probability"] == 100
    assert moved["deal"]["close_date"] == "2026-06-01"
    assert moved["deal"]["is_late"] is False
    assert moved["created_activity"]["description"] == "Moved from New to Won"

    board = moved["board"]
    assert len(board["columns"]) == 6
    assert board["open_deal_count"] == 2
    assert board["open_total_value"] == 5000
    won_col = next(c for c in board["columns"] if c["stage"] == "Won")
    lost_col = next(c for c in board["columns"] if c["stage"] == "Lost")
    assert won_col["expected_revenue"] is None
    assert lost_col["expected_revenue"] is None

    # Delete middle deal D3 and check dense re-indexing in New
    empty_client.post(
        "/api/activities",
        json={"type": "note", "deal_id": d3["id"], "description": "Note", "occurred_at": "2026-06-01T10:00:00Z"},
    )
    assert empty_client.delete(f"/api/deals/{d3['id']}").status_code == 204
    board_after = empty_client.get("/api/pipeline", params={"today": "2026-06-01"}).json()
    new_after = next(c for c in board_after["columns"] if c["stage"] == "New")
    assert [d["position"] for d in new_after["deals"]] == [0]

    # Deals list stage filter & search
    filtered = empty_client.get("/api/deals", params={"stage": "Won", "q": "D1"}).json()
    assert [d["name"] for d in filtered] == ["D1"]
