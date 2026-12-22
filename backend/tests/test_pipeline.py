STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"]


def test_empty_board(api):
    board = api.get("pipeline")
    assert [c["stage"] for c in board["stages"]] == STAGES
    assert board["open"] == {"count": 0, "value": 0, "expected_revenue": 0}


def test_totals(api):
    org = api.organization()
    api.deal(org, value=1000)
    api.deal(org, value=500.5, probability=20)
    api.deal(org, value=200, stage="negotiation")
    api.deal(org, value=9000, stage="won")
    api.deal(org, value=7000, stage="lost")
    board = api.get("pipeline")
    columns = {c["stage"]: (c["count"], c["value"], c["expected_revenue"]) for c in board["stages"]}
    assert columns == {
        "new": (2, 1500.5, 200.1),
        "qualified": (0, 0, 0),
        "proposal": (0, 0, 0),
        "negotiation": (1, 200, 150),
        "won": (1, 9000, 9000),
        "lost": (1, 7000, 0),
    }
    assert board["open"] == {"count": 3, "value": 1700.5, "expected_revenue": 350.1}
