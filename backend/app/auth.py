import hashlib
import secrets
from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response, status
from pwdlib import PasswordHash
from pydantic import BaseModel, Field
from sqlalchemy import delete, select

from app.config import settings
from app.db import Db
from app.models import LoginSession, User

COOKIE_NAME = "laps_session"

password_hash = PasswordHash.recommended()
# Verified for unknown emails, so response time does not reveal which accounts exist.
DUMMY_HASH = password_hash.hash(secrets.token_urlsafe())

router = APIRouter(prefix="/api/auth", tags=["auth"])


class LoginRequest(BaseModel):
    email: str = Field(max_length=320)
    password: str = Field(max_length=200)


class CurrentUserResponse(BaseModel):
    name: str
    email: str
    company_name: str


def normalize_email(email: str) -> str:
    return email.strip().lower()


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def to_response(user: User) -> CurrentUserResponse:
    return CurrentUserResponse(name=user.name, email=user.email, company_name=user.company.name)


def get_current_user(
    db: Db, token: Annotated[str | None, Cookie(alias=COOKIE_NAME)] = None
) -> User:
    session = db.get(LoginSession, hash_token(token)) if token else None
    if session is None or session.expires_at <= datetime.now(UTC):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Nicht angemeldet.")
    return session.user


CurrentUser = Annotated[User, Depends(get_current_user)]


@router.post("/login")
def login(credentials: LoginRequest, response: Response, db: Db) -> CurrentUserResponse:
    user = db.scalar(select(User).where(User.email == normalize_email(credentials.email)))
    valid = password_hash.verify(credentials.password, user.password_hash if user else DUMMY_HASH)
    if user is None or not valid:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED, "E-Mail-Adresse oder Passwort ist falsch."
        )

    now = datetime.now(UTC)
    lifetime = timedelta(days=settings.session_days)
    token = secrets.token_urlsafe(32)
    db.execute(delete(LoginSession).where(LoginSession.expires_at <= now))
    db.add(LoginSession(token_hash=hash_token(token), user_id=user.id, expires_at=now + lifetime))
    db.commit()

    response.set_cookie(
        COOKIE_NAME,
        token,
        max_age=int(lifetime.total_seconds()),
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
    )
    return to_response(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    response: Response, db: Db, token: Annotated[str | None, Cookie(alias=COOKIE_NAME)] = None
) -> None:
    if token:
        db.execute(delete(LoginSession).where(LoginSession.token_hash == hash_token(token)))
        db.commit()
    response.delete_cookie(
        COOKIE_NAME, httponly=True, secure=settings.cookie_secure, samesite="lax"
    )


@router.get("/me")
def me(user: CurrentUser) -> CurrentUserResponse:
    return to_response(user)
