# Entwicklung

## Aufbau

- `frontend/`: Webseite mit React, TypeScript und Vite
  - `src/pages/`: eine Datei pro Seite
  - `src/components/`: Bausteine, aus denen die Seiten bestehen
- `backend/`: Server mit FastAPI
  - `app/routes/`: Schnittstellen unter `/api`, eine Datei pro Thema
  - `app/ai/`: KI-Mitarbeiter, Modell, Embeddings und das Lesen von Dateien
  - `app/social/`: Beiträge und die Anbindung an Instagram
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

## FFmpeg im Projekt einrichten

Unter **Araz-Ansicht → FFmpeg** erstellt LAPS aus einem bis vier Bildern ein stummes WebM-Video mit 640 × 360 Pixeln. Die Dauer beträgt je Bild eine bis fünf Sekunden. Nur das Backend braucht FFmpeg. Die Nutzer der Webseite müssen nichts installieren.

Nach Freigabe einmal pro Backend im Ordner `backend` ausführen und danach das Backend starten oder neu starten.

- Linux oder Windows mit x86-64 und vorhandener Python-Projektumgebung nutzen `uv run --no-sync python ffmpeg_einrichten.py`.
- Für die Linux-Version unter Windows mit vorhandenem WSL gilt `uv run --no-sync python ffmpeg_einrichten.py --wsl`.

Das Skript prüft die SHA-256-Summe des festgelegten Archivs und legt nur das Programm in `backend/.ffmpeg/` ab. Es verändert weder den Systemsuchpfad noch die Installation anderer Projekte. Git ignoriert diesen Ordner. Falls das versionierte Archiv nicht mehr angeboten wird, erst eine neue Version einschließlich Lizenz und Prüfsumme prüfen.

Die gemeinsame Funktion `app.video.video_erstellen` verarbeitet Bildpunkte im Arbeitsspeicher. Die angemeldete Webansicht verwendet `POST /api/video?sekunden=2`. KI-Mitarbeiter erhalten dadurch noch keinen automatischen Zugriff. Vor einer Online-Veröffentlichung die Einrichtung im Server-Build sowie Größen- und Laufzeitgrenzen prüfen. Ein Git-Push allein richtet FFmpeg dort nicht ein.

## KI-Mitarbeiter einrichten

KI-Mitarbeiter legt jede Firma selbst unter **Unternehmen** an, neuer Code ist dafür nicht nötig. Jeder hat Name, Aufgabe, Anweisungen, Chat und eigenes Wissen, gespeichert in der Tabelle `agents`. Nova ist der erste Eintrag. Alle nutzen denselben Agenten in `backend/app/ai/agent.py`, gebaut mit LangChain, das intern LangGraph nutzt. Die Grundregeln stehen dort fest, die Anweisungen einer Firma kommen dazu.

### Einmalig: Schlüssel für die Verschlüsselung

Der Server verschlüsselt die Zugangsschlüssel für Instagram mit `SETTINGS_ENCRYPTION_KEY`. Einen neuen Wert erzeugt:

```sh
cd backend
uv run python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

Auf dem eigenen Rechner steht er in `backend/.env` (`SETTINGS_ENCRYPTION_KEY=...`), online in Vercel im Projekt (nicht beim Team unter **Shared**) unter **Settings > Environment Variables** als **Sensitive** und nur für **Production**. Überall, wo dieselbe Datenbank genutzt wird, muss derselbe Wert stehen. Geht er verloren, müssen die Firmen ihre Konten neu verbinden. Er gehört nie ins Repository.

### Modell

Standardmäßig nutzen die KI-Mitarbeiter Mistral Small 4 über einen zentralen API-Key. Die Firmen müssen nichts einrichten. Das Backend liest dafür:

- `LLM_API_KEY`: geheimer Schlüssel für das zentrale Modell. Es darf derselbe sein wie `EMBEDDING_API_KEY`.
- `LLM_BASE_URL` und `LLM_MODEL`: nur für ein anderes Modell nötig. Standard ist `mistral-small-2603` über den EU-Zugang `https://api.eu.mistral.ai/v1`. Er kostet 10 % mehr, aber nur dort sichert Mistral die Verarbeitung in der EU zu. Keine Vorschau-Modelle eintragen, denn mit deren Eingaben darf Mistral trainieren.

