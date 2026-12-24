import os
from collections.abc import Iterator

# Set before app modules are imported. The tests empty this database.
os.environ["LAPS_DATABASE_URL"] = os.environ.get(
    "LAPS_TEST_DATABASE_URL", "postgresql+psycopg://laps:laps@localhost:5432/laps_test"
)
os.environ["LAPS_COOKIE_SECURE"] = "true"

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.create_user import create_user
from app.db import SessionLocal
from app.main import app
from app.models import Base, User

PASSWORD = "ein-langes-testpasswort"


@pytest.fixture(scope="session", autouse=True)
def migrated_database() -> None:
    command.upgrade(Config("alembic.ini"), "head")


@pytest.fixture
def db() -> Iterator[Session]:
    with SessionLocal() as session:
        for table in reversed(Base.metadata.sorted_tables):
            session.execute(table.delete())
        session.commit()
        yield session


@pytest.fixture
def user(db: Session) -> User:
    return create_user(db, "Musterfirma", "Mia Muster", "Mia@Example.com", PASSWORD)


@pytest.fixture
def client() -> TestClient:
    return TestClient(app, base_url="https://testserver")
