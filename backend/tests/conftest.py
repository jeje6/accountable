import os
from datetime import UTC, date, datetime

import pytest
from fastapi.testclient import TestClient

from app import db, rules, seed
from app.main import app

TODAY = date(2026, 12, 22)
NOW = datetime(2026, 12, 22, 13, 30, tzinfo=UTC)


def pytest_configure():
    configured = os.environ.get("ACCOUNTABLE_DB")
    if configured and db.database_path() == db.DEFAULT_PATH.resolve():
        pytest.exit("Les tests refusent d’utiliser data/accountable.db", returncode=2)


@pytest.fixture(autouse=True)
def database(tmp_path, monkeypatch):
    """Une base neuve pour chaque test, et une date fixe."""
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "test.db"))
    monkeypatch.setattr(rules, "local_today", lambda: TODAY)
    monkeypatch.setattr(rules, "utc_now", lambda: NOW)
    assert db.database_path() != db.DEFAULT_PATH.resolve()
    yield
    db.get_engine().dispose()


@pytest.fixture
def client():
    """L'API sur une base vide."""
    db.metadata.create_all(db.get_engine())
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def seeded():
    """L'API sur les données d'exemple."""
    seed.reseed(TODAY)
    with TestClient(app) as test_client:
        yield test_client


class Api:
    """Raccourcis pour préparer des données par l'API."""

    def __init__(self, client):
        self.client = client

    def _post(self, path, body):
        response = self.client.post(f"/api/{path}", json=body)
        assert response.status_code == 201, response.text
        return response.json()

    def organization(self, name="Dupont SA", **values):
        return self._post("organizations", {"name": name, **values})

    def contact(self, last_name="Martin", organization=None, **values):
        organization_id = organization["id"] if organization else None
        body = {"last_name": last_name, "organization_id": organization_id, **values}
        return self._post("contacts", body)

    def deal_body(self, organization, contact=None, **values):
        return {
            "name": "Affaire",
            "organization_id": organization["id"],
            "contact_id": contact["id"] if contact else None,
            "stage": "new",
            "value": 1000,
            "close_date": "2027-01-15",
            **values,
        }

    def deal(self, organization, contact=None, **values):
        return self._post("deals", self.deal_body(organization, contact, **values))

    def activity(self, contact=None, deal=None, **values):
        body = {"type": "note", "description": "Un échange", **values}
        if contact:
            body["contact_id"] = contact["id"]
        if deal:
            body["deal_id"] = deal["id"]
        return self._post("activities", body)

    def get(self, path):
        response = self.client.get(f"/api/{path}")
        assert response.status_code == 200, response.text
        return response.json()

    def move(self, deal, stage, index=0):
        return self.client.post(
            f"/api/deals/{deal['id']}/move", json={"stage": stage, "index": index}
        )

    def column(self, stage):
        """Les noms des affaires d'une étape, après avoir vérifié leur numérotation."""
        columns = {c["stage"]: c["deals"] for c in self.get("pipeline")["stages"]}
        assert [d["position"] for d in columns[stage]] == list(range(len(columns[stage])))
        return [d["name"] for d in columns[stage]]


@pytest.fixture
def api(client):
    return Api(client)
