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

## 2026-12-24: feat(backend): Anmeldung mit Benutzern und Firmen

**Was:** FastAPI-Backend mit Anmeldung, Abmeldung und Abfrage des angemeldeten Benutzers. PostgreSQL speichert Firmen, Benutzer und Sitzungen. Benutzer werden mit `python -m app.create_user` angelegt. Erste Migration. Neue Abhängigkeiten: FastAPI und Uvicorn (Server), SQLAlchemy, psycopg und Alembic (Datenbank und Migrationen), pydantic-settings (Konfiguration), pwdlib mit Argon2 (Passwörter), dazu pytest, httpx, ruff und mypy für die Prüfung. Offen: Begrenzung der Anmeldeversuche vor dem Betrieb im Internet.

**Warum so:** Das Dashboard darf nur nach Anmeldung erreichbar sein, und jeder Benutzer gehört zu einer Firma. Die Sitzung liegt in der Datenbank, der Browser erhält nur ein HttpOnly-Cookie. Eine Abmeldung wirkt so sofort, und die Firma kommt immer aus der Anmeldung. In der Datenbank steht nur der Hash des Sitzungsschlüssels. Alternativen: Asynchrone Datenbankzugriffe: für die wenigen kurzen Abfragen bisher unnötig.

## 2026-12-24: feat(frontend): Leeres Dashboard mit Anmeldung und Navigation

**Was:** Web-App mit Anmeldeseite, Navigation und den Seiten Team, Wissen und Einstellungen. Team und Wissen sind noch leer, die Einstellungen zeigen Firma und Benutzer. `docs/entwicklung.md` beschreibt Aufbau, Start und Tests. Neue Abhängigkeiten: React, React Router (Seiten), Figtree (Schrift), dazu Vite, TypeScript, oxlint, Vitest, jsdom und Testing Library für Entwicklung und Tests.

**Warum so:** Das Dashboard soll leer starten und danach Schritt für Schritt wachsen, zuerst mit dem Marketing-Agenten. Die leeren Plätze in der Teamübersicht sind nicht beschriftet, weil keine Abteilung fest verdrahtet sein soll. Die Schrift wird mitgeliefert, damit der Browser keine fremden Server anspricht. Alternativen: Ein Knopf zum Anlegen von Agenten: weggelassen, weil er noch nichts tun könnte. Systemschriften statt Figtree: verworfen, weil die Seite dann je nach Gerät anders aussieht.

## 2026-12-24: feat(betrieb): Start mit Docker und gemeinsames Image

**Was:** `Dockerfile` baut Frontend und Backend in ein Image, `compose.yaml` startet es lokal mit PostgreSQL. Das Backend liefert dafür das gebaute Frontend aus. README und `docs/entwicklung.md` beschreiben Start und Betrieb. Neue Einstellung `LAPS_FRONTEND_DIR`. `compose.yaml` ist nur für den eigenen Rechner gedacht. Ein Hosting-Anbieter ist noch nicht gewählt.

**Warum so:** Das Dashboard soll sich ohne Einrichtung von Python und Node.js starten und später online stellen lassen. Ein Image unter einer Adresse reicht für Frontend und API, das Anmelde-Cookie funktioniert ohne weitere Freigaben. Die Datenbank nutzt schon das Image mit pgvector, damit sie später nicht gewechselt werden muss. Alternativen: uv aus dem Image von ghcr.io kopieren: verworfen, weil der Download beim Testen scheiterte. uv wird stattdessen über pip installiert.

## 2026-12-24: chore(projekt): main in den Dashboard-Branch übernehmen

**Was:** Die gekürzte `CLAUDE.md` von `main` übernommen und die drei Einträge zum leeren Dashboard auf das neue Format umgestellt.

**Warum so:** Das Format hatte sich auf `main` geändert, während das Dashboard entstand. Ein Merge erhält die schon veröffentlichten Commits des Branches.

## 2026-12-24: feat(login): Anmeldung und Datenbank auf Supabase umstellen

**Was:** Benutzer melden sich über Supabase Auth im Projekt LAPS2 an, Firmen und Profile liegen dort in der Datenbank. Der Server liefert unter `/api/me` Name und Firma. Die eigene Anmeldung mit SQLAlchemy, Alembic und pwdlib entfällt, neu ist `supabase-js` im Frontend.

**Warum so:** Der Projektinhaber möchte Login und Datenbank über Supabase betreiben. Der Server reicht das Token des Benutzers weiter und braucht dadurch weder Datenbank-Passwort noch geheimen Schlüssel. Die Zugriffsregeln der Datenbank trennen die Firmen auch dann, wenn im Server ein Fehler steckt. Die Webseite meldet sich direkt bei Supabase an, damit dessen Begrenzung der Anmeldeversuche pro IP-Adresse greift.

## 2026-12-24: feat(betrieb): Hosting auf Vercel vorbereiten

**Was:** `vercel.json` stellt Webseite und Server gemeinsam unter einer Adresse bereit. `Dockerfile` und `compose.yaml` entfallen. README und `docs/entwicklung.md` beschreiben Aufbau, Start, Zugänge und Hosting.

**Warum so:** Der Projektinhaber hat sich für Vercel entschieden. Vercel baut beide Teile selbst, und eine eigene Datenbank im Container ist mit Supabase nicht mehr nötig. Genutzt wird Vercel Services, weil Webseite und Server so ihre eigenen Abhängigkeiten behalten. Die Funktion ist bei Vercel noch in der Beta-Phase.

