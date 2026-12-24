from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.main import mount_frontend


@pytest.fixture
def client(tmp_path: Path) -> TestClient:
    (tmp_path / "assets").mkdir()
    (tmp_path / "index.html").write_text("startseite")
    (tmp_path / "favicon.svg").write_text("<svg/>")
    app = FastAPI()
    mount_frontend(app, tmp_path)
    return TestClient(app)


@pytest.mark.parametrize("path", ["/", "/wissen", "/einstellungen"])
def test_pages_return_the_web_app(client: TestClient, path: str) -> None:
    assert client.get(path).text == "startseite"


def test_unknown_api_path_is_not_a_page(client: TestClient) -> None:
    assert client.get("/api/unbekannt").status_code == 404
