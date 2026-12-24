from itertools import chain
from typing import Annotated, Any

import httpx
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.responses import StreamingResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field, StringConstraints

from app.config import settings
from app.llm import ChatMessage, LLMError, is_configured, stream_answer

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


def query_supabase(
    token: str, method: str, table: str, params: dict[str, str], json: object = None
) -> list[dict[str, Any]]:
    # The user's own token is passed on, so Supabase verifies it and
    # row level security limits the result to this user and their company.
    try:
        response = httpx.request(
            method,
            f"{settings.supabase_url}/rest/v1/{table}",
            params=params,
            json=json,
            headers={
                "apikey": settings.supabase_publishable_key,
                "Authorization": f"Bearer {token}",
                "Prefer": "return=representation",
            },
            timeout=10,
        )
        if response.status_code == status.HTTP_401_UNAUTHORIZED:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Nicht angemeldet.")
        if response.status_code == status.HTTP_409_CONFLICT:
            raise HTTPException(status.HTTP_409_CONFLICT, "Diesen Eintrag gibt es schon.")
        response.raise_for_status()
    except httpx.HTTPError as error:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY, "Die Datenbank ist nicht erreichbar."
        ) from error
    rows: list[dict[str, Any]] = response.json()
    return rows


def get_profile(token: str, columns: str) -> dict[str, Any]:
    profiles = query_supabase(token, "GET", "profiles", {"select": columns})
    if not profiles:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Dieser Zugang ist noch keiner Firma zugeordnet."
        )
    return profiles[0]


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


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=11)


@app.post("/api/chat", dependencies=[Depends(me)])
def chat(request: ChatRequest) -> StreamingResponse:
    if request.messages[-1].role != "user":
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Es fehlt eine Frage.")
    if not is_configured():
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "Der Chat ist noch nicht eingerichtet."
        )
    answer = stream_answer(request.messages)
    # Wait for the first piece, so a failing provider still leads to a proper error status.
    try:
        first = next(answer, "")
    except LLMError as error:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY, "Das KI-Modell ist nicht erreichbar."
        ) from error
    return StreamingResponse(
        chain([first], answer),
        media_type="text/plain; charset=utf-8",
        headers={"Cache-Control": "no-store"},
    )
