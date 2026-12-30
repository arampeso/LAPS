# LAPS | Entwicklungshandbuch

Ergänzung zum Masterhandbuch · Dashboard und Unternehmenszugang · Arbeitsfassung 1.3

**Ziel:** LAPS so beschreiben, dass Unternehmer, Designer und Entwickler dieselbe Vorstellung vom Produkt erhalten.

## 0. Lesehilfe

Beschlossen = gemeinsam festgelegtes Produktprinzip. Vorschlag = sinnvoller Entwurf, noch nicht endgültig entschieden. Später = für eine spätere Ausbaustufe geplant. Anforderungen erhalten dauerhafte Kennungen.

## 1. Grundprinzip des LAPS-Dashboards

**Status: BESCHLOSSEN.** Das Unternehmens-Dashboard ist die zentrale Stelle für allgemeine Verwaltung, Status, Aufgabenübersicht und Freigaben. Abteilungsspezifische Funktionen liegen in der jeweiligen Abteilung; mitarbeiterspezifische Funktionen beim jeweiligen KI-Mitarbeiter.

| Ebene | Was wird dort verwaltet? |
| --- | --- |
| Unternehmen | Firmenprofil, Mitglieder, übergreifendes Wissen, Integrationen, Abrechnung, Sicherheitsregeln |
| Abteilung | Ziele, Kampagnen/Prozesse, Abteilungswissen, Teamübersicht |
| KI-Mitarbeiter | Chat, persönliche Aufgaben, Fähigkeiten, Arbeitsregeln, Ergebnisse |

Eine übergeordnete Berechtigung darf auf einer unteren Ebene nicht ausgehebelt werden.

## 2. Registrierung und erster Zugang

**Status: VORSCHLAG.** Ein neuer Kunde soll in wenigen verständlichen Schritten eine eigene Organisation anlegen und zum Dashboard gelangen.

### 2.1 Ablauf aus Sicht des Kunden
1. Auf „Unternehmen registrieren“ klicken.
2. E-Mail-Adresse und Anmeldemethode angeben.
3. E-Mail-Adresse bestätigen und sicher anmelden.
4. Unternehmensname und grundlegende Angaben erfassen.
5. Erste verantwortliche Person als Unternehmensadministrator festlegen.
6. Kurze Einführung mit optionalem Einrichtungsassistenten sehen.
7. Im Dashboard die erste Abteilung und den ersten KI-Mitarbeiter anlegen.

### 2.2 Beispiel

Ein lokaler Betrieb registriert sich bei LAPS, legt die Organisation „Musterbetrieb“ an, erstellt die Abteilung „Marketing“ und stellt Lisa als Social-Media-Mitarbeiterin ein. Bevor Lisa etwas veröffentlicht, muss der Betrieb den Kanal verbinden und die erforderlichen Freigaben festlegen.

### 2.3 Was sieht man nach dem ersten Login?
- Eine Begrüßung mit Unternehmensnamen und Einrichtungsstatus.
- Eine verständliche Checkliste: Firmenprofil, erste Abteilung, erster Mitarbeiter, Wissen, Integration.
- Schaltflächen „Abteilung erstellen“ und „KI-Mitarbeiter einstellen“.
- Leere Kennzahlen mit Erklärung statt erfundener Aktivitäten.
- Hinweise zu noch fehlenden Berechtigungen oder Verbindungen.

## 3. Dashboard-Startseite

**Status: BESCHLOSSEN (Struktur), VORSCHLAG (einzelne Kennzahlen).** Die Startseite kombiniert Unternehmensübersicht und digitale Belegschaft.

| Bereich | Inhalt |
| --- | --- |
| Kopfbereich | Aktive Mitarbeiter, laufende Aufgaben, offene Freigaben, Verbrauch/Kosten |
| Digitale Belegschaft | Mitarbeiterkarten mit Name, Abteilung, Status und Chat-Zugang |
| Aktivitäten | Abgeschlossene Aufgaben, Warnungen, geplante Aktionen |
| Schnellaktionen | Mitarbeiter einstellen, Aufgabe erstellen, Freigaben öffnen |

## 4. Navigation und Zuständigkeiten

**Status: VORSCHLAG.** Eine linke Navigation enthält Übersicht, Abteilungen (aufklappbar), Aufgaben, Freigaben, Unternehmenswissen, Integrationen und Einstellungen. Ein Klick auf eine Abteilung öffnet deren eigenen Arbeitsbereich. Mitarbeiter erscheinen darunter und können direkt geöffnet werden.

## 5. Flexible KI-Belegschaft

**Status: BESCHLOSSEN.** Jede Abteilung darf einen oder mehrere KI-Mitarbeiter enthalten. Mögliche Rollen: Allrounder, Spezialist und koordinierender Abteilungsleiter. Aufgaben dürfen innerhalb der festgelegten Berechtigungen weitergegeben werden. Menschen können Mitarbeiter auch direkt beauftragen.

