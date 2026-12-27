import { type FormEvent, useState } from 'react'
import type { Agent, AgentDetails } from '../api.ts'

interface Props {
  agent?: Agent
  submitLabel: string
  onSubmit: (details: AgentDetails) => Promise<void>
}

export function AgentForm({ agent, submitLabel, onSubmit }: Props) {
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setError('')
    setSaved(false)
    setPending(true)
    try {
      await onSubmit({
        name: String(form.get('name')),
        role: String(form.get('role')),
        instructions: String(form.get('instructions')),
        writes_posts: form.has('writes_posts'),
      })
      setSaved(true)
    } catch (reason) {
      setError((reason as Error).message)
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="agent-form" onSubmit={handleSubmit} onChange={() => setSaved(false)}>
      <div>
        <label htmlFor="name">Name</label>
        <input id="name" name="name" required maxLength={60} defaultValue={agent?.name} />
      </div>
      <div>
        <label htmlFor="role">Aufgabe</label>
        <input
          id="role"
          name="role"
          maxLength={100}
          placeholder="Zum Beispiel Vertrieb"
          defaultValue={agent?.role}
        />
      </div>
      <div>
        <label htmlFor="instructions">Anweisungen</label>
        <textarea
          id="instructions"
          name="instructions"
          rows={6}
          maxLength={4000}
          placeholder="Zum Beispiel: Hilf beim Schreiben von Angeboten. Sprich Kunden mit Sie an."
          defaultValue={agent?.instructions}
        />
      </div>
      <label className="check">
        <input type="checkbox" name="writes_posts" defaultChecked={agent?.writes_posts} />
        Darf Beiträge für Instagram schreiben
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button className="button" disabled={pending}>
          {submitLabel}
        </button>
      </div>
      <p role="status">{saved && 'Gespeichert.'}</p>
    </form>
  )
}
