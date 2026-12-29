# Programmierregeln

Diese Regeln gelten für jede Änderung am Code. Sie ergänzen die [CLAUDE.md](CLAUDE.md): Dort stehen Projekt, Tech-Stack, Zusammenarbeit und Dokumentation. Widersprechen sich beide, gilt die CLAUDE.md.

**Die wichtigste Regel:** Code immer so schreiben, dass ihn ein anderer Entwickler problemlos verstehen, testen, erweitern und warten kann.

## Die 5 goldenen Regeln

- **Lesbarkeit:** Der Code ist verständlich.
- **Einfachheit:** Unnötige Komplexität vermeiden.
- **Wiederverwendbarkeit:** Doppelten Code vermeiden.
- **Wartbarkeit:** Der Code lässt sich leicht ändern.
- **Testbarkeit:** Der Code lässt sich überprüfen.

## Vor dem Programmieren

- Erst den vorhandenen Code lesen, dann ändern.
- Bei größeren Aufgaben zuerst einen kurzen Plan zeigen und auf das Okay warten.
- Bei Unklarheiten fragen, nicht raten.

## Beim Programmieren

- Die kleinste Lösung wählen, die die Aufgabe vollständig löst.
- Nur ändern, was zur Aufgabe gehört.
- Vorhandene Funktionen und den Stil im Projekt weiterverwenden.
- Neue Pakete nur nach Rückfrage einbauen.
- Was mehrfach gebraucht wird, kommt in eine gemeinsame Funktion.
- Namen sagen, was gemeint ist, also `total_price` statt `z`. Namen im Code sind englisch wie bisher.
- Einheitlich schreiben: in Python `snake_case`, in TypeScript `camelCase`, Klassen und React-Bausteine in `PascalCase`.
- Code sauber einrücken. Im Backend erledigt das `uv run ruff format .`.
- Eine Funktion erledigt eine Aufgabe, bleibt kurz und ist wenig verschachtelt.
- Zahlen mit besonderer Bedeutung bekommen einen Namen, z. B. `TAX_RATE = 0.19`.
- Kommentare erklären das Warum, nicht das Was.
- Fehler nie verschlucken, sondern abfangen und verständlich anzeigen. Bei falschen Eingaben stürzt nichts ab.

## Module und Dateien

- Programme in kleine, unabhängige Module mit klarer Aufgabe aufteilen.
- Unnötige Abhängigkeiten zwischen Modulen vermeiden.
- Jede Datei hat einen Verantwortungsbereich, bleibt klein und hat einen aussagekräftigen Namen.

## Dokumentation im Code (Pflicht)

Jede neue oder geänderte Datei und Funktion bekommt eine Beschreibung in Doxygen-Schreibweise, auf Englisch wie die Kommentare bisher:

- Datei: `@file` und `@brief`.
- Funktion: `@brief`, dazu `@param`, `@return` und `@throws`, soweit es Parameter, Rückgabewert und mögliche Fehler gibt.

In TypeScript steht sie in `/** … */` darüber, in Python als Docstring:

```ts
/**
 * @brief Adds the tax to a net price.
 * @param netPrice Price without tax in euros.
 * @return Price including tax in euros.
 */
```

```python
def add_tax(net_price: float) -> float:
    """@brief Adds the tax to a net price.

    @param net_price Price without tax in euros.
    @return Price including tax in euros.
    @throws ValueError If the price is negative.
    """
```

Ausnahme: Bei Funktionen mit `@tool` liest das KI-Modell den Docstring als Anleitung. Dort bleibt die bisherige Form mit `Args:`.

## Sicherheit

- Alle Eingaben im Backend prüfen, nicht nur im Frontend.
- Vertrauliche Daten schützen: Passwörter und Schlüssel nie in den Code schreiben, Fehlermeldungen verraten keine internen Details.
- Jede neue Tabelle bekommt Row Level Security, damit keine Firma Daten einer anderen sieht.

## Vor dem Fertigmelden

- Neue Funktionen mit Tests absichern.
- Bei Fehlern erst die Ursache finden, dann beheben und mit einem Test absichern.
- Tests nie löschen oder abschwächen, damit sie bestehen.
- Ehrlich sagen, was getestet wurde und was nicht.
