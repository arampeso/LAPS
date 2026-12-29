import json
from typing import Any
from urllib.parse import parse_qs, urlparse
from uuid import uuid4

import httpx
import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.config import settings
from app.encryption import decrypt
from app.main import app
from app.routes import platforms

client = TestClient(app, headers={"Authorization": "Bearer example"})
path = "/api/platforms"
responses = {
    "facebook": {"data": [{"id": "1", "name": "Page", "access_token": "page-token"}]},
    "linkedin": {"sub": "2", "name": "Name"},
    "threads": {"id": "3", "username": "name"},
    "tiktok": {"data": {"user": {"open_id": "4", "display_name": "Name"}}, "error": {"code": "ok"}},
    "youtube": {"items": [{"id": "5", "snippet": {"title": "Channel"}}]},
    "google": {"accounts": [{"name": "accounts/6", "accountName": "Company"}]},
}


@pytest.fixture
def database(monkeypatch: pytest.MonkeyPatch) -> list[dict[str, Any]]:
    monkeypatch.setattr(settings, "platform_accounts_enabled", True)
    monkeypatch.setattr(settings, "platform_origin", "https://laps.example")
    monkeypatch.setattr(
        settings, "settings_encryption_key", SecretStr(Fernet.generate_key().decode())
    )
    for provider in ("facebook", "threads", "linkedin", "tiktok", "google"):
        monkeypatch.setattr(settings, provider + "_client_id", "client")
        monkeypatch.setattr(settings, provider + "_client_secret", SecretStr("fake"))
    monkeypatch.setattr(
        platforms, "get_profile", lambda *_: {"id": "user", "company_id": "company"}
    )
    rows: list[dict[str, Any]] = []

    def query(
        token: str, method: str, table: str, params: dict[str, str], body: Any = None
    ) -> list[dict[str, Any]]:
        assert table == "platform_accounts"
        assert token == "example"
        if method == "POST":
            rows.extend({**row, "id": str(uuid4())} for row in body)
        if method == "DELETE":
            assert params["id"] == "eq." + rows[0]["id"]
            return [rows.pop()]
        return rows

    monkeypatch.setattr(platforms, "query_supabase", query)
    return rows


@pytest.mark.parametrize("provider", responses)
def test_account(
    provider: str, database: list[dict[str, Any]], monkeypatch: pytest.MonkeyPatch
) -> None:
    def request(method: str, url: str, **kwargs: Any) -> httpx.Response:
        if method == "POST":
            assert kwargs["data"]["code"] == "abc"
            body: Any = {"access_token": "test-token", "expires_in": 300}
        else:
            assert kwargs["headers"]["Authorization"] == "Bearer test-token"
            body = responses[provider]
        return httpx.Response(200, json=body, request=httpx.Request(method, url))

    monkeypatch.setattr(httpx, "request", request)
    route = path + "/" + provider
    login = client.post(route + "/login").json()
    params = parse_qs(urlparse(login["url"]).query)
    assert params["state"] == [login["state"]]
    assert params["redirect_uri"] == ["https://laps.example/einstellungen/plattformen/" + provider]
    callback = {"state": login["state"], "code": "abc"}
    assert client.post(route + "/finish", json=callback).status_code == 204
    saved = json.loads(decrypt(database[0]["encrypted_credentials"]).get_secret_value())
    assert saved["access"] == ("page-token" if provider == "facebook" else "test-token")
    result = client.get(path).json()["accounts"][0]
    assert set(result) == {"platform", "id", "account_name", "expires_at"}
    assert result["platform"] == provider
    assert client.delete(path + "/" + result["id"]).status_code == 204
    assert not database


def test_wrong_login(database: list[dict[str, Any]], monkeypatch: pytest.MonkeyPatch) -> None:
    state = client.post(path + "/facebook/login").json()["state"]
    payload = {"state": state, "code": "abc"}
    assert client.post(path + "/google/finish", json=payload).status_code == 422
    monkeypatch.setattr(platforms, "get_profile", lambda *_: {"id": "other", "company_id": "other"})
    assert client.post(path + "/facebook/finish", json=payload).status_code == 422
    assert not database


@pytest.mark.parametrize("allowed", [True, False])
def test_telegram(
    allowed: bool, database: list[dict[str, Any]], monkeypatch: pytest.MonkeyPatch
) -> None:
    answers = iter(
        [
            {"id": 123},
            {"id": -100, "type": "channel", "title": "Channel"},
            {"can_post_messages": allowed},
        ]
    )

    def request(method: str, url: str, **kwargs: Any) -> httpx.Response:
        return httpx.Response(
            200, json={"result": next(answers)}, request=httpx.Request(method, url)
        )

    monkeypatch.setattr(httpx, "request", request)
    result = client.post(path + "/telegram", json={"bot": "123:demo", "channel": "@channel"})
    assert result.status_code == (204 if allowed else 422)
    assert bool(database) == allowed


def test_before_migration(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "platform_accounts_enabled", False)
    assert client.get(path).json() == {"available": [], "accounts": []}
    assert client.post(path + "/youtube/login").status_code == 503
    assert client.delete(path + "/" + str(uuid4())).status_code == 503
