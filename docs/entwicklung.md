# Entwicklung

## Aufbau

- `frontend/`: Webseite mit React, TypeScript und Vite
- `backend/`: Server mit FastAPI
- `supabase/migrations/`: Tabellen und Zugriffsregeln der Datenbank
- `vercel.json`: Webseite und Server laufen gemeinsam auf Vercel, `/api` geht an den Server

Anmeldung und Datenbank liegen im Supabase-Projekt LAPS2. Die Webseite meldet Benutzer direkt bei Supabase an und schickt deren Token an `/api`. Der Server fragt Supabase mit diesem Token ab. Die Zugriffsregeln in der Datenbank sorgen dafür, dass jeder nur das eigene Profil und die eigene Firma sieht.

Die Adresse und der öffentliche Schlüssel von LAPS2 stehen in `frontend/.env` und `backend/app/config.py`. Beide sind nicht geheim. Geheime Schlüssel gehören nie ins Repository.

## Auf dem eigenen Rechner starten

Nötig sind [uv](https://docs.astral.sh/uv/) und Node.js 22.

```sh
cd backend
uv run uvicorn app.main:app --reload
```

In einem zweiten Terminal:

```sh
cd frontend
npm install
npm run dev
```

Die Seite läuft dann unter <http://localhost:5173> und nutzt die Daten aus LAPS2.

## Prüfen

```sh
cd backend && uv run ruff check . && uv run ruff format --check . && uv run mypy app tests && uv run pytest
cd frontend && npm run lint && npm run build && npm test
```

## Zugang anlegen

1. In Supabase unter **Authentication > Users** auf **Add user > Create new user** gehen, E-Mail-Adresse und Passwort eintragen und **Auto Confirm User** angehakt lassen.
2. Im **SQL Editor** den Zugang einer Firma zuordnen. Die Firma wird angelegt, falls es sie noch nicht gibt:

```sql
insert into companies (name) values ('Firmenname') on conflict do nothing;

insert into profiles (id, company_id, name)
select users.id, companies.id, 'Vor- und Nachname'
from auth.users, companies
where users.email = 'adresse@example.com' and companies.name = 'Firmenname';
```

## Datenbank ändern

Jede Änderung kommt als neue Datei nach `supabase/migrations/` und wird unter demselben Namen in LAPS2 ausgeführt. Neue Tabellen brauchen immer Row Level Security.

## Online stellen

Vercel veröffentlicht jeden Stand von `main` und erstellt für jeden Pull Request eine Vorschau. Umgebungsvariablen sind nicht nötig.

Das Vercel-Projekt muss dem Besitzer des Repositorys gehören. Im Hobby-Tarif veröffentlicht Vercel aus einem privaten Repository nur Commits dieses Besitzers. Er sollte Pull Requests deshalb selbst mit **Create a merge commit** übernehmen. Vorschauen für Commits von anderen blockiert Vercel, das ist kein Fehler im Code.

Supabase begrenzt die Anmeldeversuche pro IP-Adresse. Die Registrierung für Fremde muss in Supabase unter **Authentication > Sign In / Providers** ausgeschaltet sein (**Allow new users to sign up**).
