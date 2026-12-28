from __future__ import annotations


def test_activity_single_owner_constraint(empty_client):
    org = empty_client.post("/api/organizations", json={"name": "Org"}).json()
    contact = empty_client.post(
        "/api/contacts", json={"name": "C", "organization_id": org["id"]}
    ).json()
    deal = empty_client.post(
        "/api/deals", json={"name": "D", "organization_id": org["id"]}
    ).json()

    both = empty_client.post(
        "/api/activities",
        json={
            "type": "note",
            "contact_id": contact["id"],
            "deal_id": deal["id"],
            "description": "Invalid both",
            "occurred_at": "2026-06-01T10:00:00Z",
        },
    )
    assert both.status_code == 422

    neither = empty_client.post(
        "/api/activities",
        json={
            "type": "note",
            "description": "Invalid neither",
            "occurred_at": "2026-06-01T10:00:00Z",
        },
    )
    assert neither.status_code == 422


def test_manual_activity_crud_and_follow_up_toggle(empty_client):
    contact = empty_client.post("/api/contacts", json={"name": "Sam"}).json()
    created = empty_client.post(
        "/api/activities",
        json={
            "type": "call",
            "contact_id": contact["id"],
            "description": "Initial call",
            "occurred_at": "2026-06-01T10:00:00Z",
            "follow_up_date": "2026-06-05",
        },
    )
    assert created.status_code == 201
    act = created.json()
    assert act["follow_up_done"] is False

    # Mark done
    toggled = empty_client.patch(
        f"/api/activities/{act['id']}/follow-up",
        json={"follow_up_done": True},
    )
    assert toggled.status_code == 200
    assert toggled.json()["follow_up_done"] is True

    # Clearing follow_up_date resets follow_up_done to False
    cleared = empty_client.put(
        f"/api/activities/{act['id']}",
        json={
            "type": "email",
            "description": "Updated email",
            "occurred_at": "2026-06-01T11:00:00Z",
            "follow_up_date": None,
            "follow_up_done": True,
        },
    )
    assert cleared.status_code == 200
    assert cleared.json()["follow_up_date"] is None
    assert cleared.json()["follow_up_done"] is False

    # Toggling activity without follow_up_date returns 409
    assert (
        empty_client.patch(
            f"/api/activities/{act['id']}/follow-up",
            json={"follow_up_done": True},
        ).status_code
        == 409
    )

    # Delete manual activity works
    assert empty_client.delete(f"/api/activities/{act['id']}").status_code == 204


def test_system_stage_change_is_read_only(empty_client):
    org = empty_client.post("/api/organizations", json={"name": "Org"}).json()
    deal = empty_client.post(
        "/api/deals", json={"name": "Deal", "organization_id": org["id"]}
    ).json()
    move = empty_client.post(
        f"/api/deals/{deal['id']}/move",
        json={"stage": "Qualified", "position": 0, "today": "2026-06-01"},
    ).json()
    sys_id = move["created_activity"]["id"]

    assert (
        empty_client.put(
            f"/api/activities/{sys_id}",
            json={
                "type": "note",
                "description": "Tamper",
                "occurred_at": "2026-06-01T10:00:00Z",
            },
        ).status_code
        == 409
    )
    assert (
        empty_client.patch(
            f"/api/activities/{sys_id}/follow-up",
            json={"follow_up_done": True},
        ).status_code
        == 409
    )
    assert empty_client.delete(f"/api/activities/{sys_id}").status_code == 409
