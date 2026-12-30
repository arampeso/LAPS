/** @file TextTest.tsx
 * @brief Prüft die deutsche Texterkennung mit eigenen Bildern.
 */
import { useState } from 'react'
import { Bildauswahl } from '../bausteine/Bildauswahl.tsx'
import { erkenneText } from '../bausteine/texterkennung.ts'

/** @brief Stellt Bild und erkannten Text gegenüber. @return Test für Texterkennung */
export default function TextTest() {
  const [bild, setBild] = useState<File>()
  const [adresse, setAdresse] = useState('')
  const [text, setText] = useState('')
  const [stand, setStand] = useState<number>()
  const [fehler, setFehler] = useState('')

  /** @brief Startet die Verarbeitung und meldet das Ergebnis. */
  async function lesen() {
    if (!bild) return
    setStand(0)
    setFehler('')
    setText('')
    try {
      const ergebnis = await erkenneText(bild, setStand)
      setText(ergebnis)
      if (!ergebnis) setFehler('Kein Text erkannt. Versuche ein schärferes Bild.')
    } catch {
      setFehler('Texterkennung fehlgeschlagen. Prüfe das Bild und lade die Seite erneut.')
    } finally {
      setStand(undefined)
    }
  }

  return <>
    <h2>Texterkennung · Deutsch</h2>
    <p>Wähle ein Foto mit gedrucktem Text. Das Bild bleibt auf deinem Gerät. Prüfe das Ergebnis vor der Übernahme.</p>
    <Bildauswahl gesperrt={stand !== undefined} auswahl={(datei, url) => {
      setAdresse(url)
      setBild(datei)
      setText('')
      setFehler('')
    }} />
    <div className="actions">
      <button className="button" disabled={!bild || stand !== undefined} onClick={() => void lesen()}>Text erkennen</button>
      {stand !== undefined && <span role="status">{stand ? stand + ' %' : 'Texterkennung startet …'}</span>}
    </div>
    {fehler && <p role="alert">{fehler}</p>}
    {adresse && <div className="testspalten">
      <img src={adresse} alt="Ausgewähltes Dokument" />
      <label>Erkannter Text<textarea rows={12} value={text} disabled={stand !== undefined} onChange={e => setText(e.target.value)} /></label>
    </div>}
  </>
}
