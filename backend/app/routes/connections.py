"""The Instagram accounts an agent writes posts for."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field, SecretStr

from app.encryption import encrypt
from app.routes.agents import find_agent
from app.routes.auth import Token
from app.social import instagram
from app.social.posts import Connection, read_connections, read_image_paths
from app.storage import delete_files
from app.supabase import get_profile, query_supabase

router = APIRouter()


class NewConnection(BaseModel):
    # Created by the user in the dashboard of Meta.
    access_token: Annotated[SecretStr, Field(min_length=1, max_length=1000)]


@router.get("/api/agents/{agent_id}/connections")
def list_connections(agent_id: UUID, token: Token) -> list[Connection]:
    return read_connections(token, agent_id)


@router.post("/api/agents/{agent_id}/connections", status_code=status.HTTP_204_NO_CONTENT)
def connect(agent_id: UUID, connection: NewConnection, token: Token) -> None:
    find_agent(token, agent_id)
    company_id = get_profile(token, "company_id")["company_id"]
    encrypted = encrypt(connection.access_token)
    try:
        accounts = instagram.read_accounts(connection.access_token)
    except instagram.InstagramError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(error)) from None
    if not accounts:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "Zu diesem Zugangsschlüssel gehört kein Instagram-Konto.",
        )
    # An account that is already connected only gets the new token.
    query_supabase(
        token,
        "POST",
        "connections",
        {"on_conflict": "agent_id,platform,account_id", "select": "id"},
        [
            {
                "company_id": company_id,
                "agent_id": str(agent_id),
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
