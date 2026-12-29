import json
from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, SecretStr

from app.config import settings
from app.encryption import DecryptionError, decrypt, encrypt
from app.routes.auth import Token
from app.social import platforms
from app.supabase import get_profile, query_supabase

router = APIRouter(prefix="/api/platforms")
TABLE = "platform_accounts"
COLUMNS = "id,platform,account_name,expires_at"


class Linked(BaseModel):
    id: UUID
    platform: str
    account_name: str
    expires_at: datetime | None


class Overview(BaseModel):
    available: list[str]
    accounts: list[Linked]


class Callback(BaseModel):
    state: str = Field(min_length=1, max_length=4000)
    code: SecretStr


class Telegram(BaseModel):
    bot: SecretStr
    channel: str = Field(pattern=r"^(@[a-zA-Z0-9_]+|-[0-9]+)$")


def available() -> list[str]:
    if (
        not settings.platform_accounts_enabled
        or not settings.settings_encryption_key.get_secret_value()
    ):
        return []
    names = ["telegram"]
    if settings.platform_origin.startswith(("https://", "http://localhost:")):
        names.extend(
            name
            for name, provider in platforms.providers().items()
            if provider.client_id and provider.secret.get_secret_value()
        )
    return names


def check(platform: str) -> None:
    if platform not in available():
        raise HTTPException(503, "Diese Plattform ist noch nicht eingerichtet.")


@router.get("")
def overview(token: Token) -> Overview:
    rows = (
        query_supabase(token, "GET", TABLE, {"select": COLUMNS, "order": "account_name"})
        if settings.platform_accounts_enabled
        else []
    )
    return Overview(available=available(), accounts=[Linked.model_validate(row) for row in rows])


def save(token: str, company: str, platform: str, accounts: list[platforms.Account]) -> None:
    if not accounts:
        raise HTTPException(422, "Kein passendes Konto freigegeben.")
    rows = []
    for account in accounts:
        credentials = json.dumps(
            {
                "company": company,
                "platform": platform,
                "id": account.id,
                "access": account.access.get_secret_value(),
                "refresh": account.refresh.get_secret_value() if account.refresh else None,
            }
        )
        rows.append(
            {
                "company_id": company,
                "platform": platform,
                "account_id": account.id,
                "account_name": account.name,
                "encrypted_credentials": encrypt(SecretStr(credentials)),
                "expires_at": account.expires.isoformat() if account.expires else None,
            }
        )
    query_supabase(
        token,
        "POST",
        TABLE,
        {"on_conflict": "company_id,platform,account_id", "select": "id"},
        rows,
    )


@router.post("/telegram", status_code=204)
def connect_telegram(request: Telegram, token: Token) -> None:
    check("telegram")
    company = get_profile(token, "company_id")["company_id"]
    save(token, company, "telegram", [platforms.telegram(request.bot, request.channel)])


def context(token: str, platform: str) -> dict[str, str]:
    if platform == "telegram":
        raise HTTPException(404, "Für Telegram ist ein Bot erforderlich.")
    check(platform)
    profile = get_profile(token, "id,company_id")
    return {
        "user": profile["id"],
        "company": profile["company_id"],
        "platform": platform,
        "callback": platforms.callback(platform),
    }


@router.post("/{platform}/login")
def start(platform: str, token: Token) -> dict[str, str]:
    state = encrypt(SecretStr(json.dumps(context(token, platform))))
    return {"url": platforms.login_url(platform, state), "state": state}


@router.post("/{platform}/finish", status_code=204)
def finish(platform: str, request: Callback, token: Token) -> None:
    expected = context(token, platform)
    try:
        state = json.loads(decrypt(request.state, max_age=900).get_secret_value())
        if state != expected:
            raise ValueError
    except (ValueError, DecryptionError):
        raise HTTPException(
            422, "Anmeldung ungültig oder abgelaufen. Bitte erneut starten."
        ) from None
    try:
        accounts = platforms.exchange(platform, request.code.get_secret_value())
    except (TypeError, AttributeError):
        raise HTTPException(422, "Der Anbieter hat ungültige Kontodaten gesendet.") from None
    save(token, expected["company"], platform, accounts)


@router.delete("/{account_id}", status_code=204)
def disconnect(account_id: UUID, token: Token) -> None:
    if not settings.platform_accounts_enabled:
        raise HTTPException(503, "Plattformen sind noch nicht eingerichtet.")
    rows = query_supabase(token, "DELETE", TABLE, {"id": f"eq.{account_id}", "select": "id"})
    if not rows:
        raise HTTPException(404, "Diese Verbindung gibt es nicht mehr.")
