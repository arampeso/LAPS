import { useEffect, useRef, useState } from 'react'
import type { Agent, CalendarEvent, Post, Topic } from '../api.ts'
import { Avatar } from './Avatar.tsx'
import { EntryForm } from './EntryForm.tsx'
import { PostCard } from './PostCard.tsx'

const DAY = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })
const TIME = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit' })
const DAYS = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short' })
const POST_STATES = {
  draft: 'Wartet auf deine Freigabe',
  approved: 'Freigegeben, geht von selbst online',
  publishing: 'Unklar, ob er online ist',
  published: 'Veröffentlicht',
}

/** The days of an entry for whole days, which ends at midnight after the last one. */
function formatDays(start: string, end: string): string {
  const [first, last] = [new Date(start), new Date(Date.parse(end) - 1)]
  return first.toDateString() === last.toDateString() ? 'Ganztägig' : DAYS.formatRange(first, last)
}

interface Props {
  agents: Agent[]
  topics: Topic[]
  date: Date
  /** Opens the form for a new entry right away. */
  adding: boolean
  events: CalendarEvent[]
  posts: Post[]
  onClose: () => void
  onChanged: () => Promise<void>
  onShowDay: (date: Date) => void
}

export function DayDialog(props: Props) {
  const { agents, topics, date, adding, events, posts, onClose, onChanged, onShowDay } = props
  const dialog = useRef<HTMLDialogElement>(null)
  /** The id of an entry, "new", or empty for the list of the day. */
  const [open, setOpen] = useState(adding ? 'new' : '')

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const nextMidnight = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)
  function isOnDay({ moment, end }: { moment: string; end: string | null }) {
    const start = new Date(moment)
    return start < nextMidnight && (start >= midnight || (end !== null && new Date(end) > midnight))
  }
  const entries = [
    ...events.map((event) => ({
      id: event.id,
      title: event.title,
      moment: event.starts_at,
      end: event.ends_at,
      allDay: event.all_day,
      agentId: event.agent_id,
      topic: topics.find((topic) => topic.id === event.topic_id),
      state: event.agent_id ? 'Vorgemerkt' : 'Eigener Termin',
      needsApproval: false,
    })),
    ...posts.map((post) => ({
      id: post.id,
      title: post.title,
      moment: post.scheduled_at!,
      end: null,
      allDay: false,
      agentId: post.agent_id as string | null,
      topic: undefined,
      state: `Instagram · ${POST_STATES[post.status]}`,
      needsApproval: post.status === 'draft',
    })),
  ]
    .filter(isOnDay)
    .sort((a, b) => Date.parse(a.moment) - Date.parse(b.moment))

  const event = events.find(({ id }) => id === open)
  const post = posts.find(({ id }) => id === open)
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 9)

  async function handleSaved(moment?: string) {
    await onChanged()
    // An entry may belong to another day, where a post also waits for its approval.
    if (moment) onShowDay(new Date(moment))
    setOpen('')
  }

  return (
    <dialog ref={dialog} className="day-dialog" aria-label={DAY.format(date)} onClose={onClose}>
      {open === 'new' || event ? (
        <EntryForm
          key={open}
          agents={agents}
          topics={topics}
          event={event}
          start={start}
          onSaved={handleSaved}
          onTopicAdded={onChanged}
          onCancel={() => setOpen('')}
        />
      ) : post ? (
        <>
          <h2>{post.title}</h2>
          <ul className="posts">
            {/* A new state brings new values, for example after withdrawing the approval. */}
            <PostCard key={post.status} post={post} onChanged={onChanged} />
          </ul>
          <div className="actions">
            <button className="button quiet" onClick={() => setOpen('')}>
              Zurück
            </button>
          </div>
        </>
      ) : (
        <>
          <h2>{DAY.format(date)}</h2>
          {entries.length === 0 && <p>Noch keine Einträge.</p>}
          <ul className="entries" aria-label="Einträge">
            {entries.map(({ id, title, moment, end, allDay, agentId, topic, state, needsApproval }) => {
              const agent = agents.find((candidate) => candidate.id === agentId)
              return (
                <li key={id}>
                  {agent ? (
                    <Avatar agent={agent} />
                  ) : (
                    <span className="avatar own" style={{ background: topic?.color }} />
                  )}
                  <div>
                    <strong>
                      {allDay && end
                        ? formatDays(moment, end)
                        : [moment, end]
                            .filter((time) => time !== null)
                            .map((time) => TIME.format(new Date(time)))
                            .join('–')}{' '}
                      {title}
                    </strong>
                    <span>{agent ? `${agent.name} · ${state}` : (topic?.name ?? state)}</span>
                  </div>
                  <button
                    className={needsApproval ? 'button' : 'button quiet'}
                    aria-label={`${title} ${needsApproval ? 'prüfen' : 'öffnen'}`}
                    onClick={() => setOpen(id)}
                  >
                    {needsApproval ? 'Prüfen' : 'Öffnen'}
                  </button>
                </li>
              )
            })}
          </ul>
          <div className="actions">
            <button className="button" onClick={() => setOpen('new')}>
              Neuer Eintrag
            </button>
            <button className="button quiet" onClick={() => dialog.current?.close()}>
              Schließen
            </button>
          </div>
        </>
      )}
    </dialog>
  )
}