## 2026-12-24: docs(betrieb): Veröffentlichung im Hobby-Tarif von Vercel beschreiben

**Was:** `docs/entwicklung.md` erklärt, wer das Vercel-Projekt besitzen und Pull Requests übernehmen muss.

**Warum so:** Vercel prüft im Hobby-Tarif bei privaten Repositorys den Autor des Commits. Bei einem Merge-Commit ist das die Person, die den Pull Request übernimmt.

## 2026-12-24: docs(betrieb): Hinweis zu Vercel an öffentliches Repository anpassen

**Was:** Der Abschnitt „Online stellen“ verlangt keinen Merge durch den Repository-Besitzer mehr.

**Warum so:** Das Repository ist jetzt öffentlich. Die Prüfung des Commit-Autors im Hobby-Tarif von Vercel gilt nur für private Repositorys.

## 2026-12-24: docs(projekt): Aktuellen Tech-Stack in CLAUDE.md ergänzen

**Was:** `CLAUDE.md` hat einen Abschnitt „Tech-Stack“ mit Frontend, Backend, Supabase, Vercel und den Prüfwerkzeugen. Noch nicht festgelegte Teile sind als offen genannt.

**Warum so:** Der Projektinhaber möchte den jetzigen Tech-Stack in `CLAUDE.md` haben. Aufgenommen ist nur, was im Code tatsächlich verwendet wird. Beim Frontend stehen nur Hauptversionen, damit der Abschnitt nicht bei jedem Update veraltet. Befehle bleiben in `docs/entwicklung.md`, damit sie nicht doppelt gepflegt werden.

## 2026-12-24: feat(frontend): Menüpunkt Unternehmen ohne Speichern

**Was:** Neue Seite „Unternehmen“ mit Feldern für Firmenname, Branche, Kurzbeschreibung, Adresse, Webseite, E-Mail-Adresse und Telefon. Die Eingaben werden noch nicht gespeichert, darauf weist die Seite hin.

**Warum so:** Der Projektinhaber möchte die Seite schon sehen, das Speichern soll später folgen. Dafür sind zuerst neue Felder in der Datenbank nötig. Einen Speichern-Knopf gibt es deshalb noch nicht, denn er könnte nichts tun. Der Firmenname ist aus der Anmeldung vorausgefüllt.

## 2026-12-24: feat(unternehmen): Unternehmensdaten speichern

**Was:** Die Seite „Unternehmen“ lädt und speichert Firmenname, Branche, Kurzbeschreibung, Adresse, Webseite, E-Mail-Adresse und Telefon. Neu sind `/api/company` im Backend und eine Migration mit den Feldern und der Zugriffsregel zum Ändern. Die Migration ist in LAPS2 schon ausgeführt.

**Warum so:** Die Angaben sollen erhalten bleiben. Das Backend ermittelt die Firma aus der Anmeldung und nie aus der Anfrage, und die Zugriffsregel der Datenbank sperrt fremde Firmen zusätzlich. Jeder Benutzer darf die Daten seiner Firma ändern, weil es noch keine Rollen gibt. Die Längen sind auch in der Datenbank begrenzt, da die Webseite Supabase grundsätzlich direkt erreichen kann.

## 2026-12-24: feat(chat): Chat mit KI-Modell über API

**Was:** Neue Seite „Chat“ mit laufend erscheinender Antwort. Das Backend leitet Fragen unter `/api/chat` an einen Anbieter mit OpenAI-kompatibler API weiter. Adresse, Modell und Schlüssel kommen aus `LLM_BASE_URL`, `LLM_MODEL` und `LLM_API_KEY`. `docs/entwicklung.md` beschreibt die Einrichtung. Solange die Werte fehlen, meldet der Chat, dass er noch nicht eingerichtet ist.

**Warum so:** Der Projektinhaber möchte den Chat über eine API betreiben, möglichst sicher. Nur das Backend kennt den Schlüssel, und nur angemeldete Benutzer mit Firma können fragen. Modell, Anweisungen und Antwortlänge legt der Server fest, damit Benutzer die Kosten pro Antwort nicht erhöhen können. Das gemeinsame API-Format passt auch zu Ollama, deshalb lässt sich der Anbieter ohne neuen Code wechseln. Der Verlauf wird nicht gespeichert. Ein Limit pro Benutzer und der Zugriff auf Dateien fehlen noch.

## 2026-12-24: feat(nova): KI-Agent mit API-Key und Wissen aus Dateien

**Was:** Der Menüpunkt „Chat“ heißt jetzt „Nova“. In den Einstellungen lassen sich Anbieter (OpenAI, Anthropic, Google, Mistral), API-Key und Modell pro Firma festlegen. Unter „Wissen“ können PDF, Word, Excel, TXT, MD und CSV bis 4 MB hochgeladen und gelöscht werden, Nova beantwortet Fragen daraus. Neu sind eine Migration mit drei Tabellen und zwei Funktionen, die in LAPS2 schon ausgeführt ist, und die Umgebungsvariable `SETTINGS_ENCRYPTION_KEY`. Neue Abhängigkeiten: LangChain mit den Paketen für OpenAI und Anthropic (Agent), cryptography (Verschlüsselung), pypdf, python-docx und openpyxl (Dateien lesen), python-multipart (Hochladen).

