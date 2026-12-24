"""The files a company or one of its agents knows."""

from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, UploadFile, status
from pydantic import BaseModel

from app.ai.embeddings import BATCH_SIZE, embed_missing
from app.ai.files import DocumentError, extract_text, split_text
from app.routes.agents import find_agent
from app.routes.auth import Token, me
from app.storage import delete_files, save_file, sign_files
from app.supabase import get_profile, query_supabase

# Only as long as the website needs to load a file.
FILE_LINK_SECONDS = 300

router = APIRouter()


class DocumentResponse(BaseModel):
    id: UUID
    name: str
    size: int
    created_at: datetime


class DocumentText(BaseModel):
    text: str


class DocumentFile(BaseModel):
    # Files from before the originals were stored have none.
    url: str | None


def file_path(token: str, document_id: str | UUID) -> str:
    return f"{get_profile(token, 'company_id')['company_id']}/{document_id}"


@router.get("/api/documents")
def read_documents(token: Token, agent_id: UUID | None = None) -> list[DocumentResponse]:
    """The own files of an agent, or without one those of the whole company."""
    rows = query_supabase(
        token,
        "GET",
        "documents",
        {
            "select": "id,name,size,created_at",
            "agent_id": f"eq.{agent_id}" if agent_id else "is.null",
            "order": "name",
        },
    )
    return [DocumentResponse.model_validate(row) for row in rows]


@router.post("/api/documents", status_code=status.HTTP_201_CREATED, dependencies=[Depends(me)])
def upload_document(
    file: UploadFile, token: Token, agent_id: UUID | None = None
) -> DocumentResponse:
    if agent_id:
        find_agent(token, agent_id)
    name = (file.filename or "").strip()
    if not 1 <= len(name) <= 200:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Der Dateiname ist zu lang.")
    data = file.file.read()
    try:
        parts = split_text(extract_text(name, data))
    except DocumentError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(error)) from error
    try:
        rows = query_supabase(
            token,
            "POST",
            "rpc/add_document",
            {},
            {
                "file_name": name,
                "file_size": len(data),
                "contents": parts,
                "agent": str(agent_id) if agent_id else None,
            },
        )
    except HTTPException as error:
        if error.status_code == status.HTTP_409_CONFLICT:
            error.detail = "Eine Datei mit diesem Namen gibt es schon. Lösche sie zuerst."
        raise
    try:
        # The type is neutral, so no browser ever runs a file from there.
        path = file_path(token, rows[0]["id"])
        save_file(token, "documents", path, data, "application/octet-stream")
    except HTTPException:
        query_supabase(token, "DELETE", "documents", {"id": f"eq.{rows[0]['id']}"})
        raise
    # One batch more than the file needs, in case older files are still waiting.
    embed_missing(token, max_batches=len(parts) // BATCH_SIZE + 2)
    return DocumentResponse.model_validate(rows[0])


@router.get("/api/documents/{document_id}/text")
def read_text(document_id: UUID, token: Token) -> DocumentText:
    """The text the agents know."""
    rows = query_supabase(
        token,
        "GET",
        "document_parts",
        {"select": "content", "document_id": f"eq.{document_id}", "order": "part"},
    )
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Diese Datei gibt es nicht mehr.")
    return DocumentText(text="".join(row["content"] for row in rows))


@router.get("/api/documents/{document_id}/file")
def read_file(document_id: UUID, token: Token) -> DocumentFile:
    path = file_path(token, document_id)
    return DocumentFile(url=sign_files(token, "documents", [path], FILE_LINK_SECONDS).get(path))


@router.delete("/api/documents/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(document_id: UUID, token: Token) -> None:
    path = file_path(token, document_id)
    query_supabase(token, "DELETE", "documents", {"id": f"eq.{document_id}"})
    delete_files(token, "documents", [path])
