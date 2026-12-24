import json
from collections.abc import Iterator
from typing import Literal

import httpx
from pydantic import BaseModel, Field

from app.config import settings

# Fixed on the server, so users can change neither the instructions nor the costs per answer.
SYSTEM_PROMPT = (
    "Du bist ein hilfreicher KI-Mitarbeiter in einem Unternehmen. Antworte auf Deutsch, "
    "kurz und verständlich, ohne Markdown. Wenn du etwas nicht weißt, sage das offen."
)
MAX_ANSWER_TOKENS = 1000


class LLMError(Exception):
    pass


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=8000)


def is_configured() -> bool:
    return bool(settings.llm_base_url and settings.llm_model)


def stream_answer(messages: list[ChatMessage]) -> Iterator[str]:
    """Calls any provider with an OpenAI-compatible API and yields the answer in pieces."""
    headers = {}
    if key := settings.llm_api_key.get_secret_value():
        headers["Authorization"] = f"Bearer {key}"
    body = {
        "model": settings.llm_model,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            *(message.model_dump() for message in messages),
        ],
        "max_tokens": MAX_ANSWER_TOKENS,
        "stream": True,
    }
    url = f"{settings.llm_base_url.rstrip('/')}/chat/completions"
    try:
        with (
            httpx.Client(timeout=60) as client,
            client.stream("POST", url, headers=headers, json=body) as response,
        ):
            response.raise_for_status()
            for line in response.iter_lines():
                data = line.removeprefix("data:").strip()
                if not line.startswith("data:") or data == "[DONE]":
                    continue
                choices = json.loads(data).get("choices")
                if choices and (text := choices[0]["delta"].get("content")):
                    yield text
    except (httpx.HTTPError, ValueError, KeyError) as error:
        # Only the kind of error is passed on, never the provider's response.
        raise LLMError(type(error).__name__) from None
