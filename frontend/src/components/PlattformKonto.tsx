/** @file PlattformKonto.tsx
 * @brief Gemeinsame Kontozeile mit einem manuellen Verbindungstest.
 */
import { useState } from 'react'
import { pruefePlattform } from '../api.ts'

interface Eigenschaften {
  plattform: string
  kennung: string
  name: string
  abgelaufen?: boolean
  gesperrt: boolean
  trennen: () => void
}

/** @brief Zeigt das letzte Prüfergebnis direkt beim Konto.
 * @param eigenschaften Kontodaten und Aktion zum Trennen
 * @return Kontozeile mit Schaltflächen
 */
export function PlattformKonto({ plattform, kennung, name, abgelaufen, gesperrt, trennen }: Eigenschaften) {
  const [prueft, setPrueft] = useState(false)
  const [ergebnis, setErgebnis] = useState('')
  const [fehler, setFehler] = useState('')

  /** @brief Prüft den Zugriff und meldet das Ergebnis ohne die Verbindung zu ändern. */
  async function testen() {
    setPrueft(true)
    setFehler('')
    setErgebnis('')
    try {
      await pruefePlattform(plattform, kennung)
      setErgebnis('Test erfolgreich. Konto erreichbar.')
    } catch (grund) {
      setFehler((grund as Error).message)
    } finally {
      setPrueft(false)
    }
  }

  return (
    <div>
      <div className="account-row">
        <span>{name} · {abgelaufen ? 'Zugang abgelaufen' : 'In LAPS hinterlegt'}</span>
        <div className="actions">
          <button className="button quiet" disabled={gesperrt || prueft}
            aria-label={name + ' testen'} onClick={() => void testen()}>
            {prueft ? 'Prüfe …' : 'Testen'}
          </button>
          <button className="button quiet" disabled={gesperrt || prueft}
            aria-label={name + ' trennen'} onClick={trennen}>Trennen</button>
        </div>
      </div>
      {ergebnis && <p role="status">{ergebnis}</p>}
      {fehler && <p role="alert">{fehler}</p>}
    </div>
  )
}
