from typing import Any
from urllib.parse import parse_qs, urlparse

import httpx
import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.config import settings
from app.encryption import decrypt, encrypt
from app.main import app

client = TestClient(app, headers={"Authorization": "Bearer token-of-mia"})
AGENT_ID = "525539cd-4b6b-4d5d-a606-20d2f9da09be"
POST_ID = "a3343de1-9793-46ba-966c-b089649297d4"
LOGIN_PATH = f"/api/agents/{AGENT_ID}/connections/meta"
REDIRECT = {"redirect_uri": "https://laps.example.com/connections/meta"}
JPEG = b"\xff\xd8\xff rest of the image"


@pytest.fixture(autouse=True)
def configured(monkeypatch: pytest.MonkeyPatch) -> None:
    key = SecretStr(Fernet.generate_key().decode())
    monkeypatch.setattr(settings, "settings_encryption_key", key)
    monkeypatch.setattr("app.social.meta.STATUS_PAUSE", 0)


class Services:
    """Stands in for the database, the storage of images and Meta."""

    def __init__(self, platform: str = "facebook", image: str | None = None) -> None:
        self.post: dict[str, Any] = {
            "id": POST_ID,
            "connection_id": AGENT_ID,
            "company_id": "company",
            "text": "Alt",
            "status": "draft",
            "error": None,
            "link": None,
            "created_at": "2026-12-24T12:00:00Z",
            "image_path": image,
        }
        self.platform = platform
        self.meta: list[tuple[str, dict[str, str]]] = []
        self.answers: dict[str, httpx.Response | Exception] = {}
        self.saved: list[dict[str, str]] = []
        self.apps = [
            {
                "app_id": "12345",
                "encrypted_secret": encrypt(SecretStr("app-secret")),
                "config_id": "",
            }
        ]
        self.images: list[tuple[str, str, Any]] = []

    def request(self, method: str, url: str, **kwargs: Any) -> httpx.Response:
        path = urlparse(url).path
        if url.startswith("https://graph.facebook.com/v27.0/"):
            # Neither the user's login nor other secrets go to Meta.
            assert "token-of-mia" not in str(kwargs)
            path = path.removeprefix("/v27.0/")
            self.meta.append((path, kwargs.get("params") or kwargs["data"]))
            answer = self.answers.get(path, httpx.Response(200, json={"id": "9_1"}))
            if isinstance(answer, Exception):
                raise answer
            return httpx.Response(answer.status_code, content=answer.content)
        result: Any = []
        if "/storage/" in path:
            self.images.append((method, path.partition("/object/")[2], kwargs.get("json")))
            if "/sign/" in path:
                result = [
                    {"path": p, "signedURL": f"/object/sign/{p}?token=t"}
                    for p in kwargs["json"]["paths"]
                ]
        elif path.endswith("/profiles"):
            result = [{"company_id": "company"}]
        elif path.endswith("/agents"):
            result = [{"id": AGENT_ID, "name": "Max", "role": "", "instructions": ""}]
            result[0] |= {"provider": None, "model": None}
        elif path.endswith("/meta_apps"):
            if method == "POST":
                self.apps = [kwargs["json"]]
            elif method == "DELETE":
                self.apps = []
            result = self.apps
        elif path.endswith("/connections") and method == "POST":
            self.saved = kwargs["json"]
        elif path.endswith("/posts"):
            result = self.posts(method, kwargs)
        return httpx.Response(200, json=result, request=httpx.Request(method, url))

    def posts(self, method: str, kwargs: dict[str, Any]) -> list[dict[str, Any]]:
        params = kwargs["params"]
        if params.get("status", "eq." + self.post["status"]) != "eq." + self.post["status"]:
            return []
        if params.get("image_path") == "not.is.null" and not self.post["image_path"]:
            return []
        if method == "PATCH":
            self.post |= kwargs["json"]
        connection = {
            "platform": self.platform,
            "account_id": "9",
            "account_name": "Muster",
            "encrypted_token": encrypt(SecretStr("page-token")),
        }
        return [{**self.post, "connections": connection}]


