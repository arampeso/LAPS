"""@file video.py
@brief Stellt die Videoerstellung für angemeldete Firmenmitglieder bereit.
"""

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from starlette.concurrency import run_in_threadpool

from app import video
from app.routes.auth import me

router = APIRouter(prefix="/api/video", dependencies=[Depends(me)])


@router.post("")
async def erstellen(request: Request, sekunden: int) -> Response:
    """@brief Begrenzt die Anfrage vor der Übergabe an FFmpeg.
    @param request Reine Bilddaten ohne Dateinamen
    @param sekunden Dauer je Bild
    @return WebM-Video zum Abspielen und Herunterladen
    @throws HTTPException Bei ungültigen Daten oder fehlender Verfügbarkeit
    """
    if request.headers.get("content-type") != "application/octet-stream":
        raise HTTPException(415, "Bitte sende die Bilder über die Videoansicht.")
    bilder = bytearray()
    async for block in request.stream():
        if len(bilder) + len(block) > video.MAX_BYTES:
            raise HTTPException(413, "Es sind höchstens vier Bilder möglich.")
        bilder.extend(block)
    try:
        ergebnis = await run_in_threadpool(video.video_erstellen, bytes(bilder), sekunden)
    except ValueError as fehler:
        raise HTTPException(422, str(fehler)) from None
    except video.Videofehler as fehler:
        raise HTTPException(503, str(fehler)) from None
    return Response(ergebnis, media_type="video/webm", headers={"Cache-Control": "no-store"})
