import { type ReactNode, useState } from 'react'
import { type Agent, deleteAgent } from '../api.ts'

interface Props {
  agent: Agent
  label: ReactNode
  onDeleted: (id: string) => void
}

export function DeleteAgent({ agent, label, onDeleted }: Props) {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function handleDelete() {
    const question = `${agent.name} mit eigenen Dateien, Connections, Entwürfen und geplanten Beiträgen löschen? Das Wissen der Firma und veröffentlichte Beiträge bleiben.`
    if (!window.confirm(question)) return
    setError('')
    setPending(true)
    try {
      await deleteAgent(agent.id)
      onDeleted(agent.id)
    } catch (reason) {
      setError((reason as Error).message)
      setPending(false)
    }
  }

  return (
    <div className="delete-agent">
      {error && <p role="alert">{error}</p>}
      <button
        className="button quiet"
        aria-label={`${agent.name} löschen`}
        title={`${agent.name} löschen`}
        disabled={pending}
        onClick={handleDelete}
      >
        {label}
      </button>
    </div>
  )
}
