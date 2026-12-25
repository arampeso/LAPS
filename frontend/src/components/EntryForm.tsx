import { type FormEvent, useEffect, useState } from 'react'
import {
  type Agent,
  type CalendarEvent,
  type Connection,
  createEvent,
  deleteEvent,
  fetchConnections,
  planPost,
  updateEvent,
} from '../api.ts'
import { fromField, toField } from '../dates.ts'

interface Props {
  agents: Agent[]
  event?: CalendarEvent
  /** When a new entry starts, unless the user changes it. */
  start: Date
  /** Gets the moment of the entry, or nothing after it was deleted. */
  onSaved: (moment?: string) => Promise<void>
  onCancel: () => void
}

export function EntryForm({ agents, event, start, onSaved, onCancel }: Props) {
  // Empty for an entry of the company itself.
  const [agentId, setAgentId] = useState(event?.agent_id ?? '')
  // Remembers the agent, so a late answer never shows up under another one.
  const [loaded, setLoaded] = useState<{ agentId: string; connections: Connection[] }>()
  const [connectionId, setConnectionId] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState('')

  const agent = agents.find(({ id }) => id === agentId)
  // An existing entry stays what it is, only new ones can become a post.
  const canPost = agentId !== '' && !event
  const connections = loaded?.agentId === agentId ? loaded.connections : undefined

  useEffect(() => {
    if (!canPost) return
    let current = true
    fetchConnections(agentId).then(
      (found) => {
        if (!current) return
        setLoaded({ agentId, connections: found })
        setConnectionId(found[0]?.id ?? '')
      },
      (reason: Error) => current && setError(reason.message),
    )
    return () => {
      current = false
    }
  }, [agentId, canPost])

  async function run(label: string, action: () => Promise<unknown>, moment?: string) {
    setError('')
    setPending(label)
    try {
      await action()
      await onSaved(moment)
    } catch (reason) {
      setError((reason as Error).message)
      setPending('')
    }
  }

  function handleSubmit(submission: FormEvent<HTMLFormElement>) {
    submission.preventDefault()
    const form = new FormData(submission.currentTarget)
    const title = String(form.get('title'))
    const notes = String(form.get('notes'))
    const moment = fromField(String(form.get('moment')))
    if (canPost && connectionId) {
      void run(
        `${agent?.name} schreibt den Beitrag …`,
        () => planPost(agentId, { connection_id: connectionId, title, notes, scheduled_at: moment }),
        moment,
      )
      return
    }
    const details = { title, notes, starts_at: moment, agent_id: agentId || null }
    void run(
      'Wird gespeichert …',
      () => (event ? updateEvent(event.id, details) : createEvent(details)),
      moment,
    )
  }

  function handleAgent(id: string) {
    setAgentId(id)
    setConnectionId('')
    setError('')
  }

  return (
    <form className="agent-form" onSubmit={handleSubmit}>
      <h2>{event ? 'Eintrag ändern' : 'Neuer Eintrag'}</h2>
      {agents.length > 0 && (
        <div className="kind" role="group" aria-label="Für wen">
          <button type="button" aria-pressed={agentId === ''} onClick={() => handleAgent('')}>
            Eigener Termin
          </button>
          <button
            type="button"
            aria-pressed={agentId !== ''}
            onClick={() => agentId === '' && handleAgent(agents[0].id)}
          >
            Für KI-Mitarbeiter
          </button>
        </div>
      )}
      {agentId !== '' && (
        <div>
          <label htmlFor="entry-agent">KI-Mitarbeiter</label>
          <select
            id="entry-agent"
            value={agentId}
            onChange={(change) => handleAgent(change.target.value)}
          >
            {agents.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </div>
      )}
      {canPost && connections && connections.length > 0 && (
        <div>
          <label htmlFor="entry-account">Was soll passieren?</label>
          <select
            id="entry-account"
            value={connectionId}
            onChange={(change) => setConnectionId(change.target.value)}
          >
            {connections.map(({ id, account_name }) => (
              <option key={id} value={id}>
                Instagram-Beitrag für {account_name}
              </option>
            ))}
            <option value="">Nur vormerken</option>
          </select>
        </div>
      )}
      <div>
        <label htmlFor="entry-title">{connectionId ? 'Thema' : 'Was'}</label>
        <input
          id="entry-title"
          name="title"
          required
          maxLength={200}
          defaultValue={event?.title}
        />
      </div>
      <div>
        <label htmlFor="entry-moment">Wann</label>
        <input
          id="entry-moment"
          name="moment"
          type="datetime-local"
          required
          defaultValue={toField(event?.starts_at ?? start)}
        />
      </div>
      <div>
        <label htmlFor="entry-notes">{connectionId ? 'Was soll drinstehen?' : 'Notizen'}</label>
        <textarea
          id="entry-notes"
          name="notes"
          rows={3}
          maxLength={4000}
          defaultValue={event?.notes}
        />
      </div>
      {agent && (
        <p>
          {connectionId
            ? `${agent.name} schreibt einen Entwurf. Online geht er zur gewählten Zeit, aber nur, wenn du ihn vorher freigibst.`
            : `Das ist nur eine Erinnerung für euch, ${agent.name} macht hier nichts von selbst.`}
          {connections?.length === 0 &&
            ' Für Beiträge verbinde unter Connections ein Instagram-Konto.'}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button
          className="button"
          disabled={pending !== '' || (canPost && !connections && !error)}
        >
          Speichern
        </button>
        <button type="button" className="button quiet" disabled={pending !== ''} onClick={onCancel}>
          Abbrechen
        </button>
        {event && (
          <button
            type="button"
            className="button quiet"
            disabled={pending !== ''}
            onClick={() => {
              if (window.confirm(`„${event.title}“ löschen?`)) {
                void run('Wird gelöscht …', () => deleteEvent(event.id))
              }
            }}
          >
            Löschen
          </button>
        )}
      </div>
      <p role="status">{pending}</p>
    </form>
  )
}
