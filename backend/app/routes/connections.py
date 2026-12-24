"""The accounts an agent may post to."""

import json
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field, SecretStr

from app.encryption import DecryptionError, decrypt, encrypt
from app.routes.agents import find_agent
from app.routes.auth import Token
from app.social import meta
from app.social.posts import CONNECTION_COLUMNS, Connection, read_connections, read_image_paths
from app.storage import delete_images
from app.supabase import get_profile, query_supabase

# A login at Meta has to be finished within this time.
LOGIN_SECONDS = 1800

router = APIRouter()


class LoginRequest(BaseModel):
    # Meta only redirects to addresses that are registered for the app.
    redirect_uri: Annotated[str, Field(pattern=r"^https?://[^/?#\s]+/connections/meta$")]


class LoginResponse(BaseModel):
    url: str
    state: str


class LoginResult(BaseModel):
    code: Annotated[str, Field(min_length=1, max_length=2000)]
    state: Annotated[str, Field(min_length=1, max_length=4000)]


class ConnectedAgent(BaseModel):
    agent_id: UUID


class ConnectionUpdate(BaseModel):
    auto_publish: bool


@router.get("/api/agents/{agent_id}/connections")
def list_connections(agent_id: UUID, token: Token) -> list[Connection]:
    return read_connections(token, agent_id)


@router.post("/api/agents/{agent_id}/connections/meta")
def start_login(agent_id: UUID, request: LoginRequest, token: Token) -> LoginResponse:
    find_agent(token, agent_id)
    if not meta.is_configured():
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Facebook und Instagram sind auf dem Server noch nicht eingerichtet.",
        )
    # Encrypted, so nobody can change which agent the login is for.
    content = json.dumps({"agent_id": str(agent_id), "redirect_uri": request.redirect_uri})
    state = encrypt(SecretStr(content))
    return LoginResponse(url=meta.login_url(request.redirect_uri, state), state=state)


@router.post("/api/connections/meta")
def finish_login(result: LoginResult, token: Token) -> ConnectedAgent:
    try:
        content = decrypt(result.state, max_age=LOGIN_SECONDS).get_secret_value()
        login = json.loads(content)
        agent_id, redirect_uri = UUID(login["agent_id"]), str(login["redirect_uri"])
    except (DecryptionError, ValueError, KeyError, TypeError):
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "Die Anmeldung bei Meta ist abgelaufen. Bitte starte sie neu.",
        ) from None
    find_agent(token, agent_id)
    company_id = get_profile(token, "company_id")["company_id"]
    try:
        accounts = meta.read_accounts(result.code, redirect_uri)
    except meta.MetaError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(error)) from None
    if not accounts:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "Meta hat keine Facebook-Seite freigegeben. Wähle bei der Anmeldung mindestens eine.",
        )
    # Accounts that are already connected only get the new token and keep their settings.
    query_supabase(
        token,
        "POST",
        "connections",
        {"on_conflict": "agent_id,platform,account_id", "select": "id"},
        [
            {
                "company_id": company_id,
                "agent_id": str(agent_id),
                "platform": account.platform,
                "account_id": account.account_id,
                "account_name": account.account_name,
                "encrypted_token": encrypt(account.token),
            }
            for account in accounts
        ],
    )
    return ConnectedAgent(agent_id=agent_id)


@router.patch("/api/connections/{connection_id}")
def update_connection(connection_id: UUID, update: ConnectionUpdate, token: Token) -> Connection:
    params = {"id": f"eq.{connection_id}", "select": CONNECTION_COLUMNS}
    if update.auto_publish:
        params["platform"] = "eq.facebook"
    rows = query_supabase(token, "PATCH", "connections", params, update.model_dump())
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Für diese Verbindung nicht möglich.")
    return Connection.model_validate(rows[0])


@router.delete("/api/connections/{connection_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_connection(connection_id: UUID, token: Token) -> None:
    images = read_image_paths(token, "connection_id", connection_id)
    query_supabase(token, "DELETE", "connections", {"id": f"eq.{connection_id}", "select": "id"})
    delete_images(token, images)
