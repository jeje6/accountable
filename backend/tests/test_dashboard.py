def test_figures(api):
    org = api.organization()
    api.deal(org, value=1000, close_date="2026-12-21")  # en retard
    api.deal(org, value=400, stage="proposal")
    api.deal(org, value=250, stage="won", close_date="2026-12-01")
    api.deal(org, value=50, stage="won", close_date="2026-10-31")
    api.deal(org, value=999, stage="won", close_date="2025-12-31")
    api.deal(org, value=70, stage="lost", close_date="2026-12-01")
    data = api.get("dashboard")
    assert data["today"] == "2026-12-22"
    assert data["open"] == {"count": 2, "value": 1400, "expected_revenue": 300}
    assert data["won_this_month"] == {"count": 1, "value": 250}
    assert data["late_deals"] == {"count": 1, "value": 1000}
    assert len(data["months"]) == 12
    assert {m["month"]: (m["count"], m["value"]) for m in data["months"] if m["count"]} == {
        "2026-10": (1, 50),
        "2026-12": (1, 250),
    }
    assert [(f["stage"], f["count"], f["value"]) for f in data["funnel"]] == [
        ("new", 5, 2699),
        ("qualified", 4, 1699),
        ("proposal", 4, 1699),
        ("negotiation", 3, 1299),
        ("won", 3, 1299),
    ]
    assert data["by_stage"] == [
        {"stage": "new", "value": 1000, "expected_revenue": 100},
        {"stage": "qualified", "value": 0, "expected_revenue": 0},
        {"stage": "proposal", "value": 400, "expected_revenue": 200},
        {"stage": "negotiation", "value": 0, "expected_revenue": 0},
    ]


def test_follow_up_groups_limits_and_order(api, client):
    contact = api.contact()
    for day in ("2026-12-30", "2026-12-29", "2026-12-23", "2026-12-22", "2026-12-21", "2026-12-01"):
        api.activity(contact, description=day, follow_up_date=day)
    done = api.activity(contact, follow_up_date="2026-12-02")
    client.patch(f"/api/activities/{done['id']}/follow-up", json={"done": True})
    data = api.get("dashboard")
    assert {k: [a["description"] for a in v] for k, v in data["follow_ups"].items()} == {
        "overdue": ["2026-12-01", "2026-12-21"],
        "today": ["2026-12-22"],
        "week": ["2026-12-23", "2026-12-29"],
        "later": ["2026-12-30"],
    }
    assert data["overdue_follow_ups"] == 2


def test_ten_newest_activities(api):
    org = api.organization()
    contact = api.contact(organization=org)
    for day in range(1, 13):
        api.activity(contact, description=str(day), occurred_at=f"2026-12-{day:02d}T10:00:00Z")
    api.move(api.deal(org), "qualified")
    recent = [a["description"] for a in api.get("dashboard")["recent_activity"]]
    assert recent == ["Passé de Nouveau à Qualifié", *(str(d) for d in range(12, 3, -1))]


def test_won_deal_counts_in_the_month_of_its_close_date(api):
    org = api.organization()
    this_month = api.deal(org, value=100, close_date="2026-12-31")
    next_month = api.deal(org, value=900, close_date="2027-01-02")
    api.move(this_month, "won")
    api.move(next_month, "won")
    data = api.get("dashboard")
    assert data["won_this_month"] == {"count": 1, "value": 100}
    assert sum(m["count"] for m in data["months"]) == 1
