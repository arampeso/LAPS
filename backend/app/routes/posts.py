"""The posts of an agent, written by the agent or by a person."""

from datetime import UTC, datetime
from typing import Annotated, Any, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException, UploadFile, status
from pydantic import AwareDatetime, BaseModel

from app.ai.agent import AgentError, write_post
from app.ai.model import create_model
from app.config import settings
from app.routes.agents import find_agent
from app.routes.auth import Token
from app.routes.fields import text
from app.social.posts import (
    IMAGE_LINK_SECONDS,
    MAX_TEXT_LENGTH,
    Connection,
    create_draft,
    publish_due_posts,
    publish_post,
    read_connections,
    read_image_paths,
)
from app.storage import delete_files, save_file, sign_files
from app.supabase import between, query_supabase

# For whole requests, this is almost the limit of Vercel.
MAX_IMAGE_SIZE = 4 * 1024 * 1024
MAX_LISTED_POSTS = 50

router = APIRouter()


class PostResponse(BaseModel):
    id: UUID
    agent_id: UUID
    account_name: str
    title: str
    text: str
    status: Literal["draft", "approved", "publishing", "published"]
    scheduled_at: datetime | None
    error: str | None
    link: str | None
    created_at: datetime
    image_url: str | None


POST_COLUMNS = (
    "id,agent_id,title,text,status,scheduled_at,error,link,created_at,image_path,"
    "connections(account_name)"
)


class PostUpdate(BaseModel):
    text: Annotated[str, text(MAX_TEXT_LENGTH, min_length=1)]
    scheduled_at: AwareDatetime | None = None


class Approval(PostUpdate):
    scheduled_at: AwareDatetime


class NewPost(BaseModel):
    connection_id: UUID
    text: Annotated[str, text(MAX_TEXT_LENGTH, min_length=1)]


class PlannedPost(BaseModel):
    connection_id: UUID
    title: Annotated[str, text(200, min_length=1)]
    notes: Annotated[str, text(4000)] = ""
    scheduled_at: AwareDatetime


def check_future(moment: datetime) -> None:
    if moment <= datetime.now(UTC):
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "Wähle einen Zeitpunkt in der Zukunft."
        )


def find_account(token: str, connection_id: UUID) -> Connection:
    for account in read_connections(token):
        if account.id == connection_id:
            return account
    raise HTTPException(status.HTTP_404_NOT_FOUND, "Diese Verbindung gibt es nicht mehr.")


def with_images(token: str, rows: list[dict[str, Any]]) -> list[PostResponse]:
    paths = [row["image_path"] for row in rows if row["image_path"]]
    links = sign_files(token, "post-images", paths, IMAGE_LINK_SECONDS)
    return [
        PostResponse(
            **row,
            account_name=row["connections"]["account_name"],
            image_url=links.get(row["image_path"]),
        )
        for row in rows
    ]


def update_draft(token: str, post_id: UUID, values: dict[str, Any]) -> PostResponse:
    rows = query_supabase(
        token,
        "PATCH",
        "posts",
        {"id": f"eq.{post_id}", "status": "eq.draft", "select": POST_COLUMNS},
        values,
    )
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Diesen Entwurf gibt es nicht mehr.")
    return with_images(token, rows)[0]


@router.get("/api/agents/{agent_id}/posts")
def read_posts(agent_id: UUID, token: Token) -> list[PostResponse]:
    rows = query_supabase(
        token,
        "GET",
        "posts",
        {
            "select": POST_COLUMNS,
            "agent_id": f"eq.{agent_id}",
            "order": "created_at.desc",
            "limit": str(MAX_LISTED_POSTS),
        },
    )
    return with_images(token, rows)


@router.get("/api/posts")
def read_planned(start: AwareDatetime, end: AwareDatetime, token: Token) -> list[PostResponse]:
    rows = query_supabase(
        token,
        "GET",
        "posts",
        {
            "select": POST_COLUMNS,
            "and": between("scheduled_at", start, end),
            "order": "scheduled_at",
        },
    )
    return with_images(token, rows)


