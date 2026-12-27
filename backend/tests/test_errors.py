import pytest
from fastapi.testclient import TestClient

from app import services
from app.main import app


@pytest.mark.parametrize(
    ("method", "path", "body"),
    [
        ("GET", "organizations/99", None),
        ("PUT", "organizations/99", {"name": "x"}),
        ("DELETE", "organizations/99", None),
        ("GET", "organizations/99/delete-impact", None),
        ("GET", "contacts/99", None),
        ("PUT", "contacts/99", {"last_name": "x"}),
        ("DELETE", "contacts/99", None),
        ("GET", "contacts/99/delete-impact", None),
        ("GET", "deals/99", None),
        (
            "PUT",
            "deals/99",
            {"name": "x", "organization_id": 1, "value": 1, "close_date": "2027-01-01"},
        ),
        ("DELETE", "deals/99", None),
        ("GET", "deals/99/delete-impact", None),
        ("POST", "deals/99/move", {"stage": "new", "index": 0}),
        ("PUT", "activities/99", {"type": "note", "description": "x"}),
        ("PATCH", "activities/99/follow-up", {"done": True}),
        ("DELETE", "activities/99", None),
        ("GET", "organizations/abc", None),
        ("GET", "inconnu", None),
    ],
)
def test_missing_record(client, method, path, body):
    response = client.request(method, f"/api/{path}", json=body)
    assert response.status_code == 404
    assert set(response.json()) == {"message", "fields"}
    assert "n’existe pas" in response.json()["message"]


@pytest.mark.parametrize(
    ("path", "body", "fields"),
    [
        ("organizations", {}, {"name": "Le nom est obligatoire"}),
        ("organizations", {"name": "  "}, {"name": "Le nom est obligatoire"}),
        ("organizations", {"name": None}, {"name": "Le nom est obligatoire"}),
        ("organizations", {"name": "x" * 201}, {"name": "200 caractères au plus"}),
        ("contacts", {"last_name": ""}, {"last_name": "Le nom est obligatoire"}),
        ("contacts", {"last_name": "x", "status": "vip"}, {"status": "Ce statut n’existe pas"}),
        (
            "deals",
            {"stage": "new"},
            {
                "name": "Le nom est obligatoire",
                "organization_id": "L’organisation est obligatoire",
                "value": "La valeur est obligatoire",
                "close_date": "La date de clôture est obligatoire",
            },
        ),
        (
            "deals",
            {
                "name": "x",
                "organization_id": 1,
                "value": -1,
                "probability": 101,
                "close_date": "2027-02-30",
                "stage": "autre",
            },
            {
                "value": "La valeur doit être un montant positif, avec deux décimales au plus",
                "probability": "La probabilité doit être un nombre entier entre 0 et 100",
                "close_date": "La date de clôture n’est pas valide",
                "stage": "Cette étape n’existe pas",
            },
        ),
        (
            "activities",
            {"type": "stage_change", "description": ""},
            {
                "type": "Ce type d’activité n’existe pas",
                "description": "La description est obligatoire",
            },
        ),
    ],
)
def test_french_field_messages(client, path, body, fields):
    response = client.post(f"/api/{path}", json=body)
    assert response.status_code == 422
    assert response.json() == {"message": "Vérifiez les champs signalés", "fields": fields}


def test_unreadable_body(client):
    headers = {"Content-Type": "application/json"}
    response = client.post("/api/organizations", content="{", headers=headers)
    assert response.status_code == 422
    assert response.json() == {"message": "Demande illisible", "fields": {}}


def test_no_stack_trace(client, monkeypatch):
    def fail(*_args):
        raise RuntimeError("détail interne")

    monkeypatch.setattr(services, "list_contacts", fail)
    with TestClient(app, raise_server_exceptions=False) as quiet:
        response = quiet.get("/api/contacts")
    assert response.status_code == 500
    assert response.json() == {
        "message": "Une erreur est survenue. Réessayez dans un instant.",
        "fields": {},
    }
