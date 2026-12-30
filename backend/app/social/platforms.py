"""@file platforms.py
@brief Konten verbinden und prüfen, ohne Beiträge zu veröffentlichen.
"""

import re
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any
from urllib.parse import urlencode

import httpx
from fastapi import HTTPException
from pydantic import SecretStr

from app.config import settings


@dataclass(frozen=True)
class Provider:
    client_id: str
    secret: SecretStr
    authorize: str
    exchange: str
    scope: str


@dataclass(frozen=True)
class Account:
    id: str
    name: str
    access: SecretStr
    refresh: SecretStr | None = None
    expires: datetime | None = None


def providers() -> dict[str, Provider]:
    google = (
        settings.google_client_id,
        settings.google_client_secret,
        "https://accounts.google.com/o/oauth2/v2/auth",
        "https://oauth2.googleapis.com/token",
    )
    return {
        "google": Provider(*google, "https://www.googleapis.com/auth/business.manage"),
        "youtube": Provider(*google, "https://www.googleapis.com/auth/youtube.readonly"),
        "facebook": Provider(
            settings.facebook_client_id,
            settings.facebook_client_secret,
            "https://www.facebook.com/v27.0/dialog/oauth",
            "https://graph.facebook.com/v27.0/oauth/access_token",
            "pages_show_list",
        ),
        "linkedin": Provider(
            settings.linkedin_client_id,
            settings.linkedin_client_secret,
            "https://www.linkedin.com/oauth/v2/authorization",
            "https://www.linkedin.com/oauth/v2/accessToken",
            "openid profile",
        ),
        "threads": Provider(
            settings.threads_client_id,
            settings.threads_client_secret,
            "https://threads.net/oauth/authorize",
            "https://graph.threads.net/oauth/access_token",
            "threads_basic",
        ),
        "tiktok": Provider(
            settings.tiktok_client_id,
            settings.tiktok_client_secret,
            "https://www.tiktok.com/v2/auth/authorize/",
            "https://open.tiktokapis.com/v2/oauth/token/",
            "user.info.basic",
        ),
    }


def callback(platform: str) -> str:
    return settings.platform_origin.rstrip("/") + "/einstellungen/plattformen/" + platform


def login_url(platform: str, state: str) -> str:
    provider = providers()[platform]
    params = {
        "client_key" if platform == "tiktok" else "client_id": provider.client_id,
        "redirect_uri": callback(platform),
        "response_type": "code",
        "scope": provider.scope,
        "state": state,
    }
    if platform in ("google", "youtube"):
        params.update(access_type="offline", prompt="consent")
    return provider.authorize + "?" + urlencode(params)


def _request(method: str, url: str, **kwargs: Any) -> dict[str, Any]:
    # Never include provider responses or request URLs in user-facing errors.
    try:
        response = httpx.request(method, url, timeout=15, **kwargs)
        response.raise_for_status()
        result = response.json()
        if isinstance(result, dict) and result.get("error", {}).get("code") in (None, "ok"):
            return result
    except (httpx.HTTPError, ValueError, AttributeError):
        pass
    raise HTTPException(
        422, "Anbieter nicht erreichbar oder Zugriff abgelehnt. Bitte erneut versuchen."
    )


def _field(data: dict[str, Any], key: str) -> str:
    value = data.get(key)
    if not isinstance(value, (str, int)) or not str(value).strip():
        raise HTTPException(422, "Der Anbieter hat unvollständige Kontodaten gesendet.")
    return str(value)