def use(monkeypatch: pytest.MonkeyPatch, services: Services) -> Services:
    monkeypatch.setattr("httpx.request", services.request)
    return services


def refused(code: int, message: str) -> httpx.Response:
    return httpx.Response(400, json={"error": {"code": code, "message": message}})


def publish(text: str = "Neu") -> Any:
    return client.post(f"/api/posts/{POST_ID}/publish", json={"text": text})


def test_connects_pages_and_instagram(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services())
    started = client.post(LOGIN_PATH, json=REDIRECT).json()
    query = parse_qs(urlparse(started["url"]).query)
    assert query["state"] == [started["state"]]
    assert "pages_manage_posts" in query["scope"][0]
    assert query["client_id"] == ["12345"]
    assert "app-secret" not in started["url"]
    # Nobody can read or change what the login is for.
    assert AGENT_ID not in started["state"]

    services.answers = {
        "oauth/access_token": httpx.Response(200, json={"access_token": "user-token"}),
        "me/accounts": httpx.Response(
            200,
            json={
                "data": [
                    {
                        "id": "1",
                        "name": "Muster",
                        "access_token": "page-token",
                        "instagram_business_account": {"id": "2", "username": "muster"},
                    },
                    {"id": "3", "name": "Ohne Zugriff"},
                ]
            },
        ),
    }
    result = client.post("/api/connections/meta", json={"code": "abc", "state": started["state"]})
    assert result.json() == {"agent_id": AGENT_ID}
    assert services.meta[0][1]["redirect_uri"] == REDIRECT["redirect_uri"]
    assert services.meta[0][1]["client_secret"] == "app-secret"
    assert services.meta[1][1]["fb_exchange_token"] == "user-token"
    accounts = [(row["platform"], row["account_id"], row["account_name"]) for row in services.saved]
    assert accounts == [("facebook", "1", "Muster"), ("instagram", "2", "muster")]
    assert "page-token" not in str(services.saved)
    for row in services.saved:
        assert row["company_id"] == "company"
        assert decrypt(row["encrypted_token"]).get_secret_value() == "page-token"


def test_rejects_a_forged_login(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services())
    response = client.post("/api/connections/meta", json={"code": "abc", "state": "forged"})
    assert response.status_code == 422
    assert services.meta == []


def test_rejects_other_redirects(monkeypatch: pytest.MonkeyPatch) -> None:
    use(monkeypatch, Services())
    body = {"redirect_uri": "https://evil.example.com/steal?x=/connections/meta"}
    assert client.post(LOGIN_PATH, json=body).status_code == 422


def test_explains_missing_setup(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services())
    assert client.delete("/api/meta-app").status_code == 204
    assert client.get("/api/meta-app").json() is None
    assert client.post(LOGIN_PATH, json=REDIRECT).status_code == 409
    assert services.meta == []


def test_saves_the_app_of_a_company(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services())
    app_data = {"app_id": "67890", "config_id": "777"}
    body = {**app_data, "app_secret": "new-secret"}
    assert client.put("/api/meta-app", json=body).status_code == 204
    assert services.meta[0][1]["grant_type"] == "client_credentials"
    assert "new-secret" not in str(services.apps)
    assert services.apps[0]["company_id"] == "company"
    assert client.get("/api/meta-app").json() == app_data
    query = parse_qs(urlparse(client.post(LOGIN_PATH, json=REDIRECT).json()["url"]).query)
    assert query["client_id"] == ["67890"]
    assert query["config_id"] == ["777"]
    assert "scope" not in query


def test_keeps_the_old_app_if_meta_refuses(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services())
    services.answers["oauth/access_token"] = refused(1, "Error validating new-secret")
    body = {"app_id": "67890", "app_secret": "new-secret"}
    response = client.put("/api/meta-app", json=body)
    assert response.status_code == 422
    assert "abgelehnt" in response.json()["detail"]
    assert "new-secret" not in response.text
    assert services.apps[0]["app_id"] == "12345"


def test_publishes_text_on_facebook_once(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services())
    assert publish().status_code == 204
    assert services.meta == [("9/feed", {"access_token": "page-token", "message": "Neu"})]
    assert services.post["status"] == "published"
    assert services.post["link"] == "https://www.facebook.com/9_1"
    assert publish().status_code == 409
    assert len(services.meta) == 1


