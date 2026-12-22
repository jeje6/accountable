from collections import Counter
from datetime import date

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from app import db, rules, seed, services
from app.main import app

TODAY = date(2026, 12, 22)
EDGE_DAYS = [TODAY, date(2026, 12, 1), date(2027, 3, 31), date(2027, 1, 1), date(2028, 2, 29)]


def rows(table):
    with db.read() as conn:
        return [dict(r) for r in conn.execute(select(table).order_by(table.c.id)).mappings()]


@pytest.mark.parametrize("today", EDGE_DAYS)
def test_counts_and_dates(today):
    seed.reseed(today)
    organizations, contacts = rows(db.organizations), rows(db.contacts)
    deals, activities = rows(db.deals), rows(db.activities)

    assert len(organizations) == 12
    assert len({o["industry"] for o in organizations}) == 8
    assert Counter(c["status"] for c in contacts) == {"lead": 15, "qualified": 12, "customer": 13}
    per_organization = Counter(c["organization_id"] for c in contacts)
    assert per_organization.pop(None) == 4
    assert max(per_organization.values()) <= 5
    assert len(per_organization) < 12  # une organisation n'a pas encore de contact

    assert Counter(d["stage"] for d in deals) == {
        "new": 6, "qualified": 6, "proposal": 5, "negotiation": 4, "won": 25, "lost": 4,
    }  # fmt: skip
    assert all(200_000 <= d["value_cents"] <= 12_000_000 for d in deals)
    assert sum(rules.is_late(d, today) for d in deals) == 4
    by_hand = [d for d in deals if d["probability"] != rules.USUAL_PROBABILITY[d["stage"]]]
    assert len(by_hand) == 2
    assert all(d["close_date"] <= today for d in deals if d["stage"] in ("won", "lost"))
    months = [m["count"] for m in rules.won_by_month(deals, today)]
    assert sum(months) == 25
    assert max(months) <= 4 and months[-1] >= 2

    assert len(activities) == 220
    assert all(a["occurred_at"].astimezone().date() < today for a in activities)
    created = {d["id"]: d["created_at"] for d in deals}
    assert all(
        a["occurred_at"].date() >= created[a["deal_id"]].date()
        for a in activities
        if a["type"] == "stage_change"
    )
    groups = Counter(
        rules.follow_up_group(a["follow_up_date"], today)
        for a in activities
        if a["follow_up_date"] and not a["follow_up_done"]
    )
    assert groups == {"overdue": 6, "today": 2, "week": 6, "later": 3}
    assert any(a["follow_up_done"] for a in activities)


def test_stage_entries_match_each_deal():
    seed.reseed(TODAY)
    for deal in rows(db.deals):
        entries = sorted(
            (a for a in rows_of_deal(deal["id"])), key=lambda a: (a["occurred_at"], a["id"])
        )
        stage = "new"
        for entry in entries:
            assert entry["from_stage"] == stage
            stage = entry["to_stage"]
        assert stage == deal["stage"], deal["name"]


def rows_of_deal(deal_id):
    query = select(db.activities).where(
        db.activities.c.deal_id == deal_id, db.activities.c.type == "stage_change"
    )
    with db.read() as conn:
        return [dict(r) for r in conn.execute(query).mappings()]


def test_positions_are_numbered():
    seed.reseed(TODAY)
    with db.read() as conn:
        for column in services.pipeline(conn, TODAY)["stages"]:
            assert [d["position"] for d in column["deals"]] == list(range(column["count"]))


def test_same_result_for_the_same_date():
    tables = (db.organizations, db.contacts, db.deals, db.activities)
    seed.reseed(TODAY)
    first = [rows(t) for t in tables]
    seed.reseed(TODAY)
    assert [rows(t) for t in tables] == first


def test_first_start_fills_a_new_database():
    with TestClient(app) as client:
        assert len(client.get("/api/organizations").json()) == 12


def test_reseeding_leaves_no_old_rows(seeded):
    seeded.post("/api/organizations", json={"name": "Ajoutée"})
    seed.reseed(TODAY)
    names = [o["name"] for o in seeded.get("/api/organizations").json()]
    assert len(names) == 12
    assert "Ajoutée" not in names


def test_an_emptied_database_stays_empty():
    with TestClient(app) as client:
        for table in ("organizations", "contacts"):
            for row in client.get(f"/api/{table}").json():
                assert client.delete(f"/api/{table}/{row['id']}").status_code == 204
    with TestClient(app) as client:
        for table in ("organizations", "contacts", "deals", "activities"):
            assert client.get(f"/api/{table}").json() == []