**Status: BESCHLOSSEN für die Produktvision, SPÄTER für die automatische Umsetzung.** LAPS soll bei erkennbaren Fähigkeitslücken zusätzliche Spezialisten empfehlen. Neue kostenpflichtige Mitarbeiter werden niemals ohne ausdrückliche Entscheidung des Kunden eingestellt.

## 6. Sicherheit und Fehlersituationen
- Eine Organisation darf keine Daten einer anderen Organisation sehen.
- Neue Mitarbeiter bekommen zunächst nur ausdrücklich freigegebene Zugriffe.
- Veröffentlichungen und andere externe Aktionen unterliegen den festgelegten Freigaberegeln.
- Bei fehlgeschlagener Anmeldung wird eine verständliche Fehlermeldung ohne Offenlegung sensibler Details angezeigt.
- Bei unterbrochener Einrichtung bleiben bereits gespeicherte Angaben erhalten, soweit technisch und datenschutzrechtlich zulässig.
- Bei nicht verbundenen Plattformkonten werden externe Aktionen blockiert und eine Verbindung angeboten.
- Wichtige Änderungen und Aktionen werden nachvollziehbar protokolliert.

## 7. Anforderungen für Lasten- und Pflichtenheft

| ID | Anforderung | Status |
| --- | --- | --- |
| LAPS-DASH-011 | Drei Verwaltungsebenen: Unternehmen, Abteilung, Mitarbeiter | Beschlossen |
| LAPS-DASH-015 | Zentrale Übersicht aller Mitarbeiter | Beschlossen |
| LAPS-REG-001 | Organisation registrieren und sicheren Zugang einrichten | Vorschlag |
| LAPS-REG-002 | Erstnutzer als Administrator zuordnen | Vorschlag |
| LAPS-REG-003 | Einrichtungscheckliste anzeigen | Vorschlag |
| LAPS-DASH-021 | Schnellaktionen auf der Startseite anbieten | Vorschlag |
| LAPS-AGENT-006 | Zusätzliche Spezialisten empfehlen; Einstellung nur nach Zustimmung | Später |

## 8. Abnahmeszenarien (Entwurf)

**A1:** Ein neuer Kunde kann eine Organisation anlegen und sich anmelden.

**A2:** Ein Administrator sieht nur die Daten der eigenen Organisation.

**A3:** Eine neue Organisation sieht eine sinnvolle leere Dashboard-Ansicht.

**A4:** Eine Marketing-Abteilung kann mehrere KI-Mitarbeiter enthalten.

**A5:** Ein Mitarbeiter kann keine unternehmensweite Sicherheitsregel umgehen.

**A6:** Eine Mitarbeiterempfehlung löst keine kostenpflichtige Einstellung aus.

## 9. Offene Entscheidungen
- Welche Anmeldemethoden werden zum Start angeboten?
- Welche Angaben sind bei Registrierung zwingend erforderlich?
- Ist die Einrichtungscheckliste verpflichtend oder überspringbar?
- Welche Kennzahlen erscheinen im MVP auf der Startseite?
- Welche Nutzerrollen dürfen Mitarbeiter einstellen und Kosten auslösen?

## 10. Dokumentationsregeln

Das Masterhandbuch beschreibt gemeinsame Plattformfunktionen. Für jede Abteilung und jeden KI-Mitarbeitertyp entstehen später eigene Handbücher sowie Lasten- und Pflichtenhefte. Gemeinsame Regeln werden nicht dupliziert, sondern referenziert. Das vorliegende Dokument ist ein Konzept, kein Nachweis einer fertigen Implementierung.

## 11. Vertiefung: Benutzerreise vom ersten Besuch bis zum ersten Mitarbeiter

Dieser Abschnitt ergänzt die bisherigen Kapitel um konkrete Bedienabläufe. Alle hier neu beschriebenen Details sind Vorschläge, sofern nicht ausdrücklich als beschlossen gekennzeichnet.

### 11.1 Vor der Registrierung

**Funktionsweise:** Auf der Einstiegsseite versteht ein Interessent in wenigen Sätzen, was LAPS bietet: digitale KI-Mitarbeiter, die im Rahmen festgelegter Rechte Aufgaben erledigen. Ein klarer Button führt zur Registrierung. Vor der Eingabe persönlicher Daten werden wesentliche Informationen zu Kosten, Datenschutz und Funktionsumfang zugänglich gemacht.

**Beispiel:** Ein Handwerksbetrieb möchte regelmäßig Social-Media-Beiträge erstellen. Die Startseite zeigt ihm, dass er dafür einen Marketing-Mitarbeiter konfigurieren kann.

