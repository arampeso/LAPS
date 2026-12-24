"""The login of a user and their profile."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel

from app.supabase import get_profile

router = APIRouter()
bearer = HTTPBearer(auto_error=False)


def get_token(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> str:
    if credentials is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Nicht angemeldet.")
    return credentials.credentials


Token = Annotated[str, Depends(get_token)]


class ProfileResponse(BaseModel):
    name: str
    company_name: str


@router.get("/api/me")
def me(token: Token) -> ProfileResponse:
    profile = get_profile(token, "name,companies(name)")
    return ProfileResponse(name=profile["name"], company_name=profile["companies"]["name"])
