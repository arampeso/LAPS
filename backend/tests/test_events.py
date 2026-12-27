from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app, headers={"Authorization": "Bearer token-of-mia"})
AGENT_ID = "525539cd-4b6b-4d5d-a606-20d2f9da09be"
TOPIC_ID = "6cf0a1d2-3f0b-4f55-9d3e-0c8d4f3f7b11"
EVENT_ID = "a3343de1-9793-46ba-966c-b089649297d4"
EVENT = {
    "title": "Neujahrsbeitrag",
    "notes": "",
    "starts_at": "2027-01-01T09:00:00Z",
    "ends_at": "2027-01-01T10:30:00Z",
    "all_day": False,
    "agent_id": AGENT_ID,
    "topic_id": None,
}
AGENT = {"id": AGENT_ID, "name": "Nova", "role": "", "instructions": "", "writes_posts": False}


def mock_database(
    monkeypatch: pytest.MonkeyPatch,
    agent_exists: bool = True,
    event_exists: bool = True,
    topic_exists: bool = True,
) -> list[tuple[str, str, dict[str, Any]]]:
    calls: list[tuple[str, str, dict[str, Any]]] = []

    def request(method: str, url: str, **kwargs: Any) -> httpx.Response:
        table = url.rpartition("/")[2]
        calls.append((method, table, kwargs))
        rows: list[dict[str, Any]] = [{"company_id": "company-of-mia"}]
        if table == "agents":
            rows = [AGENT] if agent_exists else []
        elif table == "topics":
            topic = {"id": TOPIC_ID, "name": "Kunden", "color": "#d9480f"}
            rows = [topic] if topic_exists else []
        elif table == "events":
            rows = [{"id": EVENT_ID, **(kwargs["json"] or EVENT)}] if event_exists else []
        return httpx.Response(200, json=rows, request=httpx.Request(method, url))

    monkeypatch.setattr("httpx.request", request)
    return calls


def test_creates_an_event_in_the_company_of_the_login(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = mock_database(monkeypatch)
    response = client.post("/api/events", json={**EVENT, "company_id": "other"})
    assert response.status_code == 201
    assert response.json() == {"id": EVENT_ID, **EVENT}
    assert calls[-1][2]["json"] == {**EVENT, "company_id": "company-of-mia"}


def test_reads_the_events_of_a_period_in_utc(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = mock_database(monkeypatch)
    period = {"start": "2026-12-28T00:00:00+01:00", "end": "2027-02-01T00:00:00+01:00"}
    assert client.get("/api/events", params=period).json() == [{"id": EVENT_ID, **EVENT}]
    assert calls[-1][2]["params"]["and"] == (
        "(starts_at.lt.2027-01-31T23:00:00+00:00,"
        "or(starts_at.gte.2026-12-27T23:00:00+00:00,ends_at.gt.2026-12-27T23:00:00+00:00))"
    )


def test_updates_and_deletes_an_event(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = mock_database(monkeypatch)
    own = {**EVENT, "agent_id": None, "ends_at": None, "topic_id": TOPIC_ID}
    assert client.put(f"/api/events/{EVENT_ID}", json=own).json() == {"id": EVENT_ID, **own}
    assert client.delete(f"/api/events/{EVENT_ID}").status_code == 204
    assert [call[0] for call in calls] == ["GET", "PATCH", "DELETE"]
    assert all(call[2]["params"]["id"] == f"eq.{EVENT_ID}" for call in calls[1:])


def test_reports_missing_agents_topics_and_events(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = mock_database(monkeypatch, agent_exists=False)
    assert client.post("/api/events", json=EVENT).status_code == 404
    assert [call[1] for call in calls] == ["agents"]
    calls = mock_database(monkeypatch, topic_exists=False)
    own = {**EVENT, "agent_id": None, "topic_id": TOPIC_ID}
    assert client.post("/api/events", json=own).status_code == 404
    assert [call[1] for call in calls] == ["topics"]
    mock_database(monkeypatch, event_exists=False)
    assert client.put(f"/api/events/{EVENT_ID}", json=EVENT).status_code == 404


@pytest.mark.parametrize(
    "change",
    [
        {"title": " "},
        {"starts_at": "2027-01-01T09:00:00"},
        {"ends_at": "2027-01-01T09:00:00Z"},
        {"all_day": True, "ends_at": None},
    ],
)
def test_rejects_invalid_events(monkeypatch: pytest.MonkeyPatch, change: dict[str, Any]) -> None:
    calls = mock_database(monkeypatch)
    assert client.post("/api/events", json={**EVENT, **change}).status_code == 422
    assert calls == []
