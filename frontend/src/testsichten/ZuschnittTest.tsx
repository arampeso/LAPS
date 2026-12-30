/** @file ZuschnittTest.tsx
 * @brief Testet den Zuschnitt mit einer lokalen Bilddatei.
 */
import { useState } from 'react'
import { Bildauswahl } from '../bausteine/Bildauswahl.tsx'
import { Bildzuschnitt } from '../bausteine/Bildzuschnitt.tsx'

/** @brief Zeigt Original und letzten Zuschnitt. @return Bildwerkzeug mit Download */
export default function ZuschnittTest() {
  const [adresse, setAdresse] = useState('')
  const [ergebnis, setErgebnis] = useState('')
  return <>
    <h2>Bildzuschnitt</h2>
    <p>Verschiebe das Foto im Rahmen und wähle ein Format. Das Original bleibt unverändert.</p>
    <Bildauswahl auswahl={(_, url) => {
      setErgebnis('')
      setAdresse(url)
    }} />
    {adresse && <Bildzuschnitt key={adresse} adresse={adresse} fertig={setErgebnis} />}
    {ergebnis && <>
      <h3>Letzter Zuschnitt</h3>
      <img src={ergebnis} alt="Letzter Zuschnitt" width="300" />
      <a href={ergebnis} download="LAPS-Zuschnitt.png">PNG herunterladen</a>
    </>}
  </>
}