def test_publishes_an_image_on_facebook(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services(image="company/a.jpg"))
    assert publish().status_code == 204
    path, values = services.meta[0]
    assert path == "9/photos"
    assert values["caption"] == "Neu"
    assert values["url"].endswith("/storage/v1/object/sign/company/a.jpg?token=t")


def test_publishes_on_instagram(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services("instagram", "company/a.jpg"))
    services.answers = {
        "9/media": httpx.Response(200, json={"id": "container"}),
        "container": httpx.Response(200, json={"status_code": "FINISHED"}),
        "9/media_publish": httpx.Response(200, json={"id": "media"}),
        "media": httpx.Response(200, json={"permalink": "https://instagram.com/p/1"}),
    }
    assert publish().status_code == 204
    assert [path for path, _ in services.meta] == [
        "9/media",
        "container",
        "9/media_publish",
        "media",
    ]
    assert services.post["link"] == "https://instagram.com/p/1"


@pytest.mark.parametrize(("image", "text"), [(None, "Neu"), ("company/a.jpg", "x" * 2201)])
def test_checks_the_rules_of_instagram(
    monkeypatch: pytest.MonkeyPatch, image: str | None, text: str
) -> None:
    services = use(monkeypatch, Services("instagram", image))
    assert publish(text).status_code == 422
    assert services.meta == []
    assert services.post["status"] == "draft"


@pytest.mark.parametrize(
    ("code", "message", "expected"),
    [(190, "x", "abgelaufen"), (200, "x", "nicht"), (100, "Bad page-token here", "Bad … here")],
)
def test_keeps_the_draft_if_meta_refuses(
    monkeypatch: pytest.MonkeyPatch, code: int, message: str, expected: str
) -> None:
    services = use(monkeypatch, Services())
    services.answers = {"9/feed": refused(code, message)}
    response = publish()
    assert response.status_code == 422
    assert expected in response.json()["detail"]
    assert "page-token" not in response.text
    assert services.post["status"] == "draft"
    assert services.post["error"] == response.json()["detail"]


@pytest.mark.parametrize("answer", [httpx.ReadTimeout("slow"), httpx.Response(500, json={})])
def test_never_repeats_an_unclear_post(
    monkeypatch: pytest.MonkeyPatch, answer: httpx.Response | Exception
) -> None:
    services = use(monkeypatch, Services())
    services.answers = {"9/feed": answer}
    assert publish().status_code == 502
    assert services.post["status"] == "publishing"
    assert publish().status_code == 409
    assert len(services.meta) == 1


def test_replaces_an_image(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services(image="company/old.jpg"))
    response = client.put(f"/api/posts/{POST_ID}/image", files={"file": ("a.jpg", JPEG)})
    assert response.status_code == 200
    assert services.post["image_path"].startswith("company/")
    assert services.images[0][:2] == ("POST", f"post-images/{services.post['image_path']}")
    assert services.images[-1] == ("DELETE", "post-images", {"prefixes": ["company/old.jpg"]})


def test_rejects_other_images(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services())
    response = client.put(f"/api/posts/{POST_ID}/image", files={"file": ("a.jpg", b"<svg>")})
    assert response.status_code == 422
    assert services.images == []


@pytest.mark.parametrize(
    "path", [f"/api/posts/{POST_ID}", f"/api/connections/{AGENT_ID}", f"/api/agents/{AGENT_ID}"]
)
def test_deletes_images_as_well(monkeypatch: pytest.MonkeyPatch, path: str) -> None:
    services = use(monkeypatch, Services(image="company/a.jpg"))
    assert client.delete(path).status_code == 204
    assert services.images == [("DELETE", "post-images", {"prefixes": ["company/a.jpg"]})]


def test_requires_login() -> None:
    anonymous = TestClient(app)
    assert anonymous.post(LOGIN_PATH, json=REDIRECT).status_code == 401
    assert anonymous.post(f"/api/posts/{POST_ID}/publish", json={"text": "x"}).status_code == 401
