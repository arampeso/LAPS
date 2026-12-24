"""Files in the private storage of Supabase. The user's token decides what is reachable."""

import logging
from typing import Any, Literal

import httpx
from fastapi import HTTPException, status

from app.config import settings

Bucket = Literal["post-images", "documents"]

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
            status.HTTP_502_BAD_GATEWAY, "Der Dateispeicher ist nicht erreichbar."
        ) from None


def save_file(token: str, bucket: Bucket, path: str, data: bytes, content_type: str) -> None:
    headers = {"Content-Type": content_type}
    _request(token, "POST", f"/{bucket}/{path}", content=data, headers=headers)


def sign_files(token: str, bucket: Bucket, paths: list[str], seconds: int) -> dict[str, str]:
    """Returns links that work without a login until they expire. Missing files get none."""
    if not paths:
        return {}
    items = _request(token, "POST", f"/sign/{bucket}", json={"expiresIn": seconds, "paths": paths})
    return {
        item["path"]: f"{settings.supabase_url}/storage/v1{item['signedURL']}"
        for item in items
        if item.get("signedURL")
    }


def delete_files(token: str, bucket: Bucket, paths: list[str]) -> None:
    """A leftover file is harmless, so a failure does not stop the deletion of its entry."""
    if not paths:
        return
    try:
        _request(token, "DELETE", f"/{bucket}", json={"prefixes": paths})
    except HTTPException:
        logger.warning("Could not delete %s files", len(paths))
