/** @file Sortierliste.tsx
 * @brief Sortiert Einträge durch Ziehen oder über die Tastatur.
 */
import { useEffect, useRef, type ReactNode } from 'react'
import Sortable from 'sortablejs'

interface Eintrag {
  id: string
  name: string
  inhalt?: ReactNode
}

/** @brief Hält die Reihenfolge der Daten und die Darstellung synchron.
 * @param eingabe Einträge und Rückmeldung mit alter und neuer Position
 * @return Sortierbare Liste
 */
export function Sortierliste({ eintraege, verschieben }: {
  eintraege: Eintrag[]
  verschieben: (von: number, nach: number) => void
}) {
  const liste = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const sortierung = Sortable.create(liste.current!, {
      animation: 140,
      handle: '.ziehpunkt',
      onEnd({ oldIndex, newIndex, item, from }) {
        if (oldIndex === undefined || newIndex === undefined || oldIndex === newIndex) return
        // React übernimmt die endgültige Reihenfolge aus den geänderten Daten.
        item.remove()
        from.insertBefore(item, from.children[oldIndex] ?? null)
        verschieben(oldIndex, newIndex)
      },
    })
    return () => sortierung.destroy()
  }, [verschieben])
  return <ol className="sortierliste" ref={liste}>
    {eintraege.map((eintrag, index) => <li key={eintrag.id}>
      <span className="ziehpunkt" aria-hidden="true">⠿</span>
      <span>{index + 1}. {eintrag.inhalt ?? eintrag.name}</span>
      <button className="button quiet" aria-label={eintrag.name + ' nach oben'} disabled={!index}
        onClick={() => verschieben(index, index - 1)}>↑</button>
      <button className="button quiet" aria-label={eintrag.name + ' nach unten'} disabled={index === eintraege.length - 1}
        onClick={() => verschieben(index, index + 1)}>↓</button>
    </li>)}
  </ol>
}
