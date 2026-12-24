import pytest
from cryptography.fernet import Fernet
from fastapi import HTTPException
from pydantic import SecretStr

from app.config import settings
from app.encryption import decrypt, encrypt


@pytest.mark.parametrize(
    ("key", "expected"), [("", "fehlt"), (" ", "fehlt"), ("wrong-key", "ungültig (9 statt 44")]
)
def test_explains_a_key_that_does_not_work(
    monkeypatch: pytest.MonkeyPatch, key: str, expected: str
) -> None:
    monkeypatch.setattr(settings, "settings_encryption_key", SecretStr(key))
    with pytest.raises(HTTPException) as error:
        encrypt(SecretStr("secret"))
    assert error.value.status_code == 503
    assert expected in error.value.detail
    assert "wrong-key" not in error.value.detail


def test_accepts_spaces_around_the_key(monkeypatch: pytest.MonkeyPatch) -> None:
    key = SecretStr(f" {Fernet.generate_key().decode()}\n")
    monkeypatch.setattr(settings, "settings_encryption_key", key)
    assert decrypt(encrypt(SecretStr("secret"))).get_secret_value() == "secret"
