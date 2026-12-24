import io
from typing import Any

import httpx
import pytest
from docx import Document
from fastapi.testclient import TestClient
from openpyxl import Workbook
from pydantic import SecretStr
from pypdf import PdfWriter

from app.ai.files import MAX_FILE_SIZE, PART_LENGTH, DocumentError, extract_text, split_text
from app.config import settings
from app.main import app

client = TestClient(app, headers={"Authorization": "Bearer token-of-mia"})
AGENT = {
    "id": "a3343de1-9793-46ba-966c-b089649297d4",
    "name": "Max",
    "role": "",
    "instructions": "",
    "provider": None,
    "model": None,
}


def make_docx() -> bytes:
    document = Document()
    document.add_paragraph("Preisliste")
    row = document.add_table(rows=1, cols=2).rows[0]
    row.cells[0].text, row.cells[1].text = "Beratung", "90 Euro"
    buffer = io.BytesIO()
    document.save(buffer)
    return buffer.getvalue()


def make_xlsx() -> bytes:
    workbook = Workbook()
    sheet = workbook.worksheets[0]
    sheet.append(["Beratung", 90])
    buffer = io.BytesIO()
    workbook.save(buffer)
    return buffer.getvalue()


def make_empty_pdf() -> bytes:
    writer = PdfWriter()
    writer.add_blank_page(100, 100)
    buffer = io.BytesIO()
    writer.write(buffer)
    return buffer.getvalue()


@pytest.mark.parametrize(
    ("name", "data", "expected"),
    [
        ("a.docx", make_docx(), "Preisliste\nBeratung | 90 Euro"),
        ("a.XLSX", make_xlsx(), "Beratung | 90"),
        ("a.txt", "Grüße\0".encode(), "Grüße"),
        ("a.csv", "Größe;1".encode("cp1252"), "Größe;1"),
    ],
)
def test_reads_text(name: str, data: bytes, expected: str) -> None:
    assert expected in extract_text(name, data)


@pytest.mark.parametrize(
    ("name", "data", "message"),
    [
        ("a.exe", b"x", "Möglich sind"),
        ("a.pdf", b"x", "beschädigt"),
        ("a.docx", b"x", "beschädigt"),
        ("a.pdf", make_empty_pdf(), "Scan"),
        ("a.txt", b" ", "keinen lesbaren Text"),
        ("a.txt", b"x" * (MAX_FILE_SIZE + 1), "4 MB"),
        ("a.txt", b"x" * 500_001, "zu viel Text"),
    ],
)
def test_explains_unreadable_files(name: str, data: bytes, message: str) -> None:
    with pytest.raises(DocumentError, match=message):
        extract_text(name, data)


@pytest.mark.parametrize("text", ["Kurz", "Ein Satz. " * 500, "x" * 4000, "Absatz\n\n" * 700])
def test_splits_without_losing_text(text: str) -> None:
    parts = split_text(text)
    assert "".join(parts) == text
    assert all(0 < len(part) <= PART_LENGTH for part in parts)


@pytest.mark.parametrize(("status_code", "expected"), [(200, 201), (409, 409)])
@pytest.mark.parametrize("agent", [None, AGENT["id"]])
def test_uploads_a_file(
    monkeypatch: pytest.MonkeyPatch, status_code: int, expected: int, agent: str | None
) -> None:
    calls: list[tuple[str, Any]] = []

    def request(method: str, url: str, **kwargs: Any) -> httpx.Response:
        calls.append((url, kwargs["json"]))
        saved = {
            "id": "525539cd-4b6b-4d5d-a606-20d2f9da09be",
            "name": "Urlaub.txt",
            "size": 7,
            "created_at": "2026-12-24T12:00:00Z",
        }
        is_upload = url.endswith("/rpc/add_document")
        if url.endswith("/agents"):
            return httpx.Response(200, json=[AGENT], request=httpx.Request(method, url))
        body = [saved] if is_upload else [{"name": "Mia", "companies": {"name": "M"}}]
        code = status_code if is_upload else 200
        return httpx.Response(code, json=body, request=httpx.Request(method, url))

    monkeypatch.setattr("httpx.request", request)
    monkeypatch.setattr(settings, "embedding_api_key", SecretStr(""))
    response = client.post(
        "/api/documents",
        params={"agent_id": agent} if agent else {},
        files={"file": ("Urlaub.txt", b"31 Tage")},
    )
    assert response.status_code == expected
    assert calls[-1][1] == {
        "file_name": "Urlaub.txt",
        "file_size": 7,
        "contents": ["31 Tage"],
        "agent": agent,
    }


def test_requires_login() -> None:
    anonymous = TestClient(app)
    assert anonymous.get("/api/documents").status_code == 401
    assert anonymous.post("/api/documents", files={"file": ("a.txt", b"x")}).status_code == 401


@pytest.mark.parametrize(
    ("parts", "status_code"), [([{"content": "Eins. "}, {"content": "Zwei."}], 200), ([], 404)]
)
def test_shows_the_text_of_a_file(
    monkeypatch: pytest.MonkeyPatch, parts: list[dict[str, str]], status_code: int
) -> None:
    def request(method: str, url: str, **kwargs: Any) -> httpx.Response:
        assert url.endswith("/document_parts")
        assert kwargs["params"]["document_id"] == f"eq.{AGENT['id']}"
        assert kwargs["params"]["order"] == "part"
        # Row level security decides with the token of the user what can be read.
        assert kwargs["headers"]["Authorization"] == "Bearer token-of-mia"
        return httpx.Response(200, json=parts, request=httpx.Request(method, url))

    monkeypatch.setattr("httpx.request", request)
    response = client.get(f"/api/documents/{AGENT['id']}/text")
    assert response.status_code == status_code
    if parts:
        assert response.json() == {"text": "Eins. Zwei."}


def test_shows_no_text_without_login() -> None:
    assert TestClient(app).get(f"/api/documents/{AGENT['id']}/text").status_code == 401
