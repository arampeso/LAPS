"""@file test_ki.py
@brief Prüft Firmenzugänge ohne echte Anbieter- oder Datenbankanfragen.
"""

from unittest.mock import Mock, patch

import pytest
from cryptography.fernet import Fernet
from fastapi import HTTPException
from fastapi.testclient import TestClient
from langchain_core.messages import AIMessage
from pydantic import SecretStr

from app.ai.anbindungen import ANBIETER, firmenmodell, laden
from app.config import settings
from app.main import app

sitzung = TestClient(app, headers={"Authorization": "Bearer test"})
auftrag = {"anbieter": "openai", "modell": "gpt-4.1-mini", "schluessel": "nur-ein-test"}


@pytest.fixture
def firma(monkeypatch: pytest.MonkeyPatch) -> Mock:
    """@brief Simuliert eine angemeldete Firma.
    @param monkeypatch Temporäre Einstellungen
    @return Datenbankersatz
    """
    monkeypatch.setattr(settings, "ki_anbindungen_aktiv", True)
    monkeypatch.setattr(
        settings, "settings_encryption_key", SecretStr(Fernet.generate_key().decode())
    )
    monkeypatch.setattr("app.routes.ki.get_profile", Mock(return_value={"company_id": "firma"}))
    daten = Mock(return_value=[])
    monkeypatch.setattr("app.routes.ki.query_supabase", daten)
    monkeypatch.setattr("app.ai.anbindungen.query_supabase", daten)
    return daten


@pytest.mark.parametrize("anbieter", list(ANBIETER))
def test_ohne_migration(firma: Mock, monkeypatch: pytest.MonkeyPatch, anbieter: str) -> None:
    """@brief Erlaubt nur Tests mit festem Inhalt vor der Freischaltung.
    @param firma Datenbankersatz
    @param monkeypatch Temporäre Einstellungen
    @param anbieter Dienstkennung
    """
    monkeypatch.setattr(settings, "ki_anbindungen_aktiv", False)
    assert not sitzung.get("/api/ki").json()["aktiv"]
    eingabe = {**auftrag, "anbieter": anbieter, "modell": ANBIETER[anbieter][2][0]}
    with patch(
        "app.ai.anbindungen.ChatOpenAI.invoke", return_value=AIMessage(content="OK")
    ) as probe:
        assert sitzung.post("/api/ki", json={**eingabe, "aktion": "testen"}).status_code == 204
        assert sitzung.post("/api/ki", json={**eingabe, "aktion": "verbinden"}).status_code == 503
        probe.assert_called_once_with("Antworte nur mit OK.")
    firma.assert_not_called()


def test_speichern(firma: Mock) -> None:
    """@brief Bindet Schlüssel an Firma und Anbieter und prüft die Chat-Auswahl.
    @param firma Datenbankersatz
    """
    with patch("app.ai.anbindungen.ChatOpenAI.invoke", return_value=AIMessage(content="OK")):
        assert sitzung.post("/api/ki", json={**auftrag, "aktion": "verbinden"}).status_code == 204
    zeile = firma.call_args.args[-1]
    assert auftrag["schluessel"] not in str(zeile)
    firma.return_value = [zeile]
    antwort = sitzung.get("/api/ki")
    assert zeile["schluessel"] not in antwort.text
    assert auftrag["schluessel"] not in antwort.text
    modell = firmenmodell("test")
    assert modell and modell.model_name == auftrag["modell"]
    assert isinstance(modell.openai_api_key, SecretStr)
    assert modell.openai_api_key.get_secret_value() == auftrag["schluessel"]
    with pytest.raises(HTTPException):
        laden("test", "andere", "openai")
    with pytest.raises(HTTPException):
        laden("test", "firma", "claude")


def test_abgelehnt(firma: Mock) -> None:
    """@brief Bewahrt bei Fehlern den bisherigen Zugang und verbirgt Anbieterdetails.
    @param firma Datenbankersatz
    """
    with patch(
        "app.ai.anbindungen.ChatOpenAI.invoke", side_effect=ValueError(auftrag["schluessel"])
    ):
        antwort = sitzung.post("/api/ki", json={**auftrag, "aktion": "verbinden"})
    assert antwort.status_code == 502
    assert auftrag["schluessel"] not in antwort.text
    ungueltig = sitzung.post("/api/ki", json={"schluessel": auftrag["schluessel"]})
    assert ungueltig.status_code == 422
    assert auftrag["schluessel"] not in ungueltig.text
    assert (
        sitzung.post("/api/ki", json={**auftrag, "aktion": "testen", "modell": "fremd"}).status_code
        == 400
    )
    firma.assert_not_called()


def test_anmeldung() -> None:
    """@brief Verlangt eine Sitzung für Test und Übersicht."""
    gast = TestClient(app)
    assert gast.get("/api/ki").status_code == 401
    assert gast.post("/api/ki", json={**auftrag, "aktion": "testen"}).status_code == 401
