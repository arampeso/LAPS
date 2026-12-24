"""Images in the private storage of Supabase. The user's token decides what is reachable."""

import logging
from typing import Any

import httpx
from fastapi import HTTPException, status

from app.config import settings

BUCKET = "post-images"

logger = logging.getLogger(__name__)


def _request(token: str, method: str, path: str, **kwargs: Any) -> Any:
    headers = {
        "apikey": settings.supabase_publishable_key,
        "Authorization": f"Bearer {token}",
        **kwargs.pop("headers", {}),
    }
    try:
        response = httpx.request(
            method,
            f"{settings.supabase_url}/storage/v1/object{path}",
            headers=headers,
            timeout=30,
            **kwargs,
        )
        response.raise_for_status()
        return response.json()
    except (httpx.HTTPError, ValueError):
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY, "Der Bildspeicher ist nicht erreichbar."
        ) from None


def save_image(token: str, path: str, data: bytes) -> None:
    headers = {"Content-Type": "image/jpeg"}
    _request(token, "POST", f"/{BUCKET}/{path}", content=data, headers=headers)


def sign_images(token: str, paths: list[str], seconds: int) -> dict[str, str]:
    """Returns links that work without a login until they expire."""
    if not paths:
        return {}
    items = _request(token, "POST", f"/sign/{BUCKET}", json={"expiresIn": seconds, "paths": paths})
    return {
        item["path"]: f"{settings.supabase_url}/storage/v1{item['signedURL']}"
        for item in items
        if item.get("signedURL")
    }


def delete_images(token: str, paths: list[str]) -> None:
    """A leftover image is harmless, so a failure does not stop the deletion of its post."""
    if not paths:
        return
    try:
        _request(token, "DELETE", f"/{BUCKET}", json={"prefixes": paths})
    except HTTPException:
        logger.warning("Could not delete %s images", len(paths))
