/** @file VideoTest.tsx
 * @brief Erstellt aus eigenen Bildern ein Testvideo für die Araz-Ansicht.
 */
import { useEffect, useRef, useState } from 'react'
import { erstelleVideo } from '../api.ts'

const BREITE = 640
const HOEHE = 360
const MAX_BILDER = 4

/** @brief Passt Bilder ohne Verzerrung in den Videorahmen ein.
 * @param dateien Ausgewählte Bilder in Abspielreihenfolge
 * @return Bildpunkte ohne Dateinamen oder Metadaten
 * @throws Error Wenn ein Bild nicht gelesen werden kann
 */
async function vorbereiten(dateien: File[]) {
  const rahmen = document.createElement('canvas')
  rahmen.width = BREITE
  rahmen.height = HOEHE
  const stift = rahmen.getContext('2d')
  if (!stift) throw new Error('Der Browser kann die Bilder nicht verarbeiten.')
  const folge: BlobPart[] = []
  for (const datei of dateien) {
    const bild = await createImageBitmap(datei).catch(() => {
      throw new Error('Dieses Bild lässt sich nicht öffnen. Bitte prüfe ' + datei.name)
    })
    const faktor = Math.min(BREITE / bild.width, HOEHE / bild.height)
    const breite = bild.width * faktor
    const hoehe = bild.height * faktor
    stift.fillStyle = '#101418'
    stift.fillRect(0, 0, BREITE, HOEHE)
    stift.drawImage(bild, (BREITE - breite) / 2, (HOEHE - hoehe) / 2, breite, hoehe)
    bild.close()
    folge.push(stift.getImageData(0, 0, BREITE, HOEHE).data)
  }
  return new Blob(folge, { type: 'application/octet-stream' })
}

/** @brief Zeigt Bildauswahl, Dauer, Vorschau und Download. @return Videotest */
export function VideoTest() {
  const [bilder, setBilder] = useState<File[]>([])
  const [dauer, setDauer] = useState(2)
  const [wartet, setWartet] = useState(false)
  const [fehler, setFehler] = useState('')
  const aktiv = useRef(false)
  const [adresse, setAdresse] = useState('')

  useEffect(() => {
    aktiv.current = true
    return () => { aktiv.current = false }
  }, [])

  useEffect(() => () => {
    if (adresse) URL.revokeObjectURL(adresse)
  }, [adresse])

  /** @brief Fordert ein Video an und meldet Fehler direkt im Formular. */
  async function erstellen() {
    setWartet(true)
    setFehler('')
    setAdresse('')
    try {
      const video = await erstelleVideo(await vorbereiten(bilder), dauer)
      if (aktiv.current) setAdresse(URL.createObjectURL(video))
    } catch (grund) {
      setFehler((grund as Error).message)
    } finally {
      setWartet(false)
    }
  }

  return (
    <section className="video-test">
      <h2>Video aus Bildern erstellen</h2>
      <p>Wähle bis zu vier Bilder. LAPS verarbeitet sie auf dem Server und speichert sie nicht dauerhaft.</p>
      <label>Bilder auswählen
        <input type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={wartet}
          onChange={ereignis => {
            const auswahl = Array.from(ereignis.target.files ?? [])
            setAdresse('')
            setFehler(auswahl.length > MAX_BILDER ? 'Bitte wähle höchstens vier Bilder aus.' : '')
            setBilder(auswahl.length > MAX_BILDER ? [] : auswahl)
          }} />
      </label>
      {bilder.length > 0 && <ol>{bilder.map((bild, nummer) =>
        <li key={nummer}>{bild.name}</li>)}</ol>}
      <label>Sekunden pro Bild
        <select value={dauer} disabled={wartet} onChange={ereignis => {
          setAdresse('')
          setDauer(Number(ereignis.target.value))
        }}>
          {[1, 2, 3, 4, 5].map(wert => <option key={wert}>{wert}</option>)}
        </select>
      </label>
      <small>WebM · 640 × 360 Pixel · ohne Ton · {bilder.length * dauer} s</small>
      <div className="actions">
        <button className="button" disabled={wartet || !bilder.length} onClick={() => void erstellen()}>
          {wartet ? 'Video wird erstellt …' : 'Video erstellen'}
        </button>
        {adresse && <a className="button quiet" href={adresse} download="LAPS-Video.webm">
          Video herunterladen
        </a>}
      </div>
      {fehler && <p role="alert">{fehler}</p>}
      {adresse && <video controls src={adresse} aria-label="Videovorschau" />}
    </section>
  )
}
