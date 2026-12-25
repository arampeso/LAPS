"""The topics of a company, which give its own calendar entries their color."""

from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, StringConstraints

from app.routes.auth import Token
from app.routes.fields import text
from app.supabase import get_profile, query_supabase

router = APIRouter()


class TopicUpdate(BaseModel):
    name: Annotated[str, text(60, min_length=1)]
    color: Annotated[str, StringConstraints(pattern=r"^#[0-9a-f]{6}$")]


class Topic(TopicUpdate):
    id: UUID


TOPIC_COLUMNS = ",".join(Topic.model_fields)


def find_topic(token: str, topic_id: UUID) -> Topic:
    rows = query_supabase(token, "GET", "topics", {"select": TOPIC_COLUMNS, "id": f"eq.{topic_id}"})
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Dieses Thema gibt es nicht mehr.")
    return Topic.model_validate(rows[0])


def save_topic(token: str, method: str, params: dict[str, str], values: dict[str, Any]) -> Topic:
    try:
        rows = query_supabase(token, method, "topics", {**params, "select": TOPIC_COLUMNS}, values)
    except HTTPException as error:
        if error.status_code == status.HTTP_409_CONFLICT:
            error.detail = "Ein Thema mit diesem Namen gibt es schon."
        raise
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Dieses Thema gibt es nicht mehr.")
    return Topic.model_validate(rows[0])


@router.get("/api/topics")
def read_topics(token: Token) -> list[Topic]:
    rows = query_supabase(token, "GET", "topics", {"select": TOPIC_COLUMNS, "order": "name"})
    return [Topic.model_validate(row) for row in rows]


@router.post("/api/topics", status_code=status.HTTP_201_CREATED)
def create_topic(topic: TopicUpdate, token: Token) -> Topic:
    company_id = get_profile(token, "company_id")["company_id"]
    return save_topic(token, "POST", {}, {**topic.model_dump(), "company_id": company_id})


@router.put("/api/topics/{topic_id}")
def update_topic(topic_id: UUID, topic: TopicUpdate, token: Token) -> Topic:
    return save_topic(token, "PATCH", {"id": f"eq.{topic_id}"}, topic.model_dump())


@router.delete("/api/topics/{topic_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_topic(topic_id: UUID, token: Token) -> None:
    query_supabase(token, "DELETE", "topics", {"id": f"eq.{topic_id}", "select": "id"})
