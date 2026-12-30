/** @file Grafikeditor.tsx
 * @brief Gestaltet quadratische Beiträge im Browser mit Konva.
 */
import Konva from 'konva'
import { useEffect, useRef, useState } from 'react'

const SEITE = 540
const GELB = '#ffd84a'
const DUNKEL = '#142531'

interface ElementDaten {
  id: string
  art: 'Text' | 'Kreis' | 'Rechteck' | 'Bild'
  x: number
  y: number
  fill: string
  text?: string
  fontSize?: number
  width?: number
  height?: number
  radius?: number
  image?: HTMLImageElement
  scaleX?: number
  scaleY?: number
  rotation?: number
}

const vorlage: ElementDaten[] = [
  { id: '1', art: 'Kreis', x: 405, y: 112, radius: 99, fill: GELB },
  { id: '2', art: 'Kreis', x: 352, y: 75, radius: 64, fill: '#f37e5c' },
  { id: '3', art: 'Text', x: 38, y: 44, text: 'STUDIO  /  01', fontSize: 17, fill: GELB },
  { id: '4', art: 'Text', x: 36, y: 217, text: 'Tag der\noffenen Tür', fontSize: 71, fill: '#ffffff' },
  { id: '5', art: 'Rechteck', x: 40, y: 411, width: 70, height: 7, fill: GELB },
  { id: '6', art: 'Text', x: 40, y: 450, text: 'Samstag  ·  10 bis 16 Uhr', fontSize: 25, fill: '#ffffff' },
]

/** @brief Erzeugt ein verschiebbares Objekt für die Arbeitsfläche.
 * @param daten Eigenschaften der Ebene
 * @return Konva-Form
 */
function zeichnen(daten: ElementDaten): Konva.Shape {
  const werte = { ...daten, draggable: true }
  switch (daten.art) {
    case 'Text': return new Konva.Text({ ...werte, fontFamily: 'Arial', fontStyle: 'bold', lineHeight: 1.08 })
    case 'Kreis': return new Konva.Circle(werte)
    case 'Rechteck': return new Konva.Rect(werte)
    case 'Bild': return new Konva.Image({ ...werte, fill: undefined, image: daten.image! })
  }
}

/** @brief Bearbeitet Ebenen und exportiert die Grafik ohne Auswahlrahmen.
 * @return Testeditor für die Araz-Ansicht
 */
