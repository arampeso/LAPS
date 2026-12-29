from datetime import UTC, datetime, timedelta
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
from app.supabase import auth_headers

client = TestClient(app, headers={"Authorization": "Bearer token-of-mia"})
AGENT_ID = "525539cd-4b6b-4d5d-a606-20d2f9da09be"
POST_ID = "a3343de1-9793-46ba-966c-b089649297d4"
LOGIN_PATH = "/api/connections/instagram"
CALLBACK = "https://laps.example/einstellungen/instagram"
CODE = "oauth/access_token"
ACCOUNTS = "me/assigned_instagram_accounts"
FINISHED = httpx.Response(200, json={"status_code": "FINISHED"})
JPEG = b"\xff\xd8\xff rest of the image"


@pytest.fixture(autouse=True)
def configured(monkeypatch: pytest.MonkeyPatch) -> None:
    key = SecretStr(Fernet.generate_key().decode())
    monkeypatch.setattr(settings, "settings_encryption_key", key)
    monkeypatch.setattr(settings, "meta_app_id", "123")
    monkeypatch.setattr(settings, "meta_app_secret", SecretStr("app-secret"))
    monkeypatch.setattr(settings, "meta_config_id", "456")
    monkeypatch.setattr("app.social.instagram.STATUS_PAUSE", 0)


class Services:
    """Stands in for the database, the storage of images and Instagram."""

    def __init__(self, image: str | None = "company/a.jpg") -> None:
        self.post: dict[str, Any] = {
            "id": POST_ID,
            "agent_id": AGENT_ID,
            "title": "",
            "scheduled_at": None,
            "company_id": "company",
            "text": "Alt",
            "status": "draft",
            "error": None,
            "link": None,
            "created_at": "2026-12-24T12:00:00Z",
            "image_path": image,
        }
        self.meta: list[tuple[str, dict[str, str]]] = []
        self.answers: dict[str, httpx.Response | Exception] = {}
        self.saved: list[dict[str, str]] = []
        self.company = "company"
        self.token = encrypt(SecretStr("account-token"))
        self.created: dict[str, Any] = {}
        self.writes_posts = True
        self.images: list[tuple[str, str, Any]] = []

    def request(self, method: str, url: str, **kwargs: Any) -> httpx.Response:
        path = urlparse(url).path
        if url.startswith("https://graph.facebook.com/v27.0/"):
            # The login of the user at LAPS stays here.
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
            result = [{"company_id": self.company}]
        elif path.endswith("/documents"):
            result = [{"id": "file", "company_id": "company"}] if method == "GET" else []
        elif path.endswith("/agents"):
            result = [{"id": AGENT_ID, "name": "Max", "role": "", "instructions": ""}]
            result[0]["writes_posts"] = self.writes_posts
        elif path.endswith("/connections"):
            if method in ("POST", "PATCH"):
                self.saved = kwargs["json"]
            result = [{"id": AGENT_ID, "account_name": "muster", "encrypted_token": self.token}]
            result[0]["company_id"] = "company"
        elif path.endswith("/posts"):
            result = self.posts(method, kwargs)
        return httpx.Response(200, json=result, request=httpx.Request(method, url))

    def posts(self, method: str, kwargs: dict[str, Any]) -> list[dict[str, Any]]:
        params = kwargs["params"]
        if params.get("status", "eq." + self.post["status"]) != "eq." + self.post["status"]:
            return []
        if params.get("image_path") == "not.is.null" and not self.post["image_path"]:
            return []
        if (limit := params.get("scheduled_at", "")) and not self.is_scheduled(limit):
            return []
        if method == "POST":
            self.created = kwargs["json"]
        if method == "PATCH":
            self.post |= kwargs["json"]
        connection = {
            "account_id": "9",
            "account_name": "Muster",
            "encrypted_token": encrypt(SecretStr("account-token")),
        }
        return [{**self.post, "connections": connection}]

    def is_scheduled(self, limit: str) -> bool:
        operator, _, moment = limit.partition(".")
        planned = datetime.fromisoformat(self.post["scheduled_at"])
        # Tests approve posts for tomorrow, so "due" means any time that is not missed.
        return operator == "lte" or planned < datetime.fromisoformat(moment)


