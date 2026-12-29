# Programmierregeln

Diese Regeln gelten für jede Änderung am Code. Sie ergänzen die [CLAUDE.md](../CLAUDE.md): Dort stehen Projekt, Tech-Stack, Zusammenarbeit und Dokumentation. Widersprechen sich beide, gilt die CLAUDE.md.

## Vor dem Programmieren

- Erst den vorhandenen Code lesen, dann ändern.
- Bei größeren Aufgaben zuerst einen kurzen Plan zeigen und auf das Okay warten.
- Bei Unklarheiten fragen, nicht raten.

## Beim Programmieren

- Die kleinste Lösung wählen, die die Aufgabe vollständig löst.
- Nur ändern, was zur Aufgabe gehört.
- Vorhandene Funktionen und den Stil im Projekt weiterverwenden.
- Neue Pakete nur nach Rückfrage einbauen.
- Klare Namen und kurze Funktionen. Kommentare erklären das Warum.
- Fehler nie verschlucken, sondern verständlich anzeigen.

## Sicherheit

- Alle Eingaben im Backend prüfen, nicht nur im Frontend.
- Jede neue Tabelle bekommt Row Level Security, damit keine Firma Daten einer anderen sieht.

## Vor dem Fertigmelden

- Bei Fehlern erst die Ursache finden, dann beheben und mit einem Test absichern.
- Tests nie löschen oder abschwächen, damit sie bestehen.
- Ehrlich sagen, was getestet wurde und was nicht.
