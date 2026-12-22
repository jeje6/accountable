import pytest


@pytest.fixture
def org(api):
    return api.organization()


def put(client, api, deal, org, contact=None, **values):
    body = {"stage": deal["stage"], **values}
    response = client.put(f"/api/deals/{deal['id']}", json=api.deal_body(org, contact, **body))
    assert response.status_code == 200, response.text
    return response.json()


def test_create_uses_the_usual_probability(api, org):
    deal = api.deal(org, stage="proposal", value=1234.56)
    assert (deal["probability"], deal["value"], deal["expected_revenue"]) == (50, 1234.56, 617.28)
    assert deal["timeline"] == []


@pytest.mark.parametrize("probability", [0, 33, 100])
def test_create_keeps_an_entered_probability(api, org, probability):
    assert api.deal(org, probability=probability)["probability"] == probability


def test_new_deal_goes_to_the_top(api, org):
    api.deal(org, name="Ancienne")
    api.deal(org, name="Nouvelle")
    assert api.column("new") == ["Nouvelle", "Ancienne"]


def test_late_deal(api, org):
    assert api.deal(org, close_date="2026-12-21")["is_late"] is True
    assert api.deal(org, close_date="2026-12-22")["is_late"] is False


def test_stage_change_by_edit_resets_probability_and_goes_to_the_top(api, client, org):
    api.deal(org, name="Déjà là", stage="negotiation")
    deal = api.deal(org, name="Modifiée", probability=42)
    changed = put(client, api, deal, org, name="Modifiée", stage="negotiation")
    assert changed["probability"] == 75
    assert api.column("negotiation") == ["Modifiée", "Déjà là"]


def test_stage_change_by_move_resets_probability(api, org):
    deal = api.deal(org, probability=42)
    assert api.move(deal, "qualified").status_code == 200
    assert api.get(f"deals/{deal['id']}")["probability"] == 25


def test_probability_entered_with_the_new_stage_wins(api, client, org):
    changed = put(client, api, api.deal(org), org, stage="qualified", probability=60)
    assert changed["probability"] == 60


def test_no_probability_and_same_stage_leaves_it_alone(api, client, org):
    changed = put(client, api, api.deal(org, probability=42), org, name="Autre nom")
    assert (changed["name"], changed["probability"]) == ("Autre nom", 42)
    assert changed["timeline"] == []


def test_probability_changed_by_hand_on_the_same_stage(api, client, org):
    assert put(client, api, api.deal(org), org, probability=15)["probability"] == 15


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_closing_keeps_the_close_date(api, org, stage):
    deal = api.deal(org, close_date="2027-02-28")
    api.move(deal, stage)
    assert api.get(f"deals/{deal['id']}")["close_date"] == "2027-02-28"


def test_stage_change_entry_and_its_contact_link(api, client, org):
    contact = api.contact(organization=org)
    deal = api.deal(org, contact, stage="proposal")
    changed = put(client, api, deal, org, contact, stage="negotiation")
    [entry] = changed["timeline"]
    assert entry["description"] == "Passé de Proposition à Négociation"
    assert (entry["type"], entry["from_stage"], entry["to_stage"]) == (
        "stage_change",
        "proposal",
        "negotiation",
    )
    assert entry["contact"]["id"] == contact["id"]
    assert entry["occurred_at"] == "2026-12-22T13:30:00Z"
    assert [a["id"] for a in api.get(f"contacts/{contact['id']}")["timeline"]] == [entry["id"]]


def test_contact_must_work_at_the_organization(api, client, org):
    outsider = api.contact("Ailleurs", api.organization("Autre"))
    response = client.post("/api/deals", json=api.deal_body(org, outsider))
    assert response.status_code == 422
    assert response.json()["fields"] == {
        "contact_id": "Ce contact ne travaille pas dans cette organisation"
    }


def test_a_contact_who_moved_stays_until_the_link_changes(api, client, org):
    other = api.organization("Autre")
    contact = api.contact(organization=org)
    deal = api.deal(org, contact)
    client.put(
        f"/api/contacts/{contact['id']}",
        json={"last_name": "Martin", "organization_id": other["id"]},
    )
    assert put(client, api, deal, org, contact, name="Renommée")["contact"]["id"] == contact["id"]
    third = api.organization("Troisième")
    body = api.deal_body(third, contact)
    assert client.put(f"/api/deals/{deal['id']}", json=body).status_code == 422


def test_changing_the_main_contact_does_not_relink_activities(api, client, org):
    first, second = api.contact("Un", org), api.contact("Deux", org)
    deal = api.deal(org, first)
    api.activity(deal=deal)
    changed = put(client, api, deal, org, second)
    assert changed["timeline"][0]["contact"]["id"] == first["id"]


def test_delete_takes_activities_and_renumbers(api, client, org):
    contact = api.contact(organization=org)
    api.deal(org, name="Bas")
    middle = api.deal(org, contact, name="Milieu", stage="qualified")
    api.move(middle, "new")
    api.deal(org, name="Haut")
    api.activity(deal=middle)
    kept = api.activity(contact=contact)
    assert api.get(f"deals/{middle['id']}/delete-impact")["activities"] == 2
    assert client.delete(f"/api/deals/{middle['id']}").status_code == 204
    assert api.column("new") == ["Haut", "Bas"]
    assert [a["id"] for a in api.get("activities")] == [kept["id"]]
