"""@file ffmpeg_einrichten.py
@brief Richtet ausschließlich die geprüfte Projektversion von FFmpeg ein.
"""

import hashlib
import os
import platform
import shutil
import subprocess
import sys
import tarfile
import zipfile
from pathlib import Path
from tempfile import TemporaryDirectory

import httpx

VERSION = "ffmpeg-N-131092-gd54a7f7220"
QUELLE = (
    "https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases/download/autobuild-2026-12-29-12-42"
)
PAKETE = {
    "win32": ("win64-lgpl.zip", "c2d01c4a643545870a46832af8e62015e60fbaae0d28739c8aae05d7e850dfe8"),
    "linux": (
        "linux64-lgpl.tar.xz",
        "3cab88b745a62a21165020322b446a149864b21219ac51f974e45d6f41d8a6d0",
    ),
}


def einrichten() -> None:
    """@brief Prüft das Archiv vor dem Entpacken und installiert ohne Systemänderungen.
    @throws SystemExit Bei nicht unterstützter Plattform oder abweichender Prüfsumme
    @throws httpx.HTTPError Bei fehlgeschlagenem Download
    """
    if sys.platform not in PAKETE or platform.machine().lower() not in ("amd64", "x86_64"):
        raise SystemExit("Unterstützt werden Windows und Linux mit x86-64.")
    wsl = sys.platform == "win32" and "--wsl" in sys.argv
    system = "linux" if wsl else sys.platform
    paket, erwartet = PAKETE[system]
    ordner = Path(__file__).resolve().parent / ".ffmpeg"
    ordner.mkdir(exist_ok=True)
    name = "ffmpeg.exe" if system == "win32" else "ffmpeg"
    ziel = ordner / name
    if ziel.exists():
        raise SystemExit("FFmpeg ist im Projekt schon vorhanden.")
    with TemporaryDirectory(dir=ordner) as temp:
        archiv = Path(temp) / paket
        summe = hashlib.sha256()
        with httpx.stream(
            "GET", f"{QUELLE}/{VERSION}-{paket}", follow_redirects=True, timeout=90
        ) as antwort:
            antwort.raise_for_status()
            with archiv.open("wb") as ausgabe:
                for block in antwort.iter_bytes():
                    summe.update(block)
                    ausgabe.write(block)
        if summe.hexdigest() != erwartet:
            raise SystemExit("Die Prüfsumme stimmt nicht.")
        datei = Path(temp) / name
        with datei.open("wb") as ausgabe:
            if system == "win32":
                with zipfile.ZipFile(archiv) as zipdatei:
                    with zipdatei.open(f"{VERSION}-win64-lgpl/bin/{name}") as quelle:
                        shutil.copyfileobj(quelle, ausgabe)
            else:
                with tarfile.open(archiv, "r:xz") as tar:
                    inhalt = tar.extractfile(f"{VERSION}-linux64-lgpl/bin/{name}")
                    if inhalt is None:
                        raise SystemExit("Programm fehlt im Archiv.")
                    shutil.copyfileobj(inhalt, ausgabe)
        datei.chmod(0o755)
        # Nur die zuvor per Prüfsumme verifizierte Datei mit festen Argumenten starten.
        start = [str(datei)]
        if wsl:
            start = [
                str(Path(os.environ["SystemRoot"]) / "System32" / "wsl.exe"),
                "--exec",
                "./ffmpeg",
            ]
        info = subprocess.check_output([*start, "-version"], cwd=temp, timeout=30, text=True)  # noqa: S603
        if "--enable-gpl" in info or "--enable-nonfree" in info or "--enable-libvpx" not in info:
            raise SystemExit("Die FFmpeg-Konfiguration passt nicht zu LAPS.")
        datei.rename(ziel)
        print(info.splitlines()[0])


if __name__ == "__main__":
    einrichten()
