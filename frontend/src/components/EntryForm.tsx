import { type FormEvent, useEffect, useState } from 'react'
import {
  type Agent,
  type CalendarEvent,
  type Connection,
  createEvent,
  createTopic,
  deleteEvent,
  fetchConnections,
  planPost,
  type Topic,
  updateEvent,
} from '../api.ts'
import { nextTopicColor } from '../color.ts'
import { fromField, toField } from '../dates.ts'

/** The time an hour later, but on the same day. */
function hourAfter(time: string): string {
  const [hour, minute] = time.split(':')
  return hour === '23' ? '23:59' : `${String(Number(hour) + 1).padStart(2, '0')}:${minute}`
}

interface Props {
  agents: Agent[]
  topics: Topic[]
  event?: CalendarEvent
  /** When a new entry starts, unless the user changes it. */
  start: Date
  /** Gets the moment of the entry, or nothing after it was deleted. */
  onSaved: (moment?: string) => Promise<void>
  onTopicAdded: () => Promise<void>
  onCancel: () => void
}

export function EntryForm(props: Props) {
  const { agents, topics, event, start, onSaved, onTopicAdded, onCancel } = props
  // Empty for an entry of the company itself.
  const [agentId, setAgentId] = useState(event?.agent_id ?? '')
  /** The id of a topic, "new", or empty. */
  const [topicId, setTopicId] = useState(event?.topic_id ?? '')
  const [connections, setConnections] = useState<Connection[]>()
  /** The chosen account, or empty to only make a note. */
  const [choice, setChoice] = useState<string>()
  const [allDayChecked, setAllDayChecked] = useState(event?.all_day ?? false)
  // Only for entries of the company itself.
  const allDay = allDayChecked && agentId === ''
  const [date, setDate] = useState(toField(event?.starts_at ?? start).split('T')[0])
  const [lastDate, setLastDate] = useState(
    // The end is the midnight after the last day.
    event?.all_day ? toField(new Date(Date.parse(event.ends_at!) - 1)).split('T')[0] : date,
  )
  // The midnights of an entry for the whole day are no useful times to start with.
  const timed = event?.all_day ? undefined : event
  const startTime = timed ? toField(timed.starts_at).split('T')[1] : '09:00'
  const [from, setFrom] = useState(startTime)
  const [to, setTo] = useState(
    timed ? (timed.ends_at ? toField(timed.ends_at).split('T')[1] : '') : hourAfter(startTime),
  )
  const [error, setError] = useState('')
  const [pending, setPending] = useState('')

  const agent = agents.find(({ id }) => id === agentId)
  // An existing entry stays what it is, only new ones can become a post.
  const canPost = agent?.writes_posts === true && !event
  const connectionId = canPost ? (choice ?? connections?.[0]?.id ?? '') : ''

  useEffect(() => {
    if (!canPost) return
    let current = true
    fetchConnections().then(
      (found) => current && setConnections(found),
      (reason: Error) => current && setError(reason.message),
    )
    return () => {
      current = false
    }
    // Another agent also means another try, if loading failed.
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
    const moment = fromField(`${date}T${allDay ? '00:00' : from}`)
    if (connectionId) {
      void run(
        `${agent?.name} schreibt den Beitrag …`,
        () => planPost(agentId, { connection_id: connectionId, title, notes, scheduled_at: moment }),
        moment,
      )
      return
    }
    if (allDay && lastDate < date) {
      setError('Der letzte Tag darf nicht vor dem ersten liegen.')
      return
    }
    if (!allDay && to && to <= from) {
      setError('Das Ende muss nach dem Anfang liegen.')
      return
    }
    const midnight = new Date(`${lastDate}T00:00`)
    midnight.setDate(midnight.getDate() + 1)
    const end = to ? fromField(`${date}T${to}`) : null
    const details = {
      title,
      notes,
      starts_at: moment,
      ends_at: allDay ? midnight.toISOString() : end,
      all_day: allDay,
      agent_id: agentId || null,
      // The entries of an agent have the color of the agent.
      topic_id: agentId ? null : topicId || null,
    }
    async function save() {
      if (details.topic_id === 'new') {
        const topic = await createTopic({
          name: String(form.get('topic')),
          color: String(form.get('color')),
        })
        details.topic_id = topic.id
        // If saving the entry fails, the next try must not add the topic again.
        await onTopicAdded()
        setTopicId(topic.id)
      }
      await (event ? updateEvent(event.id, details) : createEvent(details))
    }
    void run('Wird gespeichert …', save, moment)
  }

  function handleDate(value: string) {
    setDate(value)
    // A single day stays a single day.
    if (lastDate === date || lastDate < value) setLastDate(value)
  }

  function handleFrom(time: string) {
    setFrom(time)
    if (time && to && to <= time) setTo(hourAfter(time))
  }

  function handleAgent(id: string) {
    setAgentId(id)
    setChoice(undefined)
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
            onChange={(change) => setChoice(change.target.value)}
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
      {agentId === '' && (
        <div>
          <label htmlFor="entry-topic">Thema</label>
          <select
            id="entry-topic"
            value={topicId}
            onChange={(change) => setTopicId(change.target.value)}
          >
            <option value="">Ohne Thema</option>
            {topics.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
            <option value="new">Neues Thema anlegen …</option>
          </select>
          {topicId === 'new' && (
            <div className="topic">
              <input
                type="color"
                name="color"
                aria-label="Farbe des Themas"
                defaultValue={nextTopicColor(topics)}
              />
              <input
                name="topic"
                aria-label="Name des Themas"
                placeholder="Name, zum Beispiel Kunden"
                required
                maxLength={60}
              />
            </div>
          )}
        </div>
      )}
      <div className="when">
        {agentId === '' && (
          <label className="check wide">
            <input
              type="checkbox"
              checked={allDay}
              onChange={(change) => setAllDayChecked(change.target.checked)}
            />
            Ganztägig
          </label>
        )}
        <label className={allDay ? undefined : 'wide'}>
          {allDay ? 'Erster Tag' : 'Datum'}
          <input
            type="date"
            required
            value={date}
            onChange={(change) => handleDate(change.target.value)}
          />
        </label>
        {allDay && (
          <label>
            Letzter Tag
            <input
              type="date"
              required
              value={lastDate}
              onChange={(change) => setLastDate(change.target.value)}
            />
          </label>
        )}
        {!allDay && (
          <label>
            {connectionId ? 'Uhrzeit' : 'Von'}
            <input
              type="time"
              required
              value={from}
              onChange={(change) => handleFrom(change.target.value)}
            />
          </label>
        )}
        {/* A post goes online at one moment, so it has no end. */}
        {!connectionId && !allDay && (
          <label>
            Bis
            <input
              type="time"
              // Older entries may stay without an end.
              required={event?.ends_at !== null}
              value={to}
              onChange={(change) => setTo(change.target.value)}
            />
          </label>
        )}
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
          {!event &&
            !agent.writes_posts &&
            ` Soll ${agent.name} Beiträge schreiben, schalte das unter „Anpassen“ ein.`}
          {canPost &&
            connections?.length === 0 &&
            ' Für Beiträge verbinde unter „Einstellungen → Plattformen“ ein Instagram-Konto.'}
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
