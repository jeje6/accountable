import pytest


def test_create_read_update(api, client):
    org = api.organization()
    created = api.contact("Martin", org, first_name="Zoé", email="zoe@exemple.fr")
    assert (created["name"], created["status"]) == ("Zoé Martin", "lead")
    assert created["organization"] == {"id": org["id"], "name": "Dupont SA"}
    path = f"/api/contacts/{created['id']}"
    changed = client.put(path, json={"last_name": "Durand", "status": "customer"}).json()
    assert (changed["name"], changed["status"], changed["organization"]) == (
        "Durand",
        "customer",
        None,
    )
    assert client.get(path).json() == changed


@pytest.mark.parametrize(
    "email", ["zoe", "zoe@", "zoe@exemple", "zoe martin@exemple.fr", "a@b@c.fr"]
)
def test_email_format(client, email):
    response = client.post("/api/contacts", json={"last_name": "Martin", "email": email})
    assert response.status_code == 422
    assert response.json()["fields"] == {"email": "L’adresse e-mail n’est pas valide"}


def test_unknown_organization(client):
    response = client.post("/api/contacts", json={"last_name": "Martin", "organization_id": 99})
    assert response.status_code == 422
    assert "organization_id" in response.json()["fields"]


def test_delete_keeps_deals_and_their_activities(api, client):
    org = api.organization()
    contact, colleague = api.contact("Parti", org), api.contact("Collègue", org)
    deal = api.deal(org, contact)
    on_deal = api.activity(deal=deal)
    api.activity(contact=contact)
    api.activity(contact=contact)
    kept = api.activity(contact=colleague)
    impact = api.get(f"contacts/{contact['id']}/delete-impact")
    assert impact == {"contacts": 0, "deals": 0, "activities": 2, "unlinked_deals": 1}

    assert client.delete(f"/api/contacts/{contact['id']}").status_code == 204
    remaining = {a["id"]: a for a in api.get("activities")}
    assert set(remaining) == {on_deal["id"], kept["id"]}
    assert remaining[on_deal["id"]]["contact"] is None
    detail = api.get(f"deals/{deal['id']}")
    assert detail["contact"] is None
    assert [a["id"] for a in detail["timeline"]] == [on_deal["id"]]
