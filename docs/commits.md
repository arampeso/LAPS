# Commit-Dokumentation

Jeder Commit erhält hier einen Eintrag, der im selben Commit ergänzt wird. Neue Einträge stehen oben. Der Aufbau folgt dem Commit-Format aus `CLAUDE.md`.

Ein Commit kann seinen eigenen Hash nicht enthalten. Einträge werden deshalb über Datum und Titel zugeordnet.

## 2026-12-24: feat(betrieb): Start mit Docker und gemeinsames Image

- **Was:** `Dockerfile` baut Frontend und Backend in ein Image, `compose.yaml` startet es lokal mit PostgreSQL. Das Backend liefert dafür das gebaute Frontend aus. README und `docs/entwicklung.md` beschreiben Start und Betrieb.
- **Warum:** Das Dashboard soll sich ohne Einrichtung von Python und Node.js starten und später online stellen lassen.
- **Warum so:** Ein Image unter einer Adresse reicht für Frontend und API, das Anmelde-Cookie funktioniert ohne weitere Freigaben. Die Datenbank nutzt schon das Image mit pgvector, damit sie später nicht gewechselt werden muss.
- **Alternativen:** uv aus dem Image von ghcr.io kopieren: verworfen, weil der Download beim Testen scheiterte. uv wird stattdessen über pip installiert.
- **Auswirkungen:** Neue Einstellung `LAPS_FRONTEND_DIR`. `compose.yaml` ist nur für den eigenen Rechner gedacht. Ein Hosting-Anbieter ist noch nicht gewählt.

## 2026-12-24: feat(frontend): Leeres Dashboard mit Anmeldung und Navigation

- **Was:** Web-App mit Anmeldeseite, Navigation und den Seiten Team, Wissen und Einstellungen. Team und Wissen sind noch leer, die Einstellungen zeigen Firma und Benutzer. `docs/entwicklung.md` beschreibt Aufbau, Start und Tests.
- **Warum:** Das Dashboard soll leer starten und danach Schritt für Schritt wachsen, zuerst mit dem Marketing-Agenten.
- **Warum so:** Die leeren Plätze in der Teamübersicht sind nicht beschriftet, weil keine Abteilung fest verdrahtet sein soll. Die Schrift wird mitgeliefert, damit der Browser keine fremden Server anspricht.
- **Alternativen:** Ein Knopf zum Anlegen von Agenten: weggelassen, weil er noch nichts tun könnte. Systemschriften statt Figtree: verworfen, weil die Seite dann je nach Gerät anders aussieht.
- **Auswirkungen:** Neue Abhängigkeiten: React, React Router (Seiten), Figtree (Schrift), dazu Vite, TypeScript, oxlint, Vitest, jsdom und Testing Library für Entwicklung und Tests.

## 2026-12-24: feat(backend): Anmeldung mit Benutzern und Firmen

- **Was:** FastAPI-Backend mit Anmeldung, Abmeldung und Abfrage des angemeldeten Benutzers. PostgreSQL speichert Firmen, Benutzer und Sitzungen. Benutzer werden mit `python -m app.create_user` angelegt.
- **Warum:** Das Dashboard darf nur nach Anmeldung erreichbar sein, und jeder Benutzer gehört zu einer Firma.
- **Warum so:** Die Sitzung liegt in der Datenbank, der Browser erhält nur ein HttpOnly-Cookie. Eine Abmeldung wirkt so sofort, und die Firma kommt immer aus der Anmeldung. In der Datenbank steht nur der Hash des Sitzungsschlüssels.
- **Alternativen:** Asynchrone Datenbankzugriffe: für die wenigen kurzen Abfragen bisher unnötig.
- **Auswirkungen:** Erste Migration. Neue Abhängigkeiten: FastAPI und Uvicorn (Server), SQLAlchemy, psycopg und Alembic (Datenbank und Migrationen), pydantic-settings (Konfiguration), pwdlib mit Argon2 (Passwörter), dazu pytest, httpx, ruff und mypy für die Prüfung. Offen: Begrenzung der Anmeldeversuche vor dem Betrieb im Internet.

## 2026-12-24: docs(projekt): Commit-Dokumentation in docs/commits.md anlegen

- **Was:** `docs/commits.md` angelegt und die bisherigen Commits nachgetragen.
- **Warum:** Zu jedem Commit soll die Dokumentation ergänzt werden. Bei den bisherigen Commits fehlte das.
- **Warum so:** Eine fortlaufende Datei macht die Änderungen und ihre Gründe ohne Git lesbar.
- **Alternativen:** Keine.
- **Auswirkungen:** Jeder weitere Commit ergänzt hier einen Eintrag.

## 2026-12-24: docs(projekt): Abschnitte zu Commit-Prüfung und offenen Punkten entfernen

- **Was:** Die Abschnitte „Vor jedem Commit“ und „Offene Punkte“ aus `CLAUDE.md` entfernt.
- **Warum:** Vom Projektinhaber so entschieden. Ein näherer Grund wurde nicht genannt.
- **Warum so:** Die Abschnitte wurden direkt gelöscht, der übrige Inhalt bleibt unverändert.
- **Alternativen:** Keine.
- **Auswirkungen:** Die Prüfliste und die Vorgabe, bei den offenen Punkten nachzufragen, stehen nicht mehr in `CLAUDE.md`. Die offenen Fragen selbst sind nicht beantwortet.

## 2026-12-24: docs(projekt): Claude.md in CLAUDE.md umbenennen

- **Was:** `Claude.md` heißt jetzt `CLAUDE.md`. Der Inhalt ist unverändert.
- **Warum:** Claude Code sucht nach `CLAUDE.md`. Auf Dateisystemen mit Unterscheidung von Groß- und Kleinschreibung, z. B. unter Linux, wird `Claude.md` nicht automatisch geladen.
- **Warum so:** Die Umbenennung folgt dem erwarteten Dateinamen und braucht keine weitere Konfiguration.
- **Alternativen:** Keine.
- **Auswirkungen:** Keine.

## 2026-12-24: docs(projekt): Projektrichtlinien in Claude.md ergänzen

- **Was:** `Claude.md` mit Projektbeschreibung, vorgeschlagenem Tech-Stack, Sicherheits-, Code- und Commit-Regeln sowie offenen Punkten hinzugefügt.
- **Warum:** Das Repository enthielt bisher nur die README. Die Vorgaben für die Entwicklung waren nicht versioniert.
- **Warum so:** Eine Datei im Wurzelverzeichnis hält die Vorgaben an einem Ort zusammen und versioniert sie gemeinsam mit dem Code.
- **Alternativen:** Keine.
- **Auswirkungen:** Der Tech-Stack ist ein Vorschlag und noch nicht endgültig.

## 2026-12-24: Initial commit

- **Was:** Repository mit `README.md` angelegt.
- Eine Begründung wurde im Commit nicht festgehalten.