**Fehlerfall und Kontrolle:** Bei Abbruch wird kein aktives Unternehmen angelegt. Unvollständige Eingaben werden verständlich markiert.

### 11.2 Registrierung und Bestätigung

**Funktionsweise:** Der Nutzer gibt eine E-Mail-Adresse an und richtet einen sicheren Zugang ein. Die Oberfläche erklärt, weshalb eine Bestätigung nötig ist. Nach erfolgreicher Prüfung beginnt die Einrichtung des Unternehmens. Bereits vorhandene Konten werden sicher behandelt, ohne unnötige Kontoinformationen preiszugeben.

**Beispiel:** Der Inhaber erhält eine Bestätigungsnachricht und kann anschließend mit der Einrichtung fortfahren.

**Fehlerfall und Kontrolle:** Abgelaufene Bestätigungslinks können erneuert werden. Zu häufige Versuche werden begrenzt; technische Details werden nicht angezeigt.

### 11.3 Unternehmen anlegen

**Funktionsweise:** Der Einrichtungsassistent fragt zunächst nur Angaben ab, die für die Anlage der Organisation nötig sind. Weitere Angaben können später im Unternehmensprofil ergänzt werden. Der erste berechtigte Nutzer erhält eine Verwaltungsrolle. Die Oberfläche erklärt, dass diese Rolle sensible Einstellungen ändern kann.

**Beispiel:** Der Nutzer trägt „Musterbetrieb“ ein, wählt die Branche und öffnet anschließend das Dashboard.

**Fehlerfall und Kontrolle:** Doppelte oder ungültige Eingaben werden abgefangen. Eine fehlgeschlagene Anlage darf keine teilweise sichtbare Fremdorganisation erzeugen.

### 11.4 Erste Orientierung

**Funktionsweise:** Das leere Dashboard ist kein Fehlerzustand. Es erklärt, warum noch keine Aufgaben oder Mitarbeiter angezeigt werden, und schlägt eine sinnvolle Reihenfolge vor: Profil ergänzen, Abteilung anlegen, Mitarbeiter einstellen, Wissen bereitstellen, Verbindung einrichten, Testaufgabe ausführen.

**Beispiel:** Eine Checkliste zeigt „0 von 6 Schritten abgeschlossen“. Der Nutzer kann jederzeit zu den einzelnen Schritten zurückkehren.

**Fehlerfall und Kontrolle:** Nicht abgeschlossene Schritte werden nicht als erfolgreich angezeigt. Ein optionaler Assistent lässt sich später erneut öffnen.

### 11.5 Erste Abteilung und erster Mitarbeiter

**Funktionsweise:** Der Nutzer erstellt eine Abteilung wie Marketing. Danach wählt er einen Allrounder, Spezialisten oder Koordinator, vergibt einen Namen und prüft die vorgesehenen Fähigkeiten. Vor der Aktivierung sieht er eine verständliche Zusammenfassung von Wissen, Zugriffsrechten und Kostenfolgen.

**Beispiel:** Lisa erhält die Rolle Social-Media-Managerin, aber zunächst keine Berechtigung zur automatischen Veröffentlichung.

**Fehlerfall und Kontrolle:** Fehlende Pflichtangaben blockieren die Aktivierung. Externe Aktionen ohne gültige Verbindung oder Freigabe bleiben gesperrt.

### 11.6 Erste Aufgabe und Freigabe

**Funktionsweise:** Nach dem Anlegen kann der Unternehmer eine Testaufgabe formulieren. LAPS zeigt, welcher Mitarbeiter sie übernimmt, welche Zwischenschritte stattfinden und ob eine Entscheidung erforderlich ist. Eine Freigabeansicht enthält Inhalt, Zielkanal und mögliche Auswirkungen.

**Beispiel:** Lisa erstellt einen Beitragsentwurf. Der Unternehmer prüft den Text und gibt die Veröffentlichung erst nach Sichtung frei.

**Fehlerfall und Kontrolle:** Bei fehlender Freigabe wird nicht veröffentlicht. Fehlgeschlagene Aktionen werden als Fehler angezeigt und protokolliert.

## 12. Vertiefung: Dashboard im täglichen Betrieb

### 12.1 Statuskarten

**Vorschlag:** Jede Kennzahl erhält eine verständliche Bezeichnung, einen eindeutigen Zeitraum und einen Link zur zugehörigen Detailansicht. „Laufende Aufgaben“ zeigt beispielsweise nicht automatisch auch geplante Aufgaben. Kostenangaben müssen als tatsächlicher Verbrauch oder Schätzung gekennzeichnet sein.

### 12.2 Mitarbeiterkarten

