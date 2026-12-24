"""Encrypts secrets of companies before they reach the database."""

from cryptography.fernet import Fernet, InvalidToken
from fastapi import HTTPException, status
from pydantic import SecretStr

from app.config import settings


class DecryptionError(Exception):
    pass


def _cipher() -> Fernet:
    try:
        return Fernet(settings.settings_encryption_key.get_secret_value())
    except ValueError:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Auf dem Server fehlt SETTINGS_ENCRYPTION_KEY, "
            "deshalb sind API-Keys und Connections noch nicht nutzbar.",
        ) from None


def encrypt(secret: SecretStr) -> str:
    return _cipher().encrypt(secret.get_secret_value().encode()).decode()


def decrypt(encrypted: str, max_age: int | None = None) -> SecretStr:
    """Fails if the text was changed, made with another key or is older than max_age seconds."""
    try:
        return SecretStr(_cipher().decrypt(encrypted, ttl=max_age).decode())
    except InvalidToken:
        raise DecryptionError from None
