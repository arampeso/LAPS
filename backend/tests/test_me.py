from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)
HEADERS = {"Authorization": "Bearer token-of-mia"}


def mock_supabase(
    monkeypatch: pytest.MonkeyPatch, status_code: int, body: object
) -> list[dict[str, Any]]:
    calls: list[dict[str, Any]] = []

    def request(method: str, url: str, **kwargs: Any) -> httpx.Response:
        calls.append(kwargs)
        return httpx.Response(status_code, json=body, request=httpx.Request(method, url))

    monkeypatch.setattr("app.main.httpx.request", request)
    return calls


def test_returns_profile_with_the_users_own_token(monkeypatch: pytest.MonkeyPatch) -> None:
    body = [{"name": "Mia Muster", "companies": {"name": "Musterfirma"}}]
    calls = mock_supabase(monkeypatch, 200, body)
    response = client.get("/api/me", headers=HEADERS)
    assert response.json() == {"name": "Mia Muster", "company_name": "Musterfirma"}
    assert calls[0]["headers"]["Authorization"] == HEADERS["Authorization"]


def test_requires_token(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = mock_supabase(monkeypatch, 200, [])
    assert client.get("/api/me").status_code == 401
    assert calls == []


@pytest.mark.parametrize(
    ("supabase_status", "body", "expected"),
    [(401, {}, 401), (200, [], 403), (500, {}, 502)],
)
def test_passes_on_failures(
    monkeypatch: pytest.MonkeyPatch, supabase_status: int, body: object, expected: int
) -> None:
    mock_supabase(monkeypatch, supabase_status, body)
    assert client.get("/api/me", headers=HEADERS).status_code == expected


def test_reports_unreachable_supabase(monkeypatch: pytest.MonkeyPatch) -> None:
    def request(method: str, url: str, **kwargs: Any) -> httpx.Response:
        raise httpx.ConnectError("offline")

    monkeypatch.setattr("app.main.httpx.request", request)
    assert client.get("/api/me", headers=HEADERS).status_code == 502