**Warum so:** Der Projektinhaber möchte einen Agenten, der Firmendateien kennt und dessen API-Key in den Einstellungen steht. Der Server verschlüsselt den Key, damit ihn weder die Datenbank noch andere Benutzer lesen können. Die Adressen der Anbieter sind fest, damit niemand den Server auf interne Systeme lenken kann. Die Modelle kommen direkt vom Anbieter, weil sich Modellnamen oft ändern und die Abfrage zugleich den Key prüft. Gesucht wird mit der Volltextsuche von PostgreSQL, weil sie ohne zusätzlichen Anbieter auskommt. Der Server sucht zu jeder Frage schon vorab, denn ein kleines Modell nutzte im Test die Werkzeuge nicht zuverlässig. Offen: Suche nach Bedeutung mit Embeddings und ein Limit pro Benutzer.

## 2026-12-24: feat(wissen): Suche nach Bedeutung mit Vektoren

**Was:** Beim Hochladen entstehen zu jedem Textabschnitt automatisch Vektoren, die mit `pgvector` in Supabase liegen. Nova sucht damit nach Bedeutung und nach Wörtern zugleich. Neu sind eine Migration, die in LAPS2 schon ausgeführt ist, und die Umgebungsvariable `EMBEDDING_API_KEY`. Ohne sie wird weiter nur nach Wörtern gesucht.

**Warum so:** Der Projektinhaber möchte ein RAG-System, das ohne Zutun der Nutzer arbeitet. Die Wortsuche allein fand umschriebene Fragen nicht, etwa „Ferien“ statt „Urlaub“. Sie bleibt erhalten, weil sie Namen und Artikelnummern sicher findet. Die Vektoren liegen in Supabase, damit kein weiterer Dienst nötig ist und dieselben Zugriffsregeln die Firmen trennen. Ein zentraler Schlüssel von Mistral wird genutzt, weil nicht jeder Chat-Anbieter Embeddings anbietet und ein Anbieterwechsel einer Firma sonst alle Vektoren ungültig machen würde. Fällt der Anbieter aus, klappt das Hochladen trotzdem, und fehlende Vektoren werden später ergänzt. Mit Mistral selbst wurde noch nicht getestet, nur mit `bge-m3` über Ollama.

## 2026-12-24: feat(team): Mehrere KI-Mitarbeiter mit eigenem Wissen

**Was:** Firmen legen unter „Team“ beliebig viele KI-Mitarbeiter an, jeder erscheint dort als Block. Jeder hat Name, Aufgabe, Anweisungen, Modell, Chat und eigenes Wissen, dazu kennen alle das Firmenwissen. Die Einstellungen enthalten jetzt einen API-Key pro Anbieter. Neu sind zwei Migrationen: Die erste legt `agents` und `api_keys` an und ist in LAPS2 schon ausgeführt. Die zweite entfernt die alte Tabelle `agent_settings`, sobald diese Version online ist. Die README nennt die Webseite und erklärt LAPS kurz.

**Warum so:** Bisher war alles fest auf Nova gebaut. Als Einträge in der Datenbank brauchen neue KI-Mitarbeiter keinen neuen Code, Nova ist nur noch der erste davon. Die Keys gehören zur Firma, damit sie nicht für jeden KI-Mitarbeiter neu eingetragen werden müssen. Welches Wissen ein KI-Mitarbeiter sieht, entscheidet die Datenbank und nicht das Modell. Die Grundregeln bleiben fest im Code, eigene Anweisungen kommen nur dazu. Die alte Tabelle wird erst nachträglich entfernt, damit die vorherige Version bis zur Veröffentlichung weiterläuft. Offen: Rollen, gespeicherte Chatverläufe und lokale Modelle pro KI-Mitarbeiter.

## 2026-12-24: feat(frontend): Firmenname oben im Menü

**Was:** Oben links steht der Firmenname statt „LAPS“, unten links nur noch der Name des Benutzers. In den Einstellungen führt ein Link „Ändern“ zur Seite „Unternehmen“.

**Warum so:** Der Projektinhaber möchte dort den Namen sehen, den die Firma selbst festlegt. Geändert wird er weiter nur auf der Seite „Unternehmen“, damit es eine einzige Stelle dafür gibt. Unten entfällt er, weil er sonst doppelt im Menü stünde. Die Anmeldeseite zeigt weiter „LAPS“, denn vor der Anmeldung ist die Firma nicht bekannt.

## 2026-12-24: refactor(projekt): Ordner in Backend und Frontend aufräumen

**Was:** Die Schnittstellen aus `main.py` liegen jetzt nach Themen getrennt in `backend/app/routes/`, alles zur KI in `backend/app/ai/`. Im Frontend enthält `pages/` nur noch ganze Seiten, wiederverwendete Bausteine liegen in `components/`. Die README erklärt den Aufbau. Am Verhalten der App ändert sich nichts.

**Warum so:** `main.py` enthielt alle Schnittstellen und wäre mit jeder neuen Funktion weiter gewachsen. Der Code wurde wortgleich verschoben, damit sich keine Fehler einschleichen. Die Migrationen bleiben unverändert, weil sie schon ausgeführt sind. `api.ts` und `index.css` bleiben je eine Datei, weil sie noch überschaubar sind.

## 2026-12-24: feat(connections): Beiträge für Facebook und Instagram

