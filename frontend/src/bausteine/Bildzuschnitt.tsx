/** @file Bildzuschnitt.tsx
 * @brief Wählt den Ausschnitt eines Bildes und erstellt eine PNG-Datei.
 */
import { useState } from 'react'
import Cropper, { type Area } from 'react-easy-crop'

/** @brief Schneidet das gedrehte Original direkt in der Zielgröße aus.
 * @param adresse Lokale Bildadresse
 * @param bereich Pixelbereich auf dem gedrehten Bild
 * @param winkel Drehung in Grad
 * @return PNG-Datenadresse
 * @throws Error Wenn der Browser die Grafik nicht erzeugen kann
 */
async function zuschneiden(adresse: string, bereich: Area, winkel: number) {
  const bild = new Image()
  bild.src = adresse
  await bild.decode()
  const flaeche = document.createElement('canvas')
  flaeche.width = bereich.width
  flaeche.height = bereich.height
  const stift = flaeche.getContext('2d')
  if (!stift) throw new Error('Das Bild konnte nicht erstellt werden.')
  const quer = winkel % 180 !== 0
  stift.translate((quer ? bild.height : bild.width) / 2 - bereich.x, (quer ? bild.width : bild.height) / 2 - bereich.y)
  stift.rotate(winkel * Math.PI / 180)
  stift.drawImage(bild, -bild.width / 2, -bild.height / 2)
  const ergebnis = flaeche.toDataURL('image/png')
  if (ergebnis === 'data:,') throw new Error('Das Bild ist zu groß.')
  return ergebnis
}

/** @brief Ermöglicht Verschieben, Drehen und Zoomen.
 * @param eingabe Bildadresse und Rückmeldung mit fertigem Ausschnitt
 * @return Bedienelemente für den Bildzuschnitt
 */
export function Bildzuschnitt({ adresse, fertig }: { adresse: string, fertig: (bild: string) => void }) {
  const [punkt, setPunkt] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [winkel, setWinkel] = useState(0)
  const [format, setFormat] = useState(1)
  const [bereich, setBereich] = useState<Area>()
  const [fehler, setFehler] = useState('')
  return <>
    <div className="zuschnitt">
      <Cropper image={adresse} crop={punkt} zoom={zoom} rotation={winkel} aspect={format}
        onCropChange={setPunkt} onZoomChange={setZoom} onCropComplete={(_, pixel) => setBereich(pixel)} />
    </div>
    <div className="actions">
      <label>Format<select value={format} onChange={e => setFormat(Number(e.target.value))}>
        <option value={1}>Quadrat 1:1</option>
        <option value={4 / 5}>Beitrag 4:5</option>
        <option value={9 / 16}>Story 9:16</option>
        <option value={16 / 9}>Querformat 16:9</option>
      </select></label>
      <label>Zoom<input type="range" min="1" max="3" step="0.05" value={zoom} onChange={e => setZoom(Number(e.target.value))} /></label>
      <button className="button quiet" onClick={() => setWinkel((winkel + 90) % 360)}>90° drehen</button>
      <button className="button" disabled={!bereich} onClick={async () => {
        if (!bereich) return
        setFehler('')
        try {
          fertig(await zuschneiden(adresse, bereich, winkel))
        } catch {
          setFehler('Zuschnitt fehlgeschlagen. Versuche ein kleineres Bild.')
        }
      }}>Zuschneiden</button>
    </div>
    {fehler && <p role="alert">{fehler}</p>}
  </>
}