Der Schlüssel steht wie `SETTINGS_ENCRYPTION_KEY` in `backend/.env` und in Vercel. Bei Mistral das Training ausschalten und ein Ausgabenlimit setzen, denn die App begrenzt die Nutzung pro Firma noch nicht.

Jeder Anbieter mit OpenAI-kompatibler API passt, zum Entwickeln auch Ollama (Standard-Port 11434). Ollama braucht keinen echten Schlüssel, das Feld darf aber nicht leer sein:

```sh
cd backend
LLM_BASE_URL=http://localhost:11434/v1 LLM_MODEL=qwen3:4b-instruct LLM_API_KEY=ollama uv run uvicorn app.main:app --reload
```

### Wissen

Dateien unter **Wissen** kennen alle KI-Mitarbeiter der Firma. Dateien unter **Eigenes Wissen** kennt nur der jeweilige KI-Mitarbeiter. Das trennt die KI-Mitarbeiter, nicht die Benutzer: Jeder in der Firma kann alle Dateien verwalten.

Es lassen sich PDF, Word (.docx), Excel (.xlsx), PowerPoint (.pptx), TXT, MD und CSV bis 4 MB hochladen, denn Vercel nimmt höchstens 4,5 MB pro Anfrage an. Die KI-Mitarbeiter arbeiten mit dem Text. Das Original liegt im privaten Bucket `documents` unter `Firma/Dokument` und wird beim Ansehen im Browser gezeichnet, ohne fremden Dienst. Dateien von vor dem 24.12.2026 haben nur ihren Text, bis man sie neu hochlädt. Damit kein Skript aus einer Datei läuft, setzt der Build in `vite.config.ts` eine Content-Security-Policy. Eingescannte Seiten ohne Text gehen nicht.

Zu jeder Frage sucht der Server passende Textstellen und gibt sie dem Modell mit. Zusätzlich kann der KI-Mitarbeiter selbst suchen und ganze Dateien lesen. Gesucht wird nach Wörtern (Volltextsuche von PostgreSQL) und nach Bedeutung (Vektoren mit `pgvector`), beide Ergebnisse werden zusammengeführt.

Die Vektoren entstehen beim Hochladen mit einem zentralen Embedding-Modell, unabhängig vom Modell im Chat. Das Backend liest dafür:

- `EMBEDDING_API_KEY`: geheimer Schlüssel von Mistral. Ohne ihn wird nur nach Wörtern gesucht.
- `EMBEDDING_BASE_URL` und `EMBEDDING_MODEL`: nur für einen anderen Anbieter nötig, Standard ist Mistral mit `mistral-embed`. Das Modell muss 1024 Werte liefern, mit Ollama zum Beispiel `bge-m3`.

Der Schlüssel steht wie `SETTINGS_ENCRYPTION_KEY` in `backend/.env` und in Vercel. Fehlen Vektoren, etwa weil der Schlüssel erst später kam oder ein Limit erreicht war, werden sie beim nächsten Hochladen und Chatten ergänzt. Nach einem Wechsel des Modells entstehen alle Vektoren so neu. Deshalb überall, wo dieselbe Datenbank genutzt wird, dasselbe Modell einstellen.

Der gesamte Text der hochgeladenen Dateien und jede Suche gehen an den Anbieter der Embeddings.

Fragen, Verlauf und gefundene Textstellen gehen an den eingestellten Anbieter. LAPS speichert den Verlauf nicht.

### Instagram

