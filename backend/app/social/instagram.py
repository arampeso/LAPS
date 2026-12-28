"""Instagram through the Graph API of Meta. Works with tokens for "Unified login"."""

import logging
import time
from typing import Any
from urllib.parse import urlencode

import httpx
from pydantic import BaseModel, SecretStr

LOGIN_URL = "https://www.facebook.com/v27.0/dialog/oauth"
GRAPH_URL = "https://graph.facebook.com/v27.0"
# Parts of a request that must never show up in a message.
SECRETS = ("access_token", "client_secret", "code")
# How often and how long to wait until Instagram has processed an image.
STATUS_CHECKS = 15
STATUS_PAUSE = 2

# At a lower level, httpx would log addresses, and here those contain tokens.
logging.getLogger("httpx").setLevel(logging.WARNING)
logger = logging.getLogger(__name__)


class InstagramError(Exception):
    """Instagram refused. The message is shown to the user."""


class UnclearError(Exception):
    """There was no clear answer, so the post may be online or not."""


class App(BaseModel):
    """The app of the operator at Meta."""

    id: str
    secret: SecretStr
    config_id: str


class Account(BaseModel):
    account_id: str
    token: SecretStr


def _explain(body: dict[str, Any], values: dict[str, str]) -> InstagramError:
    error = body.get("error")
    details = error if isinstance(error, dict) else {}
    code = details.get("code")
    logger.warning("Instagram refused: %s %s", code, details.get("error_subcode"))
    if code == 190:
        return InstagramError(
            "Die Anmeldung bei Instagram gilt nicht mehr. Verbinde das Konto in den "
            "Einstellungen neu."
        )
    if code in (10, 200):
        return InstagramError(
            "LAPS darf auf diesem Konto nicht veröffentlichen. Verbinde es in den Einstellungen "
            "neu und erlaube dabei alles, was Meta anzeigt."
        )
    # error_user_msg is written for users, message for developers.
    reason = str(details.get("error_user_msg") or details.get("message") or "ohne Begründung")
    for name in SECRETS:
        if value := values.get(name):
            reason = reason.replace(value, "…")
    return InstagramError(f"Instagram hat abgelehnt: {reason[:500]}")


def _call(method: str, path: str, values: dict[str, str]) -> dict[str, Any]:
    kwargs: dict[str, Any] = {"params": values} if method == "GET" else {"data": values}
    try:
        response = httpx.request(method, f"{GRAPH_URL}/{path}", timeout=60, **kwargs)
        body = response.json()
    except (httpx.HTTPError, ValueError) as error:
        logger.warning("Instagram did not answer: %s", type(error).__name__)
        raise UnclearError from None
    if response.status_code >= 500:
        logger.warning("Instagram failed: %s", response.status_code)
        raise UnclearError
    if response.is_error or not isinstance(body, dict):
        raise _explain(body if isinstance(body, dict) else {}, values)
    return body


def login_url(app: App, redirect_uri: str, state: str) -> str:
    """The page of Meta where the user logs in. LAPS never sees the password."""
    values = {
        "client_id": app.id,
        "config_id": app.config_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        # Meta requires this for tokens that belong to a business instead of a person.
        "override_default_response_type": "true",
        "state": state,
        # Otherwise somebody who is logged in to Facebook could not choose Instagram.
        "prompt": "login",
    }
    return f"{LOGIN_URL}?{urlencode(values)}"


def log_in(app: App, code: str, redirect_uri: str) -> SecretStr:
    """Turns the code from a finished login into a token. The configuration says that it does not
    expire."""
    values = {
        "client_id": app.id,
        "client_secret": app.secret.get_secret_value(),
        "redirect_uri": redirect_uri,
        "code": code,
    }
    try:
        return SecretStr(str(_call("GET", "oauth/access_token", values)["access_token"]))
    except KeyError:
        raise InstagramError("Instagram hat unerwartet geantwortet.") from None
    except UnclearError:
        raise InstagramError("Instagram ist gerade nicht erreichbar.") from None


def read_accounts(token: SecretStr) -> list[tuple[str, str]]:
    """Returns the ID and the name of every account the token was made for."""
    values = {"fields": "id,username", "access_token": token.get_secret_value()}
    try:
        answer = _call("GET", "me/assigned_instagram_accounts", values)
        return [(str(account["id"]), account["username"]) for account in answer["data"]]
    except (KeyError, TypeError):
        raise InstagramError("Instagram hat unerwartet geantwortet.") from None
    except UnclearError:
        raise InstagramError("Instagram ist gerade nicht erreichbar.") from None


def publish(account: Account, text: str, image_url: str) -> str | None:
    """Publishes a post and returns its link, if it is known."""
    token = {"access_token": account.token.get_secret_value()}
    try:
        container = _call(
            "POST",
            f"{account.account_id}/media",
            {**token, "image_url": image_url, "caption": text},
        )
        container_id = str(container["id"])
        for _ in range(STATUS_CHECKS):
            state = _call("GET", container_id, {**token, "fields": "status_code"})["status_code"]
            if state != "IN_PROGRESS":
                break
            time.sleep(STATUS_PAUSE)
        if state != "FINISHED":
            raise InstagramError("Instagram konnte das Bild nicht verarbeiten.")
    except (UnclearError, KeyError):
        # Nothing is public before the next step, so trying again is safe.
        raise InstagramError("Instagram ist gerade nicht erreichbar.") from None
    media = _call(
        "POST", f"{account.account_id}/media_publish", {**token, "creation_id": container_id}
    )
    try:
        return str(_call("GET", str(media["id"]), {**token, "fields": "permalink"})["permalink"])
    except (InstagramError, UnclearError, KeyError):
        # The post is online, only its link is unknown.
        return None
