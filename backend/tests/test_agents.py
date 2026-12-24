from typing import Any

import httpx
import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.ai.providers import decrypt, encrypt
from app.config import settings
from app.main import app

client = TestClient(app, headers={"Authorization": "Bearer token-of-mia"})
AGENT_ID = "525539cd-4b6b-4d5d-a606-20d2f9da09be"
DETAILS = {
    "name": "Max",
    "role": "Vertrieb",
    "instructions": "",
    "provider": "mistral",
    "model": "chat-a",
}


@pytest.fixture(autouse=True)
def encryption_key(monkeypatch: pytest.MonkeyPatch) -> None:
    key = SecretStr(Fernet.generate_key().decode())
    monkeypatch.setattr(settings, "settings_encryption_key", key)


def mock_requests(
    monkeypatch: pytest.MonkeyPatch,
    rows: list[dict[str, str]] | None = None,
    database_status: int = 200,
    provider_status: int = 200,
) -> list[tuple[str, str, dict[str, Any]]]:
    calls: list[tuple[str, str, dict[str, Any]]] = []

    def request(method: str, url: str, **kwargs: Any) -> httpx.Response:
        calls.append((method, url, kwargs))
        code, body = 200, [{"company_id": "company-of-mia"}]
        answer: object = body
        if url.endswith(("/agents", "/api_keys")):
            code = database_status
            answer = [{"id": AGENT_ID, **kwargs["json"]}] if rows is None else rows
        elif "/models" in url:
            code = provider_status
            answer = {"data": [{"id": "models/chat-b"}, {"id": "chat-a"}, {"id": "text-embedding"}]}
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


@pytest.mark.parametrize("change", [{"name": " "}, {"model": None}, {"provider": "http://x"}])
def test_rejects_invalid_agents(
    monkeypatch: pytest.MonkeyPatch, change: dict[str, str | None]
) -> None:
    calls = mock_requests(monkeypatch)
    assert client.post("/api/agents", json={**DETAILS, **change}).status_code == 422
    assert calls == []


def test_checks_and_encrypts_a_key(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = mock_requests(monkeypatch)
    assert client.put("/api/keys/openai", json={"api_key": "secret-key"}).status_code == 204
    _, url, kwargs = calls[-2]
    assert url == "https://api.openai.com/v1/models"
    assert kwargs["headers"] == {"Authorization": "Bearer secret-key"}
    saved = calls[-1][2]["json"]
    assert "secret-key" not in str(calls[-1])
    assert saved["company_id"] == "company-of-mia"
    assert decrypt(saved["encrypted_api_key"]).get_secret_value() == "secret-key"


@pytest.mark.parametrize(("provider_status", "expected"), [(400, 422), (401, 422), (500, 502)])
def test_does_not_save_a_rejected_key(
    monkeypatch: pytest.MonkeyPatch, provider_status: int, expected: int
) -> None:
    calls = mock_requests(monkeypatch, provider_status=provider_status)
    response = client.put("/api/keys/anthropic", json={"api_key": "wrong"})
    assert response.status_code == expected
    assert not any(url.endswith("/api_keys") for _, url, _ in calls)


@pytest.mark.parametrize("path", ["/api/keys/openai", "/api/keys/localhost"])
def test_rejects_invalid_keys_and_providers(monkeypatch: pytest.MonkeyPatch, path: str) -> None:
    calls = mock_requests(monkeypatch)
    assert client.put(path, json={"api_key": "a b"}).status_code == 422
    assert calls == []


def test_needs_the_encryption_key(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = mock_requests(monkeypatch)
    monkeypatch.setattr(settings, "settings_encryption_key", SecretStr(""))
    assert client.put("/api/keys/openai", json={"api_key": "key"}).status_code == 503
    assert all(method == "GET" for method, _, _ in calls)


def test_lists_providers_without_keys(monkeypatch: pytest.MonkeyPatch) -> None:
    mock_requests(monkeypatch, [{"provider": "openai"}])
    assert client.get("/api/keys").json() == ["openai"]


def test_lists_chat_models_with_the_stored_key(monkeypatch: pytest.MonkeyPatch) -> None:
    rows = [{"encrypted_api_key": encrypt(SecretStr("old-key"))}]
    calls = mock_requests(monkeypatch, rows)
    assert client.get("/api/keys/openai/models").json() == ["chat-a", "chat-b"]
    assert calls[-1][2]["headers"] == {"Authorization": "Bearer old-key"}


def test_needs_a_stored_key_for_models(monkeypatch: pytest.MonkeyPatch) -> None:
    mock_requests(monkeypatch, [])
    assert client.get("/api/keys/google/models").status_code == 422
