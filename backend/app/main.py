from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app import auth
from app.config import settings


def mount_frontend(app: FastAPI, directory: Path) -> None:
    app.mount("/assets", StaticFiles(directory=directory / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def frontend(path: str) -> FileResponse:
        if path == "api" or path.startswith("api/"):
            raise HTTPException(404)
        if path == "favicon.svg":
            return FileResponse(directory / path)
        # Page addresses such as /wissen are resolved by the router in the browser.
        return FileResponse(directory / "index.html")


# The interactive API docs stay off, because the app is meant to be reachable from the internet.
app = FastAPI(title="LAPS", docs_url=None, redoc_url=None, openapi_url=None)
app.include_router(auth.router)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


if settings.frontend_dir:
    mount_frontend(app, settings.frontend_dir)
