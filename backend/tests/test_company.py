from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)
HEADERS = {"Authorization": "Bearer token-of-mia"}
COMPANY = {
    "name": "Musterfirma",
    "industry": "Handel",
    "description": "Verkauft Muster.",
    "address": "Musterweg 1",
    "website": "example.com",
    "email": "info@example.com",
    "phone": "",
}


def mock_supabase(
    monkeypatch: pytest.MonkeyPatch, patch_status: int = 200, patched: object = None
) -> list[tuple[str, dict[str, Any]]]:
    calls: list[tuple[str, dict[str, Any]]] = []

    def request(method: str, url: str, **kwargs: Any) -> httpx.Response:
        calls.append((method, kwargs))
        body: object = [{"company_id": "company-of-mia", "companies": COMPANY}]
        if method == "PATCH":
            body = [kwargs["json"]] if patched is None else patched
        code = patch_status if method == "PATCH" else 200
        return httpx.Response(code, json=body, request=httpx.Request(method, url))

    monkeypatch.setattr("app.main.httpx.request", request)
    return calls


def test_reads_company(monkeypatch: pytest.MonkeyPatch) -> None:
    mock_supabase(monkeypatch)
    assert client.get("/api/company", headers=HEADERS).json() == COMPANY


def test_updates_only_the_company_of_the_login(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = mock_supabase(monkeypatch)
    body = {**COMPANY, "industry": " Handwerk ", "id": "other", "company_id": "other"}
    response = client.put("/api/company", headers=HEADERS, json=body)
    assert response.json() == {**COMPANY, "industry": "Handwerk"}
    method, kwargs = calls[-1]
    assert method == "PATCH"
    assert kwargs["params"]["id"] == "eq.company-of-mia"
    assert kwargs["json"] == {**COMPANY, "industry": "Handwerk"}
    assert kwargs["headers"]["Authorization"] == HEADERS["Authorization"]


@pytest.mark.parametrize("change", [{"name": "  "}, {"description": "x" * 2001}])
def test_rejects_invalid_input(monkeypatch: pytest.MonkeyPatch, change: dict[str, str]) -> None:
    calls = mock_supabase(monkeypatch)
    response = client.put("/api/company", headers=HEADERS, json={**COMPANY, **change})
    assert response.status_code == 422
    assert calls == []


@pytest.mark.parametrize(
    ("patch_status", "patched", "expected"), [(409, {}, 409), (200, [], 403), (500, {}, 502)]
)
def test_reports_failed_update(
    monkeypatch: pytest.MonkeyPatch, patch_status: int, patched: object, expected: int
) -> None:
    mock_supabase(monkeypatch, patch_status, patched)
    assert client.put("/api/company", headers=HEADERS, json=COMPANY).status_code == expected


def test_requires_token() -> None:
    assert client.get("/api/company").status_code == 401
    assert client.put("/api/company", json=COMPANY).status_code == 401
