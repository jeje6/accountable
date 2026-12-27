import pytest


@pytest.fixture
def org(api):
    return api.organization()


@pytest.fixture
def contact(api, org):
    return api.contact(organization=org)


@pytest.fixture
def deal(api, org, contact):
    return api.deal(org, contact)


def test_linked_to_the_main_contact_of_the_moment(api, client, org, contact, deal):
    activity = api.activity(deal=deal)
    assert activity["contact"]["id"] == contact["id"]
    client.put(f"/api/deals/{deal['id']}", json=api.deal_body(org))
    assert api.activity(deal=deal)["contact"] is None
    timeline = api.get(f"contacts/{contact['id']}")["timeline"]
    assert [a["id"] for a in timeline] == [activity["id"]]


def test_contact_activity_can_be_linked_to_one_of_their_deals(api, client, org, contact, deal):
    assert api.activity(contact=contact)["deal"] is None
    assert api.activity(contact=contact, deal=deal)["deal"]["id"] == deal["id"]
    body = {"type": "note", "description": "x", "contact_id": contact["id"]}
    response = client.post("/api/activities", json={**body, "deal_id": api.deal(org)["id"]})
    assert response.status_code == 422
    assert "deal_id" in response.json()["fields"]


def test_needs_a_contact_or_a_deal(client):
    response = client.post("/api/activities", json={"type": "note", "description": "x"})
    assert response.status_code == 422
    assert response.json()["message"] == "Une activité doit être liée à un contact ou à une affaire"


def test_date_defaults_to_now_and_is_kept_in_utc(api, contact):
    assert api.activity(contact)["occurred_at"] == "2026-12-22T13:30:00Z"
    # Tard le soir à New York, on est déjà le lendemain en UTC.
    evening = api.activity(contact, occurred_at="2026-12-21T23:30:00-05:00")
    assert evening["occurred_at"] == "2026-12-22T04:30:00Z"


def test_timeline_is_newest_first(api, contact):
    old = api.activity(contact, occurred_at="2026-12-01T10:00:00Z")
    new = api.activity(contact, occurred_at="2026-12-20T10:00:00Z")
    middle = api.activity(contact, occurred_at="2026-12-10T10:00:00Z")
    timeline = api.get(f"contacts/{contact['id']}")["timeline"]
    assert [a["id"] for a in timeline] == [new["id"], middle["id"], old["id"]]


def test_edit(api, client, contact):
    activity = api.activity(contact, occurred_at="2026-12-01T10:00:00Z")
    body = {"type": "call", "description": "Corrigée", "follow_up_date": "2026-12-22"}
    changed = client.put(f"/api/activities/{activity['id']}", json=body).json()
    assert (changed["type"], changed["description"]) == ("call", "Corrigée")
    assert changed["occurred_at"] == "2026-12-01T10:00:00Z"
    assert changed["follow_up_status"] == "today"


def test_follow_up_done_and_undone(api, client, contact):
    activity = api.activity(contact, follow_up_date="2026-12-21")
    assert activity["follow_up_status"] == "overdue"
    path = f"/api/activities/{activity['id']}"
    assert (
        client.patch(f"{path}/follow-up", json={"done": True}).json()["follow_up_status"] == "done"
    )
    same_date = {"type": "note", "description": "x", "follow_up_date": "2026-12-21"}
    assert client.put(path, json=same_date).json()["follow_up_done"] is True
    undone = client.patch(f"{path}/follow-up", json={"done": False}).json()
    assert undone["follow_up_status"] == "overdue"


def test_a_new_follow_up_date_is_a_new_follow_up(api, client, contact):
    activity = api.activity(contact, follow_up_date="2026-12-21")
    path = f"/api/activities/{activity['id']}"
    client.patch(f"{path}/follow-up", json={"done": True})
    body = {"type": "note", "description": "x", "follow_up_date": "2026-12-28"}
    assert client.put(path, json=body).json()["follow_up_status"] == "upcoming"


def test_follow_up_needs_a_date(api, client, contact):
    activity = api.activity(contact)
    response = client.patch(f"/api/activities/{activity['id']}/follow-up", json={"done": True})
    assert response.status_code == 409


def test_delete(api, client, contact):
    activity = api.activity(contact)
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert api.get("activities") == []


def test_stage_change_entries_are_read_only(api, client, deal):
    api.move(deal, "won")
    [entry] = api.get("activities")
    path = f"/api/activities/{entry['id']}"
    replies = [
        client.put(path, json={"type": "note", "description": "x"}),
        client.delete(path),
        client.patch(f"{path}/follow-up", json={"done": True}),
    ]
    assert [r.status_code for r in replies] == [409, 409, 409]
    assert api.get("activities") == [entry]
