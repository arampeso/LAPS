import re
from datetime import datetime
from itertools import chain
from typing import Annotated, Any, Self
from uuid import UUID

from fastapi import Depends, FastAPI, HTTPException, UploadFile, status
from fastapi.responses import StreamingResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import AfterValidator, BaseModel, Field, SecretStr, StringConstraints, model_validator

from app.agent import AGENT_COLUMNS, Agent, AgentError, ChatMessage, stream_answer
from app.documents import DocumentError, extract_text, split_text
from app.embeddings import BATCH_SIZE, embed_missing
from app.providers import Provider, create_model, encrypt, list_models, read_key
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


class AgentUpdate(BaseModel):
    name: Annotated[str, text(60, min_length=1)]
    role: Annotated[str, text(100)] = ""
    instructions: Annotated[str, text(4000)] = ""
    provider: Provider | None = None
    model: Annotated[str, text(200, min_length=1)] | None = None

    @model_validator(mode="after")
    def check_model(self) -> Self:
        if (self.provider is None) != (self.model is None):
            raise ValueError("Anbieter und Modell gehören zusammen.")
        return self


def find_agent(token: str, agent_id: UUID) -> Agent:
    # Row level security hides agents of other companies, so they do not exist either.
    rows = query_supabase(token, "GET", "agents", {"select": AGENT_COLUMNS, "id": f"eq.{agent_id}"})
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Diesen KI-Mitarbeiter gibt es nicht.")
    return Agent.model_validate(rows[0])


def save_agent(
    token: str, method: str, params: dict[str, str], values: dict[str, Any]
) -> list[dict[str, Any]]:
    try:
        return query_supabase(token, method, "agents", {**params, "select": AGENT_COLUMNS}, values)
    except HTTPException as error:
        if error.status_code == status.HTTP_409_CONFLICT:
            error.detail = "Einen KI-Mitarbeiter mit diesem Namen gibt es schon."
        raise


@app.get("/api/agents")
def read_agents(token: Token) -> list[Agent]:
    rows = query_supabase(
        token, "GET", "agents", {"select": AGENT_COLUMNS, "order": "created_at,name"}
    )
    return [Agent.model_validate(row) for row in rows]


@app.post("/api/agents", status_code=status.HTTP_201_CREATED)
def create_agent(agent: AgentUpdate, token: Token) -> Agent:
    company_id = get_profile(token, "company_id")["company_id"]
    rows = save_agent(token, "POST", {}, {**agent.model_dump(), "company_id": company_id})
    return Agent.model_validate(rows[0])


@app.put("/api/agents/{agent_id}")
def update_agent(agent_id: UUID, agent: AgentUpdate, token: Token) -> Agent:
    rows = save_agent(token, "PATCH", {"id": f"eq.{agent_id}"}, agent.model_dump())
    if not rows:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Diesen KI-Mitarbeiter gibt es nicht.")
    return Agent.model_validate(rows[0])


@app.delete("/api/agents/{agent_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_agent(agent_id: UUID, token: Token) -> None:
    query_supabase(token, "DELETE", "agents", {"id": f"eq.{agent_id}"})


def check_key(api_key: SecretStr) -> SecretStr:
    # Keys are sent in a header, which allows neither spaces nor special characters.
    if not re.fullmatch(r"[!-~]{1,500}", api_key.get_secret_value()):
        raise ValueError("Der API-Key enthält ungültige Zeichen.")
    return api_key


ApiKey = Annotated[SecretStr, AfterValidator(check_key)]


class KeyUpdate(BaseModel):
    api_key: ApiKey


@app.get("/api/keys")
def read_keys(token: Token) -> list[Provider]:
    """Only says which providers have a key. The keys never leave the server again."""
    rows = query_supabase(token, "GET", "api_keys", {"select": "provider", "order": "provider"})
    return [row["provider"] for row in rows]


@app.put("/api/keys/{provider}", status_code=status.HTTP_204_NO_CONTENT)
def update_key(provider: Provider, update: KeyUpdate, token: Token) -> None:
    company_id = get_profile(token, "company_id")["company_id"]
    encrypted = encrypt(update.api_key)
    # Only saves keys that the provider accepts.
    list_models(provider, update.api_key)
    query_supabase(
        token,
        "POST",
        "api_keys",
        {"on_conflict": "company_id,provider", "select": "provider"},
        {"company_id": company_id, "provider": provider, "encrypted_api_key": encrypted},
    )


@app.delete("/api/keys/{provider}", status_code=status.HTTP_204_NO_CONTENT)
def delete_key(provider: Provider, token: Token) -> None:
    company_id = get_profile(token, "company_id")["company_id"]
    query_supabase(
        token,
        "DELETE",
        "api_keys",
        {"company_id": f"eq.{company_id}", "provider": f"eq.{provider}", "select": "provider"},
    )


@app.get("/api/keys/{provider}/models")
def read_models(provider: Provider, token: Token) -> list[str]:
    return list_models(provider, read_key(token, provider))


class DocumentResponse(BaseModel):
    id: UUID
    name: str
    size: int
    created_at: datetime


@app.get("/api/documents")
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


@app.post("/api/documents", status_code=status.HTTP_201_CREATED, dependencies=[Depends(me)])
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
    # One batch more than the file needs, in case older files are still waiting.
    embed_missing(token, max_batches=len(parts) // BATCH_SIZE + 2)
    return DocumentResponse.model_validate(rows[0])


@app.delete("/api/documents/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(document_id: UUID, token: Token) -> None:
    query_supabase(token, "DELETE", "documents", {"id": f"eq.{document_id}"})


class ChatRequest(BaseModel):
    agent_id: UUID
    messages: list[ChatMessage] = Field(min_length=1, max_length=11)


@app.post("/api/chat", dependencies=[Depends(me)])
def chat(request: ChatRequest, token: Token) -> StreamingResponse:
    if request.messages[-1].role != "user":
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Es fehlt eine Frage.")
    agent = find_agent(token, request.agent_id)
    model = create_model(token, agent.provider, agent.model)
    answer = stream_answer(model, token, agent, request.messages)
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
