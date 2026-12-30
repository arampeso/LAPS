/** @file AblaufTest.tsx
 * @brief Entwirft einen Ablauf mit frei verschiebbaren Schritten.
 */
import { useState } from 'react'
import { Ablaufplan, type Ablauf } from '../bausteine/Ablaufplan.tsx'

const muster: Ablauf = {
  schritte: ['Anfrage erhalten', 'Entwurf erstellen', 'Freigabe einholen'].map((label, i) => ({
    id: String(i), position: { x: 80, y: i * 120 }, data: { label },
  })),
  verbindungen: [{ id: 'a', source: '0', target: '1' }, { id: 'b', source: '1', target: '2' }],
}

/** @brief Erstellt einen Plan im Arbeitsspeicher. @return Testansicht für Abläufe */
export default function AblaufTest() {
  const [plan, setPlan] = useState(muster)
  const [name, setName] = useState('')
  return <>
    <h2>Abläufe planen</h2>
    <p>Ziehe vom unteren Punkt eines Schritts zum oberen Punkt des nächsten. Markiere einen Schritt oder eine Linie und drücke Entf zum Löschen. Der Plan führt keine Aktionen aus.</p>
    <form className="actions" onSubmit={e => {
      e.preventDefault()
      if (!name.trim()) return
      const schritt = {
        id: crypto.randomUUID(), position: { x: 280, y: (plan.schritte.length - 3) * 70 + 90 },
        data: { label: name.trim() },
      }
      setPlan({ ...plan, schritte: [...plan.schritte, schritt] })
      setName('')
    }}>
      <input aria-label="Neuer Schritt" placeholder="Neuer Schritt" value={name} maxLength={70} onChange={e => setName(e.target.value)} />
      <button className="button" disabled={!name.trim()}>Schritt hinzufügen</button>
      <button type="button" className="button quiet" onClick={() => setPlan(muster)}>Zurücksetzen</button>
    </form>
    <Ablaufplan plan={plan} aendern={setPlan} />
  </>
}