def exchange(platform: str, code: str) -> list[Account]:
    """@brief Tauscht den Anmeldecode gegen Kontozugänge.
    @param platform Anbieter
    @param code Anmeldecode
    @return Freigegebene Konten
    @throws HTTPException Bei abgelehnter Anmeldung
    """
    provider = providers()[platform]
    credentials = _request(
        "POST",
        provider.exchange,
        data={
            "client_key" if platform == "tiktok" else "client_id": provider.client_id,
            "client_secret": provider.secret.get_secret_value(),
            "code": code,
            "redirect_uri": callback(platform),
            "grant_type": "authorization_code",
        },
    )
    access = SecretStr(_field(credentials, "access_token"))
    refresh = (
        SecretStr(_field(credentials, "refresh_token"))
        if credentials.get("refresh_token")
        else None
    )
    seconds = credentials.get("expires_in")
    try:
        expires = (
            datetime.now(UTC) + timedelta(seconds=int(seconds)) if seconds is not None else None
        )
    except (TypeError, ValueError, OverflowError):
        raise HTTPException(422, "Ungültige Gültigkeitsdauer vom Anbieter.") from None

    return konten_lesen(platform, access, refresh, expires)


def konten_lesen(
    platform: str,
    access: SecretStr,
    refresh: SecretStr | None = None,
    expires: datetime | None = None,
    seitenzugang: bool = False,
) -> list[Account]:
    """@brief Liest Konten bei Anmeldung und Verbindungstest.
    @param platform Anbieter
    @param access Zugangsschlüssel
    @param refresh Optionaler Schlüssel zur Erneuerung
    @param expires Ablaufzeit
    @param seitenzugang Bei Facebook liegt nach der Anmeldung ein Seitenschlüssel vor.
    @return Vom Anbieter bestätigte Konten
    @throws HTTPException Bei fehlendem Zugriff
    """

    def get(url: str) -> dict[str, Any]:
        return _request(
            "GET", url, headers={"Authorization": "Bearer " + access.get_secret_value()}
        )

    def account(row: dict[str, Any], key: str, name: str) -> Account:
        return Account(_field(row, key), _field(row, name), access, refresh, expires)

    if platform == "linkedin":
        return [account(get("https://api.linkedin.com/v2/userinfo"), "sub", "name")]
    if platform == "threads":
        return [
            account(get("https://graph.threads.net/v1.0/me?fields=id,username"), "id", "username")
        ]
    if platform == "tiktok":
        data = get("https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name")
        return [account(data.get("data", {}).get("user", {}), "open_id", "display_name")]
    if platform == "google":
        data = get("https://mybusinessaccountmanagement.googleapis.com/v1/accounts")
        return [account(row, "name", "accountName") for row in data.get("accounts", [])]
    if platform == "youtube":
        data = get("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true")
        return [
            Account(
                _field(row, "id"), _field(row.get("snippet", {}), "title"), access, refresh, expires
            )
            for row in data.get("items", [])
        ]
    if platform != "facebook":
        raise HTTPException(400, "Unbekannte Plattform.")
    if seitenzugang:
        return [account(get("https://graph.facebook.com/v27.0/me?fields=id,name"), "id", "name")]
    pages = get(
        "https://graph.facebook.com/v27.0/me/accounts?fields=id,name,access_token&limit=100"
    )
    return [
        Account(_field(row, "id"), _field(row, "name"), SecretStr(_field(row, "access_token")))
        for row in pages.get("data", [])
    ]


def telegram(bot: SecretStr, channel: str) -> Account:
    if not re.fullmatch(r"[0-9]+:[a-zA-Z0-9_-]+", bot.get_secret_value()):
        raise HTTPException(422, "Bitte prüfe den Bot-Token.")
    base = "https://api.telegram.org/bot" + bot.get_secret_value() + "/"
    me = _request("POST", base + "getMe").get("result", {})
    chat = _request("POST", base + "getChat", json={"chat_id": channel}).get("result", {})
    member = _request(
        "POST", base + "getChatMember", json={"chat_id": chat.get("id"), "user_id": me.get("id")}
    ).get("result", {})
    if chat.get("type") != "channel" or not member.get("can_post_messages"):
        raise HTTPException(422, "Der Bot muss in diesem Kanal Beiträge veröffentlichen dürfen.")
    return Account(_field(chat, "id"), _field(chat, "title"), bot)
