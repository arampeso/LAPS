# CLAUDE.md

## Projekt

Eine Web-App: ein KI-Dashboard für Firmen, das verkauft werden soll.

- Es gibt KI-Mitarbeiter für verschiedene Aufgaben, z. B. Marketing oder Vertrieb.
- Jeder hat eigenes Wissen und zusätzlich Zugriff auf das allgemeine Firmenwissen.
- Jeder hat ein eigenes Chatfenster.
- Für jeden ist einstellbar, ob er lokal oder über API läuft.

## Tech-Stack

- **Frontend (`frontend/`):** React 19, TypeScript 7, Vite 8, React Router 8. Eigenes CSS ohne UI-Bibliothek, nur der Kalender nutzt FullCalendar, Schrift Figtree.
- **Backend (`backend/`):** Python 3.12, FastAPI, Pydantic, httpx. Pakete mit uv.
- **Anmeldung und Datenbank (`supabase/`):** Supabase Auth und PostgreSQL, Projekt LAPS2. Row Level Security trennt die Firmen.
- **KI-Mitarbeiter:** LangChain (`create_agent`, intern LangGraph). Jeder ist ein Eintrag in der Tabelle `agents`, Nova ist der erste. API-Keys pro Firma und Anbieter, Modell pro KI-Mitarbeiter. Wissen über RAG: Volltextsuche von PostgreSQL und Vektoren (`pgvector`, Embeddings zentral über Mistral), getrennt nach Firma und KI-Mitarbeiter. Die Originaldateien liegen in Supabase Storage.
- **Connections:** Instagram pro KI-Mitarbeiter über die Graph API von Meta („Unified login“), verbunden mit einem Zugangsschlüssel aus der Meta-App der Firma. Beiträge entstehen als Entwurf, Bilder liegen in Supabase Storage. Freigegebene Beiträge gehen zur geplanten Zeit von selbst online, angestoßen jede Minute von `pg_cron` in Supabase.
- **Hosting (`vercel.json`):** Vercel, Frontend und Backend unter einer Adresse, `/api` geht an das Backend. `main` wird automatisch veröffentlicht.
- **Prüfen:** Frontend mit oxlint und Vitest, Backend mit Ruff, mypy (strict) und pytest.

Noch nicht festgelegt: Auswahl zwischen lokal und API pro KI-Mitarbeiter.

Start, Prüfbefehle und Zugänge stehen in `docs/entwicklung.md`.

## Zusammenarbeit

- Auf Deutsch antworten, einfach und ohne Fachsprache. Bei Einstellungen jeden Klick einzeln nennen.
- Vor jedem Push und jeder Änderung an der Datenbank fragen. Ein Push auf `main` geht sofort online.
- Vor jedem Commit alle Prüfungen aus `docs/entwicklung.md` ausführen.
- Das Repository ist öffentlich: Keine Schlüssel, Passwörter oder privaten Daten einchecken.
- Was Firmen selbst einrichten, gehört auf die Webseite, nicht ins Backend oder zu Vercel.

## Dokumentation bei jedem Commit

Vor jedem Commit einen Eintrag in `docs/commits.md` ergänzen und im selben Commit mit einchecken:

```
## JJJJ-MM-TT: <Commit-Titel>

**Was:** Was wurde geändert?

**Warum so:** Warum ist die Änderung nötig und warum wurde sie so umgesetzt?
```

Neue Einträge kommen unten an. Kein Commit ohne Eintrag.