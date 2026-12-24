import re
from datetime import datetime
from itertools import chain
from typing import Annotated
from uuid import UUID

from fastapi import Depends, FastAPI, HTTPException, UploadFile, status
from fastapi.responses import StreamingResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import AfterValidator, BaseModel, Field, SecretStr, StringConstraints

from app.agent import AgentError, ChatMessage, stream_answer
from app.documents import DocumentError, extract_text, split_text
from app.embeddings import BATCH_SIZE, embed_missing
from app.providers import Provider, create_model, decrypt, encrypt, list_models, read_settings
from app.supabase import get_profile, query_supabase

# The interactive API docs stay off, because the app is reachable from the internet.
app = FastAPI(title="LAPS", docs_url=None, redoc_url=None, openapi_url=None)

bearer = HTTPBearer(auto_error=False)


def get_token(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> str:
    if credentials is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Nicht angemeldet.")
    return credentials.credentials


Token = Annotated[str, Depends(get_token)]


class ProfileResponse(BaseModel):
    name: str
    company_name: str


def text(max_length: int, min_length: int = 0) -> StringConstraints:
    return StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length)


class Company(BaseModel):
    name: Annotated[str, text(200, min_length=1)]
    industry: Annotated[str, text(200)]
    description: Annotated[str, text(2000)]
    address: Annotated[str, text(500)]
    website: Annotated[str, text(200)]
    email: Annotated[str, text(200)]
    phone: Annotated[str, text(200)]


COMPANY_COLUMNS = ",".join(Company.model_fields)


@app.get("/api/me")
def me(token: Token) -> ProfileResponse:
    profile = get_profile(token, "name,companies(name)")
    return ProfileResponse(name=profile["name"], company_name=profile["companies"]["name"])


@app.get("/api/company")
def read_company(token: Token) -> Company:
    profile = get_profile(token, f"companies({COMPANY_COLUMNS})")
    return Company.model_validate(profile["companies"])


@app.put("/api/company")
def update_company(company: Company, token: Token) -> Company:
    # The company comes from the login, never from the request.
    company_id = get_profile(token, "company_id")["company_id"]
    rows = query_supabase(
        token,
        "PATCH",
        "companies",
        {"id": f"eq.{company_id}", "select": COMPANY_COLUMNS},
        company.model_dump(),
    )
    if not rows:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Diese Firma darfst du nicht ändern.")
    return Company.model_validate(rows[0])


class AgentSettings(BaseModel):
    """The API key itself never leaves the server again."""

    provider: Provider
    model: str


def check_key(api_key: SecretStr) -> SecretStr:
    # Keys are sent in a header, which allows neither spaces nor special characters.
    if not re.fullmatch(r"[!-~]{1,500}", api_key.get_secret_value()):
        raise ValueError("Der API-Key enthält ungültige Zeichen.")
    return api_key


ApiKey = Annotated[SecretStr, AfterValidator(check_key)]


class ModelsRequest(BaseModel):
    provider: Provider
    api_key: ApiKey | None = None


class AgentSettingsUpdate(ModelsRequest):
    model: Annotated[str, text(200, min_length=1)]


def stored_key(token: str, provider: Provider) -> str:
    row = read_settings(token)
    # A key must never be sent to another provider than the one it was entered for.
    if not row or row["provider"] != provider:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Bitte trage einen API-Key ein.")
    key: str = row["encrypted_api_key"]
    return key


@app.get("/api/agent")
def read_agent(token: Token) -> AgentSettings | None:
    row = read_settings(token)
    return AgentSettings.model_validate(row) if row else None


@app.post("/api/agent/models", dependencies=[Depends(me)])
def read_models(request: ModelsRequest, token: Token) -> list[str]:
    key = request.api_key or decrypt(stored_key(token, request.provider))
    return list_models(request.provider, key)


@app.put("/api/agent")
def update_agent(update: AgentSettingsUpdate, token: Token) -> AgentSettings:
    company_id = get_profile(token, "company_id")["company_id"]
    if update.api_key:
        encrypted = encrypt(update.api_key)
    else:
        encrypted = stored_key(token, update.provider)
    rows = query_supabase(
        token,
        "POST",
        "agent_settings",
        {"on_conflict": "company_id", "select": "provider,model"},
        {
            "company_id": company_id,
            "provider": update.provider,
            "model": update.model,
            "encrypted_api_key": encrypted,
        },
    )
    return AgentSettings.model_validate(rows[0])


@app.delete("/api/agent", status_code=status.HTTP_204_NO_CONTENT)
def delete_agent(token: Token) -> None:
    company_id = get_profile(token, "company_id")["company_id"]
    query_supabase(token, "DELETE", "agent_settings", {"company_id": f"eq.{company_id}"})


class DocumentResponse(BaseModel):
    id: UUID
    name: str
    size: int
    created_at: datetime


@app.get("/api/documents")
def read_documents(token: Token) -> list[DocumentResponse]:
    rows = query_supabase(
        token, "GET", "documents", {"select": "id,name,size,created_at", "order": "name"}
    )
    return [DocumentResponse.model_validate(row) for row in rows]


@app.post("/api/documents", status_code=status.HTTP_201_CREATED, dependencies=[Depends(me)])
def upload_document(file: UploadFile, token: Token) -> DocumentResponse:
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
            {"file_name": name, "file_size": len(data), "contents": parts},
        )
    except HTTPException as error:
        if error.status_code == status.HTTP_409_CONFLICT:
            error.detail = "Eine Datei mit diesem Namen gibt es schon. Lösche sie zuerst."
        raise
    # One batch more than the file needs, in case older files are still waiting.
    embed_missing(token, max_batches=len(parts) // BATCH_SIZE + 2)
    return DocumentResponse.model_validate(rows[0])


@app.delete("/api/documents/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(document_id: UUID, token: Token) -> None:
    query_supabase(token, "DELETE", "documents", {"id": f"eq.{document_id}"})


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=11)


@app.post("/api/chat", dependencies=[Depends(me)])
def chat(request: ChatRequest, token: Token) -> StreamingResponse:
    if request.messages[-1].role != "user":
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Es fehlt eine Frage.")
    answer = stream_answer(create_model(token), token, request.messages)
    # Wait for the first piece, so a failing provider still leads to a proper error status.
    try:
        first = next(answer, "")
    except AgentError as error:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, str(error)) from error
    return StreamingResponse(
        chain([first], answer),
        media_type="text/plain; charset=utf-8",
        headers={"Cache-Control": "no-store"},
    )
