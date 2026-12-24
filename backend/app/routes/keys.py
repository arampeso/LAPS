"""The API keys of a company, one per provider."""

import re
from typing import Annotated

from fastapi import APIRouter, status
from pydantic import AfterValidator, BaseModel, SecretStr

from app.ai.providers import Provider, list_models, read_key
from app.encryption import encrypt
from app.routes.auth import Token
from app.supabase import get_profile, query_supabase

router = APIRouter()


def check_key(api_key: SecretStr) -> SecretStr:
    # Keys are sent in a header, which allows neither spaces nor special characters.
    if not re.fullmatch(r"[!-~]{1,500}", api_key.get_secret_value()):
        raise ValueError("Der API-Key enthält ungültige Zeichen.")
    return api_key


ApiKey = Annotated[SecretStr, AfterValidator(check_key)]


class KeyUpdate(BaseModel):
    api_key: ApiKey


@router.get("/api/keys")
def read_keys(token: Token) -> list[Provider]:
    """Only says which providers have a key. The keys never leave the server again."""
    rows = query_supabase(token, "GET", "api_keys", {"select": "provider", "order": "provider"})
    return [row["provider"] for row in rows]


@router.put("/api/keys/{provider}", status_code=status.HTTP_204_NO_CONTENT)
def update_key(provider: Provider, update: KeyUpdate, token: Token) -> None:
    company_id = get_profile(token, "company_id")["company_id"]
    encrypted = encrypt(update.api_key)
    # Only saves keys that the provider accepts.
    list_models(provider, update.api_key)
    query_supabase(
        token,
        "POST",
        "api_keys",
        {"on_conflict": "company_id,provider", "select": "provider"},
        {"company_id": company_id, "provider": provider, "encrypted_api_key": encrypted},
    )


@router.delete("/api/keys/{provider}", status_code=status.HTTP_204_NO_CONTENT)
def delete_key(provider: Provider, token: Token) -> None:
    company_id = get_profile(token, "company_id")["company_id"]
    query_supabase(
        token,
        "DELETE",
        "api_keys",
        {"company_id": f"eq.{company_id}", "provider": f"eq.{provider}", "select": "provider"},
    )


@router.get("/api/keys/{provider}/models")
def read_models(provider: Provider, token: Token) -> list[str]:
    return list_models(provider, read_key(token, provider))
