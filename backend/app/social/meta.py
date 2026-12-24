"""Facebook and Instagram through the Graph API of Meta."""

import logging
import time
from typing import Any
from urllib.parse import urlencode

import httpx
from pydantic import BaseModel, SecretStr

VERSION = "v27.0"
GRAPH_URL = f"https://graph.facebook.com/{VERSION}"
LOGIN_URL = f"https://www.facebook.com/{VERSION}/dialog/oauth"
SCOPES = (
    "pages_show_list",
    "pages_read_engagement",
    "pages_manage_posts",
    "instagram_basic",
    "instagram_content_publish",
)
# How often and how long to wait until Instagram has processed an image.
STATUS_CHECKS = 15
STATUS_PAUSE = 2

# At a lower level, httpx would log addresses, and for Meta those contain tokens.
logging.getLogger("httpx").setLevel(logging.WARNING)
logger = logging.getLogger(__name__)


class MetaError(Exception):
    """Meta refused. The message is shown to the user."""


class MetaUnclearError(Exception):
    """There was no clear answer, so the post may be online or not."""


class App(BaseModel):
    app_id: str
    secret: SecretStr
    # Only for apps with "Facebook Login for Business".
    config_id: str = ""


class Account(BaseModel):
    platform: str
    account_id: str
    account_name: str
    token: SecretStr


def login_url(app: App, redirect_uri: str, state: str) -> str:
    params = {
        "client_id": app.app_id,
        "redirect_uri": redirect_uri,
        "state": state,
        "response_type": "code",
    }
    # Apps with "Facebook Login for Business" keep the permissions in a configuration.
    if app.config_id:
        params["config_id"] = app.config_id
    else:
        params["scope"] = ",".join(SCOPES)
    return f"{LOGIN_URL}?{urlencode(params)}"


def _explain(details: dict[str, Any], values: dict[str, str]) -> MetaError:
    code = details.get("code")
    logger.warning("Meta refused: %s %s", code, details.get("error_subcode"))
    if code == 190:
        return MetaError("Die Verbindung ist abgelaufen. Bitte verbinde das Konto neu.")
    if code in (10, 200):
        return MetaError("Meta erlaubt das Posten für dieses Konto nicht. Verbinde es neu.")
    # error_user_msg is written for users, message for developers.
    reason = str(details.get("error_user_msg") or details.get("message") or "ohne Begründung")
    for name in ("access_token", "client_secret", "fb_exchange_token", "code"):
        if secret := values.get(name):
            reason = reason.replace(secret, "…")
    return MetaError(f"Meta hat abgelehnt: {reason[:500]}")


def _call(method: str, path: str, values: dict[str, str]) -> dict[str, Any]:
    kwargs: dict[str, Any] = {"params": values} if method == "GET" else {"data": values}
    try:
        response = httpx.request(method, f"{GRAPH_URL}/{path}", timeout=60, **kwargs)
        body = response.json()
    except (httpx.HTTPError, ValueError) as error:
        logger.warning("Meta did not answer: %s", type(error).__name__)
        raise MetaUnclearError from None
    if response.status_code >= 500:
        logger.warning("Meta failed: %s", response.status_code)
        raise MetaUnclearError
    if response.is_error or not isinstance(body, dict):
        details = body.get("error") if isinstance(body, dict) else None
        raise _explain(details if isinstance(details, dict) else {}, values)
    return body


def check_app(app: App) -> None:
    """Fails if Meta does not know this combination of app and secret."""
    values = {**_credentials(app), "grant_type": "client_credentials"}
    try:
        _call("GET", "oauth/access_token", values)
    except MetaUnclearError:
        raise MetaError("Meta ist gerade nicht erreichbar.") from None


def _credentials(app: App) -> dict[str, str]:
    return {"client_id": app.app_id, "client_secret": app.secret.get_secret_value()}


def read_accounts(app: App, code: str, redirect_uri: str) -> list[Account]:
    """Exchanges the code of a login for the pages and Instagram accounts the user chose."""
    credentials = _credentials(app)
    try:
        login = _call(
            "GET", "oauth/access_token", {**credentials, "redirect_uri": redirect_uri, "code": code}
        )
        # The tokens of pages only last if they come from a long-lived token.
        long_lived = _call(
            "GET",
            "oauth/access_token",
            {
                **credentials,
                "grant_type": "fb_exchange_token",
                "fb_exchange_token": login["access_token"],
            },
        )
        pages = _call(
            "GET",
            "me/accounts",
            {
                "fields": "id,name,access_token,instagram_business_account{id,username}",
                "limit": "100",
                "access_token": long_lived["access_token"],
            },
        )["data"]
        accounts = []
        for page in pages:
            # Pages without a token are visible to the user but not open to this app.
            if not (token := page.get("access_token")):
                continue
            accounts.append(
                Account(
                    platform="facebook",
                    account_id=page["id"],
                    account_name=page["name"][:200],
                    token=token,
                )
            )
            if instagram := page.get("instagram_business_account"):
                accounts.append(
                    Account(
                        platform="instagram",
                        account_id=instagram["id"],
                        account_name=instagram.get("username") or page["name"][:200],
                        token=token,
                    )
                )
    except (KeyError, TypeError):
        raise MetaError("Meta hat unerwartet geantwortet. Bitte versuche es noch einmal.") from None
    except MetaUnclearError:
        raise MetaError("Meta ist gerade nicht erreichbar.") from None
    return accounts


def publish(account: Account, text: str, image_url: str | None) -> str | None:
    """Publishes a post and returns its link, if there is one."""
    token = {"access_token": account.token.get_secret_value()}
    if account.platform == "instagram":
        return _publish_on_instagram(account.account_id, token, text, image_url)
    if image_url:
        values = {**token, "url": image_url, "caption": text}
        post = _call("POST", f"{account.account_id}/photos", values)
    else:
        post = _call("POST", f"{account.account_id}/feed", {**token, "message": text})
    post_id = post.get("post_id") or post.get("id")
    return f"https://www.facebook.com/{post_id}" if post_id else None


def _publish_on_instagram(
    account_id: str, token: dict[str, str], text: str, image_url: str | None
) -> str | None:
    if not image_url:
        raise MetaError("Instagram braucht ein Bild.")
    try:
        container = _call(
            "POST", f"{account_id}/media", {**token, "image_url": image_url, "caption": text}
        )
        container_id = str(container["id"])
        for _ in range(STATUS_CHECKS):
            state = _call("GET", container_id, {**token, "fields": "status_code"})["status_code"]
            if state != "IN_PROGRESS":
                break
            time.sleep(STATUS_PAUSE)
        if state != "FINISHED":
            raise MetaError("Instagram konnte das Bild nicht verarbeiten.")
    except (MetaUnclearError, KeyError):
        # Nothing is public before the next step, so trying again is safe.
        raise MetaError("Instagram ist gerade nicht erreichbar.") from None
    media = _call("POST", f"{account_id}/media_publish", {**token, "creation_id": container_id})
    try:
        link = _call("GET", str(media["id"]), {**token, "fields": "permalink"})["permalink"]
        return str(link)
    except (MetaError, MetaUnclearError, KeyError):
        # The post is online, only its link is unknown.
        return None
