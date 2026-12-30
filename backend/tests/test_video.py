"""@file test_video.py
@brief Prüft Anmeldung, Bildgrenzen und die gemeinsame Videoerstellung.
"""

from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from app import video
from app.main import app
from app.routes.auth import ProfileResponse, me

PFAD = "/api/video?sekunden=2"
KOPF = {"Content-Type": "application/octet-stream"}


def test_anmeldung() -> None:
    """@brief Verlangt eine Anmeldung vor der Videoerstellung."""
    assert TestClient(app).post(PFAD, content=b"", headers=KOPF).status_code == 401


def test_bildgrenzen() -> None:
    """@brief Weist unvollständige, zu große oder zu lange Anfragen ab."""
    with patch.dict(
        app.dependency_overrides, {me: lambda: ProfileResponse(name="Test", company_name="Test")}
    ):
        client = TestClient(app)
        assert client.post(PFAD, content=b"test", headers=KOPF).status_code == 422
        assert (
            client.post(PFAD, content=bytes(video.MAX_BYTES + 1), headers=KOPF).status_code == 413
        )
        assert (
            client.post(
                "/api/video?sekunden=6", content=bytes(video.BILDGROESSE), headers=KOPF
            ).status_code
            == 422
        )


@pytest.mark.skipif(not video.PROGRAMM.is_file(), reason="Projekt-FFmpeg fehlt")
def test_video() -> None:
    """@brief Erstellt ein echtes WebM aus zwei unterschiedlichen Testbildern."""
    bilder = bytes([255, 0, 0, 255]) * (video.BILDGROESSE // 4) + bytes([0, 0, 255, 255]) * (
        video.BILDGROESSE // 4
    )
    with patch.dict(
        app.dependency_overrides, {me: lambda: ProfileResponse(name="Test", company_name="Test")}
    ):
        antwort = TestClient(app).post(PFAD, content=bilder, headers=KOPF)
    assert antwort.status_code == 200
    assert antwort.headers["content-type"] == "video/webm"
    assert antwort.content.startswith(bytes.fromhex("1a45dfa3"))
    assert b"V_VP8" in antwort.content
