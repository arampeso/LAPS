"""The posts an agent has written."""

from datetime import datetime
from typing import Annotated, Any, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException, UploadFile, status
from pydantic import BaseModel

from app.routes.auth import Token
from app.routes.fields import text
from app.social.posts import IMAGE_LINK_SECONDS, MAX_TEXT_LENGTH, publish_post, read_image_paths
from app.storage import delete_files, save_file, sign_files
from app.supabase import query_supabase

# For whole requests, this is almost the limit of Vercel.
MAX_IMAGE_SIZE = 4 * 1024 * 1024
MAX_LISTED_POSTS = 50

router = APIRouter()


class PostResponse(BaseModel):
    id: UUID
    connection_id: UUID
    text: str
    status: Literal["draft", "publishing", "published"]
    error: str | None
    link: str | None
    created_at: datetime
    image_url: str | None


POST_COLUMNS = "id,connection_id,text,status,error,link,created_at,image_path"


class PostUpdate(BaseModel):
    text: Annotated[str, text(MAX_TEXT_LENGTH, min_length=1)]


def with_images(token: str, rows: list[dict[str, Any]]) -> list[PostResponse]:
    paths = [row["image_path"] for row in rows if row["image_path"]]
    links = sign_files(token, "post-images", paths, IMAGE_LINK_SECONDS)
    return [PostResponse(**{**row, "image_url": links.get(row["image_path"])}) for row in rows]


def update_draft(token: str, post_id: UUID, values: dict[str, str]) -> PostResponse:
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


@router.put("/api/posts/{post_id}")
def update_post(post_id: UUID, update: PostUpdate, token: Token) -> PostResponse:
    return update_draft(token, post_id, {"text": update.text})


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


@router.post("/api/posts/{post_id}/publish", status_code=status.HTTP_204_NO_CONTENT)
def publish(post_id: UUID, update: PostUpdate, token: Token) -> None:
    """Takes the text as shown on the page, so exactly that goes online."""
    publish_post(token, post_id, update.text)


@router.delete("/api/posts/{post_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_post(post_id: UUID, token: Token) -> None:
    images = read_image_paths(token, "id", post_id)
    query_supabase(token, "DELETE", "posts", {"id": f"eq.{post_id}", "select": "id"})
    delete_files(token, "post-images", images)
