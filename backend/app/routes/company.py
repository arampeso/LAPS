"""The details of the company."""

from typing import Annotated

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel

from app.routes.auth import Token
from app.routes.fields import text
from app.supabase import get_profile, query_supabase

router = APIRouter()


class Company(BaseModel):
    name: Annotated[str, text(200, min_length=1)]
    industry: Annotated[str, text(200)]
    description: Annotated[str, text(2000)]
    address: Annotated[str, text(500)]
    website: Annotated[str, text(200)]
    email: Annotated[str, text(200)]
    phone: Annotated[str, text(200)]


COMPANY_COLUMNS = ",".join(Company.model_fields)


@router.get("/api/company")
def read_company(token: Token) -> Company:
    profile = get_profile(token, f"companies({COMPANY_COLUMNS})")
    return Company.model_validate(profile["companies"])


@router.put("/api/company")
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
