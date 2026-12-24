# Commit-Dokumentation

Jeder Commit ergänzt hier unten einen Eintrag. Das Format steht in `CLAUDE.md`.

## 2026-12-24: Initial commit

**Was:** Repository mit `README.md` angelegt.

**Warum so:** Im Commit wurde keine Begründung festgehalten.

## 2026-12-24: docs(projekt): Projektrichtlinien in Claude.md ergänzen

**Was:** `Claude.md` mit Projektbeschreibung, vorgeschlagenem Tech-Stack, Sicherheits-, Code- und Commit-Regeln sowie offenen Punkten hinzugefügt.

**Warum so:** Die Vorgaben für die Entwicklung waren nicht versioniert. Eine Datei im Wurzelverzeichnis hält sie an einem Ort zusammen und versioniert sie gemeinsam mit dem Code.

## 2026-12-24: docs(projekt): Claude.md in CLAUDE.md umbenennen

**Was:** `Claude.md` heißt jetzt `CLAUDE.md`. Der Inhalt ist unverändert.

**Warum so:** Claude Code sucht nach `CLAUDE.md`. Auf Dateisystemen mit Unterscheidung von Groß- und Kleinschreibung, z. B. unter Linux, wird `Claude.md` nicht automatisch geladen. Die Umbenennung braucht keine weitere Konfiguration.

## 2026-12-24: docs(projekt): Abschnitte zu Commit-Prüfung und offenen Punkten entfernen

**Was:** Die Abschnitte „Vor jedem Commit“ und „Offene Punkte“ aus `CLAUDE.md` entfernt.

**Warum so:** Vom Projektinhaber so entschieden. Ein näherer Grund wurde nicht genannt. Die offenen Fragen selbst sind damit nicht beantwortet.

## 2026-12-24: docs(projekt): Commit-Dokumentation in docs/commits.md anlegen

**Was:** `docs/commits.md` angelegt und die bisherigen Commits nachgetragen.

**Warum so:** Zu jedem Commit soll die Dokumentation ergänzt werden. Eine fortlaufende Datei macht die Änderungen und ihre Gründe ohne Git lesbar.

## 2026-12-24: docs(projekt): CLAUDE.md kürzen und Commit-Dokumentation anpassen

**Was:** `CLAUDE.md` auf die Projektbeschreibung und die Regel zur Commit-Dokumentation gekürzt. Web-App-Details, Tech-Stack, Sicherheits- und Code-Regeln sowie das bisherige Commit-Format sind entfallen. `docs/commits.md` auf das neue Format umgestellt.

**Warum so:** Die Kürzung hat der Projektinhaber vorgenommen, ein näherer Grund wurde nicht genannt. Die neue Regel verlangt Einträge mit „Was“ und „Warum so“, die unten angefügt werden. Damit die Datei einheitlich bleibt, wurden auch die älteren Einträge umgestellt.
