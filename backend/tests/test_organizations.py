from __future__ import annotations

from sqlalchemy import func, select

from app.db import get_engine
from app.schema import activities, contacts, deals


def test_organization_crud_and_duplicates(empty_client):
    r1 = empty_client.post(
        "/api/organizations",
        json={"name": "Acme Corp", "website": "acme.com", "industry": "SaaS"},
    )
    assert r1.status_code == 201
    org1 = r1.json()
    assert org1["website"] == "https://acme.com"
    assert org1["contact_count"] == 0
    assert org1["deal_count"] == 0
    assert org1["open_deal_value"] == 0

    # Duplicate names are allowed.
    r2 = empty_client.post(
        "/api/organizations",
        json={"name": "Acme Corp", "industry": "Logistics"},
    )
    assert r2.status_code == 201
    assert r2.json()["id"] != org1["id"]

    # Update
    upd = empty_client.put(
        f"/api/organizations/{org1['id']}",
        json={
            "name": "Acme Corporation",
            "website": "http://acme.org",
            "industry": "Software",
            "notes": "Key account",
        },
    )
    assert upd.status_code == 200
    assert upd.json()["name"] == "Acme Corporation"
    assert upd.json()["website"] == "http://acme.org"


def test_organization_validation(empty_client):
    assert empty_client.post("/api/organizations", json={"name": "   "}).status_code == 422
    bad_url = empty_client.post(
        "/api/organizations",
        json={"name": "Bad URL", "website": "javascript:alert(1)"},
    )
    assert bad_url.status_code == 422


def test_organization_search_sort_and_computed_counts(empty_client):
    a = empty_client.post(
        "/api/organizations", json={"name": "Alpha", "industry": "Energy"}
    ).json()
    b = empty_client.post(
        "/api/organizations", json={"name": "Beta", "industry": "Retail"}
    ).json()

    empty_client.post(
        "/api/contacts", json={"name": "Alice", "organization_id": a["id"]}
    )
    empty_client.post(
        "/api/deals",
        json={"name": "Deal A1", "organization_id": a["id"], "stage": "Proposal", "value": 50000},
    )
    empty_client.post(
        "/api/deals",
        json={"name": "Deal A2", "organization_id": a["id"], "stage": "Won", "value": 20000},
    )
    empty_client.post(
        "/api/deals",
        json={"name": "Deal B1", "organization_id": b["id"], "stage": "New", "value": 10000},
    )

    by_val = empty_client.get(
        "/api/organizations", params={"sort": "open_deal_value", "order": "desc"}
    ).json()
    assert [o["name"] for o in by_val] == ["Alpha", "Beta"]
    assert by_val[0]["contact_count"] == 1
    assert by_val[0]["deal_count"] == 2
    assert by_val[0]["open_deal_value"] == 50000

    search = empty_client.get("/api/organizations", params={"q": "retail"}).json()
    assert [o["name"] for o in search] == ["Beta"]


def test_organization_detail_and_cascade_delete(empty_client):
    org_a = empty_client.post("/api/organizations", json={"name": "Org A"}).json()
    org_b = empty_client.post("/api/organizations", json={"name": "Org B"}).json()

    c_a = empty_client.post(
        "/api/contacts", json={"name": "Contact A", "organization_id": org_a["id"]}
    ).json()
    c_b = empty_client.post(
        "/api/contacts", json={"name": "Contact B", "organization_id": org_b["id"]}
    ).json()

    d_a = empty_client.post(
        "/api/deals",
        json={
            "name": "Deal A",
            "organization_id": org_a["id"],
            "contact_id": c_a["id"],
            "value": 15000,
            "close_date": "2020-01-01",
        },
    ).json()
    empty_client.post(
        "/api/deals",
        json={"name": "Deal B", "organization_id": org_b["id"], "contact_id": c_b["id"], "value": 5000},
    )

    empty_client.post(
        "/api/activities",
        json={"type": "note", "contact_id": c_a["id"], "description": "Contact A note", "occurred_at": "2026-01-02T10:00:00Z"},
    )
    empty_client.post(
        "/api/activities",
        json={"type": "call", "deal_id": d_a["id"], "description": "Deal A call", "occurred_at": "2026-01-03T10:00:00Z"},
    )
    empty_client.post(
        "/api/activities",
        json={"type": "email", "contact_id": c_b["id"], "description": "Contact B email", "occurred_at": "2026-01-04T10:00:00Z"},
    )

    detail = empty_client.get(
        f"/api/organizations/{org_a['id']}", params={"today": "2026-05-01"}
    ).json()
    assert detail["delete_impact"] == {
        "contact_count": 1,
        "deal_count": 1,
        "activity_count": 2,
    }
    assert detail["deals"][0]["is_late"] is True

    del_res = empty_client.delete(f"/api/organizations/{org_a['id']}")
    assert del_res.status_code == 204
    assert empty_client.get(f"/api/organizations/{org_a['id']}").status_code == 404

    engine = get_engine()
    with engine.connect() as conn:
        assert conn.execute(select(func.count(contacts.c.id))).scalar() == 1
        assert conn.execute(select(func.count(deals.c.id))).scalar() == 1
        assert conn.execute(select(func.count(activities.c.id))).scalar() == 1
