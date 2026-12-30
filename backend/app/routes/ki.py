"""@file ki.py
@brief Verwaltet die KI-Anbindungen der angemeldeten Firma.
"""

from typing import Literal

from fastapi import APIRouter, Body, HTTPException
from pydantic import BaseModel, SecretStr, ValidationError

from app.ai.anbindungen import ANBIETER, TEST_LIMIT, laden, sprachmodell, verschluesseln
from app.config import settings
from app.routes.auth import Token
from app.supabase import get_profile, query_supabase

router = APIRouter(prefix="/api/ki")


class Auftrag(BaseModel):
    aktion: Literal["testen", "verbinden", "trennen", "standard"]
    anbieter: str
    modell: str = ""
    schluessel: SecretStr = SecretStr("")


@router.get("")
def uebersicht(token: Token) -> dict[str, object]:
    """@brief Gibt nur öffentliche Modellinformationen aus.
    @param token Sitzung
    @return Katalog und Auswahl der Firma
    @throws HTTPException Bei ungültiger Sitzung
    """
    get_profile(token, "company_id")
    verbunden: dict[str, str] = {}
    standard = ""
    if settings.ki_anbindungen_aktiv:
        verbunden = {
            zeile["anbieter"]: zeile["modell"]
            for zeile in query_supabase(
                token, "GET", "ki_anbindungen", {"select": "anbieter,modell"}
            )
        }
        auswahl = query_supabase(token, "GET", "ki_chat_standard", {"select": "anbieter"})
        if auswahl:
            standard = auswahl[0]["anbieter"]
    return {
        "aktiv": settings.ki_anbindungen_aktiv,
        "standard": standard,
        "anbieter": [
            {"id": kennung, "name": name, "modelle": modelle, "verbunden": verbunden.get(kennung)}
            for kennung, (name, _, modelle) in ANBIETER.items()
        ],
    }


def pruefen(token: str, firma: str, auftrag: Auftrag) -> SecretStr:
    """@brief Sendet nur eine feste Testfrage ohne Firmendaten.
    @param token Sitzung
    @param firma Firmenkennung
    @param auftrag Gewählte Verbindung
    @return Geprüfter Schlüssel
    @throws HTTPException Bei fehlendem Zugang oder Anbieterfehler
    """
    wert = SecretStr(auftrag.schluessel.get_secret_value().strip())
    if not wert.get_secret_value():
        if not settings.ki_anbindungen_aktiv:
            raise HTTPException(400, "Bitte gib einen API-Schlüssel ein.")
        _, wert = laden(token, firma, auftrag.anbieter)
    modell = sprachmodell(auftrag.anbieter, auftrag.modell, wert, TEST_LIMIT)
    try:
        antwort = modell.invoke("Antworte nur mit OK.")
    except Exception:
        # Anbieterfehler können Teile des Schlüssels enthalten.
        raise HTTPException(
            502, "Test fehlgeschlagen. Prüfe Schlüssel, Modellzugriff und Guthaben."
        ) from None
    if not antwort.content:
        raise HTTPException(502, "Das Modell hat keine Antwort geliefert.")
    return wert


@router.post("", status_code=204)
def bearbeiten(token: Token, eingabe: object = Body()) -> None:
    """@brief Testet, speichert oder entfernt einen Zugang oder setzt den Standard.
    @param eingabe Gewünschte Aktion
    @param token Sitzung
    @throws HTTPException Bei ungültiger Auswahl oder fehlender Einrichtung
    """
    # FastAPI würde sonst bei fehlenden Feldern die Eingabe samt Schlüssel zurückgeben.
    try:
        auftrag = Auftrag.model_validate(eingabe)
    except ValidationError:
        raise HTTPException(422, "Bitte prüfe deine Eingaben.") from None
    firma = get_profile(token, "company_id")["company_id"]
    anbieter = auftrag.anbieter
    if not firma:
        raise HTTPException(403, "Keine Firma zugeordnet.")
    if not settings.ki_anbindungen_aktiv and auftrag.aktion != "testen":
        raise HTTPException(503, "Speichern ist noch nicht eingerichtet.")
    if auftrag.aktion == "standard" and not anbieter:
        query_supabase(token, "DELETE", "ki_chat_standard", {"company_id": f"eq.{firma}"})
        return
    if anbieter not in ANBIETER:
        raise HTTPException(400, "Unbekannter Anbieter.")
    if auftrag.aktion == "trennen":
        query_supabase(
            token,
            "DELETE",
            "ki_anbindungen",
            {"company_id": f"eq.{firma}", "anbieter": f"eq.{anbieter}"},
        )
    elif auftrag.aktion == "standard":
        laden(token, firma, anbieter)
        query_supabase(
            token,
            "POST",
            "ki_chat_standard",
            {"on_conflict": "company_id"},
            {"company_id": firma, "anbieter": anbieter},
        )
    else:
        wert = pruefen(token, firma, auftrag)
        if auftrag.aktion == "verbinden":
            geheim = verschluesseln(firma, anbieter, auftrag.modell, wert)
            query_supabase(
                token,
                "POST",
                "ki_anbindungen",
                {"on_conflict": "company_id,anbieter"},
                {
                    "company_id": firma,
                    "anbieter": anbieter,
                    "modell": auftrag.modell,
                    "schluessel": geheim,
                },
            )
