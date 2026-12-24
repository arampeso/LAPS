"""Drafts and their publication. Used by the website and by the agents."""

from datetime import UTC, datetime
from typing import Literal
from uuid import UUID

from fastapi import HTTPException, status
from pydantic import BaseModel

from app.encryption import DecryptionError, decrypt
from app.social import meta
from app.storage import sign_images
from app.supabase import query_supabase

Platform = Literal["facebook", "instagram"]

PLATFORM_NAMES: dict[Platform, str] = {"facebook": "Facebook", "instagram": "Instagram"}
# The limit of Instagram and of the database.
MAX_TEXT_LENGTH: dict[Platform, int] = {"facebook": 5000, "instagram": 2200}
# Long enough for Meta to fetch an image.
IMAGE_LINK_SECONDS = 3600


class Connection(BaseModel):
    id: UUID
    platform: Platform
    account_name: str
    auto_publish: bool


CONNECTION_COLUMNS = ",".join(Connection.model_fields)


def read_connections(token: str, agent_id: UUID) -> list[Connection]:
    rows = query_supabase(
        token,
        "GET",
        "connections",
        {
            "select": CONNECTION_COLUMNS,
            "agent_id": f"eq.{agent_id}",
            "order": "account_name,platform",
        },
    )
    return [Connection.model_validate(row) for row in rows]


def check_text(platform: Platform, text: str) -> None:
    if len(text) > MAX_TEXT_LENGTH[platform]:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            f"Auf {PLATFORM_NAMES[platform]} sind höchstens {MAX_TEXT_LENGTH[platform]} "
            "Zeichen möglich.",
        )


def create_draft(token: str, agent_id: UUID, connection: Connection, text: str) -> UUID:
    check_text(connection.platform, text)
    owner = query_supabase(
        token, "GET", "connections", {"select": "company_id", "id": f"eq.{connection.id}"}
    )
    if not owner:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Diese Verbindung gibt es nicht mehr.")
    rows = query_supabase(
        token,
        "POST",
        "posts",
        {"select": "id"},
        {
            "company_id": owner[0]["company_id"],
            "agent_id": str(agent_id),
            "connection_id": str(connection.id),
            "text": text,
        },
    )
    return UUID(rows[0]["id"])


def publish_post(token: str, post_id: UUID, new_text: str | None = None) -> None:
    rows = query_supabase(
        token,
        "GET",
        "posts",
        {
            "select": "text,image_path,"
            "connections(platform,account_id,account_name,encrypted_token)",
            "id": f"eq.{post_id}",
        },
    )
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Diesen Beitrag gibt es nicht.")
    post, connection = rows[0], rows[0]["connections"]
    text = new_text or post["text"]
    check_text(connection["platform"], text)
    if connection["platform"] == "instagram" and not post["image_path"]:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "Instagram braucht ein Bild. Füge eines hinzu."
        )
    try:
        account = meta.Account(**{**connection, "token": decrypt(connection["encrypted_token"])})
    except DecryptionError:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "Die Verbindung ist nicht mehr lesbar. Bitte verbinde das Konto neu.",
        ) from None
    image_url = None
    if path := post["image_path"]:
        image_url = sign_images(token, [path], IMAGE_LINK_SECONDS).get(path)
        if not image_url:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Das Bild fehlt.")

    # Only one request can turn the draft into "publishing". A second click gets no row.
    claimed = query_supabase(
        token,
        "PATCH",
        "posts",
        {"id": f"eq.{post_id}", "status": "eq.draft", "select": "id"},
        {"status": "publishing", "text": text, "error": None},
    )
    if not claimed:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "Dieser Beitrag wird oder wurde schon veröffentlicht."
        )
    try:
        link = meta.publish(account, text, image_url)
    except meta.MetaError as error:
        _update(token, post_id, {"status": "draft", "error": str(error)})
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(error)) from None
    except meta.MetaUnclearError:
        # Stays in "publishing", because trying again could publish it twice.
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY,
            f"Unklar, ob der Beitrag online ist. Bitte sieh auf "
            f"{PLATFORM_NAMES[connection['platform']]} nach.",
        ) from None
    now = datetime.now(UTC).isoformat()
    _update(token, post_id, {"status": "published", "link": link, "published_at": now})


def _update(token: str, post_id: UUID, values: dict[str, str | None]) -> None:
    query_supabase(token, "PATCH", "posts", {"id": f"eq.{post_id}", "select": "id"}, values)


def read_image_paths(token: str, column: str, value: UUID) -> list[str]:
    """The images that are no longer needed once the given agent, connection or post is gone."""
    rows = query_supabase(
        token,
        "GET",
        "posts",
        {"select": "image_path", column: f"eq.{value}", "image_path": "not.is.null"},
    )
    return [row["image_path"] for row in rows]
