from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app, headers={"Authorization": "Bearer token-of-mia"})
TOPIC_ID = "6cf0a1d2-3f0b-4f55-9d3e-0c8d4f3f7b11"
TOPIC = {"name": "Kunden", "color": "#d9480f"}


def mock_database(
    monkeypatch: pytest.MonkeyPatch, status_code: int = 200, exists: bool = True
) -> list[tuple[str, str, dict[str, Any]]]:
    calls: list[tuple[str, str, dict[str, Any]]] = []

    def request(method: str, url: str, **kwargs: Any) -> httpx.Response:
        table = url.rpartition("/")[2]
        calls.append((method, table, kwargs))
        request = httpx.Request(method, url)
        if table == "profiles":
            return httpx.Response(200, json=[{"company_id": "company-of-mia"}], request=request)
        rows = [{"id": TOPIC_ID, **TOPIC}] if exists else []
        return httpx.Response(status_code, json=rows, request=request)

    monkeypatch.setattr("httpx.request", request)
    return calls


def test_manages_the_topics_of_the_own_company(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = mock_database(monkeypatch)
    saved = {"id": TOPIC_ID, **TOPIC}
    created = client.post("/api/topics", json={**TOPIC, "company_id": "other"})
    assert (created.status_code, created.json()) == (201, saved)
    assert calls[-1][2]["json"] == {**TOPIC, "company_id": "company-of-mia"}
    assert client.get("/api/topics").json() == [saved]
    assert client.put(f"/api/topics/{TOPIC_ID}", json=TOPIC).json() == saved
    assert client.delete(f"/api/topics/{TOPIC_ID}").status_code == 204
    assert all(call[2]["params"]["id"] == f"eq.{TOPIC_ID}" for call in calls[-2:])


def test_explains_a_taken_name_and_a_missing_topic(monkeypatch: pytest.MonkeyPatch) -> None:
    mock_database(monkeypatch, status_code=409)
    response = client.post("/api/topics", json=TOPIC)
    assert response.status_code == 409
    assert response.json()["detail"] == "Ein Thema mit diesem Namen gibt es schon."
    mock_database(monkeypatch, exists=False)
    assert client.put(f"/api/topics/{TOPIC_ID}", json=TOPIC).status_code == 404


@pytest.mark.parametrize("change", [{"name": " "}, {"color": "red"}, {"color": "#d9480f;"}])
def test_rejects_invalid_topics(monkeypatch: pytest.MonkeyPatch, change: dict[str, str]) -> None:
    calls = mock_database(monkeypatch)
    assert client.post("/api/topics", json={**TOPIC, **change}).status_code == 422
    assert calls == []
