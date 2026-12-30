"""@file video.py
@brief Gemeinsamer Videobaustein für die Testansicht und spätere KI-Werkzeuge.
"""

import os
import subprocess
import sys
from pathlib import Path
from threading import BoundedSemaphore

ORDNER = Path(__file__).resolve().parents[1] / ".ffmpeg"
WSL = sys.platform == "win32" and (ORDNER / "ffmpeg").is_file()
PROGRAMM = ORDNER / ("ffmpeg.exe" if sys.platform == "win32" and not WSL else "ffmpeg")
BREITE, HOEHE = 640, 360
BILDGROESSE = BREITE * HOEHE * 4
MAX_BILDER = 4
MAX_SEKUNDEN = 5
MAX_BYTES = MAX_BILDER * BILDGROESSE
ZEITLIMIT = 30
PLAETZE = BoundedSemaphore(1)


class Videofehler(Exception):
    """@brief Verständliche Fehlermeldung für den Aufrufer."""


def video_erstellen(bilder: bytes, sekunden: int) -> bytes:
    """@brief Erzeugt ein WebM-Video aus gleich großen Bildern ohne temporäre Dateien.
    @param bilder Aneinandergereihte RGBA-Pixel mit 640 mal 360 Punkten pro Bild
    @param sekunden Anzeigedauer je Bild
    @return Fertiges Video
    @throws ValueError Bei falschem Format oder zu langer Dauer
    @throws Videofehler Bei fehlender Einrichtung, Überlastung oder Abbruch
    """
    if not bilder or len(bilder) > MAX_BYTES or len(bilder) % BILDGROESSE:
        raise ValueError("Bitte wähle ein bis vier Bilder aus.")
    if not 1 <= sekunden <= MAX_SEKUNDEN:
        raise ValueError("Bitte wähle eine Dauer von einer bis fünf Sekunden.")
    if not PROGRAMM.is_file():
        raise Videofehler("FFmpeg ist in diesem LAPS-Projekt noch nicht eingerichtet.")
    if not PLAETZE.acquire(blocking=False):
        raise Videofehler("Es wird bereits ein Video erstellt. Bitte warte kurz.")
    try:
        # Ausschließlich Pixel über die Pipe, keine Dateipfade oder Befehle vom Benutzer.
        start = [str(PROGRAMM)]
        if WSL:
            start = [
                str(Path(os.environ["SystemRoot"]) / "System32" / "wsl.exe"),
                "--exec",
                "./ffmpeg",
            ]
        befehl = [
            *start,
            "-v",
            "error",
            "-nostdin",
            "-protocol_whitelist",
            "pipe",
            "-f",
            "rawvideo",
            "-pixel_format",
            "rgba",
            "-video_size",
            f"{BREITE}x{HOEHE}",
            "-framerate",
            f"1/{sekunden}",
            "-i",
            "pipe:0",
            "-vf",
            "fps=10,format=yuv420p",
            "-c:v",
            "libvpx",
            "-threads",
            "2",
            "-deadline",
            "realtime",
            "-b:v",
            "900k",
            "-f",
            "webm",
            "pipe:1",
        ]
        return subprocess.run(  # noqa: S603
            befehl, cwd=ORDNER, input=bilder, capture_output=True, timeout=ZEITLIMIT, check=True
        ).stdout
    except (OSError, subprocess.SubprocessError):
        raise Videofehler(
            "Das Video konnte nicht erstellt werden. Bitte versuche es erneut."
        ) from None
    finally:
        PLAETZE.release()
