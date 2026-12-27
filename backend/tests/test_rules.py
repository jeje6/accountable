from datetime import date

import pytest

from app import rules

TODAY = date(2026, 12, 22)


def deal(stage="new", value_cents=10_000, probability=10, close_date=TODAY):
    return {
        "stage": stage,
        "value_cents": value_cents,
        "probability": probability,
        "close_date": close_date,
    }


def test_usual_probabilities():
    assert [rules.USUAL_PROBABILITY[s] for s in rules.STAGES] == [10, 25, 50, 75, 100, 0]


@pytest.mark.parametrize(
    ("stage", "close_date", "late"),
    [
        ("new", date(2026, 12, 21), True),
        ("negotiation", date(2026, 12, 21), True),
        ("new", TODAY, False),
        ("new", date(2026, 12, 23), False),
        ("won", date(2026, 12, 21), False),
        ("lost", date(2026, 12, 21), False),
    ],
)
def test_late_deals(stage, close_date, late):
    assert rules.is_late(deal(stage, close_date=close_date), TODAY) is late


def test_expected_revenue_rounds_once_at_the_end():
    # 0,05 $ à 10 % vaut un demi-centime : arrondi vers le haut seul, exact à deux.
    half_cent = deal(value_cents=5, probability=10)
    assert rules.expected_revenue([half_cent]) == 1
    assert rules.expected_revenue([half_cent, half_cent]) == 1
    assert rules.expected_revenue([half_cent] * 3) == 2
    assert rules.expected_revenue([]) == 0


def test_totals():
    result = rules.totals([deal(value_cents=123_456, probability=50), deal(value_cents=100)])
    assert result == {"count": 2, "value": 1235.56, "expected_revenue": 617.38}


def test_funnel_counts_stage_or_further_without_lost():
    steps = rules.funnel([deal("new"), deal("proposal"), deal("won"), deal("lost")])
    assert [(s["stage"], s["count"], s["value"]) for s in steps] == [
        ("new", 3, 300),
        ("qualified", 2, 200),
        ("proposal", 2, 200),
        ("negotiation", 1, 100),
        ("won", 1, 100),
    ]


@pytest.mark.parametrize(
    ("today", "first", "last"),
    [
        (date(2026, 12, 22), "2026-01", "2026-12"),
        (date(2027, 1, 1), "2026-02", "2027-01"),
        (date(2027, 1, 31), "2026-02", "2027-01"),
        (date(2028, 2, 29), "2027-03", "2028-02"),
    ],
)
def test_twelve_month_window(today, first, last):
    months = rules.last_months(today)
    assert len(months) == len(set(months)) == 12
    assert (months[0], months[-1]) == (first, last)


def test_won_by_month_keeps_empty_months():
    deals = [
        deal("won", 5_000, close_date=date(2026, 12, 1)),
        deal("won", 7_000, close_date=date(2026, 1, 31)),
        deal("won", 9_000, close_date=date(2025, 12, 31)),
        deal("won", 9_000, close_date=date(2027, 1, 1)),
        deal("negotiation", 9_000, close_date=date(2026, 12, 1)),
    ]
    points = rules.won_by_month(deals, TODAY)
    assert points[0] == {"month": "2026-01", "count": 1, "value": 70}
    assert points[-1] == {"month": "2026-12", "count": 1, "value": 50}
    assert all(p["count"] == 0 and p["value"] == 0 for p in points[1:-1])


@pytest.mark.parametrize(
    ("due", "done", "status"),
    [
        (None, False, None),
        (date(2026, 12, 21), False, "overdue"),
        (TODAY, False, "today"),
        (date(2026, 12, 23), False, "upcoming"),
        (date(2026, 12, 21), True, "done"),
    ],
)
def test_follow_up_status(due, done, status):
    assert rules.follow_up_status(due, done, TODAY) == status


@pytest.mark.parametrize(
    ("due", "group"),
    [
        (date(2026, 12, 21), "overdue"),
        (TODAY, "today"),
        (date(2026, 12, 23), "week"),
        (date(2026, 12, 29), "week"),
        (date(2026, 12, 30), "later"),
    ],
)
def test_follow_up_group(due, group):
    assert rules.follow_up_group(due, TODAY) == group


def test_stage_change_text():
    assert (
        rules.stage_change_text("proposal", "negotiation") == "Passé de Proposition à Négociation"
    )
