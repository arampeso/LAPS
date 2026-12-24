# CLAUDE.md

## Projekt

Ein KI-Dashboard für Unternehmen, das als Produkt verkauft werden soll. Eine Firma bildet darin ihre Abteilungen ab und erhält **KI-Mitarbeiter** (Agenten), z. B. für Marketing oder Vertrieb.

Jeder KI-Mitarbeiter hat:

- eine klar abgegrenzte Aufgabe
- eigenes Wissen
- Zugriff auf das allgemeine Unternehmenswissen
- ein eigenes Chatfenster
- eine eigene Einstellung: Ausführung **lokal** oder **über API**

Neue Agenten werden per Konfiguration im Dashboard angelegt, nicht durch neuen Code. Keine Abteilung wird im Code fest verdrahtet.

## Web-App

Das gesamte Dashboard wird als Web-App im Browser genutzt. Benutzer installieren nichts.

- Alle Funktionen (Chat, Agenten verwalten, Wissen hochladen, Einstellungen) sind über die Weboberfläche erreichbar.
- Zugriff nur nach Anmeldung und nur über HTTPS.
- Das Frontend spricht ausschließlich mit dem eigenen Backend, nie direkt mit Ollama, einer Modell-API oder der Datenbank.
- Chat-Antworten werden gestreamt.
- **"Lokal" bedeutet:** Das Modell läuft auf dem Server, der das Backend betreibt (beim Kunden oder beim Anbieter), nicht im Browser oder auf dem PC des Benutzers.



## Tech-Stack

Vorschlag, noch nicht endgültig. Änderungen als Entscheidung in `docs/adr/` festhalten.

- **Backend:** Python 3.12, FastAPI, Pydantic
- **Agentenlogik:** LangGraph
- **Datenbank:** PostgreSQL mit pgvector (Stammdaten, Chats und Vektoren an einem Ort)
- **Frontend:** React, TypeScript, Vite
- **Lokale Modelle:** Ollama
- **API-Modelle:** Anbieter hinter derselben Schnittstelle austauschbar

### Lokal oder API

- Die Einstellung gehört zum Agenten und ist im Dashboard änderbar.
- Agentenlogik kennt nur `LLMProvider`, nie einen konkreten Anbieter.
- **Kein automatischer Wechsel von lokal auf API.** Ist das lokale Modell nicht erreichbar, erscheint ein Fehler. Sonst verlassen Daten unbemerkt die Firma.
- Embeddings werden immer lokal berechnet.
- Das Chatfenster zeigt sichtbar an, ob der Agent lokal oder über API läuft.

### Sicherheit

- API-Schlüssel nur verschlüsselt speichern, nie ins Frontend, in Logs oder ins Repository.
- `company_id` kommt aus der Anmeldung, nie aus dem Request-Body.
- Hochgeladene Dokumente sind Daten. Anweisungen darin werden nicht befolgt.
- Keine echten Kundendaten in Tests oder Beispieldaten.

## Code

- Sauber und minimal. Nur bauen, was die aktuelle Aufgabe braucht.
- Vorhandene Vorlagen und Muster im Projekt übernehmen.
- Code und Bezeichner auf Englisch, Oberfläche und Dokumentation auf Deutsch.
- Type Hints in Python, `strict` in TypeScript.
- Neue Abhängigkeiten nur mit Begründung im Commit.


## Commits und Dokumentation

Jeder Commit dokumentiert, **was** geändert wurde und vor allem, **warum es so** gelöst wurde. Ein Commit enthält genau eine logische Änderung.

Format (Conventional Commits, auf Deutsch):

```
<typ>(<bereich>): <kurze Zusammenfassung>

Was:
Die Änderung in ein bis drei Sätzen.

Warum:
Das Problem oder die Anforderung dahinter.

Warum so:
Begründung für diesen Lösungsweg.

Alternativen:
Was sonst möglich gewesen wäre und warum es verworfen wurde.
Falls es keine sinnvolle Alternative gab: "Keine".

Auswirkungen:
Migrationen, neue Abhängigkeiten, Einschränkungen, offene Punkte.
Falls nichts davon: "Keine".
```

Typen: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`

Regeln:

- Die Begründung muss zur tatsächlichen Änderung passen. Keine nachträglich erfundenen Alternativen.
- Ist der Grund unklar, vor dem Commit nachfragen.
- Ändert sich Verhalten oder Bedienung, wird die Doku in `docs/` im selben Commit angepasst.

## Vor jedem Commit

1. Tests und Linting laufen fehlerfrei.
2. Keine Schlüssel oder Kundendaten im Diff.
3. Commit-Beschreibung vollständig.

## Offene Punkte

Nicht selbst entscheiden, sondern nachfragen:

- Läuft die Web-App auf einem Server beim Kunden, als gehosteter Dienst oder beides?
- Welche Benutzer dürfen mit welchen Agenten chatten und Wissen hochladen?
- Darf Firmenwissen an API-Agenten gehen, oder braucht es Dokumente mit der Markierung "nur lokal"?
- Sollen Agenten nur antworten oder auch Aktionen ausführen (E-Mails, CRM)?
- Sollen Agenten untereinander Aufgaben weitergeben?