from typing import Annotated

import httpx
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel

from app.config import settings

# The interactive API docs stay off, because the app is reachable from the internet.
app = FastAPI(title="LAPS", docs_url=None, redoc_url=None, openapi_url=None)

bearer = HTTPBearer(auto_error=False)


class ProfileResponse(BaseModel):
    name: str
    company_name: str


@app.get("/api/me")
def me(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> ProfileResponse:
    if credentials is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Nicht angemeldet.")

    # The user's own token is passed on, so Supabase verifies it and
    # row level security limits the result to this user and their company.
    try:
        response = httpx.get(
            f"{settings.supabase_url}/rest/v1/profiles",
            params={"select": "name,companies(name)"},
            headers={
                "apikey": settings.supabase_publishable_key,
                "Authorization": f"Bearer {credentials.credentials}",
            },
            timeout=10,
        )
        if response.status_code == status.HTTP_401_UNAUTHORIZED:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Nicht angemeldet.")
        response.raise_for_status()
    except httpx.HTTPError as error:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY, "Die Datenbank ist nicht erreichbar."
        ) from error

    profiles = response.json()
    if not profiles:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Dieser Zugang ist noch keiner Firma zugeordnet."
        )
    profile = profiles[0]
    return ProfileResponse(name=profile["name"], company_name=profile["companies"]["name"])
