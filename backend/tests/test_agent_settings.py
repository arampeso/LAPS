from typing import Any

import httpx
import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.config import settings
from app.main import app
from app.providers import decrypt, encrypt

client = TestClient(app, headers={"Authorization": "Bearer token-of-mia"})
PROFILE = {"name": "Mia", "company_id": "company-of-mia", "companies": {"name": "M"}}


@pytest.fixture(autouse=True)
def encryption_key(monkeypatch: pytest.MonkeyPatch) -> None:
    key = SecretStr(Fernet.generate_key().decode())
    monkeypatch.setattr(settings, "settings_encryption_key", key)


def mock_requests(
    monkeypatch: pytest.MonkeyPatch,
    stored: dict[str, str] | None = None,
    provider_status: int = 200,
) -> list[tuple[str, str, dict[str, Any]]]:
    calls: list[tuple[str, str, dict[str, Any]]] = []

    def request(method: str, url: str, **kwargs: Any) -> httpx.Response:
        calls.append((method, url, kwargs))
        body: object = [PROFILE]
        code = 200
        if url.endswith("/agent_settings"):
            body = [kwargs["json"]] if method == "POST" else [stored] if stored else []
        elif "/models" in url:
            code = provider_status
            body = {"data": [{"id": "models/chat-b"}, {"id": "chat-a"}, {"id": "text-embedding"}]}
        return httpx.Response(code, json=body, request=httpx.Request(method, url))

    monkeypatch.setattr("httpx.request", request)
    return calls


def stored_settings() -> dict[str, str]:
    return {
        "provider": "openai",
        "model": "chat-a",
        "encrypted_api_key": encrypt(SecretStr("old-key")),
    }


def test_stores_the_key_encrypted(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = mock_requests(monkeypatch)
    body = {"provider": "mistral", "model": "chat-a", "api_key": "secret-key"}
    response = client.put("/api/agent", json=body)
    assert response.json() == {"provider": "mistral", "model": "chat-a"}
    saved = calls[-1][2]["json"]
    assert saved["company_id"] == "company-of-mia"
    assert "secret-key" not in str(calls)
    assert decrypt(saved["encrypted_api_key"]).get_secret_value() == "secret-key"


def test_never_returns_the_key(monkeypatch: pytest.MonkeyPatch) -> None:
    mock_requests(monkeypatch, stored_settings())
    assert client.get("/api/agent").json() == {"provider": "openai", "model": "chat-a"}


def test_lists_chat_models_with_the_stored_key(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = mock_requests(monkeypatch, stored_settings())
    response = client.post("/api/agent/models", json={"provider": "openai"})
    assert response.json() == ["chat-a", "chat-b"]
    assert calls[-1][1] == "https://api.openai.com/v1/models"
    assert calls[-1][2]["headers"] == {"Authorization": "Bearer old-key"}


def test_keeps_the_key_from_other_providers(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = mock_requests(monkeypatch, stored_settings())
    assert client.post("/api/agent/models", json={"provider": "google"}).status_code == 422
    body = {"provider": "google", "model": "chat-a"}
    assert client.put("/api/agent", json=body).status_code == 422
    assert not any("/models" in url for _, url, _ in calls)


@pytest.mark.parametrize(("provider_status", "expected"), [(400, 422), (401, 422), (500, 502)])
def test_reports_a_rejected_key(
    monkeypatch: pytest.MonkeyPatch, provider_status: int, expected: int
) -> None:
    mock_requests(monkeypatch, provider_status=provider_status)
    body = {"provider": "anthropic", "api_key": "wrong"}
    assert client.post("/api/agent/models", json=body).status_code == expected


@pytest.mark.parametrize("change", [{"provider": "http://localhost"}, {"api_key": "a b"}])
def test_rejects_invalid_input(monkeypatch: pytest.MonkeyPatch, change: dict[str, str]) -> None:
    calls = mock_requests(monkeypatch)
    body = {"provider": "openai", "model": "chat-a", "api_key": "key", **change}
    response = client.put("/api/agent", json=body)
    assert response.status_code == 422
    assert calls == []


def test_needs_the_encryption_key(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = mock_requests(monkeypatch)
    monkeypatch.setattr(settings, "settings_encryption_key", SecretStr(""))
    body = {"provider": "openai", "model": "chat-a", "api_key": "key"}
    assert client.put("/api/agent", json=body).status_code == 503
    assert all(method == "GET" for method, _, _ in calls)