**Was:** Jeder KI-Mitarbeiter hat den neuen Bereich „Connections“. Dort verbindet man Facebook-Seiten und Instagram-Konten. Auf Wunsch schreibt der KI-Mitarbeiter im Chat Beiträge, die dort als Entwurf liegen und nach der Freigabe veröffentlicht werden. Für Facebook-Seiten lässt sich „Ohne Freigabe posten“ einschalten. KI-Mitarbeiter lassen sich jetzt auch direkt im Block unter „Team“ löschen, ihre Bilder werden mit entfernt. Neu sind die Umgebungsvariablen `META_APP_ID`, `META_APP_SECRET` und `META_CONFIG_ID` sowie eine Migration, die in LAPS2 schon ausgeführt ist.

**Warum so:** Der Projektinhaber möchte, dass KI-Mitarbeiter selbst Beiträge erstellen und posten. Entwürfe sind der Standard, weil ein falscher Beitrag sofort öffentlich wäre. Aus demselben Grund geht ohne Freigabe höchstens ein Beitrag pro Antwort online, und ein Beitrag mit unklarer Antwort von Meta wird nicht erneut gesendet. Instagram verlangt ein Bild, das bisher ein Mensch hinzufügt. Die Zugangstoken sind verschlüsselt wie die API-Keys. Getestet wurde nur mit einem nachgebauten Meta. Offen: Test mit echten Konten, die Prüfung der App durch Meta, erzeugte Bilder und ein Zeitplan.

## 2026-12-24: feat(frontend): Obere Leiste und lebendigeres Design

**Was:** Oben steht eine gelbe Leiste mit Firmenname, Name des Benutzers und einem Zahnrad für die Einstellungen. Das Menü hat Symbole, jeder KI-Mitarbeiter eine eigene Farbe. Karten liegen auf einem getönten Grund, gelöscht wird über einen Papierkorb, und ein leerer Chat begrüßt den Benutzer.

**Warum so:** Dem Projektinhaber war die Webseite zu schlicht, und er wünschte sich diese Leiste. Gelb, Schwarz und die Schrift bleiben, damit alles zur Anmeldeseite passt. Die Farbe eines KI-Mitarbeiters ergibt sich aus seiner ID, deshalb bleibt sie gleich und muss nicht gespeichert werden. „Einstellungen“ entfällt im Menü, weil es sonst doppelt vorkäme.

## 2026-12-24: feat(connections): Meta-App auf der Webseite einrichten

**Was:** Jede Firma trägt App-ID und App-Geheimcode ihrer Meta-App unter „Connections“ oder „Einstellungen“ ein, eine Anleitung steht daneben. Die Umgebungsvariablen `META_APP_ID`, `META_APP_SECRET` und `META_CONFIG_ID` entfallen. Neu ist die Tabelle `meta_apps`, die Migration ist in LAPS2 schon ausgeführt.

**Warum so:** Der Projektinhaber möchte Facebook und Instagram auf der Webseite einrichten und nicht auf dem Server. Der Geheimcode wird wie die API-Keys verschlüsselt und nie wieder angezeigt. LAPS prüft die Angaben vor dem Speichern bei Meta, damit Tippfehler sofort auffallen. Getestet wurde nur mit einem nachgebauten Meta. Offen: Test mit einer echten App.

## 2026-12-24: feat(connections): Instagram mit Zugangsschlüssel statt Facebook

**Was:** Unter „Connections“ geht es nur noch um Instagram. Man fügt dort einen Zugangsschlüssel aus der eigenen Meta-App ein, eine Anleitung steht daneben. Facebook, „Ohne Freigabe posten“, die Anmeldung über Meta und das Formular für die Meta-App entfallen. Die Datenbank bleibt gleich, die Tabelle `meta_apps` wird nicht mehr genutzt.

**Warum so:** Dem Projektinhaber reicht vorerst Instagram. Neue Apps bei Meta bieten dafür „Unified login“ an, das ohne Facebook-Seite auskommt und einen Schlüssel direkt im Dashboard erzeugt. So entfallen Geheimcode, Weiterleitung und Anmeldeseite. LAPS prüft den Schlüssel beim Einfügen und speichert ihn verschlüsselt. Getestet wurde nur mit einem nachgebauten Instagram. Offen: Test mit einem echten Konto und eine Anmeldung per Knopf für Kunden, die eine geprüfte App braucht.

## 2026-12-24: fix(backend): Fehlenden und falschen Schlüssel unterscheiden

**Was:** Die Meldung zu `SETTINGS_ENCRYPTION_KEY` sagt jetzt, ob der Wert fehlt oder ungültig ist, und nennt dann seine Länge. Leerzeichen am Rand stören nicht mehr. `docs/entwicklung.md` weist darauf hin, dass der Wert in Vercel zum Projekt gehören muss.

**Warum so:** Beim Einrichten stand immer „fehlt“, auch wenn ein falscher Wert eingetragen war. Das machte die Suche schwer. Der Wert selbst erscheint nie in der Meldung. In Vercel war er als geteilte Variable des Teams angelegt, und solche Variablen erreichen ein Projekt erst, wenn sie damit verknüpft sind.

## 2026-12-24: feat(wissen): Inhalt der Dateien ansehen

**Was:** Neben jeder Datei unter „Eigenes Wissen“ und „Wissen“ steht der Knopf „Ansehen“. Er klappt den Text auf, den LAPS aus der Datei gelesen hat. Auf dem Handy stehen die Knöpfe unter dem Dateinamen.

