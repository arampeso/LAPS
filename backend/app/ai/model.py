"""The language model behind all agents. Its key belongs to the operator of LAPS."""

from fastapi import HTTPException, status
from langchain_core.language_models import BaseChatModel
from langchain_openai import ChatOpenAI

from app.config import settings

# Limits the costs per answer. Some models also count their thinking.
MAX_ANSWER_TOKENS = 4000
TIMEOUT = 60


def create_model() -> BaseChatModel:
    if not settings.llm_api_key.get_secret_value():
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Die KI ist auf dem Server noch nicht eingerichtet: LLM_API_KEY fehlt.",
        )
    return ChatOpenAI(
        model=settings.llm_model,
        api_key=settings.llm_api_key,
        base_url=settings.llm_base_url,
        # The client would send max_completion_tokens, which other providers do not know.
        extra_body={"max_tokens": MAX_ANSWER_TOKENS},
        timeout=TIMEOUT,
        max_retries=1,
        use_responses_api=False,
    )
