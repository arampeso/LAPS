from datetime import UTC, datetime, timedelta
from typing import Any
from urllib.parse import urlparse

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
CONNECT_PATH = "/api/connections"
ACCOUNTS = "me/assigned_instagram_accounts"
FINISHED = httpx.Response(200, json={"status_code": "FINISHED"})
JPEG = b"\xff\xd8\xff rest of the image"


@pytest.fixture(autouse=True)
def configured(monkeypatch: pytest.MonkeyPatch) -> None:
    key = SecretStr(Fernet.generate_key().decode())
    monkeypatch.setattr(settings, "settings_encryption_key", key)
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
            result = [{"company_id": "company"}]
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


def test_connects_all_accounts_of_a_token(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services())
    data = [{"id": "17", "username": "muster"}, {"id": "18", "username": "zweites"}]
    services.answers[ACCOUNTS] = httpx.Response(200, json={"data": data})
    assert client.post(CONNECT_PATH, json={"access_token": "new-token"}).status_code == 204
    assert services.meta == [(ACCOUNTS, {"fields": "id,username", "access_token": "new-token"})]
    assert [(row["account_id"], row["account_name"]) for row in services.saved] == [
        ("17", "muster"),
        ("18", "zweites"),
    ]
    for row in services.saved:
        assert row["company_id"] == "company"
        assert "agent_id" not in row
        assert decrypt(row["encrypted_token"]).get_secret_value() == "new-token"
    # The token never reaches the website.
    assert client.get(CONNECT_PATH).json() == [{"id": AGENT_ID, "account_name": "muster"}]


@pytest.mark.parametrize(
    ("answer", "expected"),
    [
        (httpx.Response(200, json={"data": []}), "kein Instagram-Konto"),
        (httpx.Response(200, json={}), "unerwartet"),
        (refused(190, "x"), "ungültig"),
        (refused(1, "Bad new-token"), "Bad …"),
        (httpx.ReadTimeout("slow"), "nicht erreichbar"),
    ],
)
def test_explains_a_token_that_does_not_work(
    monkeypatch: pytest.MonkeyPatch, answer: httpx.Response | Exception, expected: str
) -> None:
    services = use(monkeypatch, Services())
    services.answers[ACCOUNTS] = answer
    response = client.post(CONNECT_PATH, json={"access_token": "new-token"})
    assert response.status_code == 422
    assert expected in response.json()["detail"]
    assert "new-token" not in response.text
    assert services.saved == []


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
        (190, "x", "abgelaufen"),
        (200, "x", "Berechtigungen"),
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
    assert "abgelaufen" in services.post["error"]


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
    assert anonymous.post(CONNECT_PATH, json={"access_token": "x"}).status_code == 401
    assert anonymous.post(f"/api/posts/{POST_ID}/publish", json={"text": "x"}).status_code == 401