**Warum so:** Der Projektinhaber möchte sehen, was er den KI-Mitarbeitern gibt. Gezeigt wird der gespeicherte Text, weil genau ihn die KI-Mitarbeiter kennen und LAPS die Originaldatei nicht aufbewahrt. So fällt auch auf, wenn eine Datei schlecht gelesen wurde. Wer was sehen darf, entscheiden weiter die Zugriffsregeln der Datenbank. Offen: Originaldateien speichern und herunterladen.

## 2026-12-24: feat(wissen): Originaldateien ansehen und PowerPoint lesen

**Was:** „Ansehen“ öffnet die Datei in einem großen Fenster, so wie sie aussieht: Word als Seiten, PowerPoint als Folien, PDF direkt, Excel als Tabelle. Dort lässt sie sich herunterladen und auf den Text umschalten, den die KI-Mitarbeiter kennen. PowerPoint (.pptx) geht jetzt auch als Wissen. Neu ist der private Bucket `documents` (Migration `document_files`). Mit einem Dokument oder KI-Mitarbeiter werden auch die Originale gelöscht.

**Warum so:** Der Projektinhaber möchte die richtige Datei sehen, nicht nur den Text. Gezeichnet wird im Browser mit `docx-preview`, `@aiden0z/pptx-renderer` und `read-excel-file`, damit keine Datei an einen fremden Dienst geht. Die Bibliotheken sind groß und laden erst beim Öffnen. Fremde Dateien können Skripte enthalten, deshalb verbietet eine Content-Security-Policy fremde Skripte, und unsichere Links werden entfernt. Lässt sich das Original nicht speichern, wird der ganze Upload zurückgenommen. Von älteren Dateien gibt es nur den Text, bis sie neu hochgeladen werden. Kleine Abweichungen von Word und PowerPoint sind möglich, Excel zeigt keine Farben und Diagramme.

## 2026-12-24: docs: Regeln zur Zusammenarbeit in CLAUDE.md

**Was:** Die `CLAUDE.md` hat einen neuen Abschnitt „Zusammenarbeit“: Sprache, Nachfragen vor Push und Datenbankänderungen, Prüfungen vor dem Commit, keine Geheimnisse im Repository und Einrichtung auf der Webseite.

**Warum so:** Diese Regeln galten schon, standen aber nirgends. Jetzt gelten sie auch in neuen Sitzungen und für andere, die mit Claude am Projekt arbeiten. Der Rest der Datei stimmt noch und blieb unverändert.

## 2026-12-25: feat(ki): Nur noch Mistral mit zentralem Key

**Was:** Alle KI-Mitarbeiter nutzen Mistral Small 4 über den EU-Zugang von Mistral, mit einem zentralen Key (`LLM_API_KEY`). OpenAI, Anthropic und Google, die API-Keys der Firmen und die Wahl des Modells entfallen. Der Server läuft in Frankfurt. In den Einstellungen steht, dass Fragen und Textstellen an Mistral gehen. Die Migration `drop_api_keys` ist noch nicht ausgeführt.

**Warum so:** Die App soll an mehrere kleine Betriebe verkauft werden, die keinen eigenen Key besorgen sollen. Ein Anbieter bedeutet weniger Verträge beim Datenschutz. Der EU-Zugang kostet 10 % mehr, aber nur dort sichert Mistral die Verarbeitung in der EU zu. Das Modell hat eine feste Version, weil Mistral mit Eingaben in Vorschau-Modelle trainieren darf. Die Migration löscht die alten Keys und darf erst laufen, wenn diese Version online ist. Offen: Test mit einem echten Key, Nutzungsgrenze pro Firma und EU-Zugang für die Wissenssuche.

## 2026-12-25: feat(kalender): Kalender und geplante Beiträge auf „Unternehmen“

**Was:** „Team“ heißt jetzt „Unternehmen“ und zeigt unter den Kacheln einen Monatskalender mit eigenen Terminen und Einträgen für KI-Mitarbeiter, jeder in seiner Farbe. Für einen KI-Mitarbeiter mit Instagram-Konto lässt sich dort ein Beitrag planen: Er schreibt den Entwurf, ein Mensch fügt ein Bild hinzu und gibt frei, dann geht der Beitrag zur gewählten Zeit von selbst online. Die Firmendaten stehen jetzt in den Einstellungen. Neu sind die Tabelle `events`, die Spalten `title` und `scheduled_at` in `posts`, die Aufgabe `publish-due-posts` und die Umgebungsvariable `SUPABASE_SECRET_KEY`.

**Warum so:** Der Projektinhaber möchte Termine der Firma und Aufgaben der KI-Mitarbeiter an einer Stelle sehen und Beiträge nur nach Freigabe automatisch veröffentlichen. Die Anzeige übernimmt FullCalendar, weil es kostenlos, gepflegt und für verkaufte Produkte erlaubt ist. Den Takt gibt Supabase vor, da Vercel im Hobby-Tarif nur einmal am Tag etwas starten kann. Der Aufruf braucht kein Geheimnis, denn er veröffentlicht nur, was ohnehin freigegeben und fällig ist, und jeden Beitrag nur einmal. Verpasste oder abgelehnte Beiträge werden wieder zum Entwurf, damit nichts verspätet oder doppelt erscheint. Getestet wurde mit nachgebautem Instagram. Offen: Test mit echtem Konto, Wiederholungen und Einträge per Chat.

## 2026-12-25: chore(projekt): main in den Kalender-Branch übernehmen

