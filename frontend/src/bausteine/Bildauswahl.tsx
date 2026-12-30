/** @file Bildauswahl.tsx
 * @brief Gemeinsame Auswahl und lokale Vorschau einer Bilddatei.
 */
import { useEffect, useState } from 'react'

/** @brief Begrenzt Dateiformat und Größe der lokalen Eingabe.
 * @param eingabe Rückmeldung für die gewählte Datei und Sperre während der Verarbeitung
 * @return Bildauswahl
 */
export function Bildauswahl({ auswahl, gesperrt }: { auswahl: (bild: File, url: string) => void, gesperrt?: boolean }) {
  const [fehler, setFehler] = useState('')
  const [adresse, setAdresse] = useState('')
  useEffect(() => () => {
    if (adresse) URL.revokeObjectURL(adresse)
  }, [adresse])
  return <label>Bild auswählen (JPEG, PNG oder WebP, bis 10 MB)
    <input type="file" accept="image/jpeg,image/png,image/webp" disabled={gesperrt} onChange={async e => {
      const bild = e.target.files?.[0]
      if (!bild) return
      e.target.value = ''
      if (bild.size > 10_000_000 || !['image/jpeg', 'image/png', 'image/webp'].includes(bild.type)) {
        setFehler('Bitte prüfe Dateiformat und Größe.')
        return
      }
      try {
        const daten = await createImageBitmap(bild)
        daten.close()
        setFehler('')
        const url = URL.createObjectURL(bild)
        setAdresse(url)
        auswahl(bild, url)
      } catch {
        setFehler('Das Bild konnte nicht geöffnet werden.')
      }
    }} />
    {fehler && <span role="alert">{fehler}</span>}
  </label>
}
