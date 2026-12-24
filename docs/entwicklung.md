# Entwicklung

## Aufbau

- `backend/`: FastAPI, PostgreSQL über SQLAlchemy, Migrationen mit Alembic
- `frontend/`: React, TypeScript, Vite

Das Frontend spricht nur mit `/api` im eigenen Backend. Die Anmeldung läuft über ein HttpOnly-Cookie, die Sitzungen liegen in der Datenbank. Die Firma ergibt sich immer aus dem angemeldeten Benutzer.

## Mit automatischem Neuladen arbeiten

Nötig sind Docker, [uv](https://docs.astral.sh/uv/) und Node.js 22.

```sh
docker compose up -d db

cd backend
cp .env.example .env
uv run alembic upgrade head
uv run python -m app.create_user
uv run uvicorn app.main:app --reload
```

In einem zweiten Terminal:

```sh
cd frontend
npm install
npm run dev
```

Die Seite läuft dann unter <http://localhost:5173>.

## Prüfen

Die Backend-Tests leeren ihre Datenbank und nutzen deshalb eine eigene. Lege sie einmalig an:

```sh
docker compose exec db createdb -U laps laps_test
```

```sh
cd backend && uv run ruff check . && uv run ruff format --check . && uv run mypy app tests && uv run pytest
cd frontend && npm run lint && npm run build && npm test
```

## Betrieb auf einem Server

Das `Dockerfile` baut Frontend und Backend in ein Image. Beim Start bringt es die Datenbank auf den aktuellen Stand. Ein Hosting-Anbieter ist noch nicht gewählt, nötig sind dort:

- PostgreSQL mit pgvector
- HTTPS vor der Anwendung
- `LAPS_DATABASE_URL` in der Form `postgresql+psycopg://…`
- `PORT`, falls der Anbieter einen anderen Port als 8000 vorgibt

`LAPS_COOKIE_SECURE` bleibt dort weg, damit das Anmelde-Cookie nur über HTTPS gesendet wird. `compose.yaml` ist nur für den eigenen Rechner gedacht.

Vor dem Betrieb im Internet fehlt noch eine Begrenzung der Anmeldeversuche.