export default function Grafikeditor() {
  const flaeche = useRef<HTMLDivElement>(null)
  const naechsteNummer = useRef(vorlage.length + 1)
  const motiv = useRef<Konva.Layer | null>(null)
  const [ebenen, setEbenen] = useState(vorlage)
  const [auswahl, setAuswahl] = useState('4')
  const [grund, setGrund] = useState(DUNKEL)
  const [fehler, setFehler] = useState('')
  const stelle = ebenen.findIndex(e => e.id === auswahl)
  const aktiv = ebenen[stelle]

  useEffect(() => {
    const buehne = new Konva.Stage({ container: flaeche.current!, width: SEITE, height: SEITE })
    const inhalt = new Konva.Layer()
    const werkzeuge = new Konva.Layer()
    buehne.add(inhalt, werkzeuge)
    motiv.current = inhalt
    const hintergrund = new Konva.Rect({ width: SEITE, height: SEITE, fill: grund })
    hintergrund.on('click tap', () => setAuswahl(''))
    inhalt.add(hintergrund)
    const rahmen = new Konva.Transformer({
      flipEnabled: false, anchorSize: 12, borderStroke: '#567dfa', anchorStroke: '#567dfa',
      enabledAnchors: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
      boundBoxFunc: (alt, neu) => Math.min(neu.width, neu.height) < 4 ? alt : neu,
    })
    werkzeuge.add(rahmen)
    for (const eintrag of ebenen) {
      const form = zeichnen(eintrag)
      inhalt.add(form)
      if (eintrag.id === auswahl) rahmen.nodes([form])
      form.on('click tap', () => setAuswahl(eintrag.id))
      form.on('dragend transformend', () => {
        const werte = { ...form.position(), rotation: form.rotation(), scaleX: form.scaleX(), scaleY: form.scaleY() }
        setEbenen(liste => liste.map(e => e.id === eintrag.id ? { ...e, ...werte } : e))
        setAuswahl(eintrag.id)
      })
    }
    buehne.draw()
    return () => {
      motiv.current = null
      buehne.destroy()
    }
  }, [ebenen, auswahl, grund])

  /** @brief Ändert nur das ausgewählte Objekt. @param werte Neue Eigenschaften */
  function aendern(werte: Partial<ElementDaten>) {
    setEbenen(ebenen.map(e => e.id === auswahl ? { ...e, ...werte } : e))
  }

  /** @brief Legt eine neue Ebene ganz oben an. @param daten Inhalt der Ebene */
  function hinzufuegen(daten: Omit<ElementDaten, 'id'>) {
    const id = String(naechsteNummer.current++)
    setEbenen(liste => [...liste, { ...daten, id }])
    setAuswahl(id)
  }

  /** @brief Verschiebt die Auswahl in der Zeichenreihenfolge. @param richtung Schritt nach vorn oder hinten */
  function verschieben(richtung: number) {
    const liste = [...ebenen]
    liste.splice(stelle, 1)
    liste.splice(stelle + richtung, 0, aktiv)
    setEbenen(liste)
  }

  /** @brief Liest ein Foto oder Logo nur im Browser. @param datei Lokale Bilddatei */
  async function laden(datei: File) {
    setFehler('')
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(datei.type)) {
      setFehler('Bitte wähle ein Bild im Format JPEG, PNG oder WebP.')
      return
    }
    const bild = new Image()
    bild.src = URL.createObjectURL(datei)
    try {
      await bild.decode()
      const faktor = 300 / Math.max(bild.naturalWidth, bild.naturalHeight)
      const width = bild.naturalWidth * faktor
      const height = bild.naturalHeight * faktor
      hinzufuegen({ art: 'Bild', image: bild, text: datei.name, fill: '', width, height,
        x: (SEITE - width) / 2, y: (SEITE - height) / 2 })
    } catch {
      setFehler('Das Bild konnte nicht geöffnet werden.')
    } finally {
      URL.revokeObjectURL(bild.src)
    }
  }

  /** @brief Lädt das fertige Motiv mit 1080 mal 1080 Pixeln herunter. @param format Bildformat */
  function speichern(format: 'png' | 'jpeg') {
    if (!motiv.current) return
    const link = document.createElement('a')
    link.download = 'LAPS-Beitrag.' + format
    link.href = motiv.current.toDataURL({ pixelRatio: 2, mimeType: 'image/' + format, quality: 0.94 })
    link.click()
  }

  return (
    <section className="grafikeditor">
      <div>
        <h2>Grafikeditor</h2>
        <p>Ziehe ein Element an die gewünschte Stelle. Mit den Ecken änderst du die Größe, mit dem oberen Griff drehst du es.</p>
        <div className="zeichenflaeche" ref={flaeche} aria-label="Beitragsvorschau" />
        <div className="actions">
          <button className="button" onClick={() => speichern('png')}>PNG speichern</button>
          <button className="button quiet" onClick={() => speichern('jpeg')}>JPEG speichern</button>
        </div>
        <small>1080 × 1080 Pixel · Änderungen gehen beim Verlassen verloren.</small>
      </div>
      <div className="grafikwerkzeuge">
        <h2>Hinzufügen</h2>
        <div className="actions">
          <button className="button quiet" onClick={() => hinzufuegen({
            art: 'Text', x: 60, y: 125, fill: '#ffffff', text: 'Dein Text', fontSize: 38,
          })}>Text</button>
          <button className="button quiet" onClick={() => hinzufuegen({
            art: 'Kreis', x: 270, y: 270, radius: 65, fill: GELB,
          })}>Kreis</button>
          <button className="button quiet" onClick={() => hinzufuegen({
            art: 'Rechteck', x: 120, y: 190, width: 240, height: 120, fill: GELB,
          })}>Rechteck</button>
        </div>
        <label>Bild oder Logo
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={ereignis => {
            const datei = ereignis.target.files?.[0]
            if (datei) void laden(datei)
            ereignis.target.value = ''
          }} />
        </label>
        {fehler && <p role="alert">{fehler}</p>}
        <label>Hintergrundfarbe <input type="color" value={grund} onChange={e => setGrund(e.target.value)} /></label>
        <h2>Ebenen</h2>
        <select aria-label="Ebene auswählen" value={auswahl} onChange={e => setAuswahl(e.target.value)}>
          <option value="">Keine Auswahl</option>
          {[...ebenen].reverse().map((e, i) => <option key={e.id} value={e.id}>
            {ebenen.length - i} · {e.text || e.art}
          </option>)}
        </select>
        {aktiv?.art === 'Text' && <label>Text bearbeiten
          <textarea rows={3} value={aktiv.text} onChange={e => aendern({ text: e.target.value })} />
        </label>}
        {aktiv && aktiv.art !== 'Bild' && <label>Elementfarbe
          <input type="color" value={aktiv.fill} onChange={e => aendern({ fill: e.target.value })} />
        </label>}
        {aktiv && <div className="actions">
          <button className="button quiet" disabled={stelle === 0} onClick={() => verschieben(-1)}>Zurück</button>
          <button className="button quiet" disabled={stelle === ebenen.length - 1} onClick={() => verschieben(1)}>Nach vorn</button>
          <button className="button quiet" onClick={() => {
            setEbenen(ebenen.filter(e => e.id !== auswahl))
            setAuswahl('')
          }}>Löschen</button>
        </div>}
        <button className="button quiet" onClick={() => {
          if (!window.confirm('Alle Änderungen verwerfen und die Vorlage wiederherstellen?')) return
          setEbenen(vorlage)
          setGrund(DUNKEL)
          setAuswahl('4')
          setFehler('')
        }}>Vorlage zurücksetzen</button>
      </div>
    </section>
  )
}