def use(monkeypatch: pytest.MonkeyPatch, services: Services) -> Services:
    monkeypatch.setattr("httpx.request", services.request)
    return services


def refused(code: int, message: str) -> httpx.Response:
    return httpx.Response(400, json={"error": {"code": code, "message": message}})


def publish(text: str = "Neu") -> Any:
    return client.post(f"/api/posts/{POST_ID}/publish", json={"text": text})


def start_login() -> str:
    """Returns the state that Instagram sends back after the login."""
    response = client.post(f"{LOGIN_PATH}/login", json={"redirect_uri": CALLBACK})
    assert response.status_code == 200
    url: str = response.json()["url"]
    return parse_qs(urlparse(url).query)["state"][0]


def finish_login(state: str) -> Any:
    return client.post(LOGIN_PATH, json={"code": "the-code", "state": state})


def allow_login(services: Services) -> None:
    data = [{"id": "17", "username": "muster"}, {"id": "18", "username": "zweites"}]
    services.answers |= {
        CODE: httpx.Response(200, json={"access_token": "new-token"}),
        ACCOUNTS: httpx.Response(200, json={"data": data}),
    }


def test_sends_the_user_to_meta(monkeypatch: pytest.MonkeyPatch) -> None:
    use(monkeypatch, Services())
    response = client.post(f"{LOGIN_PATH}/login", json={"redirect_uri": CALLBACK})
    url = urlparse(response.json()["url"])
    values = parse_qs(url.query)
    assert (url.hostname, url.path) == ("www.facebook.com", "/v27.0/dialog/oauth")
    assert (values["client_id"], values["config_id"]) == (["123"], ["456"])
    assert values["redirect_uri"] == [CALLBACK]
    assert values["override_default_response_type"] == ["true"]
    assert "app-secret" not in response.text
    other = {"redirect_uri": "https://laps.example/other"}
    assert client.post(f"{LOGIN_PATH}/login", json=other).status_code == 422


def test_connects_all_accounts_of_a_login(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services())
    allow_login(services)
    assert finish_login(start_login()).status_code == 204
    assert [path for path, _ in services.meta] == [CODE, ACCOUNTS]
    assert services.meta[0][1] == {
        "client_id": "123",
        "client_secret": "app-secret",
        "redirect_uri": CALLBACK,
        "code": "the-code",
    }
    assert services.meta[1][1]["access_token"] == "new-token"
    assert [(row["account_id"], row["account_name"]) for row in services.saved] == [
        ("17", "muster"),
        ("18", "zweites"),
    ]
    for row in services.saved:
        assert row["company_id"] == "company"
        assert decrypt(row["encrypted_token"]).get_secret_value() == "new-token"
    # The token never reaches the website.
    connections = client.get("/api/connections").json()
    assert connections == [{"id": AGENT_ID, "account_name": "muster"}]


def test_only_finishes_an_own_and_recent_login(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services())
    allow_login(services)
    state = start_login()
    services.company = "other"
    assert finish_login(state).status_code == 422
    services.company = "company"
    assert finish_login(services.token).status_code == 422
    monkeypatch.setattr("app.routes.connections.LOGIN_SECONDS", -1)
    assert finish_login(state).status_code == 422
    assert (services.meta, services.saved) == ([], [])


@pytest.mark.parametrize(
    ("path", "answer", "expected"),
    [
        (CODE, refused(1, "Bad the-code app-secret"), "Bad … …"),
        (CODE, httpx.Response(200, json={}), "unerwartet"),
        (CODE, httpx.ReadTimeout("slow"), "nicht erreichbar"),
        (ACCOUNTS, refused(190, "x"), "gilt nicht mehr"),
        (ACCOUNTS, refused(1, "Bad new-token"), "Bad …"),
        (ACCOUNTS, httpx.Response(200, json={"data": []}), "kein Instagram-Konto"),
    ],
)
def test_explains_a_failed_login(
    monkeypatch: pytest.MonkeyPatch, path: str, answer: httpx.Response | Exception, expected: str
) -> None:
    services = use(monkeypatch, Services())
    allow_login(services)
    services.answers[path] = answer
    response = finish_login(start_login())
    assert response.status_code == 422
    assert expected in response.json()["detail"]
    assert services.saved == []


