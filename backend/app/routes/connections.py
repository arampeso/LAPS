"""The Instagram accounts of a company."""

import json
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field, SecretStr

from app.config import settings
from app.encryption import DecryptionError, decrypt, encrypt
from app.routes.auth import Token
from app.social import instagram
from app.social.posts import Connection, read_connections, read_image_paths
from app.storage import delete_files
from app.supabase import get_profile, query_supabase

# A login at Instagram has to be finished within this time.
LOGIN_SECONDS = 1800

router = APIRouter()


class LoginRequest(BaseModel):
    # Meta only redirects to addresses that are registered for the app.
    redirect_uri: Annotated[
        str, Field(max_length=300, pattern=r"^https?://[^/?#\s]+/einstellungen/instagram$")
    ]


class LoginResponse(BaseModel):
    url: str


class LoginResult(BaseModel):
    code: Annotated[str, Field(min_length=1, max_length=2000)]
    state: Annotated[str, Field(min_length=1, max_length=2000)]


def get_app() -> instagram.App:
    app = instagram.App(
        id=settings.meta_app_id,
        secret=settings.meta_app_secret,
        config_id=settings.meta_config_id,
    )
    if not (app.id and app.secret.get_secret_value() and app.config_id):
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Die Anmeldung bei Instagram ist auf dem Server noch nicht eingerichtet.",
        )
    return app


@router.get("/api/connections")
def list_connections(token: Token) -> list[Connection]:
    return read_connections(token)


@router.post("/api/connections/instagram/login")
def start_login(request: LoginRequest, token: Token) -> LoginResponse:
    app = get_app()
    company_id = get_profile(token, "company_id")["company_id"]
    # Encrypted, so nobody can make a user of another company finish this login.
    content = json.dumps({"company_id": company_id, "redirect_uri": request.redirect_uri})
    state = encrypt(SecretStr(content))
    return LoginResponse(url=instagram.login_url(app, request.redirect_uri, state))


@router.post("/api/connections/instagram", status_code=status.HTTP_204_NO_CONTENT)
def finish_login(result: LoginResult, token: Token) -> None:
    app = get_app()
    company_id = get_profile(token, "company_id")["company_id"]
    try:
        started = json.loads(decrypt(result.state, max_age=LOGIN_SECONDS).get_secret_value())
        if started["company_id"] != company_id:
            raise ValueError
        redirect_uri = str(started["redirect_uri"])
    except (DecryptionError, ValueError, KeyError, TypeError):
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "Die Anmeldung bei Instagram ist abgelaufen. Bitte starte sie neu.",
        ) from None
    try:
        access_token = instagram.log_in(app, result.code, redirect_uri)
        accounts = instagram.read_accounts(access_token)
    except instagram.InstagramError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(error)) from None
    if not accounts:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "Es wurde kein Instagram-Konto ausgewählt. Es muss ein professionelles Konto sein.",
        )
    # An account that is already connected only gets the new token.
    encrypted = encrypt(access_token)
    query_supabase(
        token,
        "POST",
        "connections",
        {"on_conflict": "company_id,platform,account_id", "select": "id"},
        [
            {
                "company_id": company_id,
                "platform": "instagram",
                "account_id": account_id,
                "account_name": account_name,
                "encrypted_token": encrypted,
            }
            for account_id, account_name in accounts
        ],
    )


@router.delete("/api/connections/{connection_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_connection(connection_id: UUID, token: Token) -> None:
    images = read_image_paths(token, "connection_id", connection_id)
    query_supabase(token, "DELETE", "connections", {"id": f"eq.{connection_id}", "select": "id"})
    delete_files(token, "post-images", images)
