from typing import Any

import httpx
import pytest
from pydantic import SecretStr

from app.ai.embeddings import BATCH_SIZE, DIMENSIONS, embed_missing, search
from app.config import settings


@pytest.fixture(autouse=True)
def configured(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "embedding_api_key", SecretStr("secret-key"))
    monkeypatch.setattr(settings, "embedding_base_url", "https://embed.example.com/v1")
    monkeypatch.setattr(settings, "embedding_model", "test-embed")


class Services:
    """Stands in for the database and the provider of the vectors."""

    def __init__(self, waiting: int = 0, provider_status: int = 200, size: int = DIMENSIONS):
        self.waiting = [
            {"document_id": "d", "part": n, "name": "Urlaub.txt", "content": f"Text {n}"}
            for n in range(1, waiting + 1)
        ]
        self.provider_status = provider_status
        self.size = size
        self.saved: list[dict[str, Any]] = []
        self.searches: list[dict[str, Any]] = []
        self.embedded: list[str] = []

    def request(self, method: str, url: str, **kwargs: Any) -> httpx.Response:
        code, body = 200, kwargs["json"]
        result: object = []
        if url == "https://embed.example.com/v1/embeddings":
            assert kwargs["headers"] == {"Authorization": "Bearer secret-key"}
            code = self.provider_status
            self.embedded += body["input"]
            # The order of the answer is not guaranteed.
            result = {
                "data": [
                    {"index": index, "embedding": [index] * self.size}
                    for index in reversed(range(len(body["input"])))
                ]
            }
        elif url.endswith("/parts_without_embedding"):
            result = self.waiting[: body["max_parts"]]
        elif url.endswith("/save_embeddings"):
            self.saved += body["items"]
            self.waiting = self.waiting[len(body["items"]) :]
        elif url.endswith("/search_documents"):
            self.searches.append(body)
        # The key of the provider never reaches the database.
        if "supabase" in url:
            assert "secret-key" not in str(kwargs)
        return httpx.Response(code, json=result, request=httpx.Request(method, url))


def use(monkeypatch: pytest.MonkeyPatch, services: Services) -> Services:
    monkeypatch.setattr("httpx.request", services.request)
    return services


def test_adds_all_missing_vectors_in_order(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services(waiting=BATCH_SIZE + 3))
    embed_missing("token", max_batches=5)
    assert [item["part"] for item in services.saved] == list(range(1, BATCH_SIZE + 4))
    assert services.saved[1]["embedding"].startswith("[1.0,1.0")
    assert services.embedded[0] == "Urlaub.txt\nText 1"


def test_stops_after_the_allowed_batches(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services(waiting=BATCH_SIZE * 3))
    embed_missing("token", max_batches=1)
    assert len(services.saved) == BATCH_SIZE


@pytest.mark.parametrize("problem", [{"provider_status": 429}, {"size": 3}])
def test_falls_back_to_words(monkeypatch: pytest.MonkeyPatch, problem: dict[str, int]) -> None:
    services = use(monkeypatch, Services(waiting=2, **problem))
    embed_missing("token", max_batches=1)
    search("token", "agent", "Ferien")
    assert services.saved == []
    assert services.searches == [{"search_text": "Ferien", "agent": "agent"}]


def test_searches_by_words_and_meaning(monkeypatch: pytest.MonkeyPatch) -> None:
    services = use(monkeypatch, Services())
    search("token", "agent", "Ferien")
    assert services.searches[0]["search_text"] == "Ferien"
    assert services.searches[0]["model"] == "test-embed"
    assert services.searches[0]["search_embedding"].count(",") == DIMENSIONS - 1


def test_needs_no_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "embedding_api_key", SecretStr(""))
    services = use(monkeypatch, Services(waiting=2))
    embed_missing("token", max_batches=1)
    search("token", "agent", "Ferien")
    assert services.embedded == []
    assert services.searches == [{"search_text": "Ferien", "agent": "agent"}]
