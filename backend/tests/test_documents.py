import io
from typing import Any

import httpx
import pytest
from docx import Document
from fastapi.testclient import TestClient
from openpyxl import Workbook
from pptx import Presentation
from pptx.util import Inches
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


def make_pptx(with_text: bool = True) -> bytes:
    presentation = Presentation()
    slide = presentation.slides.add_slide(presentation.slide_layouts[5])
    if with_text:
        slide.shapes.title.text = "Preise"
        area = [Inches(1)] * 4
        table = slide.shapes.add_table(1, 2, *area).table
        table.cell(0, 0).text, table.cell(0, 1).text = "Beratung", "90 Euro"
        slide.shapes.add_group_shape().shapes.add_textbox(*area).text_frame.text = "Gruppe"
        slide.notes_slide.notes_text_frame.text = "Pause"
    buffer = io.BytesIO()
    presentation.save(buffer)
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
        (
            "a.pptx",
            make_pptx(),
            "Folie 1\nPreise\nBeratung | 90 Euro\nGruppe\nNotizen: Pause",
        ),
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
        ("a.pptx", b"x", "beschädigt"),
        ("a.pptx", make_pptx(with_text=False), "keinen lesbaren Text"),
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


DOCUMENT_ID = "525539cd-4b6b-4d5d-a606-20d2f9da09be"
STORED = f"documents/company/{DOCUMENT_ID}"


@pytest.fixture
def calls(monkeypatch: pytest.MonkeyPatch) -> list[tuple[str, str, Any]]:
    """Stands in for the database and the storage, and lists what reaches them."""
    seen: list[tuple[str, str, Any]] = []

    def request(method: str, url: str, **kwargs: Any) -> httpx.Response:
        assert kwargs["headers"]["Authorization"] == "Bearer token-of-mia"
        path = url.split("/v1/")[1]
        seen.append((method, path, kwargs.get("json", kwargs.get("content"))))
        saved = {"id": DOCUMENT_ID, "name": "a.txt", "size": 7, "created_at": "2026-12-24T12:00Z"}
        body: Any = {
            "rpc/add_document": [saved],
            "agents": [AGENT],
            "profiles": [{"name": "Mia", "company_id": "company", "companies": {"name": "M"}}],
            "object/sign/documents": [
                {"path": f"company/{DOCUMENT_ID}", "signedURL": "/object/sign/x"},
                {"path": "company/other", "signedURL": None},
            ],
        }.get(path, [])
        return httpx.Response(200, json=body, request=httpx.Request(method, url))

    monkeypatch.setattr("httpx.request", request)
    monkeypatch.setattr(settings, "embedding_api_key", SecretStr(""))
    return seen


def fail(monkeypatch: pytest.MonkeyPatch, broken: str, status_code: int) -> None:
    working = httpx.request

    def request(method: str, url: str, **kwargs: Any) -> httpx.Response:
        response = working(method, url, **kwargs)
        if broken not in url:
            return response
        return httpx.Response(status_code, json={}, request=response.request)

    monkeypatch.setattr("httpx.request", request)


@pytest.mark.parametrize("agent", [None, AGENT["id"]])
def test_uploads_a_file(calls: list[tuple[str, str, Any]], agent: str | None) -> None:
    params = {"agent_id": agent} if agent else {}
    files = {"file": ("a.txt", b"31 Tage")}
    assert client.post("/api/documents", params=params, files=files).status_code == 201
    entry = {"file_name": "a.txt", "file_size": 7, "contents": ["31 Tage"], "agent": agent}
    assert ("POST", "rpc/add_document", entry) in calls
    # The original as well, unchanged.
    assert calls[-1] == ("POST", f"object/{STORED}", b"31 Tage")


@pytest.mark.parametrize(
    ("broken", "status_code", "expected"), [("rpc/add_document", 409, 409), ("object/", 500, 502)]
)
def test_keeps_nothing_of_a_failed_upload(
    monkeypatch: pytest.MonkeyPatch,
    calls: list[tuple[str, str, Any]],
    broken: str,
    status_code: int,
    expected: int,
) -> None:
    fail(monkeypatch, broken, status_code)
    response = client.post("/api/documents", files={"file": ("a.txt", b"31 Tage")})
    assert response.status_code == expected
    assert (calls[-1][:2] == ("DELETE", "documents")) is (broken == "object/")


@pytest.mark.parametrize(("document_id", "stored"), [(DOCUMENT_ID, True), (AGENT["id"], False)])
def test_links_to_the_original(
    calls: list[tuple[str, str, Any]], document_id: str, stored: bool
) -> None:
    url = client.get(f"/api/documents/{document_id}/file").json()["url"]
    assert (url or "").endswith("/storage/v1/object/sign/x") is stored
    assert calls[-1][2] == {"expiresIn": 300, "paths": [f"company/{document_id}"]}


def test_deletes_the_original_as_well(calls: list[tuple[str, str, Any]]) -> None:
    assert client.delete(f"/api/documents/{DOCUMENT_ID}").status_code == 204
    assert calls[-2][:2] == ("DELETE", "documents")
    assert calls[-1] == ("DELETE", "object/documents", {"prefixes": [f"company/{DOCUMENT_ID}"]})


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


@pytest.mark.parametrize("kind", ["text", "file"])
def test_shows_nothing_without_login(kind: str) -> None:
    assert TestClient(app).get(f"/api/documents/{DOCUMENT_ID}/{kind}").status_code == 401
