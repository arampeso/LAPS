"""Turns uploaded files into plain text parts for the knowledge of a company."""

import io
import zipfile
from collections.abc import Callable, Iterable, Iterator
from pathlib import PurePath
from typing import Any

from docx import Document
from docx.table import Table
from openpyxl import load_workbook
from pptx import Presentation
from pypdf import PdfReader

# Vercel accepts requests of up to 4.5 MB.
MAX_FILE_SIZE = 4 * 1024 * 1024
MAX_UNPACKED_SIZE = 100 * 1024 * 1024
MAX_TEXT_LENGTH = 500_000
PART_LENGTH = 1500


class DocumentError(Exception):
    """The message is shown to the user."""


def _read_text(data: bytes) -> str:
    # Files from Windows, such as CSV exports from Excel, are often not UTF-8.
    try:
        return data.decode("utf-8-sig")
    except UnicodeDecodeError:
        return data.decode("cp1252", errors="replace")


def _read_pdf(data: bytes) -> str:
    return "\n\n".join(page.extract_text() for page in PdfReader(io.BytesIO(data)).pages)


def _check_unpacked_size(data: bytes) -> None:
    # Office files are ZIP archives, and a tiny one can unpack to gigabytes.
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        if sum(entry.file_size for entry in archive.infolist()) > MAX_UNPACKED_SIZE:
            raise DocumentError("Die Datei ist entpackt zu groß.")


def _read_docx(data: bytes) -> str:
    _check_unpacked_size(data)
    lines = []
    for block in Document(io.BytesIO(data)).iter_inner_content():
        if isinstance(block, Table):
            lines += [" | ".join(cell.text for cell in row.cells) for row in block.rows]
        else:
            lines.append(block.text)
    return "\n".join(lines)


def _read_xlsx(data: bytes) -> str:
    _check_unpacked_size(data)
    lines = []
    workbook = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    for sheet in workbook.worksheets:
        lines.append(f"Tabelle {sheet.title}")
        for row in sheet.iter_rows(values_only=True):
            if any(value is not None for value in row):
                lines.append(" | ".join("" if value is None else str(value) for value in row))
    return "\n".join(lines)


def _read_shapes(shapes: Iterable[Any]) -> Iterator[str]:
    for shape in shapes:
        if hasattr(shape, "shapes"):
            yield from _read_shapes(shape.shapes)
        elif shape.has_text_frame:
            yield shape.text_frame.text
        elif shape.has_table:
            for row in shape.table.rows:
                yield " | ".join(cell.text for cell in row.cells)


def _read_pptx(data: bytes) -> str:
    _check_unpacked_size(data)
    slides = []
    for number, slide in enumerate(Presentation(io.BytesIO(data)).slides, start=1):
        lines = list(_read_shapes(slide.shapes))
        if slide.has_notes_slide and (notes := slide.notes_slide.notes_text_frame):
            if notes.text.strip():
                lines.append(f"Notizen: {notes.text}")
        if content := "\n".join(line for line in lines if line.strip()):
            slides.append(f"Folie {number}\n{content}")
    return "\n\n".join(slides)


READERS: dict[str, Callable[[bytes], str]] = {
    ".pdf": _read_pdf,
    ".docx": _read_docx,
    ".xlsx": _read_xlsx,
    ".pptx": _read_pptx,
    ".txt": _read_text,
    ".md": _read_text,
    ".csv": _read_text,
}


def extract_text(name: str, data: bytes) -> str:
    reader = READERS.get(PurePath(name).suffix.lower())
    if not reader:
        raise DocumentError(
            "Möglich sind PDF, Word (.docx), Excel (.xlsx), PowerPoint (.pptx), TXT, MD und CSV."
        )
    if len(data) > MAX_FILE_SIZE:
        raise DocumentError("Die Datei ist größer als 4 MB.")
    try:
        text = reader(data)
    except DocumentError:
        raise
    except Exception as error:
        # The libraries raise many kinds of errors for damaged or protected files.
        raise DocumentError("Die Datei ist beschädigt oder geschützt.") from error
    # PostgreSQL stores neither null characters nor lone surrogates.
    text = text.replace("\0", "").encode("utf-8", errors="ignore").decode().strip()
    if not text:
        raise DocumentError("Die Datei enthält keinen lesbaren Text, vielleicht ist sie ein Scan.")
    if len(text) > MAX_TEXT_LENGTH:
        raise DocumentError("Die Datei enthält zu viel Text. Bitte teile sie auf.")
    return text


def split_text(text: str) -> list[str]:
    """Cuts at the end of a paragraph, line or sentence if there is one in the second half."""
    parts = []
    while len(text) > PART_LENGTH:
        window = text[:PART_LENGTH]
        cut = PART_LENGTH
        for separator in ("\n\n", "\n", ". ", " "):
            position = window.rfind(separator)
            if position >= PART_LENGTH // 2:
                cut = position + len(separator)
                break
        parts.append(text[:cut])
        text = text[cut:]
    return [part for part in [*parts, text] if part.strip()]
