"""The calendar of a company, with its own entries and those for its agents."""

from datetime import UTC
from typing import Annotated, Any, Self
from uuid import UUID

from fastapi import APIRouter, HTTPException, status
from pydantic import AwareDatetime, BaseModel, model_validator

from app.routes.agents import find_agent
from app.routes.auth import Token
from app.routes.fields import text
from app.routes.topics import find_topic
from app.supabase import get_profile, query_supabase

router = APIRouter()


class EventUpdate(BaseModel):
    title: Annotated[str, text(200, min_length=1)]
    notes: Annotated[str, text(4000)] = ""
    starts_at: AwareDatetime
    # Entries from before the end was added have none.
    ends_at: AwareDatetime | None = None
    # Then the entry goes from midnight to midnight after its last day.
    all_day: bool = False
    agent_id: UUID | None = None
    topic_id: UUID | None = None

    @model_validator(mode="after")
    def check_end(self) -> Self:
        if self.ends_at and self.ends_at <= self.starts_at:
            raise ValueError("The end must be after the start.")
        if self.all_day and not self.ends_at:
            raise ValueError("An entry for the whole day needs an end.")
        return self


class Event(EventUpdate):
    id: UUID


EVENT_COLUMNS = ",".join(Event.model_fields)


def check_values(token: str, event: EventUpdate) -> dict[str, Any]:
    if event.agent_id:
        find_agent(token, event.agent_id)
    if event.topic_id:
        find_topic(token, event.topic_id)
    return event.model_dump(mode="json")


@router.get("/api/events")
def read_events(start: AwareDatetime, end: AwareDatetime, token: Token) -> list[Event]:
    first, last = start.astimezone(UTC).isoformat(), end.astimezone(UTC).isoformat()
    rows = query_supabase(
        token,
        "GET",
        "events",
        {
            "select": EVENT_COLUMNS,
            # Includes entries of several days that started before the period.
            "and": f"(starts_at.lt.{last},or(starts_at.gte.{first},ends_at.gt.{first}))",
            "order": "starts_at,title",
        },
    )
    return [Event.model_validate(row) for row in rows]


@router.post("/api/events", status_code=status.HTTP_201_CREATED)
def create_event(event: EventUpdate, token: Token) -> Event:
    values = check_values(token, event)
    values["company_id"] = get_profile(token, "company_id")["company_id"]
    rows = query_supabase(token, "POST", "events", {"select": EVENT_COLUMNS}, values)
    return Event.model_validate(rows[0])


@router.put("/api/events/{event_id}")
def update_event(event_id: UUID, event: EventUpdate, token: Token) -> Event:
    rows = query_supabase(
        token,
        "PATCH",
        "events",
        {"id": f"eq.{event_id}", "select": EVENT_COLUMNS},
        check_values(token, event),
    )
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Diesen Eintrag gibt es nicht mehr.")
    return Event.model_validate(rows[0])


@router.delete("/api/events/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_event(event_id: UUID, token: Token) -> None:
    query_supabase(token, "DELETE", "events", {"id": f"eq.{event_id}", "select": "id"})
