import pytest


def test_create_read_update(api, client):
    created = api.organization(" Dupont SA ", website="", industry="Industrie")
    assert created["name"] == "Dupont SA"
    assert created["website"] is None
    path = f"/api/organizations/{created['id']}"
    changed = client.put(path, json={"name": "Dupont et fils", "notes": "À rappeler"}).json()
    assert (changed["name"], changed["notes"], changed["industry"]) == (
        "Dupont et fils",
        "À rappeler",
        None,
    )
    assert client.get(path).json() == changed


def test_list_carries_counts(api):
    org = api.organization()
    api.contact(organization=org)
    api.deal(org, value=100.5)
    api.deal(org, stage="negotiation", value=50)
    api.deal(org, stage="won", value=999)
    row = api.get("organizations")[0]
    assert (row["contact_count"], row["open_deal_count"], row["open_value"]) == (1, 2, 150.5)


@pytest.mark.parametrize(
    ("first", "second"),
    [("Dupont", "DUPONT"), ("Épicerie", "épicerie"), ("Épicerie", "É" + "PICERIE")],
)
def test_name_is_unique_ignoring_case(api, client, first, second):
    api.organization(first)
    response = client.post("/api/organizations", json={"name": second})
    assert response.status_code == 422
    assert response.json()["fields"] == {"name": "Une organisation porte déjà ce nom"}


def test_update_can_keep_or_recase_its_own_name(api, client):
    org = api.organization("épicerie")
    path = f"/api/organizations/{org['id']}"
    assert client.put(path, json={"name": "Épicerie"}).status_code == 200


def test_delete_takes_linked_records_and_matches_the_impact(api, client):
    org, other = api.organization("Dupont"), api.organization("Autre")
    contact, kept_contact = api.contact("Parti", org), api.contact("Reste", other)
    deal = api.deal(org, contact)
    api.deal(org, name="Seconde")
    shared = api.deal(other, name="Partagée", stage="new")
    api.activity(contact=contact)
    api.activity(deal=deal)
    kept_activity = api.activity(contact=kept_contact)

    # Le contact travaille un temps pour l'autre organisation, puis revient.
    def move_contact(organization):
        body = {"last_name": "Parti", "organization_id": organization["id"]}
        assert client.put(f"/api/contacts/{contact['id']}", json=body).status_code == 200

    move_contact(other)
    body = api.deal_body(other, contact, name="Partagée")
    assert client.put(f"/api/deals/{shared['id']}", json=body).status_code == 200
    move_contact(org)
    api.activity(deal=shared)

    before = {k: len(api.get(k)) for k in ("contacts", "deals", "activities")}
    impact = api.get(f"organizations/{org['id']}/delete-impact")
    assert impact == {"contacts": 1, "deals": 2, "activities": 3, "unlinked_deals": 1}
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    after = {k: len(api.get(k)) for k in before}
    assert {k: before[k] - after[k] for k in before} == {k: impact[k] for k in before}

    assert [d["name"] for d in api.get("deals")] == ["Partagée"]
    assert api.get(f"deals/{shared['id']}")["contact"] is None
    assert [a["id"] for a in api.get("activities")] == [kept_activity["id"]]
    assert api.column("new") == ["Partagée"]
