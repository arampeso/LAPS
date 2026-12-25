from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app, headers={"Authorization": "Bearer token-of-mia"})
AGENT_ID = "525539cd-4b6b-4d5d-a606-20d2f9da09be"
DETAILS = {
    "name": "Max",
    "role": "Vertrieb",
    "instructions": "",
    "writes_posts": True,
}


def mock_requests(
    monkeypatch: pytest.MonkeyPatch,
    rows: list[dict[str, Any]] | None = None,
    database_status: int = 200,
) -> list[tuple[str, str, dict[str, Any]]]:
    calls: list[tuple[str, str, dict[str, Any]]] = []

    def request(method: str, url: str, **kwargs: Any) -> httpx.Response:
        calls.append((method, url, kwargs))
        code, body = 200, [{"company_id": "company-of-mia"}]
        answer: object = body
        if url.endswith("/agents"):
            code = database_status
            answer = [{"id": AGENT_ID, **kwargs["json"]}] if rows is None else rows
        return httpx.Response(code, json=answer, request=httpx.Request(method, url))

    monkeypatch.setattr("httpx.request", request)
    return calls


def test_creates_an_agent_in_the_company_of_the_login(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = mock_requests(monkeypatch)
    response = client.post("/api/agents", json={**DETAILS, "company_id": "other"})
    assert response.status_code == 201
    assert response.json() == {"id": AGENT_ID, **DETAILS}
    assert calls[-1][2]["json"] == {**DETAILS, "company_id": "company-of-mia"}


def test_updates_an_agent(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = mock_requests(monkeypatch)
    assert client.put(f"/api/agents/{AGENT_ID}", json=DETAILS).status_code == 200
    assert calls[-1][0] == "PATCH"
    assert calls[-1][2]["params"]["id"] == f"eq.{AGENT_ID}"


def test_an_older_page_keeps_the_switch(monkeypatch: pytest.MonkeyPatch) -> None:
    row = {"id": AGENT_ID, **DETAILS}
    calls = mock_requests(monkeypatch, [row])
    details = {key: DETAILS[key] for key in ("name", "role", "instructions")}
    assert client.put(f"/api/agents/{AGENT_ID}", json=details).json()["writes_posts"] is True
    assert calls[-1][2]["json"] == details


@pytest.mark.parametrize(
    ("rows", "database_status", "expected"), [([], 200, 404), ([], 409, 409), ([], 500, 502)]
)
def test_reports_failed_updates(
    monkeypatch: pytest.MonkeyPatch,
    rows: list[dict[str, str]],
    database_status: int,
    expected: int,
) -> None:
    mock_requests(monkeypatch, rows, database_status)
    assert client.put(f"/api/agents/{AGENT_ID}", json=DETAILS).status_code == expected


@pytest.mark.parametrize("change", [{"name": " "}, {"name": "x" * 61}, {"role": "x" * 101}])
def test_rejects_invalid_agents(monkeypatch: pytest.MonkeyPatch, change: dict[str, str]) -> None:
    calls = mock_requests(monkeypatch)
    assert client.post("/api/agents", json={**DETAILS, **change}).status_code == 422
    assert calls == []