**Vorschlag:** Eine Mitarbeiterkarte zeigt Name, Rolle, Abteilung, Status und nächste sinnvolle Aktion. Ein Klick öffnet den Mitarbeiterbereich. Der Status „Pausiert“ bedeutet, dass keine neuen automatischen Aktionen gestartet werden; bereits laufende Prozesse benötigen eine definierte Stopplogik.

### 12.3 Aufgabenübersicht

**Vorschlag:** Die Unternehmensansicht sammelt Aufgaben aller berechtigten Abteilungen. Filter nach Status, Mitarbeiter, Abteilung und Zeitraum erleichtern die Suche. Die Detailbearbeitung einer Aufgabe erfolgt möglichst im zuständigen Mitarbeiter- oder Abteilungsbereich.

### 12.4 Freigabezentrale

**Vorschlag:** Freigaben müssen klar zeigen, was nach einem Klick tatsächlich geschieht. Genehmigen und Ablehnen werden getrennt angeboten. Eine Genehmigung gilt nur für die konkret dargestellte Aktion und darf nicht stillschweigend auf andere Inhalte übertragen werden.

### 12.5 Aktivitäten und Benachrichtigungen

**Vorschlag:** Ein Aktivitätsverlauf macht wichtige Aktionen nachvollziehbar. Benachrichtigungen priorisieren Fehler, Sicherheitsereignisse und notwendige Entscheidungen. Der Nutzer kann Benachrichtigungen lesen, aber das zugrunde liegende Audit-Protokoll nicht einfach entfernen.

### 12.6 Abteilungen und Berechtigungen

**Vorschlag:** Das Unternehmens-Dashboard zeigt alle Abteilungen, die der jeweilige Nutzer sehen darf. Abteilungsleiter erhalten nur den für ihre Aufgaben nötigen Zugriff. Mitarbeiterspezifische Konfigurationen bleiben im jeweiligen Mitarbeiterbereich, auch wenn der zentrale Überblick darauf verlinkt.

### 12.7 Wissen und Integrationen

**Vorschlag:** Allgemeine Firmeninformationen werden zentral gepflegt. Abteilungswissen liegt in der Abteilung, individuelles Wissen beim Mitarbeiter. Externe Konten werden zentral verbunden; ihre Nutzung wird anschließend gezielt für Abteilungen und Mitarbeiter freigegeben.

### 12.8 Mobile Bedienung und Barrierefreiheit

**Vorschlag:** Wichtige Informationen und Freigaben sollen auch auf kleinen Bildschirmen nutzbar sein. Bedienelemente benötigen lesbare Beschriftungen, Tastaturbedienbarkeit und klare Fehlermeldungen. Komplexe Tabellen können in mobile Detailkarten umgewandelt werden.

## 13. Zusätzliche Prüffälle und Anforderungen
- LAPS-REG-004: Eine unterbrochene Einrichtung kann ohne Datenverlust fortgesetzt werden, soweit zulässig.
- LAPS-DASH-022: Jede Kennzahl verweist auf eine nachvollziehbare Detailansicht.
- LAPS-DASH-023: Das Dashboard zeigt bei einer neuen Organisation hilfreiche Leerzustände.
- LAPS-DASH-024: Benutzer sehen nur für sie freigegebene Abteilungen, Aufgaben und Mitarbeiter.
- LAPS-APR-001: Freigaben benennen Inhalt, Ziel und auszulösende Aktion eindeutig.
- LAPS-DASH-025: Fehler und erforderliche Aktionen werden sichtbar und verständlich dargestellt.

Alle zusätzlichen Anforderungen sind Vorschläge und müssen vor der Übernahme in ein verbindliches Lastenheft bestätigt werden.

## 14. Visueller Leitfaden und Blockschaltbilder

Die folgenden Schaubilder erläutern die zuvor beschriebenen Konzepte. Sie sind illustrative Entwürfe, keine verbindlichen Bildschirmmasken oder vollständigen technischen Spezifikationen.

### 14.1 Drei Verwaltungsebenen

![14.1 Drei Verwaltungsebenen](bilder/verwaltungsebenen.png)

Unternehmen, Abteilung und KI-Mitarbeiter bilden eine klare Hierarchie. Die übergeordneten Regeln gelten auch für darunterliegende Ebenen.

### 14.2 Registrierung und erste Einrichtung

![14.2 Registrierung und erste Einrichtung](bilder/registrierung.png)

Der Ablauf vom Konto bis zur ersten Aufgabe. Einzelne Pflichtfelder und Anmeldemethoden bleiben noch festzulegen.

### 14.3 Technisches Blockschaltbild

![14.3 Technisches Blockschaltbild](bilder/blockschaltbild.png)

Konzeptioneller Zusammenhang zwischen Dashboard, Backend, Wissen, Aufgaben, Integrationen und Rechteprüfung.

**Bildquellen:** Visual in this file was generated with Microsoft Copilot.
