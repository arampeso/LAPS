# LAPS – Die wichtigsten Bausteine

**Stand 30.12.2026** · Auf diesem Rechner installiert oder im Projekt enthalten.

| Nr. | Baustein | Wofür nutzen wir ihn? | Version | Lizenz | Gewerblich erlaubt? |
| ---: | --- | --- | --- | --- | --- |
| 1 | Recharts | Diagramme anzeigen | 3.11.3 | MIT | Ja |
| 2 | FullCalendar React | Termine im Kalender verwalten | 7.2.0 | MIT | Ja |
| 3 | React | Benutzeroberfläche darstellen | 19.3.1 | MIT | Ja |
| 4 | React Router | Zwischen Seiten wechseln | 8.5.5 | MIT | Ja |
| 5 | Figtree (Fontsource) | Schrift der Webseite | 5.3.1 | OFL-1.1 | Ja |
| 6 | Supabase JS | Anmelden und auf Firmendaten zugreifen | 2.121.0 | MIT | Ja |
| 7 | LangChain | KI-Mitarbeiter und ihre Werkzeuge steuern | 1.7.1 | MIT | Ja |
| 8 | langchain-openai | KI-Modelle mit LAPS verbinden | 1.8.11 | MIT | Ja |
| 9 | docx-preview | Word-Dateien anzeigen | 0.4.1 | Apache-2.0 | Ja |
| 10 | read-excel-file | Excel-Dateien anzeigen | 9.3.32 | MIT | Ja |
| 11 | @aiden0z/pptx-renderer | PowerPoint-Dateien anzeigen | 1.4.0 | Apache-2.0 | Ja |
| 12 | pypdf | PDF-Dateien lesen | 7.4.2 | BSD-3-Clause | Ja |
| 13 | python-docx | Word-Dateien lesen | 1.2.0 | MIT | Ja |
| 14 | openpyxl | Excel-Dateien lesen | 3.1.5 | MIT | Ja |
| 15 | python-pptx | PowerPoint-Dateien lesen | 1.0.2 | MIT | Ja |
| 16 | cryptography | Zugangsschlüssel verschlüsseln | 51.0.1 | Apache-2.0 oder BSD-3-Clause | Ja |
| 17 | FastAPI | Anfragen der Webseite auf dem Server bearbeiten | 0.168.4 | MIT | Ja |
| 18 | Font Awesome Free | Logos der Plattformen anzeigen | 6.7.2 | CC BY 4.0 | Ja, Markenrechte beachten |
| 19 | [FFmpeg](https://ffmpeg.org/legal.html) | Aus Bildern ein WebM-Video erstellen | N-131092-gd54a7f7220 | [LGPL 3 oder neuer](https://opensource.org/license/lgpl-3-0) | Ja, als separates Serverprogramm |
| 20 | [Konva.js](https://konvajs.org/) | Bilder, Logos, Text und Formen zu Beiträgen gestalten | 10.14.0 | [MIT](frontend/public/konva-LICENSE.txt) | Ja |
| 21 | [React Flow](https://reactflow.dev/) | Arbeitsabläufe zeichnen und Schritte verbinden | 12.10.0 | MIT | Ja |
| 22 | [Tesseract.js](https://github.com/naptha/tesseract.js) | Deutschen Text auf Bildern erkennen | 7.0.0 | Apache-2.0 | Ja |
| 23 | [TanStack Table](https://tanstack.com/table/) | Tabellen durchsuchen, sortieren und durchblättern | 8.21.3 | MIT | Ja |
| 24 | [QRCode](https://github.com/soldair/node-qrcode) | QR-Codes für Texte und Links erstellen | 1.5.4 | MIT | Ja |
| 25 | [React Easy Crop](https://github.com/ValentinH/react-easy-crop) | Fotos drehen und für Beiträge zuschneiden | 6.3.0 | MIT | Ja |
| 26 | [Markdown-it](https://github.com/markdown-it/markdown-it) | Texte mit Überschriften, Listen und Tabellen anzeigen | 15.3.0 | MIT | Ja |
| 27 | [GridStack](https://github.com/gridstack/gridstack.js) | Kacheln im Dashboard verschieben und vergrößern | 14.2.0 | MIT | Ja |
| 28 | [SortableJS](https://github.com/SortableJS/Sortable) | Aufgabenlisten durch Ziehen umsortieren | 1.15.7 | MIT | Ja |

**„Ja“** bedeutet, dass die Lizenz den Einsatz im verkauften LAPS ohne Lizenzgebühr erlaubt, wenn wir die Bedingungen einhalten. Online-Dienste wie Supabase und KI-Anbieter können separat Geld kosten. Die Prüfung aller Hilfspakete für den Verkauf steht noch aus.

<details>
<summary>Welche Bedingungen gelten beim Verkauf?</summary>

- GridStack und SortableJS wurden am 30.12.2026 für die Testansichten „Kacheln“ und „Sortieren“ geprüft. Beide Pakete sind ohne kostenpflichtige Dienste nutzbar und haben keine zusätzlichen Pflichtpakete zur Laufzeit. Die MIT-Hinweise stehen in der [Lizenzsammlung](frontend/public/bausteine-LIZENZEN.txt).

- Die Bausteine 21 bis 26 wurden am 30.12.2026 für den Einsatz im Browser geprüft. Die verwendeten Funktionen benötigen keinen Bezahldienst. Die [Lizenztexte und Urheberhinweise](frontend/public/bausteine-LIZENZEN.txt) mit ausliefern. Für die Texterkennung nutzt LAPS das [deutsche Sprachmodell](https://github.com/tesseract-ocr/tessdata_fast) lokal im Browser.

- Konva.js wurde am 30.12.2026 für den Grafikeditor im Browser geprüft. Die [Lizenz des Projekts](https://github.com/konvajs/konva/blob/master/LICENSE) erlaubt den gewerblichen Einsatz ohne Gebühr. LAPS liefert den Lizenztext mit Urheberhinweisen aus. Der Editor benötigt keine kostenpflichtigen Zusatzpakete oder externen Dienste.

- FFmpeg läuft als eigenes Programm im Backend. Der Browser erhält nur das Video. Der [geprüfte Build](https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases/tag/autobuild-2026-12-29-12-42) wird nicht mit dem Quellcode ausgeliefert. Vor Weitergabe der Programmdatei an Kunden die Lizenztexte, die Bereitstellung des passenden Quellcodes und die Rechte an den verwendeten Videoformaten prüfen.

- [MIT](https://opensource.org/license/mit) und [BSD-3-Clause](https://opensource.org/license/bsd-3-clause) verlangen, dass die vorgeschriebenen Hinweise und Lizenztexte erhalten bleiben. Bei BSD dürfen wir ohne Erlaubnis keine Unterstützung durch die Urheber suggerieren.
- [Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0) verlangt unter anderem die Lizenz, Hinweise auf geänderte Dateien und gegebenenfalls die Übernahme von Angaben aus der NOTICE-Datei.
- [OFL-1.1](https://openfontlicense.org/open-font-license-official-text/) erlaubt die Schrift zusammen mit LAPS. Lizenz und Urheberhinweise beilegen und die Schrift nicht einzeln verkaufen.
- [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) verlangt bei den [Symbolen](frontend/public/platforms/LICENSE.txt) unter anderem die Nennung des Urhebers, einen Lizenzverweis und Angaben zu Änderungen. Die Rechte an den Logos der Plattformen sind gesondert zu beachten.

</details>

## Verbindliche Regeln für externe Bausteine

**LAPS darf nur Bausteine verwenden, die für den vorgesehenen Einsatz dauerhaft kostenlos sind und die gewerbliche Nutzung sowie den Verkauf von LAPS an weitere Firmen erlauben.**

Diese Regeln gelten für alle Entwickler und KI-Agenten, auch bei Prototypen und in der Araz-Ansicht. Sie umfassen Bibliotheken, Erweiterungen, Programme, Vorlagen, Schriften, Symbole, Medien, APIs und externe Dienste einschließlich aller benötigten Abhängigkeiten.

## Was ausgeschlossen ist

- Kaufpreise, Pflichtabos, Lizenzgebühren und Gebühren pro Nutzer, Kunde, Installation oder Anfrage.
- Kostenlose Testphasen, Startguthaben und Freikontingente, nach deren Ausschöpfung für den vorgesehenen Einsatz Kosten entstehen oder ein kostenpflichtiger Tarif nötig wird.
- Automatische Abrechnung bei Überschreitung von Grenzen, auch wenn zunächst keine Rechnung anfällt.
- Angebote, die nur für private, gemeinnützige oder nicht gewerbliche Zwecke kostenlos sind.
- Bausteine, deren benötigte Funktionen oder Abhängigkeiten eine kostenpflichtige Zusatzlizenz, einen Bezahldienst oder einen kostenpflichtigen Kundenaccount voraussetzen.

Eine kostenlose Variante mit optionalen kostenpflichtigen Extras ist nur zulässig, wenn LAPS vollständig ohne diese Extras auskommt und keine Gebühren auslösen kann.

## Prüfung vor der Verwendung

1. **Einsatz festlegen.** Welche Funktionen braucht LAPS? Läuft der Baustein lokal, auf dem Server, im Browser oder in einer Kundeninstallation?
2. **Kosten prüfen.** Die offiziellen Preisbedingungen für die konkrete Version, alle benötigten Abhängigkeiten und den Betrieb mit mehreren Firmen prüfen. Auch mögliche Gebühren Dritter berücksichtigen.
3. **Rechte prüfen.** Anhand der offiziellen Lizenz prüfen, ob der geplante gewerbliche Einsatz und die jeweilige Form der Weitergabe erlaubt sind. Pflichten zu Urheberhinweisen, Lizenztexten und Quellcode müssen erfüllbar sein und eingehalten werden.
4. **Ergebnis dokumentieren.** Name, Version, Einsatzzweck, Prüfdatum, offizielle Quellen, Kosten, Lizenzpflichten und Entscheidung in der Änderungsbeschreibung festhalten.
5. **Bei Änderungen erneut prüfen.** Das gilt für Updates, neue Abhängigkeiten, geänderte Tarife oder Lizenzen und neue Vertriebswege. Bestehende Bausteine vor einer Erweiterung ebenfalls prüfen.

**Bei unklaren Kosten oder Rechten den Baustein weder installieren noch einbauen, aktivieren oder ausliefern.** Den Grund nennen und eine geeignete kostenlose Alternative suchen. Bei bereits eingebauten Bausteinen den Konflikt melden und keine bestehende Funktion eigenmächtig abschalten.

Die Projektregeln für Installationen und Freigaben gelten weiterhin.

Bei Änderungen die Übersicht der Hauptbausteine samt Version, Lizenz und Prüfdatum aktualisieren. Hilfspakete weiterhin prüfen, aber hier nicht einzeln auflisten.