**Was:** Der Kalender arbeitet jetzt mit dem zentralen Mistral-Modell. Geplante Beiträge schreibt dasselbe Modell wie der Chat, die Fehlermeldungen sind gleich.

**Warum so:** Während der Kalender entstand, kam auf `main` die Umstellung auf Mistral dazu. Beide änderten dieselben Stellen, deshalb wurden sie vor dem Veröffentlichen zusammengeführt und neu geprüft. Die Migration `drop_api_keys` bleibt weiter offen.

## 2026-12-25: feat(kalender): Termine mit „von – bis“ und eigenen Themen

**Was:** Termine haben jetzt Datum, Anfang und Ende. Geplante Beiträge behalten eine feste Uhrzeit. Jede Firma legt eigene Themen mit Farbe an, direkt beim Eintragen oder über „Themen“ am Kalender. Eigene Termine zeigen die Farbe ihres Themas, ohne Thema sind sie grau. Neu sind die Tabelle `topics` und die Spalten `ends_at` und `topic_id` in `events` (Migration `event_end_and_topics`).

**Warum so:** Der Projektinhaber möchte Zeiträume statt einzelner Uhrzeiten und Termine nach Themen unterscheiden. Ein Beitrag geht in einem Moment online, deshalb hat er kein Ende. Vorgegebene Themen gibt es nicht, weil jede Firma andere braucht. Einträge der KI-Mitarbeiter behalten deren Farbe. Wird ein Thema gelöscht, bleiben seine Termine. Die Migration muss laufen, bevor diese Version online geht. Termine über Mitternacht gehen noch nicht.

## 2026-12-25: feat(instagram): Eine Verbindung pro Firma

**Was:** Instagram wird einmal für die ganze Firma verbunden, unter „Einstellungen“. Jeder KI-Mitarbeiter hat unter „Anpassen“ den Schalter „Darf Beiträge für Instagram schreiben“. Der Tab „Connections“ heißt jetzt „Beiträge“ und zeigt nur noch die Beiträge. Die Migration `company_connections` legt die Spalte `writes_posts` an, übernimmt bestehende Verbindungen und führt doppelte zusammen. `drop_connection_agent` entfernt danach die alte Zuordnung.

**Warum so:** Ein Betrieb hat meist ein Instagram-Konto und soll den Zugangsschlüssel nicht für jeden KI-Mitarbeiter neu einfügen. Mehrere Konten bleiben möglich. Der Schalter ist am Anfang aus, damit nur schreibt, wer es soll. Wer schon eine Verbindung hatte, behält das Recht. Wird ein KI-Mitarbeiter gelöscht, bleibt die Verbindung. Die erste Migration muss vor dieser Version laufen und stört die alte nicht, die zweite erst danach. Offen: Test mit einem echten Konto.

## 2026-12-25: feat(kalender): Ganztägige Termine, auch über mehrere Tage

**Was:** Eigene Termine haben ein Häkchen „Ganztägig“. Statt der Uhrzeiten wählt man dann den ersten und letzten Tag, und der Termin steht als ein Balken im Kalender. Neu ist die Spalte `all_day` in `events` (Migration `all_day_events`).

**Warum so:** Der Projektinhaber möchte auch Urlaub oder Messen eintragen. Ein ganztägiger Termin geht von Mitternacht bis Mitternacht nach dem letzten Tag, so reichen die vorhandenen Spalten für Anfang und Ende. Der Kalender lädt jetzt auch Termine, die vor dem gezeigten Monat begonnen haben. Beiträge behalten eine feste Uhrzeit. Die Migration muss laufen, bevor diese Version online geht. Vor dem Veröffentlichen wurde Arams Umstellung auf eine Verbindung pro Firma übernommen und alles neu geprüft.

## 2026-12-28: feat(instagram): Per Knopf bei Instagram anmelden

**Was:** In den Einstellungen ersetzt der Knopf „Mit Instagram verbinden“ das Feld für den Zugangsschlüssel samt Anleitung. Man meldet sich bei Meta mit Instagram oder Facebook an und kommt verbunden zurück. Neu sind die Umgebungsvariablen `META_APP_ID`, `META_APP_SECRET` und `META_CONFIG_ID`. Die Datenbank bleibt gleich.

**Warum so:** Betriebe sollen keine eigene Meta-App anlegen müssen, dafür gibt es jetzt eine zentrale des Betreibers. Genutzt wird weiter „Unified login“: Meta empfiehlt es für neue Anbindungen, und nur das bietet die vorhandene App an. Bestehende Verbindungen laufen damit weiter, und der Schlüssel muss nicht verlängert werden. Nachteil: Der Betrieb muss bei der Anmeldung ein Business-Portfolio auswählen. Der Status der Anmeldung ist verschlüsselt und an die Firma gebunden, damit niemand einer anderen Firma ein Konto unterschiebt. Supabase wertet Rücksprungadressen nicht mehr aus, weil es eine bei Meta abgebrochene Anmeldung für seine eigene hielt. Getestet wurde nur mit einem nachgebauten Meta. Offen: Test mit echtem Konto, Datenschutzerklärung und die Prüfung durch Meta.

## 2026-12-28: feat(chat): Chat-Fenster moderner gestalten

