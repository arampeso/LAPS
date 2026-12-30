/** @file Kachelraster.tsx
 * @brief Anordnen und Vergrößern von Dashboard-Kacheln mit GridStack.
 */
import { useEffect, useRef, type ReactNode } from 'react'
import { GridStack } from 'gridstack'
import 'gridstack/dist/gridstack.min.css'

export interface Kachel {
  id: string
  inhalt: ReactNode
  x: number
  y: number
  breite: number
  hoehe: number
}

/** @brief Überlässt die Inhalte React und die Positionen dem Raster.
 * @param eingabe Kacheln mit festen Startpositionen in sechs Spalten
 * @return Interaktives Raster
 */
export function Kachelraster({ kacheln }: { kacheln: Kachel[] }) {
  const feld = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const raster = GridStack.init({
      column: 6, cellHeight: 76, margin: 6, alwaysShowResizeHandle: true,
    }, feld.current!)
    return () => { raster?.destroy(false) }
  }, [kacheln])
  return <div ref={feld} className="grid-stack kachelraster">
    {kacheln.map(kachel => (
      <div key={kachel.id} className="grid-stack-item" gs-id={kachel.id}
        gs-x={kachel.x} gs-y={kachel.y} gs-w={kachel.breite} gs-h={kachel.hoehe}
        gs-min-w="2" gs-min-h="2">
        <div className="grid-stack-item-content">{kachel.inhalt}</div>
      </div>
    ))}
  </div>
}
