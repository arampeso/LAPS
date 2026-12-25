from datetime import UTC, datetime
from typing import Any

import httpx
from fastapi import HTTPException, status

from app.config import settings


def auth_headers(token: str) -> dict[str, str]:
    if token == settings.supabase_secret_key.get_secret_value():
        # Supabase accepts its secret key only in this header.
        return {"apikey": token}
    return {"apikey": settings.supabase_publishable_key, "Authorization": f"Bearer {token}"}


def query_supabase(
    token: str, method: str, table: str, params: dict[str, str], json: object = None
) -> list[dict[str, Any]]:
    # The user's own token is passed on, so Supabase verifies it and
    # row level security limits the result to this user and their company.
    try:
        response = httpx.request(
            method,
            f"{settings.supabase_url}/rest/v1/{table}",
            params=params,
            json=json,
            headers={
                **auth_headers(token),
                # An insert replaces the existing row only if on_conflict is set as well.
                "Prefer": "return=representation"
                + (",resolution=merge-duplicates" if "on_conflict" in params else ""),
            },
            timeout=20,
        )
        if response.status_code == status.HTTP_401_UNAUTHORIZED:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Nicht angemeldet.")
        if response.status_code == status.HTTP_409_CONFLICT:
            raise HTTPException(status.HTTP_409_CONFLICT, "Diesen Eintrag gibt es schon.")
        response.raise_for_status()
    except httpx.HTTPError as error:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY, "Die Datenbank ist nicht erreichbar."
        ) from error
    rows: list[dict[str, Any]] = response.json()
    return rows


def between(column: str, start: datetime, end: datetime) -> str:
    """The value of the filter "and" for everything from start until right before end."""
    first, last = start.astimezone(UTC).isoformat(), end.astimezone(UTC).isoformat()
    return f"({column}.gte.{first},{column}.lt.{last})"


def get_profile(token: str, columns: str) -> dict[str, Any]:
    profiles = query_supabase(token, "GET", "profiles", {"select": columns})
    if not profiles:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Dieser Zugang ist noch keiner Firma zugeordnet."
        )
    return profiles[0]