**Was:** Der Chat steht in einer mittigen Spalte, mit persönlicher Begrüßung und Vorschlägen zum Anklicken. Das Eingabefeld ist rund, wächst mit und bleibt im Gespräch unten stehen. Antworten zeigen das Symbol des KI-Mitarbeiters, drei Punkte zeigen, dass er schreibt, und Knopf und eigene Nachrichten haben seine Farbe. Der Kopfbereich ist kleiner, und die Seite scrollt bei neuen Antworten mit.

**Warum so:** Der Projektinhaber fand das Fenster langweilig und ungewohnt, denn es sah aus wie ein Formular. Jetzt ähnelt es bekannten Chats. Ein Vorschlag füllt nur das Feld, damit man den Satz ergänzen kann und nicht ungewollt ein Beitrag entsteht. Der Vorschlag für Instagram erscheint nur bei KI-Mitarbeitern, die Beiträge schreiben dürfen. Server und Datenbank bleiben gleich. Der Verlauf wird weiterhin nicht gespeichert.

## 2026-12-28: feat(darstellung): Zwischen Hell und Dunkel umschalten

**Was:** Oben rechts wechselt ein Knopf zwischen heller und dunkler Darstellung. In den Einstellungen gibt es dazu die Auswahl „Automatisch“, „Hell“ und „Dunkel“. Bei Umschaltern dieser Art, auch beim Eintragen im Kalender, ist die gewählte Option deutlicher zu erkennen.

**Warum so:** Der Projektinhaber möchte die Darstellung für die ganze Web-App wählen können. Bisher entschied allein das Gerät, das bleibt als „Automatisch“ der Standard. Die Farben gab es schon in beiden Varianten, deshalb genügt ein Merkmal am obersten Element der Seite. Die Auswahl liegt im Browser und gilt nur dort, dafür bleibt die Datenbank gleich. `public/theme.js` lädt sie, bevor die Seite gezeichnet wird, damit nicht kurz die falsche Farbe aufblitzt. Es ist eine eigene Datei, weil die Content-Security-Policy keine Skripte direkt in der Seite erlaubt.

## 2026-12-28: fix(kalender): Seite springt beim Blättern nicht mehr

**Was:** Der Kalender ist in jedem Monat gleich hoch und zeigt immer sechs Wochen. An vollen Tagen erscheinen so viele Einträge, wie in das Kästchen passen, der Rest steht hinter „+ weitere“. Die Scrollbar am Seitenrand ist in der ganzen App ausgeblendet. Auf dem Handy steht der Monatsname in einer eigenen Zeile.

**Warum so:** Bisher hing die Höhe von der Zahl der Wochen und der Termine ab. Beim Blättern wurde die Seite deshalb länger oder kürzer, die Knöpfe sprangen, und die Scrollbar kam und ging. Eine feste Höhe behebt die Ursache. Den Projektinhaber störte die Scrollbar auch selbst. Scrollen mit Mausrad, Trackpad und Tastatur geht weiter, nur am Balken ziehen lässt sich nicht mehr. Auf dem Handy verschob die Länge des Monatsnamens die Knöpfe.

## 2026-12-29: feat(beitraege): Beiträge ohne KI schreiben und veröffentlichen

**Was:** Unter „Beiträge“ gibt es bei jedem KI-Mitarbeiter den Knopf „Neuer Beitrag“. Man fügt ein Bild hinzu, schreibt den Text selbst und veröffentlicht nach einer Rückfrage sofort auf Instagram oder speichert einen Entwurf. Neu ist dafür `POST /api/agents/{id}/drafts`. Die Datenbank bleibt gleich.

**Warum so:** Der Projektinhaber möchte auch ohne KI posten und so die Anbindung an Instagram kostenlos testen. Bisher konnte nur die KI einen Entwurf anlegen. Bild hochladen und Veröffentlichen gab es schon und werden wiederverwendet. Der Schalter „Darf Beiträge für Instagram schreiben“ gilt nur für die KI, deshalb geht der Knopf auch, wenn er aus ist. Klappt das Hochladen oder Veröffentlichen nicht, bleibt der Beitrag in der Liste und die Seite nennt den Grund. Offen: Test mit einem echten Konto.

## 2026-12-29: feat(plattformen): Kontoverwaltung und Araz-Testansicht ergänzen

**Was:** Die Einstellungen trennen allgemeine Angaben und Plattformen. Neben Instagram sind sieben weitere Anbindungen mit eigener SQL-Migration vorbereitet. Die Araz-Ansicht zeigt 18 Diagrammvarianten mit Recharts und ermöglicht manuelles Teilen von Text, Bildern und Videos für WhatsApp. Die QR-Übergabe im WLAN gibt es nur lokal.

**Warum so:** Firmen können ihre Zugänge getrennt von der bestehenden Instagram-Veröffentlichung verwalten. Die neuen Anbindungen bleiben bis zur Migration und Einrichtung deaktiviert. Die Testansicht ermöglicht das Ausprobieren mit Beispieldaten. Die Anmeldungen wurden mit simulierten Anbieterantworten geprüft. Tests mit echten Konten und einem Smartphone stehen noch aus.

## 2026-12-29: docs: Programmierregeln anlegen

**Was:** Neu ist `docs/programmierregeln.md` mit Regeln für das Programmieren, die Sicherheit und das Fertigmelden. Die Datei verweist auf die `CLAUDE.md`, und die `CLAUDE.md` bindet sie ein. Am Code der App ändert sich nichts.

