"""The conversation with an agent."""

from itertools import chain
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.ai.agent import AgentError, ChatMessage, stream_answer
from app.ai.providers import create_model
from app.routes.agents import find_agent
from app.routes.auth import Token, me

router = APIRouter()


class ChatRequest(BaseModel):
    agent_id: UUID
    messages: list[ChatMessage] = Field(min_length=1, max_length=11)


@router.post("/api/chat", dependencies=[Depends(me)])
def chat(request: ChatRequest, token: Token) -> StreamingResponse:
    if request.messages[-1].role != "user":
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Es fehlt eine Frage.")
    agent = find_agent(token, request.agent_id)
    model = create_model(token, agent.provider, agent.model)
    answer = stream_answer(model, token, agent, request.messages)
    # Wait for the first piece, so a failing provider still leads to a proper error status.
    try:
        first = next(answer, "")
    except AgentError as error:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, str(error)) from error
    return StreamingResponse(
        chain([first], answer),
        media_type="text/plain; charset=utf-8",
        headers={"Cache-Control": "no-store"},
    )
