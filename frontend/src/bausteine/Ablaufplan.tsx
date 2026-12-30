/** @file Ablaufplan.tsx
 * @brief Bearbeitet Abläufe als Diagramm ohne Ausführung der Schritte.
 */
import {
  ReactFlow, Background, Controls, addEdge, applyNodeChanges, applyEdgeChanges,
  type Node, type Edge,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import type { Dispatch, SetStateAction } from 'react'

export interface Ablauf {
  schritte: Node[]
  verbindungen: Edge[]
}

/** @brief Gibt Änderungen an die aufrufende Ansicht zurück.
 * @param eingabe Ablauf und Rückmeldung für Änderungen
 * @return Interaktiver Ablaufplan
 */
export function Ablaufplan({ plan, aendern }: { plan: Ablauf, aendern: Dispatch<SetStateAction<Ablauf>> }) {
  return <div className="ablaufplan">
    <ReactFlow nodes={plan.schritte} edges={plan.verbindungen} fitView maxZoom={2}
      colorMode="system" deleteKeyCode={['Backspace', 'Delete']}
      onNodesChange={werte => aendern(alt => ({ ...alt, schritte: applyNodeChanges(werte, alt.schritte) }))}
      onEdgesChange={werte => aendern(alt => ({ ...alt, verbindungen: applyEdgeChanges(werte, alt.verbindungen) }))}
      onConnect={linie => aendern(alt => ({ ...alt, verbindungen: addEdge(linie, alt.verbindungen) }))}
      isValidConnection={linie => linie.source !== linie.target}>
      <Background />
      <Controls />
    </ReactFlow>
  </div>
}
