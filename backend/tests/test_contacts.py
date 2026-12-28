from __future__ import annotations


def test_contact_crud_duplicates_and_filters(empty_client):
    # Optional organization, default status = lead
    c1 = empty_client.post(
        "/api/contacts",
        json={"name": "Jamie Lee", "email": "shared@example.com"},
    )
    assert c1.status_code == 201
    assert c1.json()["status"] == "lead"
    assert c1.json()["organization_id"] is None

    # Duplicate email allowed
    c2 = empty_client.post(
        "/api/contacts",
        json={
            "name": "Alex Morgan",
            "email": "shared@example.com",
            "status": "customer",
        },
    )
    assert c2.status_code == 201

    # Invalid status rejected
    bad = empty_client.post("/api/contacts", json={"name": "Bad", "status": "vip"})
    assert bad.status_code == 422

    # Filter & search & sort
    filtered = empty_client.get("/api/contacts", params={"status": "customer"}).json()
    assert [c["name"] for c in filtered] == ["Alex Morgan"]

    searched = empty_client.get("/api/contacts", params={"q": "shared@"}).json()
    assert [c["name"] for c in searched] == ["Alex Morgan", "Jamie Lee"]


def test_contact_org_change_unlinks_deals_and_keeps_deal_activities(empty_client):
    org1 = empty_client.post("/api/organizations", json={"name": "Org 1"}).json()
    org2 = empty_client.post("/api/organizations", json={"name": "Org 2"}).json()
    contact = empty_client.post(
        "/api/contacts",
        json={"name": "Pat", "organization_id": org1["id"], "status": "qualified"},
    ).json()
    deal = empty_client.post(
        "/api/deals",
        json={
            "name": "Org 1 Deal",
            "organization_id": org1["id"],
            "contact_id": contact["id"],
            "value": 25000,
        },
    ).json()
    empty_client.post(
        "/api/activities",
        json={
            "type": "call",
            "deal_id": deal["id"],
            "description": "Important deal call",
            "occurred_at": "2026-03-10T10:00:00Z",
        },
    )

    upd = empty_client.put(
        f"/api/contacts/{contact['id']}",
        json={
            "name": "Pat",
            "organization_id": org2["id"],
            "status": "qualified",
        },
    )
    assert upd.status_code == 200
    assert upd.json()["unlinked_deal_count"] == 1

    refreshed_deal = empty_client.get(f"/api/deals/{deal['id']}").json()
    assert refreshed_deal["contact_id"] is None
    assert len(refreshed_deal["timeline"]) == 1

    # Clearing org also unlinks newly linked deal.
    relinked_deal = empty_client.post(
        "/api/deals",
        json={
            "name": "Org 2 Deal",
            "organization_id": org2["id"],
            "contact_id": contact["id"],
            "value": 10000,
        },
    ).json()
    cleared = empty_client.put(
        f"/api/contacts/{contact['id']}",
        json={"name": "Pat", "organization_id": None, "status": "qualified"},
    )
    assert cleared.status_code == 200
    assert cleared.json()["unlinked_deal_count"] == 1
    assert empty_client.get(f"/api/deals/{relinked_deal['id']}").json()["contact_id"] is None


def test_contact_merged_timeline_and_delete_semantics(empty_client):
    org = empty_client.post("/api/organizations", json={"name": "Org"}).json()
    contact = empty_client.post(
        "/api/contacts",
        json={"name": "Dana", "organization_id": org["id"], "status": "customer"},
    ).json()
    deal = empty_client.post(
        "/api/deals",
        json={
            "name": "Renewal Deal",
            "organization_id": org["id"],
            "contact_id": contact["id"],
            "stage": "Proposal",
            "value": 30000,
        },
    ).json()

    # Direct contact activity (older)
    empty_client.post(
        "/api/activities",
        json={
            "type": "note",
            "contact_id": contact["id"],
            "description": "Direct note",
            "occurred_at": "2026-04-01T09:00:00Z",
        },
    )
    # Deal activity (newer)
    empty_client.post(
        "/api/activities",
        json={
            "type": "email",
            "deal_id": deal["id"],
            "description": "Deal email",
            "occurred_at": "2026-04-02T09:00:00Z",
        },
    )
    # Move deal to trigger stage_change (newest)
    empty_client.post(
        f"/api/deals/{deal['id']}/move",
        json={"stage": "Negotiation", "position": 0, "today": "2026-04-03"},
    )

    detail = empty_client.get(f"/api/contacts/{contact['id']}").json()
    assert detail["delete_impact"] == {
        "linked_deal_count": 1,
        "direct_activity_count": 1,
    }
    assert len(detail["timeline"]) == 3
    assert detail["timeline"][0]["type"] == "stage_change"
    assert detail["timeline"][0]["source_deal_name"] == "Renewal Deal"
    assert detail["timeline"][1]["description"] == "Deal email"
    assert detail["timeline"][1]["source_type"] == "deal"
    assert detail["timeline"][2]["description"] == "Direct note"
    assert detail["timeline"][2]["source_type"] == "contact"

    # Delete contact: deal & deal activities survive, direct activity deleted.
    assert empty_client.delete(f"/api/contacts/{contact['id']}").status_code == 204
    refreshed_deal = empty_client.get(f"/api/deals/{deal['id']}").json()
    assert refreshed_deal["contact_id"] is None
    assert len(refreshed_deal["timeline"]) == 2