Jede Firma verbindet ihre Instagram-Konten einmal unter **Einstellungen**. Welche KI-Mitarbeiter dafür schreiben, legt bei jedem unter **Anpassen** der Schalter **Darf Beiträge für Instagram schreiben** fest (`writes_posts` in `agents`), am Anfang ist er aus. Im Chat schreibt ein KI-Mitarbeiter auf Wunsch Beiträge und legt sie unter **Beiträge** als Entwurf ab. Wird er gelöscht, bleibt das Konto verbunden. Ein Mensch fügt ein Bild hinzu und gibt sie frei. Ohne KI geht es dort über **Neuer Beitrag**: Bild und Text selbst eingeben, dann sofort veröffentlichen oder als Entwurf speichern. Nötig ist ein professionelles Konto (Business oder Creator), aber keine Facebook-Seite.

Verbunden wird mit dem Knopf **Mit Instagram verbinden**: Der Benutzer meldet sich auf einer Seite von Meta mit Instagram oder Facebook an („Instagram API with Unified Login“), wählt sein Business-Portfolio und sein Konto und kommt nach `/einstellungen/instagram` zurück. LAPS tauscht den mitgeschickten Code gegen einen Zugangsschlüssel. Das Passwort sieht nur Meta.

Dafür braucht der Betreiber einmalig eine App bei Meta, die für alle Firmen gilt:

