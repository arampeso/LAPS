/** @file SortierTest.tsx
 * @brief Testet eine manuelle Priorisierung ohne echte Kundendaten.
 */
import { useCallback, useState } from 'react'
import { Sortierliste } from '../bausteine/Sortierliste.tsx'

const aufgaben = ['Angebot prüfen', 'Kunden zurückrufen', 'Beitrag freigeben', 'Termin vorbereiten']
  .map(name => ({ id: name, name }))

/** @brief Zeigt eine veränderbare Aufgabenfolge. @return Testliste */
export default function SortierTest() {
  const [liste, setListe] = useState(aufgaben)
  const verschieben = useCallback((von: number, nach: number) => {
    setListe(alt => {
      const neu = [...alt]
      const [aufgabe] = neu.splice(von, 1)
      neu.splice(nach, 0, aufgabe)
      return neu
    })
  }, [])
  return <>
    <h2>Aufgaben sortieren</h2>
    <p>Ziehe eine Aufgabe am Griff links oder nutze die Pfeile. Die oberste Aufgabe hat Vorrang.</p>
    <Sortierliste eintraege={liste} verschieben={verschieben} />
    <div className="actions">
      <button className="button quiet" onClick={() => setListe(aufgaben)}>Reihenfolge zurücksetzen</button>
    </div>
  </>
}
