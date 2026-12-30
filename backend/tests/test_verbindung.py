"""@file test_verbindung.py
@brief Prüft Kontozugriffe ohne echte Plattformanfragen.
"""

import json
from unittest.mock import Mock

import pytest
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from pydantic import SecretStr

from app.config import settings
from app.encryption import encrypt
from app.main import app
from app.social import instagram, platforms

kennung = "00000000-0000-0000-0000-000000000001"
sitzung = TestClient(app, headers={"Authorization": "Bearer test"})


@pytest.fixture
def daten(monkeypatch: pytest.MonkeyPatch) -> Mock:
    """@brief Simuliert eine angemeldete Firma mit verschlüsselten Konten.
    @param monkeypatch Temporäre Einstellungen
    @return Datenbankersatz
    """
    monkeypatch.setattr(
        settings, "settings_encryption_key", SecretStr(Fernet.generate_key().decode())
    )
    monkeypatch.setattr(settings, "platform_accounts_enabled", True)
    monkeypatch.setattr(
        "app.routes.platforms.get_profile", Mock(return_value={"company_id": "firma"})
    )
    abfrage = Mock(return_value=[])
    monkeypatch.setattr("app.routes.platforms.query_supabase", abfrage)
    return abfrage


def test_instagram(daten: Mock, monkeypatch: pytest.MonkeyPatch) -> None:
    """@brief Verlangt eine passende Instagram-Kennung.
    @param daten Datenbankersatz
    @param monkeypatch Testzugriff
    """
    pfad = f"/api/platforms/instagram/{kennung}/test"
    assert sitzung.post(pfad).status_code == 404
    daten.return_value = [{"account_id": "1", "encrypted_token": encrypt(SecretStr("probe"))}]
    lesen = Mock(return_value=[("1", "konto")])
    monkeypatch.setattr(instagram, "read_accounts", lesen)
    assert sitzung.post(pfad).status_code == 204
    lesen.assert_called_once_with(SecretStr("probe"))
    lesen.return_value = [("2", "konto")]
    assert sitzung.post(pfad).status_code == 422
    assert all(aufruf.args[1] == "GET" for aufruf in daten.call_args_list)


def test_seite(daten: Mock, monkeypatch: pytest.MonkeyPatch) -> None:
    """@brief Verhindert Weitergabe fremder Zugangsdaten.
    @param daten Datenbankersatz
    @param monkeypatch Anbieterersatz
    """
    geheim = json.dumps({"company": "firma", "platform": "facebook", "id": "1", "access": "probe"})
    daten.return_value = [{"account_id": "1", "encrypted_credentials": encrypt(SecretStr(geheim))}]
    lesen = Mock(return_value={"id": "1", "name": "Seite"})
    monkeypatch.setattr(platforms, "_request", lesen)
    assert sitzung.post(f"/api/platforms/linkedin/{kennung}/test").status_code == 422
    lesen.assert_not_called()
    assert sitzung.post(f"/api/platforms/facebook/{kennung}/test").status_code == 204
    assert lesen.call_args.args[0] == "GET"
    assert lesen.call_args.kwargs["headers"] == {"Authorization": "Bearer probe"}
