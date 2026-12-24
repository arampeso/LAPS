"""Vectors that make the files of a company searchable by meaning."""

import logging
from typing import Any

import httpx
from fastapi import HTTPException

from app.config import settings
from app.supabase import query_supabase

# Must match the vector column in the database.
DIMENSIONS = 1024
# Keeps a request with 16 parts of 1500 characters far below the limits of the provider.
BATCH_SIZE = 16

logger = logging.getLogger(__name__)


class EmbeddingError(Exception):
    pass


def is_configured() -> bool:
    return bool(settings.embedding_api_key.get_secret_value())


def embed(texts: list[str]) -> list[str]:
    """Returns one vector per text, written the way PostgreSQL reads it."""
    try:
        response = httpx.request(
            "POST",
            f"{settings.embedding_base_url.rstrip('/')}/embeddings",
            headers={"Authorization": f"Bearer {settings.embedding_api_key.get_secret_value()}"},
            json={"model": settings.embedding_model, "input": texts},
            timeout=30,
        )
        response.raise_for_status()
        items = sorted(response.json()["data"], key=lambda item: item["index"])
        vectors = [[float(value) for value in item["embedding"]] for item in items]
    except (httpx.HTTPError, ValueError, KeyError, TypeError) as error:
        code = error.response.status_code if isinstance(error, httpx.HTTPStatusError) else None
        # Only the kind of error is logged, never the text of the files.
        logger.warning("Embedding failed: %s %s", type(error).__name__, code)
        raise EmbeddingError from None
    if len(vectors) != len(texts) or any(len(vector) != DIMENSIONS for vector in vectors):
        logger.warning("Embedding failed: unexpected number or size of vectors")
        raise EmbeddingError
    return [f"[{','.join(map(str, vector))}]" for vector in vectors]


def embed_missing(token: str, max_batches: int) -> None:
    """Adds missing vectors. After a failure the next call simply continues.

    Until then the files can still be found by their words, so errors are not raised.
    """
    if not is_configured():
        return
    model = settings.embedding_model
    try:
        for _ in range(max_batches):
            parts: list[dict[str, Any]] = query_supabase(
                token,
                "POST",
                "rpc/parts_without_embedding",
                {},
                {"model": model, "max_parts": BATCH_SIZE},
            )
            if not parts:
                return
            # The file name often says what a part is about.
            vectors = embed([f"{part['name']}\n{part['content']}" for part in parts])
            items = [
                {"document_id": part["document_id"], "part": part["part"], "embedding": vector}
                for part, vector in zip(parts, vectors, strict=True)
            ]
            query_supabase(
                token, "POST", "rpc/save_embeddings", {}, {"model": model, "items": items}
            )
            if len(parts) < BATCH_SIZE:
                return
    except EmbeddingError:
        return
    except HTTPException as error:
        logger.warning("Saving embeddings failed: %s", error.status_code)


def search(token: str, agent_id: str, text: str) -> list[dict[str, Any]]:
    """Searches what the agent may know, by words and, if there is a vector, by meaning."""
    query: dict[str, str] = {"search_text": text, "agent": agent_id}
    if is_configured():
        try:
            query |= {"search_embedding": embed([text])[0], "model": settings.embedding_model}
        except EmbeddingError:
            pass
    return query_supabase(token, "POST", "rpc/search_documents", {}, query)
