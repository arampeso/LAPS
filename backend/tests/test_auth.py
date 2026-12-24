from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.create_user import create_user
from app.models import LoginSession, User
from tests.conftest import PASSWORD

MIA = {"name": "Mia Muster", "email": "mia@example.com", "company_name": "Musterfirma"}


def login(client: TestClient) -> None:
    response = client.post(
        "/api/auth/login", json={"email": "mia@example.com", "password": PASSWORD}
    )
    assert response.status_code == 200


def test_me_requires_login(client: TestClient, db: Session) -> None:
    assert client.get("/api/auth/me").status_code == 401


def test_login_returns_user_and_company(client: TestClient, user: User) -> None:
    response = client.post(
        "/api/auth/login", json={"email": " MIA@example.com ", "password": PASSWORD}
    )
    assert response.status_code == 200
    assert response.json() == MIA
    assert client.get("/api/auth/me").json() == MIA


def test_session_cookie_is_protected(client: TestClient, user: User, db: Session) -> None:
    response = client.post(
        "/api/auth/login", json={"email": "mia@example.com", "password": PASSWORD}
    )
    cookie = response.headers["set-cookie"]
    assert "HttpOnly" in cookie
    assert "Secure" in cookie
    assert "SameSite=lax" in cookie
    assert db.scalars(select(LoginSession.token_hash)).one() != client.cookies["laps_session"]


def test_wrong_password_and_unknown_email_look_the_same(client: TestClient, user: User) -> None:
    wrong = client.post("/api/auth/login", json={"email": user.email, "password": "falsch"})
    unknown = client.post("/api/auth/login", json={"email": "x@example.com", "password": "falsch"})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()


def test_logout_ends_session_on_server(client: TestClient, user: User) -> None:
    login(client)
    token = client.cookies["laps_session"]
    assert client.post("/api/auth/logout").status_code == 204
    client.cookies.set("laps_session", token)
    assert client.get("/api/auth/me").status_code == 401


def test_expired_session_is_rejected(client: TestClient, user: User, db: Session) -> None:
    login(client)
    db.execute(update(LoginSession).values(expires_at=datetime.now(UTC) - timedelta(seconds=1)))
    db.commit()
    assert client.get("/api/auth/me").status_code == 401


def test_second_user_joins_existing_company(user: User, db: Session) -> None:
    second = create_user(db, "Musterfirma", "Ben Beispiel", "ben@example.com", PASSWORD)
    assert second.company_id == user.company_id


@pytest.mark.parametrize(
    ("email", "password"),
    [("mia@example.com", PASSWORD), ("keine-adresse", PASSWORD), ("neu@example.com", "kurz")],
)
def test_create_user_rejects_invalid_input(
    user: User, db: Session, email: str, password: str
) -> None:
    with pytest.raises(ValueError):
        create_user(db, "Musterfirma", "Neu", email, password)
