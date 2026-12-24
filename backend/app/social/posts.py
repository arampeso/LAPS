"""Drafts and their publication. Used by the website and by the agents."""

from datetime import UTC, datetime
from uuid import UUID

from fastapi import HTTPException, status
from pydantic import BaseModel

from app.encryption import DecryptionError, decrypt
from app.social import instagram
from app.storage import sign_files
from app.supabase import query_supabase

# The limit of Instagram.
MAX_TEXT_LENGTH = 2200
# Long enough for Instagram to fetch an image.
IMAGE_LINK_SECONDS = 3600


class Connection(BaseModel):
    id: UUID
    account_name: str


CONNECTION_COLUMNS = ",".join(Connection.model_fields)


def read_connections(token: str, agent_id: UUID) -> list[Connection]:
    rows = query_supabase(
        token,
        "GET",
        "connections",
        {
            "select": CONNECTION_COLUMNS,
            "agent_id": f"eq.{agent_id}",
            "order": "account_name",
        },
    )
    return [Connection.model_validate(row) for row in rows]


def check_text(text: str) -> None:
    if len(text) > MAX_TEXT_LENGTH:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            f"Auf Instagram sind höchstens {MAX_TEXT_LENGTH} Zeichen möglich.",
        )


def create_draft(token: str, agent_id: UUID, connection: Connection, text: str) -> UUID:
    check_text(text)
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


def publish_post(token: str, post_id: UUID, text: str) -> None:
    rows = query_supabase(
        token,
        "GET",
        "posts",
        {
            "select": "image_path,connections(account_id,encrypted_token)",
            "id": f"eq.{post_id}",
        },
    )
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Diesen Beitrag gibt es nicht.")
    post, connection = rows[0], rows[0]["connections"]
    check_text(text)
    if not (path := post["image_path"]):
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "Instagram braucht ein Bild. Füge eines hinzu."
        )
    try:
        account = instagram.Account(
            account_id=connection["account_id"],
            token=decrypt(connection["encrypted_token"]),
        )
    except DecryptionError:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            "Die Verbindung ist nicht mehr lesbar. Bitte verbinde das Konto neu.",
        ) from None
    image_url = sign_files(token, "post-images", [path], IMAGE_LINK_SECONDS).get(path)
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
        link = instagram.publish(account, text, image_url)
    except instagram.InstagramError as error:
        _update(token, post_id, {"status": "draft", "error": str(error)})
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(error)) from None
    except instagram.UnclearError:
        # Stays in "publishing", because trying again could publish it twice.
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY,
            "Unklar, ob der Beitrag online ist. Bitte sieh auf Instagram nach.",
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
