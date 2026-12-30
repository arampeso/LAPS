"""@file anbindungen.py
@brief Prüft Firmenzugänge und wählt das Chatmodell über feste Anbieteradressen.
"""

import json

from fastapi import HTTPException
from langchain_openai import ChatOpenAI
from pydantic import SecretStr

from app.ai.model import MAX_ANSWER_TOKENS, TIMEOUT
from app.encryption import DecryptionError, decrypt, encrypt
from app.supabase import query_supabase

ANBIETER = {
    "mistral": (
        "Mistral",
        "https://api.eu.mistral.ai/v1",
        ["mistral-small-2603", "mistral-large-latest"],
    ),
    "openai": ("OpenAI", "https://api.openai.com/v1", ["gpt-4.1-mini", "gpt-4.1"]),
    "gemini": (
        "Google Gemini",
        "https://generativelanguage.googleapis.com/v1beta/openai",
        ["gemini-3.5-flash", "gemini-3.1-flash-lite"],
    ),
    "claude": (
        "Anthropic Claude",
        "https://api.anthropic.com/v1",
        ["claude-sonnet-4-6", "claude-haiku-4-5"],
    ),
}
TEST_LIMIT = 128


def verschluesseln(firma: str, anbieter: str, modell: str, wert: SecretStr) -> str:
    """@brief Bindet den Schlüssel an seinen Verwendungszweck.
    @param firma Firmenkennung
    @param anbieter Ziel der Anfragen
    @param modell Geprüftes Modell
    @param wert API-Schlüssel
    @return Verschlüsselter Datensatz
    @throws HTTPException Bei fehlender Serverkonfiguration
    """
    return encrypt(SecretStr(json.dumps(["ki", firma, anbieter, modell, wert.get_secret_value()])))


def laden(token: str, firma: str, anbieter: str) -> tuple[str, SecretStr]:
    """@brief Verhindert das Verschieben von Schlüsseln zwischen Anbietern.
    @param token Sitzung
    @param firma Firmenkennung
    @param anbieter Gewünschter Dienst
    @return Modell und Schlüssel
    @throws HTTPException Bei fehlenden oder veränderten Daten
    """
    daten = query_supabase(
        token,
        "GET",
        "ki_anbindungen",
        {"company_id": f"eq.{firma}", "anbieter": f"eq.{anbieter}", "select": "modell,schluessel"},
    )
    if daten:
        eintrag = daten[0]
        try:
            inhalt = json.loads(decrypt(eintrag["schluessel"]).get_secret_value())
            if (
                isinstance(inhalt, list)
                and len(inhalt) == 5
                and inhalt[:4] == ["ki", firma, anbieter, eintrag["modell"]]
            ):
                return eintrag["modell"], SecretStr(inhalt[4])
        except (DecryptionError, ValueError):
            raise HTTPException(503, "Bitte verbinde den KI-Anbieter erneut.") from None
    raise HTTPException(409, "KI-Anbindung fehlt oder wurde verändert. Bitte erneut verbinden.")


def sprachmodell(
    anbieter: str, modell: str, wert: SecretStr, limit: int = MAX_ANSWER_TOKENS
) -> ChatOpenAI:
    """@brief Beschränkt die Verbindung auf bekannte Modelle und Server.
    @param anbieter Anbieterkennung
    @param modell Modellkennung
    @param wert API-Schlüssel
    @param limit Antwortlänge
    @return Chatmodell
    @throws HTTPException Bei ungültiger Auswahl
    """
    if anbieter not in ANBIETER or modell not in ANBIETER[anbieter][2]:
        raise HTTPException(400, "Bitte wähle ein verfügbares Modell.")
    return ChatOpenAI(
        model=modell,
        api_key=wert,
        base_url=ANBIETER[anbieter][1],
        extra_body={"max_tokens": limit},
        timeout=TIMEOUT,
        max_retries=0,
        use_responses_api=False,
    )


def firmenmodell(token: str) -> ChatOpenAI | None:
    """@brief Nutzt nur bei fehlender Auswahl den LAPS-Standard.
    @param token Sitzung mit Firmenrechten
    @return Gewähltes Modell oder None
    @throws HTTPException Bei unlesbarer Anbindung
    """
    daten = query_supabase(token, "GET", "ki_chat_standard", {"select": "company_id,anbieter"})
    if not daten:
        return None
    anbieter = daten[0]["anbieter"]
    modell, wert = laden(token, daten[0]["company_id"], anbieter)
    return sprachmodell(anbieter, modell, wert)
