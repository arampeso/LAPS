"""The app of a company at Meta, needed to connect Facebook and Instagram."""

from typing import Annotated

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field, SecretStr

from app.encryption import DecryptionError, decrypt, encrypt
from app.routes.auth import Token
from app.social import meta
from app.supabase import get_profile, query_supabase

router = APIRouter()


class MetaApp(BaseModel):
    app_id: Annotated[str, Field(pattern=r"^[0-9]{5,30}$")]
    # Only for apps with "Facebook Login for Business".
    config_id: Annotated[str, Field(pattern=r"^[0-9]{0,30}$")] = ""


class MetaAppUpdate(MetaApp):
    app_secret: Annotated[SecretStr, Field(min_length=1, max_length=200)]


def read_app(token: str) -> meta.App:
    columns = "app_id,encrypted_secret,config_id"
    rows = query_supabase(token, "GET", "meta_apps", {"select": columns})
    if not rows:
        raise HTTPException(status.HTTP_409_CONFLICT, "Trage zuerst die Meta-App deiner Firma ein.")
    try:
        secret = decrypt(rows[0]["encrypted_secret"])
    except DecryptionError:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Der App-Geheimcode ist nicht mehr lesbar. Bitte trage ihn neu ein.",
        ) from None
    return meta.App(app_id=rows[0]["app_id"], secret=secret, config_id=rows[0]["config_id"])


@router.get("/api/meta-app")
def show_app(token: Token) -> MetaApp | None:
    """The secret never leaves the server again."""
    rows = query_supabase(token, "GET", "meta_apps", {"select": "app_id,config_id"})
    return MetaApp.model_validate(rows[0]) if rows else None


@router.put("/api/meta-app", status_code=status.HTTP_204_NO_CONTENT)
def update_app(update: MetaAppUpdate, token: Token) -> None:
    company_id = get_profile(token, "company_id")["company_id"]
    encrypted = encrypt(update.app_secret)
    # Only saves an app that Meta accepts.
    try:
        meta.check_app(
            meta.App(app_id=update.app_id, secret=update.app_secret, config_id=update.config_id)
        )
    except meta.MetaError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(error)) from None
    query_supabase(
        token,
        "POST",
        "meta_apps",
        {"on_conflict": "company_id", "select": "app_id"},
        {
            "company_id": company_id,
            "app_id": update.app_id,
            "encrypted_secret": encrypted,
            "config_id": update.config_id,
        },
    )


@router.delete("/api/meta-app", status_code=status.HTTP_204_NO_CONTENT)
def delete_app(token: Token) -> None:
    company_id = get_profile(token, "company_id")["company_id"]
    query_supabase(
        token, "DELETE", "meta_apps", {"company_id": f"eq.{company_id}", "select": "app_id"}
    )
