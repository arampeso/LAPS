/** @file QrTest.tsx
 * @brief Erstellt einen QR-Code aus einem Link oder Text.
 */
import { useState } from 'react'
import { erstelleQrCode } from '../bausteine/qrCode.ts'

/** @brief Ermöglicht einen Scan mit dem Handy. @return QR-Code mit Download */
export default function QrTest() {
  const [text, setText] = useState('Willkommen bei LAPS!')
  const [bild, setBild] = useState('')
  const [fehler, setFehler] = useState('')
  const [wartet, setWartet] = useState(false)

  /** @brief Erstellt die Vorschau und zeigt Fehler an. */
  async function erzeugen() {
    setWartet(true)
    try {
      setBild(await erstelleQrCode(text))
    } catch {
      setFehler('Der QR-Code konnte nicht erstellt werden. Bitte kürze den Text.')
    } finally {
      setWartet(false)
    }
  }

  return <>
    <h2>QR-Code erstellen</h2>
    <p>Gib eine vollständige Internetadresse oder einen Text ein. Scanne das Ergebnis mit der Handykamera.</p>
    <label>Link oder Text<textarea rows={3} value={text} disabled={wartet} onChange={e => {
      setText(e.target.value)
      setBild('')
      setFehler('')
    }} /></label>
    <div className="actions">
      <button className="button" disabled={!text.trim() || wartet} onClick={() => void erzeugen()}>QR-Code erzeugen</button>
      {bild && <a className="button quiet" href={bild} download="LAPS-QR.png">PNG herunterladen</a>}
    </div>
    {bild && <img src={bild} alt="Erstellter QR-Code" width="300" />}
    {fehler && <p role="alert">{fehler}</p>}
  </>
}