def test_explains_a_missing_app(monkeypatch: pytest.MonkeyPatch) -> None:
    use(monkeypatch, Services())
    monkeypatch.setattr(settings, "meta_config_id", "")
    response = client.post(f"{LOGIN_PATH}/login", json={"redirect_uri": CALLBACK})
    assert response.status_code == 503


def test_publishes_on_instagram(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services())
    services.answers = {
        "9/media": httpx.Response(200, json={"id": "container"}),
        "container": FINISHED,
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
    values = services.meta[0][1]
    assert (values["caption"], values["access_token"]) == ("Neu", "account-token")
    assert values["image_url"].endswith("/storage/v1/object/sign/company/a.jpg?token=t")
    assert services.post["status"] == "published"
    assert services.post["link"] == "https://instagram.com/p/1"
    assert publish().status_code == 409
    assert len(services.meta) == 4


@pytest.mark.parametrize(("image", "text"), [(None, "Neu"), ("company/a.jpg", "x" * 2201)])
def test_checks_the_rules_of_instagram(
    monkeypatch: pytest.MonkeyPatch, image: str | None, text: str
) -> None:
    services = use(monkeypatch, Services(image))
    assert publish(text).status_code == 422
    assert services.meta == []
    assert services.post["status"] == "draft"


@pytest.mark.parametrize(
    ("code", "message", "expected"),
    [
        (190, "x", "gilt nicht mehr"),
        (200, "x", "nicht veröffentlichen"),
        (100, "Bad account-token here", "Bad … here"),
    ],
)
def test_keeps_the_draft_if_meta_refuses(
    monkeypatch: pytest.MonkeyPatch, code: int, message: str, expected: str
) -> None:
    services = use(monkeypatch, Services())
    services.answers = {"9/media": refused(code, message)}
    response = publish()
    assert response.status_code == 422
    assert expected in response.json()["detail"]
    assert "account-token" not in response.text
    assert services.post["status"] == "draft"
    assert services.post["error"] == response.json()["detail"]


@pytest.mark.parametrize("answer", [httpx.ReadTimeout("slow"), httpx.Response(500, json={})])
def test_never_repeats_an_unclear_post(
    monkeypatch: pytest.MonkeyPatch, answer: httpx.Response | Exception
) -> None:
    services = use(monkeypatch, Services())
    services.answers = {"9_1": FINISHED, "9/media_publish": answer}
    assert publish().status_code == 502
    assert services.post["status"] == "publishing"
    assert publish().status_code == 409
    assert len(services.meta) == 3


def approve(days: int = 1) -> Any:
    moment = datetime.now(UTC) + timedelta(days=days)
    body = {"text": "Neu", "scheduled_at": moment.isoformat()}
    return client.post(f"/api/posts/{POST_ID}/approval", json=body)


@pytest.fixture
def scheduler(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "supabase_secret_key", SecretStr("sb_secret_x"))


@pytest.mark.usefixtures("scheduler")
def test_publishes_an_approved_post_once_it_is_due(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services())
    services.answers = {"9_1": FINISHED}
    due = TestClient(app)
    # A draft never goes online by itself.
    assert due.post("/api/posts/publish-due").status_code == 204
    assert services.meta == []
    assert approve().json()["status"] == "approved"
    # An approved text can no longer change.
    assert client.put(f"/api/posts/{POST_ID}", json={"text": "Anders"}).status_code == 404
    assert due.post("/api/posts/publish-due").status_code == 204
    assert services.meta[0][1]["caption"] == "Neu"
    assert services.post["status"] == "published"
    count = len(services.meta)
    assert due.post("/api/posts/publish-due").status_code == 204
    assert len(services.meta) == count


@pytest.mark.usefixtures("scheduler")
def test_a_refused_due_post_waits_for_a_person(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services())
    approve()
    services.answers = {"9/media": refused(190, "x")}
    client.post("/api/posts/publish-due")
    assert services.post["status"] == "draft"
    assert "gilt nicht mehr" in services.post["error"]


@pytest.mark.usefixtures("scheduler")
def test_a_missed_post_does_not_go_online_late(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services())
    approve()
    services.post["scheduled_at"] = (datetime.now(UTC) - timedelta(hours=2)).isoformat()
    client.post("/api/posts/publish-due")
    assert (services.post["status"], services.meta) == ("draft", [])
    assert "verpasst" in services.post["error"]


@pytest.mark.usefixtures("scheduler")
def test_only_approves_complete_posts_in_the_future(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services())
    assert approve(days=-1).status_code == 422
    services.post["image_path"] = None
    assert approve().status_code == 422
    assert services.post["status"] == "draft"


@pytest.mark.usefixtures("scheduler")
def test_withdraws_an_approval(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services())
    approve()
    assert client.delete(f"/api/posts/{POST_ID}/approval").status_code == 204
    assert services.post["status"] == "draft"
    assert client.delete(f"/api/posts/{POST_ID}/approval").status_code == 409


def test_does_not_approve_without_the_scheduler(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services())
    monkeypatch.setattr(settings, "supabase_secret_key", SecretStr(""))
    assert approve().status_code == 503
    assert client.post("/api/posts/publish-due").status_code == 503
    assert services.post["status"] == "draft"


def test_the_secret_key_replaces_the_login(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "supabase_secret_key", SecretStr("sb_secret_x"))
    assert auth_headers("sb_secret_x") == {"apikey": "sb_secret_x"}
    assert auth_headers("token-of-mia")["Authorization"] == "Bearer token-of-mia"


def test_an_agent_writes_a_planned_post(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services())
    monkeypatch.setattr("app.routes.posts.create_model", lambda *_: None)
    monkeypatch.setattr("app.routes.posts.write_post", lambda *args: f"Text: {args[3]}")
    moment = datetime.now(UTC) + timedelta(days=1)
    plan = {"connection_id": AGENT_ID, "title": "Winter", "scheduled_at": moment.isoformat()}
    path = f"/api/agents/{AGENT_ID}/posts"
    assert client.post(path, json=plan).status_code == 204
    assert services.created["text"] == "Text: Winter"
    assert datetime.fromisoformat(services.created["scheduled_at"]) == moment
    # It stays a draft until a person approves it.
    assert "status" not in services.created
    assert client.post(path, json={**plan, "connection_id": POST_ID}).status_code == 404
    services.writes_posts = False
    refusal = client.post(path, json=plan)
    assert refusal.status_code == 403
    assert "Anpassen" in refusal.json()["detail"]


def test_a_person_writes_a_draft_without_a_model(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services())
    services.writes_posts = False
    path = f"/api/agents/{AGENT_ID}/drafts"
    draft = {"connection_id": AGENT_ID, "text": "Hallo"}
    response = client.post(path, json=draft)
    assert (response.status_code, response.json()) == (201, POST_ID)
    assert services.created["text"] == "Hallo"
    assert services.created["scheduled_at"] is None
    assert services.meta == []
    assert client.post(path, json={**draft, "connection_id": POST_ID}).status_code == 404
    assert client.post(path, json={**draft, "text": " "}).status_code == 422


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
    assert services.images[0] == ("DELETE", "post-images", {"prefixes": ["company/a.jpg"]})
    # An agent also has files.
    files = [("DELETE", "documents", {"prefixes": ["company/file"]})]
    assert services.images[1:] == (files if "/agents/" in path else [])


def test_requires_login() -> None:
    anonymous = TestClient(app)
    assert anonymous.post(LOGIN_PATH, json={"code": "x", "state": "x"}).status_code == 401
    assert anonymous.post(f"/api/posts/{POST_ID}/publish", json={"text": "x"}).status_code == 401
