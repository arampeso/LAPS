/** @file KachelTest.tsx
 * @brief Zeigt Testdaten für zwei Dashboard-Anordnungen.
 */
import { useState } from 'react'
import { Kachelraster } from '../bausteine/Kachelraster.tsx'

const kacheln = [
  { id: 'angebote', x: 0, y: 0, breite: 4, hoehe: 2, inhalt: <><span>Offene Angebote</span><strong>12</strong></> },
  { id: 'termine', x: 4, y: 0, breite: 2, hoehe: 2, inhalt: <><span>Termine heute</span><strong>3</strong></> },
  { id: 'beitraege', x: 0, y: 2, breite: 3, hoehe: 2, inhalt: <><span>Geplante Beiträge</span><strong>7</strong></> },
  { id: 'freigaben', x: 3, y: 2, breite: 3, hoehe: 2, inhalt: <><span>Freigaben</span><strong>2</strong></> },
]
const marketing = kacheln.map(kachel => ({ ...kachel, y: 2 - kachel.y }))

/** @brief Vergleicht zwei Startlayouts mit Beispielzahlen. @return Kacheltest */
export default function KachelTest() {
  const [vorlage, setVorlage] = useState('Vertrieb')
  const [durchlauf, setDurchlauf] = useState(0)
  return <>
    <h2>Dashboard-Kacheln</h2>
    <p>Ziehe eine Kachel an eine andere Stelle oder ändere ihre Größe unten rechts. Die Beispielzahlen und deine Anordnung bleiben im Test.</p>
    <div className="actions">
      <label>Vorlage<select value={vorlage} onChange={e => setVorlage(e.target.value)}>
        <option>Vertrieb</option><option>Marketing</option>
      </select></label>
      <button className="button quiet" onClick={() => setDurchlauf(durchlauf + 1)}>Anordnung zurücksetzen</button>
    </div>
    <Kachelraster key={vorlage + durchlauf} kacheln={vorlage === 'Vertrieb' ? kacheln : marketing} />
  </>
}
