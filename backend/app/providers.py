"""The AI providers and the encrypted API keys of a company."""

from typing import Literal

import httpx
from cryptography.fernet import Fernet, InvalidToken
from fastapi import HTTPException, status
from langchain_anthropic import ChatAnthropic
from langchain_core.language_models import BaseChatModel
from langchain_openai import ChatOpenAI
from pydantic import SecretStr

from app.config import settings
from app.supabase import query_supabase

Provider = Literal["openai", "anthropic", "google", "mistral"]

# Fixed addresses: with free ones, users could make the server call internal systems.
BASE_URLS: dict[Provider, str] = {
    "openai": "https://api.openai.com/v1",
    "anthropic": "https://api.anthropic.com",
    "google": "https://generativelanguage.googleapis.com/v1beta/openai",
    "mistral": "https://api.mistral.ai/v1",
}
NAMES: dict[Provider, str] = {
    "openai": "OpenAI",
    "anthropic": "Anthropic",
    "google": "Google",
    "mistral": "Mistral",
}
# Model lists do not say what a model is for. These names never belong to chat models.
OTHER_MODELS = (
    "audio babbage dall-e davinci embed image imagen moderation ocr realtime "
    "sora transcribe tts veo voxtral whisper"
).split()
# Limits the costs per answer. Some models also count their thinking.
MAX_ANSWER_TOKENS = 4000
TIMEOUT = 60


def _cipher() -> Fernet:
    try:
        return Fernet(settings.settings_encryption_key.get_secret_value())
    except ValueError:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Auf dem Server fehlt SETTINGS_ENCRYPTION_KEY, "
            "deshalb sind API-Keys noch nicht nutzbar.",
        ) from None


def encrypt(api_key: SecretStr) -> str:
    return _cipher().encrypt(api_key.get_secret_value().encode()).decode()


def decrypt(encrypted: str) -> SecretStr:
    try:
        return SecretStr(_cipher().decrypt(encrypted).decode())
    except InvalidToken:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Der gespeicherte API-Key ist nicht mehr lesbar. Bitte trage ihn neu ein.",
        ) from None


def read_key(token: str, provider: Provider) -> SecretStr:
    rows = query_supabase(
        token,
        "GET",
        "api_keys",
        {"select": "encrypted_api_key", "provider": f"eq.{provider}"},
    )
    if not rows:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            f"Für {NAMES[provider]} fehlt der API-Key. Trage ihn in den Einstellungen ein.",
        )
    return decrypt(rows[0]["encrypted_api_key"])


def list_models(provider: Provider, api_key: SecretStr) -> list[str]:
    """Asks the provider for its models. This also shows whether the key is valid."""
    key = api_key.get_secret_value()
    if provider == "anthropic":
        url = f"{BASE_URLS[provider]}/v1/models?limit=1000"
        headers = {"x-api-key": key, "anthropic-version": "2023-06-01"}
    else:
        url = f"{BASE_URLS[provider]}/models"
        headers = {"Authorization": f"Bearer {key}"}
    try:
        response = httpx.request("GET", url, headers=headers, timeout=20)
        # Google answers an invalid key with 400.
        if response.status_code in (400, 401, 403):
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_CONTENT, "Der Anbieter lehnt diesen API-Key ab."
            )
        response.raise_for_status()
        names = {str(model["id"]).removeprefix("models/") for model in response.json()["data"]}
    except (httpx.HTTPError, ValueError, KeyError, TypeError):
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY, "Der Anbieter ist gerade nicht erreichbar."
        ) from None
    return sorted(name for name in names if not any(word in name for word in OTHER_MODELS))


def create_model(token: str, provider: Provider | None, model: str | None) -> BaseChatModel:
    """The model chosen for an agent, otherwise the one from the environment variables."""
    if provider and model:
        api_key = read_key(token, provider)
        if provider == "anthropic":
            return ChatAnthropic(
                model_name=model,
                api_key=api_key,
                base_url=BASE_URLS[provider],
                max_tokens_to_sample=MAX_ANSWER_TOKENS,
                timeout=TIMEOUT,
                max_retries=1,
                stop=None,
            )
        if provider == "openai":
            return ChatOpenAI(
                model=model,
                api_key=api_key,
                base_url=BASE_URLS[provider],
                max_completion_tokens=MAX_ANSWER_TOKENS,
                timeout=TIMEOUT,
                max_retries=1,
                # Not every current model can use tools with the older chat completions.
                use_responses_api=True,
            )
        return _openai_compatible(BASE_URLS[provider], model, api_key)
    if settings.llm_base_url and settings.llm_model:
        return _openai_compatible(settings.llm_base_url, settings.llm_model, settings.llm_api_key)
    raise HTTPException(
        status.HTTP_503_SERVICE_UNAVAILABLE,
        "Für diesen KI-Mitarbeiter ist noch kein Modell gewählt. Wähle es unter „Anpassen“.",
    )


def _openai_compatible(base_url: str, model: str, api_key: SecretStr) -> BaseChatModel:
    return ChatOpenAI(
        model=model,
        # Ollama needs no key, but the client insists on one.
        api_key=api_key if api_key.get_secret_value() else SecretStr("none"),
        base_url=base_url,
        # The client would send max_completion_tokens, which other providers do not know.
        extra_body={"max_tokens": MAX_ANSWER_TOKENS},
        timeout=TIMEOUT,
        max_retries=1,
        use_responses_api=False,
    )