**Warum so:** Der Projektinhaber möchte feste Regeln, nach denen Claude Code programmiert. Eine eigene Datei hält die `CLAUDE.md` kurz. Eingebunden ist sie mit `@docs/programmierregeln.md`, weil Claude Code nur so die Regeln bei jedem Start von selbst liest. Was schon in der `CLAUDE.md` steht, wird nicht wiederholt, und bei Widersprüchen gilt die `CLAUDE.md`.

## 2026-12-29: docs: Programmierregeln in den Hauptordner verschieben

**Was:** `programmierregeln.md` liegt jetzt im Hauptordner neben der `CLAUDE.md` statt in `docs/`. Die Verweise in beiden Dateien sind angepasst, die Regeln selbst bleiben gleich.

**Warum so:** Der Projektinhaber möchte die Regeln im allgemeinen Bereich haben. Dort liegen sie direkt neben der `CLAUDE.md`, die sie einbindet.

## 2026-12-29: docs: Programmierregeln erweitern

**Was:** Die `programmierregeln.md` enthält jetzt auch die 5 goldenen Regeln und Regeln zu Namen, Schreibweise, doppeltem Code, festen Zahlen, Modulen, kleinen Dateien und Tests. Neu ist die Pflicht, jede neue oder geänderte Datei und Funktion in Doxygen-Schreibweise zu beschreiben. Am Code der App ändert sich nichts.

**Warum so:** Der Projektinhaber hat die Regeln vorgegeben. Sie sind mit den vorhandenen zusammengeführt, damit nichts doppelt dasteht. Die Beispiele waren in C++, das Projekt nutzt TypeScript und Python, deshalb zeigen die Regeln die Schreibweise dafür. Bestehender Code wird erst ergänzt, wenn er ohnehin geändert wird, damit kein großer Umbau ohne Nutzen für die App entsteht. Funktionen mit `@tool` sind ausgenommen, weil ihr Docstring an das KI-Modell geht und eine andere Form dessen Verhalten ändern könnte.

## 2026-12-29: docs: Neuen Code auf Deutsch schreiben

**Was:** Die `programmierregeln.md` verlangt in neuem Code deutsche Namen und Kommentare, auch in Doxygen-Schreibweise. Die Beispiele sind angepasst. Am Code der App ändert sich nichts.

**Warum so:** Der Projektinhaber möchte alles auf Deutsch lesen. Umlaute in Namen werden umschrieben, damit es mit Werkzeugen und Dateinamen keine Probleme gibt. Schlüsselwörter und Namen aus Bibliotheken lassen sich nicht übersetzen. Vorhandene Namen bleiben vorerst englisch, denn ein Umbenennen betrifft auch Datenbank und Schnittstellen und braucht eine eigene Entscheidung. Bis dahin stehen englische und deutsche Namen nebeneinander.

## 2026-12-30: merge: Gemeinsame Programmierregeln aus main übernehmen

**Was:** Die gemeinsamen Programmierregeln, der Verweis in CLAUDE.md und die Einträge beider Entwicklungsstände wurden zusammengeführt.

**Warum so:** Damit gelten für die weitere Arbeit auf diesem Branch dieselben Regeln wie auf main. Die bisherige Vorgabe zur Paketstruktur bleibt erhalten.

## 2026-12-30: feat(plattformen): Hilfetexte über Fragezeichen einblenden

**Was:** Bei allen neun Plattformen öffnet und schließt ein Fragezeichen die passende Erklärung. Ein Test prüft das Verhalten für jede Plattform.

**Warum so:** Die Übersicht bleibt kompakt. Wer ein Konto einrichten möchte, kann die Voraussetzungen direkt neben dem Plattformnamen nachlesen.

## 2026-12-30: feat: KI-Anbindungen, Plattformtests und FFmpeg-Videotest ergänzen

**Was:** Die Einstellungen bieten eine Modellauswahl und Verbindungstests für KI-Anbieter und Plattformkonten. In der Araz-Ansicht lassen sich Bilder in ein WebM-Video umwandeln. Hinzu kommen Tests, die vorbereitete Datenbankmigration für KI-Zugänge, das Entwicklungshandbuch mit Bildern, die Codex-Regeln und die Bausteinübersicht.

**Warum so:** Firmen können Zugänge testen, bevor sie den Chat umstellen. Die Speicherung bleibt bis zur Einrichtung gesperrt. Der gemeinsame Videobaustein lässt sich später für KI-Mitarbeiter nutzen. Ein Einrichtungsskript hält die plattformspezifischen FFmpeg-Programmdateien aus Git heraus.

## 2026-12-30: feat: Bausteinkatalog und wiederverwendbare Testansichten ergänzen

**Was:** Die Araz-Ansicht erklärt 114 Anforderungen aus 13 Bereichen und 26 weitere Einträge. Der Katalog verlinkt Tests, nennt mögliche KI-Aufgaben und macht offene Kosten- und Lizenzfragen sichtbar. Neu sind Grafikeditor, Ablaufplan, deutsche Texterkennung, Tabellen, QR-Codes, Bildzuschnitt, Markdown, Dashboard-Kacheln und sortierbare Listen. Die Bausteinübersicht und die mitgelieferten Lizenztexte wurden ergänzt.

**Warum so:** Die Bausteine lassen sich getrennt von den Beispieldaten wiederverwenden. Vorhandene Lösungen haben Vorrang vor doppelten Paketen. Die Texterkennung verarbeitet Bilder direkt im Browser mit lokal ausgelieferten Sprachdaten. Die Testansichten führen keine automatischen KI-Aufträge aus.