1. Bei Facebook anmelden, sich [als Entwickler registrieren](https://developers.facebook.com/async/registration) und [eine App anlegen](https://developers.facebook.com/apps/creation/), mit dem Anwendungsfall „Messaging und Content auf Instagram verwalten“. Sie muss zu einem Business-Portfolio gehören.
2. **Anwendungsfälle > Anpassen > API setup with Unified login** öffnen und unter **Configure your app** eine Konfiguration erstellen: Zugriffstoken **System-user access token**, Ablauf **nie**, mit `instagram_basic` und `instagram_content_publish`. Die Berechtigungen für Werbung (`ads_…`) entfernen. Dann **Use this configuration** wählen.
3. Als **Redirect URL** `https://laps-blush.vercel.app/einstellungen/instagram` eintragen und speichern. Die Adresse muss genau stimmen, auch ohne Schrägstrich am Ende.
4. In Vercel eintragen und danach neu veröffentlichen: `META_APP_ID` und `META_APP_SECRET` (als **Sensitive**) aus **App-Einstellungen > Allgemeines**, dazu `META_CONFIG_ID`. Die steht in der **Login URL** hinter `config_id=`.
5. Zum Testen das eigene Konto unter **Zugriffstoken generieren** als **Instagram-Tester** hinzufügen und die Einladung bei Instagram annehmen: **Einstellungen > Website permissions > Apps and websites > Tester Invites**.

Bis Meta die App geprüft hat (**Advanced Access** für jede Berechtigung der Konfiguration), geht das nur mit Personen, die eine Rolle in der App haben. Für die Prüfung verlangt Meta ein bestätigtes Unternehmen, eine Datenschutzerklärung und ein Video des Ablaufs. Eine Datenschutzerklärung gibt es in LAPS noch nicht.

Die Zugangsschlüssel liegen verschlüsselt in `connections`, Bilder im privaten Bucket `post-images`. Ein Schlüssel läuft nicht ab, wenn die Konfiguration das so festlegt. Entfernt die Firma die App aus ihrem Portfolio, meldet LAPS das beim Veröffentlichen, und sie verbindet das Konto neu. Instagram bekommt für ein Bild einen Link, der nach einer Stunde abläuft. Antwortet Instagram beim Veröffentlichen nicht eindeutig, bleibt der Beitrag auf „Unklar“ und wird nicht erneut gesendet, damit nichts doppelt erscheint.

### Weitere Plattformen verbinden

Unter **Einstellungen → Plattformen** verwaltet eine Firma ihre Konten. Instagram behält seine bisherigen Tabellen und Anmeldeadressen. Die weiteren Verbindungen dienen zunächst zur Kontoverwaltung. Automatisches Veröffentlichen und die Erneuerung abgelaufener Zugänge sind dafür noch nicht eingerichtet.

1. Erst nach Freigabe die Migration `20261229090000_platform_accounts.sql` in Supabase ausführen. Bis dahin bleibt `PLATFORM_ACCOUNTS_ENABLED` ausgeschaltet.
2. Der Betreiber setzt den vorhandenen `SETTINGS_ENCRYPTION_KEY` und `PLATFORM_ORIGIN` (öffentliche HTTPS-Adresse der jeweiligen LAPS-Umgebung ohne Pfad). Für lokale Tests ist auch `http://localhost:5173` möglich, sofern der Anbieter es akzeptiert.
3. Für jede Anbieter-App die Rücksprungadresse aus `PLATFORM_ORIGIN` und dem Pfad in der Tabelle registrieren. Die App-Zugänge des Betreibers gehören lokal in `backend/.env` und online in die geschützten Servereinstellungen. Keine Zugangsdaten ins Repository schreiben.
4. Nach der Migration `PLATFORM_ACCOUNTS_ENABLED=true` setzen und den Server neu starten. Anbieter ohne App-Zugänge bleiben deaktiviert.

| Plattform | Rücksprungpfad | Betreiberzugänge | Angeforderter Zugriff |
| --- | --- | --- | --- |
| Facebook-Seiten | `/einstellungen/plattformen/facebook` | `FACEBOOK_CLIENT_ID`, `FACEBOOK_CLIENT_SECRET` | `pages_show_list` |
| LinkedIn-Profil | `/einstellungen/plattformen/linkedin` | `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` | `openid profile` |
| Google Unternehmensprofil | `/einstellungen/plattformen/google` | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | `business.manage` |
| YouTube | `/einstellungen/plattformen/youtube` | dieselben Google-Zugänge | `youtube.readonly` |
| TikTok | `/einstellungen/plattformen/tiktok` | `TIKTOK_CLIENT_ID` (Client Key), `TIKTOK_CLIENT_SECRET` | `user.info.basic` |
| Threads | `/einstellungen/plattformen/threads` | `THREADS_CLIENT_ID`, `THREADS_CLIENT_SECRET` | `threads_basic` |

Die Anmeldung übernimmt die vom Anbieter auf der ersten Ergebnisseite zurückgegebenen Konten. Bei Google werden Profilkonten und keine einzelnen Standorte gespeichert. Telegram verbindet die Firma direkt mit Bot-Token und Kanalnamen oder Kanal-ID. Der Bot braucht das Recht, im Kanal zu posten. WhatsApp-Status bleibt manuell.

**Trennen** entfernt den gespeicherten Zugang für die Firma aus LAPS. Zum vollständigen Widerruf auch die Freigabe beim Anbieter entfernen. Vor dem produktiven Einsatz jede Verbindung mit einem Testkonto prüfen.

### Kalender und geplante Beiträge

Unter den Kacheln auf **Unternehmen** steht der Kalender, gezeichnet mit [FullCalendar](https://fullcalendar.io/) (kostenlose Pakete, MIT-Lizenz). Eigene Termine und Vormerkungen für KI-Mitarbeiter liegen mit Anfang und Ende in `events` (ganztägige von Mitternacht bis Mitternacht nach dem letzten Tag), geplante Beiträge in `posts` mit `scheduled_at`. Jede Firma legt eigene Themen mit Farbe an (`topics`), beim Eintragen oder über **Themen**. Ein eigener Termin zeigt die Farbe seines Themas, ohne Thema ist er grau.

Einen geplanten Beitrag schreibt der KI-Mitarbeiter als Entwurf. Ein Mensch fügt ein Bild hinzu und gibt ihn frei, erst dann geht er zur gewählten Zeit online. Lehnt Instagram ab oder ist der Zeitpunkt mehr als eine Stunde vorbei, wird er wieder zum Entwurf und zeigt den Grund an.

Den Takt gibt Supabase vor, weil Vercel im Hobby-Tarif nur einmal am Tag etwas starten kann: Die Aufgabe `publish-due-posts` (`pg_cron`) ruft jede Minute `/api/posts/publish-due` auf, wenn ein freigegebener Beitrag fällig ist. Die Adresse der Webseite steht in der Migration `publish_due_posts` und muss bei einem Umzug angepasst werden. Kostenlose Supabase-Projekte pausieren nach einer Woche ohne Nutzung, dann geht auch nichts online.

Dabei ist niemand angemeldet. Der Server braucht deshalb einmalig `SUPABASE_SECRET_KEY`: in Supabase unter **Settings > API Keys** den geheimen Schlüssel (`sb_secret_…`) kopieren und in Vercel wie `SETTINGS_ENCRYPTION_KEY` eintragen, danach neu veröffentlichen. Er umgeht die Zugriffsregeln der Datenbank und gehört nie ins Repository. Fehlt er, lassen sich Beiträge planen, aber nicht freigeben.

Aus früheren Versionen stammen die Tabelle `meta_apps` und die Spalte `auto_publish` in `connections`. Der Code nutzt sie nicht mehr. Die Migration `company_connections` muss vor der Version mit einer Verbindung pro Firma laufen, `drop_connection_agent` danach.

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

## Optionale KI-Anbindungen

Unter **Einstellungen → KI-Anbindungen** können angemeldete Nutzer einen eigenen Schlüssel für Mistral, OpenAI, Google Gemini oder Anthropic Claude testen. Testen und Speichern kosten je eine kurze Modellanfrage ohne Firmendaten. Im Chat erhält der ausgewählte Anbieter auch Verlauf, passende Wissensinhalte und Werkzeugergebnisse. Vor der Umstellung die Datenverarbeitung beim Anbieter prüfen.

1. Nach Freigabe `supabase/migrations/20261230120000_ki_anbindungen.sql` in LAPS2 ausführen.
2. Den vorhandenen `SETTINGS_ENCRYPTION_KEY` auf dem Server nutzen. Nicht ersetzen, sonst werden gespeicherte Zugänge unlesbar. Den Schlüssel niemals ins Frontend eintragen.
3. Im Backend `KI_ANBINDUNGEN_AKTIV=true` setzen und neu starten. Ohne Freischaltung bleibt nur der Test verfügbar.

Alle angemeldeten Firmenmitglieder können die Zugänge ihrer Firma verwalten. Verbinden speichert einen verschlüsselten Schlüssel pro Anbieter. Erst die Wahl als Chat-Standard schaltet die Firma um. Änderungen am aktiven Zugang gelten sofort. Bei Störungen wechselt LAPS nicht selbstständig den Anbieter. Trennen des aktiven Zugangs stellt den LAPS-Standard wieder her. Wissenssuche und Beitragsentwürfe behalten ihre zentrale Konfiguration.

## Online stellen

Vercel veröffentlicht jeden Stand von `main` und erstellt für jeden Pull Request eine Vorschau. Umgebungsvariablen brauchen nur die KI-Mitarbeiter (`LLM_API_KEY`, `EMBEDDING_API_KEY`) Instagram (`SETTINGS_ENCRYPTION_KEY`, `META_APP_ID`, `META_APP_SECRET`, `META_CONFIG_ID`) und geplante Beiträge (`SUPABASE_SECRET_KEY`). Der Server läuft in Frankfurt (`regions` in `vercel.json`).

Das Vercel-Projekt muss der Besitzer des Repositorys anlegen, solange es zu einem persönlichen GitHub-Konto gehört. Das Repository ist öffentlich. Würde es wieder privat, veröffentlicht Vercel im Hobby-Tarif nur Commits des Besitzers.

Supabase begrenzt die Anmeldeversuche pro IP-Adresse. Die Registrierung für Fremde muss in Supabase unter **Authentication > Sign In / Providers** ausgeschaltet sein (**Allow new users to sign up**).
