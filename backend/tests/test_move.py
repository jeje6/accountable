import pytest
from sqlalchemy import select

from app import db, services


@pytest.fixture
def cards(api):
    """Nouveau : A, B, C, D. Qualifié : X, Y."""
    org = api.organization()
    result = {}
    for name in "DCBA":
        result[name] = api.deal(org, name=name)
    for name in "YX":
        result[name] = api.deal(org, name=name, stage="qualified")
    return result


# Les mêmes cas sont dans frontend/src/lib/board.test.ts.
@pytest.mark.parametrize(
    ("card", "index", "expected"),
    [
        ("D", 0, "DABC"),
        ("A", 3, "BCDA"),
        ("A", 1, "BACD"),
        ("C", 1, "ACBD"),
        ("B", 1, "ABCD"),
        ("A", 99, "BCDA"),
    ],
)
def test_move_within_a_column(api, cards, card, index, expected):
    assert api.move(cards[card], "new", index).status_code == 200
    assert "".join(api.column("new")) == expected


@pytest.mark.parametrize(("index", "expected"), [(0, "BXY"), (1, "XBY"), (2, "XYB")])
def test_move_to_another_column(api, cards, index, expected):
    api.move(cards["B"], "qualified", index)
    assert "".join(api.column("qualified")) == expected
    assert "".join(api.column("new")) == "ACD"


def test_move_to_an_empty_column(api, cards):
    api.move(cards["B"], "won", 0)
    assert api.column("won") == ["B"]


def test_same_column_keeps_probability_and_adds_no_entry(api):
    org = api.organization()
    deal = api.deal(org, probability=42)
    api.deal(org)
    api.move(deal, "new", 0)
    detail = api.get(f"deals/{deal['id']}")
    assert (detail["probability"], detail["position"], detail["timeline"]) == (42, 0, [])


def test_reply_is_the_pipeline(api, cards):
    assert api.move(cards["A"], "won").json() == api.get("pipeline")


def test_failure_halfway_changes_nothing(api, cards, monkeypatch):
    def state():
        with db.read() as conn:
            return [
                conn.execute(select(table).order_by(table.c.id)).all()
                for table in (db.deals, db.activities)
            ]

    before = state()
    renumber = services._renumber
    calls = []

    def fail_on_second(conn, deal_ids):
        calls.append(1)
        if len(calls) == 2:
            raise RuntimeError("panne")
        renumber(conn, deal_ids)

    monkeypatch.setattr(services, "_renumber", fail_on_second)
    with pytest.raises(RuntimeError):
        api.move(cards["A"], "qualified", 1)
    assert len(calls) == 2
    assert state() == before


@pytest.mark.parametrize(
    "body", [{"stage": "new", "index": -1}, {"stage": "autre", "index": 0}, {}]
)
def test_invalid_move(client, api, cards, body):
    response = client.post(f"/api/deals/{cards['A']['id']}/move", json=body)
    assert response.status_code == 422
    assert response.json()["fields"]
