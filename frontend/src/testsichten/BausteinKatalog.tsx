/** @file BausteinKatalog.tsx
 * @brief Durchsuchbare Projektübersicht und kontextbezogene Hilfe für die Testreiter.
 */
import { useState } from 'react'
import { Link } from 'react-router'
import { bereiche, regeln, ziele, type Eintrag } from './katalog.ts'

const alle = bereiche.flatMap(bereich => bereich.eintraege)
const staende = [...new Set(alle.map(e => e.stand))]
const filter = {
  alle: 'Alle Regeln',
  offen: 'Prüfung offen',
  kosten: 'Kostenrisiko oder ausgeschlossen',
  intern: 'LAPS-Funktion',
  lizenz: 'Lizenz angegeben',
}

/** @brief Trennt Projektfunktionen, Lizenzhinweise und ungeklärte Angebote.
 * @param regel Bewertung des Einsatzes
 * @return Gruppe für die Filterung
 */
function gruppe(regel: Eintrag['regel']) {
  if (regel === 'Eigenbau') return 'intern'
  if (regel === 'Prüfen') return 'offen'
  if (regel === 'Kostenrisiko' || regel === 'Gesperrt') return 'kosten'
  return 'lizenz'
}

/** @brief Beschreibt die Rolle der KI anhand eines Beispiels.
 * @param eingabe Eintrag aus dem Katalog
 * @return Beschreibung und Links zu offiziellen Hinweisen
 */
function Angaben({ eintrag }: { eintrag: Eintrag }) {
  return <div className="bausteinangaben">
    <p>{eintrag.zweck}</p>
    <dl>
      <dt>Einsatzort</dt><dd>{eintrag.ort}</dd>
      <dt>Zusammenspiel mit KI</dt><dd>{eintrag.ki}</dd>
      <dt>Beispiel</dt><dd>{eintrag.beispiel}</dd>
      <dt>Projektregel</dt><dd>{regeln[eintrag.regel]} {eintrag.quelle &&
        <a href={eintrag.quelle} target="_blank" rel="noreferrer">Quelle prüfen</a>}</dd>
    </dl>
  </div>
}

/** @brief Zeigt direkt am Test die Beschreibung desselben Katalogeintrags.
 * @param eingabe Aktiver Reiter
 * @return Aufklappbare Erklärung oder keine Ausgabe außerhalb der Tests
 */
export function Testhinweis({ tab }: { tab: string }) {
  const treffer = alle.find(e => e.ziel === tab && e.stand === 'Testbar')
  if (!treffer) return null
  return <details className="testhinweis">
    <summary>{treffer.name} · Was macht der Baustein und wie hilft die KI?</summary>
    <Angaben eintrag={treffer} />
  </details>
}

/** @brief Verknüpft erprobte Bausteine und getrennt gekennzeichnete Alternativen.
 * @param eingabe Eintrag und fortlaufende Nummer
 * @return Ausklappbarer Baustein
 */
function Zeile({ eintrag, nummer }: { eintrag: Eintrag, nummer: number }) {
  const ziel = eintrag.ziel ?? eintrag.alternative
  return <details className="katalogzeile">
    <summary>
      <span>{nummer}. {eintrag.name}</span>
      <small>{eintrag.stand}</small>
      <small data-gruppe={gruppe(eintrag.regel)}>{eintrag.regel === 'Eigenbau' ? 'LAPS' : eintrag.regel}</small>
    </summary>
    <Angaben eintrag={eintrag} />
    {ziel && <Link className="button quiet" to={ziele[ziel]}>
      {eintrag.alternative ? 'Vorhandene Alternative ansehen' : eintrag.stand === 'Testbar' ? 'Test öffnen' : 'Bereich öffnen'}
    </Link>}
  </details>
}

/** @brief Filtert die Bedarfsliste ohne externe Anfragen.
 * @return Katalog mit Suchfeld, Status und Kostenprüfung
 */
export default function BausteinKatalog() {
  const [suche, setSuche] = useState('')
  const [bereich, setBereich] = useState('')
  const [stand, setStand] = useState('')
  const [regel, setRegel] = useState('alle')
  const wort = suche.trim().toLocaleLowerCase('de')
  const ergebnis = bereiche.map((teil, index) => ({
    ...teil, nummer: index + 1,
    eintraege: teil.eintraege.filter(e =>
      (!bereich || teil.titel === bereich) && (!stand || e.stand === stand) &&
      (regel === 'alle' || gruppe(e.regel) === regel) &&
      [teil.titel, e.name, e.ort, e.zweck, e.ki, e.beispiel, regeln[e.regel]]
        .some(text => text.toLocaleLowerCase('de').includes(wort))),
  })).filter(teil => teil.eintraege.length)
  const anzahl = ergebnis.reduce((summe, teil) => summe + teil.eintraege.length, 0)
  return <section className="katalog">
    <h2>Bausteine für LAPS</h2>
    <p>13 Bereiche und weitere Projektbausteine · Stand 30.12.2026</p>
    <p>Öffne eine Zeile für Einsatzort, KI-Beispiel und Regeln. „Priorität“ ist eine Empfehlung.
      „Alternative“ bedeutet, dass LAPS die Aufgabe schon anders löst. Eine Lizenzangabe allein ist keine Freigabe für den Verkauf.</p>
    <div className="katalogfilter">
      <label>Suche<input type="search" placeholder="z. B. Rechnung" value={suche} onChange={e => setSuche(e.target.value)} /></label>
      <label>Bereich<select value={bereich} onChange={e => setBereich(e.target.value)}>
        <option value="">Alle Bereiche</option>
        {bereiche.map(teil => <option key={teil.titel}>{teil.titel}</option>)}
      </select></label>
      <label>Stand oder Bedarf<select value={stand} onChange={e => setStand(e.target.value)}>
        <option value="">Alle Einträge</option>
        {staende.map(wert => <option key={wert}>{wert}</option>)}
      </select></label>
      <label>Regelprüfung<select value={regel} onChange={e => setRegel(e.target.value)}>
        {Object.entries(filter).map(([wert, titel]) => <option key={wert} value={wert}>{titel}</option>)}
      </select></label>
    </div>
    <div className="actions">
      <button className="button quiet" onClick={() => {
        setSuche('')
        setBereich('')
        setStand('')
        setRegel('alle')
      }}>Filter löschen</button>
      <span role="status">{anzahl} von {alle.length} Einträgen</span>
    </div>
    {!anzahl && <p>Keine Treffer. Ändere die Suche oder lösche die Filter.</p>}
    {ergebnis.map(teil => <section key={teil.titel}>
      <h3>{teil.nummer <= 13 && teil.nummer + '. '}{teil.titel}</h3>
      {teil.eintraege.map(e => <Zeile key={e.name} eintrag={e} nummer={alle.indexOf(e) + 1} />)}
    </section>)}
  </section>
}