@router.post("/api/agents/{agent_id}/posts", status_code=status.HTTP_204_NO_CONTENT)
def plan_post(agent_id: UUID, post: PlannedPost, token: Token) -> None:
    """The agent writes a draft. It only goes online once a person has approved it."""
    check_future(post.scheduled_at)
    agent = find_agent(token, agent_id)
    if not agent.writes_posts:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            f"{agent.name} darf keine Beiträge schreiben. Das lässt sich unter „Anpassen“ ändern.",
        )
    account = find_account(token, post.connection_id)
    model = create_model()
    try:
        written = write_post(model, token, agent, post.title, post.notes)
    except AgentError as error:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, str(error)) from error
    create_draft(token, agent_id, account, written, post.title, post.scheduled_at)


@router.post("/api/agents/{agent_id}/drafts", status_code=status.HTTP_201_CREATED)
def create_post(agent_id: UUID, post: NewPost, token: Token) -> UUID:
    """A person writes the draft, so neither a model nor the right to write posts is needed."""
    agent = find_agent(token, agent_id)
    return create_draft(token, agent.id, find_account(token, post.connection_id), post.text)


@router.post("/api/posts/publish-due", status_code=status.HTTP_204_NO_CONTENT)
def publish_due() -> None:
    """Called by the database every minute. Safe without a login: it takes no input, tells nothing
    and only publishes what is approved and due, each post once."""
    publish_due_posts()


@router.put("/api/posts/{post_id}")
def update_post(post_id: UUID, update: PostUpdate, token: Token) -> PostResponse:
    return update_draft(token, post_id, update.model_dump(mode="json", exclude_none=True))


@router.put("/api/posts/{post_id}/image")
def update_image(post_id: UUID, file: UploadFile, token: Token) -> PostResponse:
    data = file.file.read(MAX_IMAGE_SIZE + 1)
    # Instagram only accepts JPEG. The website converts other images before it sends them.
    if len(data) > MAX_IMAGE_SIZE or not data.startswith(b"\xff\xd8\xff"):
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "Möglich sind JPEG-Bilder bis 4 MB."
        )
    rows = query_supabase(
        token, "GET", "posts", {"select": "company_id,image_path", "id": f"eq.{post_id}"}
    )
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Diesen Entwurf gibt es nicht mehr.")
    path = f"{rows[0]['company_id']}/{uuid4()}.jpg"
    save_file(token, "post-images", path, data, "image/jpeg")
    try:
        post = update_draft(token, post_id, {"image_path": path})
    except HTTPException:
        delete_files(token, "post-images", [path])
        raise
    if old := rows[0]["image_path"]:
        delete_files(token, "post-images", [old])
    return post


@router.post("/api/posts/{post_id}/approval")
def approve(post_id: UUID, approval: Approval, token: Token) -> PostResponse:
    """Takes the text as shown on the page, so exactly that goes online at that time."""
    if not settings.supabase_secret_key.get_secret_value():
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Das automatische Veröffentlichen ist auf dem Server noch nicht eingerichtet.",
        )
    check_future(approval.scheduled_at)
    if not read_image_paths(token, "id", post_id):
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "Instagram braucht ein Bild. Füge eines hinzu."
        )
    values = {**approval.model_dump(mode="json"), "status": "approved", "error": None}
    return update_draft(token, post_id, values)


@router.delete("/api/posts/{post_id}/approval", status_code=status.HTTP_204_NO_CONTENT)
def withdraw_approval(post_id: UUID, token: Token) -> None:
    rows = query_supabase(
        token,
        "PATCH",
        "posts",
        {"id": f"eq.{post_id}", "status": "eq.approved", "select": "id"},
        {"status": "draft"},
    )
    if not rows:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "Dieser Beitrag wird oder wurde schon veröffentlicht."
        )


@router.post("/api/posts/{post_id}/publish", status_code=status.HTTP_204_NO_CONTENT)
def publish(post_id: UUID, update: PostUpdate, token: Token) -> None:
    """Takes the text as shown on the page, so exactly that goes online."""
    publish_post(token, post_id, update.text)


@router.delete("/api/posts/{post_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_post(post_id: UUID, token: Token) -> None:
    images = read_image_paths(token, "id", post_id)
    query_supabase(token, "DELETE", "posts", {"id": f"eq.{post_id}", "select": "id"})
    delete_files(token, "post-images", images)
