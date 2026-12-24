"""The agents of a company."""

from typing import Annotated, Any, Self
from uuid import UUID

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, model_validator

from app.ai.agent import AGENT_COLUMNS, Agent
from app.ai.providers import Provider
from app.routes.auth import Token
from app.routes.fields import text
from app.social.posts import read_image_paths
from app.storage import delete_files
from app.supabase import get_profile, query_supabase

router = APIRouter()


class AgentUpdate(BaseModel):
    name: Annotated[str, text(60, min_length=1)]
    role: Annotated[str, text(100)] = ""
    instructions: Annotated[str, text(4000)] = ""
    provider: Provider | None = None
    model: Annotated[str, text(200, min_length=1)] | None = None

    @model_validator(mode="after")
    def check_model(self) -> Self:
        if (self.provider is None) != (self.model is None):
            raise ValueError("Anbieter und Modell gehören zusammen.")
        return self


def find_agent(token: str, agent_id: UUID) -> Agent:
    # Row level security hides agents of other companies, so they do not exist either.
    rows = query_supabase(token, "GET", "agents", {"select": AGENT_COLUMNS, "id": f"eq.{agent_id}"})
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Diesen KI-Mitarbeiter gibt es nicht.")
    return Agent.model_validate(rows[0])


def save_agent(
    token: str, method: str, params: dict[str, str], values: dict[str, Any]
) -> list[dict[str, Any]]:
    try:
        return query_supabase(token, method, "agents", {**params, "select": AGENT_COLUMNS}, values)
    except HTTPException as error:
        if error.status_code == status.HTTP_409_CONFLICT:
            error.detail = "Einen KI-Mitarbeiter mit diesem Namen gibt es schon."
        raise


@router.get("/api/agents")
def read_agents(token: Token) -> list[Agent]:
    rows = query_supabase(
        token, "GET", "agents", {"select": AGENT_COLUMNS, "order": "created_at,name"}
    )
    return [Agent.model_validate(row) for row in rows]


@router.post("/api/agents", status_code=status.HTTP_201_CREATED)
def create_agent(agent: AgentUpdate, token: Token) -> Agent:
    company_id = get_profile(token, "company_id")["company_id"]
    rows = save_agent(token, "POST", {}, {**agent.model_dump(), "company_id": company_id})
    return Agent.model_validate(rows[0])


@router.put("/api/agents/{agent_id}")
def update_agent(agent_id: UUID, agent: AgentUpdate, token: Token) -> Agent:
    rows = save_agent(token, "PATCH", {"id": f"eq.{agent_id}"}, agent.model_dump())
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Diesen KI-Mitarbeiter gibt es nicht.")
    return Agent.model_validate(rows[0])


@router.delete("/api/agents/{agent_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_agent(agent_id: UUID, token: Token) -> None:
    images = read_image_paths(token, "agent_id", agent_id)
    documents = query_supabase(
        token, "GET", "documents", {"select": "id,company_id", "agent_id": f"eq.{agent_id}"}
    )
    files = [f"{row['company_id']}/{row['id']}" for row in documents]
    query_supabase(token, "DELETE", "agents", {"id": f"eq.{agent_id}"})
    delete_files(token, "post-images", images)
    delete_files(token, "documents", files)
