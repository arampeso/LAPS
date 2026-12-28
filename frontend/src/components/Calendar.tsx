import FullCalendar, { useCalendarController } from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/react/daygrid'
import interactionPlugin from '@fullcalendar/react/interaction'
import german from '@fullcalendar/react/locales/de'
import '@fullcalendar/react/skeleton.css'
import classicTheme from '@fullcalendar/react/themes/classic'
import '@fullcalendar/react/themes/classic/theme.css'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  type Agent,
  type CalendarEvent,
  fetchEvents,
  fetchPlannedPosts,
  fetchTopics,
  type Post,
  type Topic,
} from '../api.ts'
import { agentColor, textColor } from '../color.ts'
import { DayDialog } from './DayDialog.tsx'
import { TopicsDialog } from './TopicsDialog.tsx'

const PLUGINS = [dayGridPlugin, interactionPlugin, classicTheme]

export function Calendar({ agents }: { agents: Agent[] }) {
  const controller = useCalendarController()
  const [range, setRange] = useState<{ start: Date; end: Date }>()
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [posts, setPosts] = useState<Post[]>([])
  const [topics, setTopics] = useState<Topic[]>([])
  const [showsTopics, setShowsTopics] = useState(false)
  const [error, setError] = useState('')
  const lastRequest = useRef(0)
  const [day, setDay] = useState<{ date: Date; adding: boolean }>()

  const load = useCallback(async () => {
    if (!range) return
    const request = ++lastRequest.current
    await Promise.all([
      fetchEvents(range.start, range.end),
      fetchPlannedPosts(range.start, range.end),
      fetchTopics(),
    ]).then(
      ([loadedEvents, loadedPosts, loadedTopics]) => {
        // A late answer for another month must not replace the current one.
        if (request !== lastRequest.current) return
        setEvents(loadedEvents)
        setPosts(loadedPosts)
        setTopics(loadedTopics)
        setError('')
      },
      (reason: Error) => setError(reason.message),
    )
  }, [range])

  useEffect(() => {
    void load()
  }, [load])

  function lookOf(agentId: string | null, topicId: string | null = null) {
    const agent = agents.find(({ id }) => id === agentId)
    if (agent) return { className: agentColor(agent), contrastColor: 'var(--on-accent)' }
    const topic = topics.find(({ id }) => id === topicId)
    return topic
      ? { color: topic.color, contrastColor: textColor(topic.color) }
      : { className: 'own', contrastColor: 'var(--ink)' }
  }

  const showDay = (date: Date) => setDay({ date, adding: false })
  const entries = [
    ...events.map((event) => ({
      id: event.id,
      title: event.title,
      start: event.starts_at,
      end: event.ends_at ?? undefined,
      allDay: event.all_day,
      ...lookOf(event.agent_id, event.topic_id),
    })),
    ...posts.map((post) => ({
      id: post.id,
      title: post.title,
      start: post.scheduled_at!,
      ...lookOf(post.agent_id),
    })),
  ]

  return (
    <section className="calendar">
      <div className="calendar-head">
        <h2 aria-live="polite">Kalender {controller.view?.title}</h2>
        <button
          className="button quiet"
          aria-label="Voriger Monat"
          onClick={() => controller.prev()}
        >
          ‹
        </button>
        <button className="button quiet" onClick={() => controller.today()}>
          Heute
        </button>
        <button
          className="button quiet"
          aria-label="Nächster Monat"
          onClick={() => controller.next()}
        >
          ›
        </button>
        <button className="button quiet" onClick={() => setShowsTopics(true)}>
          Themen
        </button>
        <button className="button" onClick={() => setDay({ date: new Date(), adding: true })}>
          Neuer Eintrag
        </button>
      </div>
      <ul className="legend" aria-label="Farben">
        <li>
          <i className="own" />
          Eigene Termine
        </li>
        {topics.map((topic) => (
          <li key={topic.id}>
            <i style={{ background: topic.color }} />
            {topic.name}
          </li>
        ))}
        {agents.map((agent) => (
          <li key={agent.id}>
            <i className={agentColor(agent)} />
            {agent.name}
          </li>
        ))}
      </ul>
      {error && <p role="alert">{error}</p>}
      <FullCalendar
        controller={controller}
        plugins={PLUGINS}
        locale={german}
        initialView="dayGridMonth"
        headerToolbar={false}
        // The same height for every month, otherwise the page jumps when switching.
        height="clamp(520px, 80vw, 800px)"
        expandRows
        eventDisplay="block"
        displayEventEnd
        eventInnerClass="event-inner"
        eventTimeFormat={{ hour: '2-digit', minute: '2-digit' }}
        dayMaxEvents
        moreLinkClick={({ date }) => showDay(date)}
        // The days are links, so the keyboard reaches them as well.
        navLinks
        navLinkDayClick={showDay}
        dateClick={({ date }) => showDay(date)}
        // An entry can start before the period, where the other entries are not loaded.
        eventClick={({ event }) =>
          showDay(range && event.start! < range.start ? range.start : event.start!)
        }
        datesSet={({ start, end }) => setRange({ start, end })}
        events={entries}
      />
      {day && (
        <DayDialog
          agents={agents}
          topics={topics}
          date={day.date}
          adding={day.adding}
          events={events}
          posts={posts}
          onClose={() => setDay(undefined)}
          onChanged={load}
          onShowDay={(date) => {
            controller.gotoDate(date)
            showDay(date)
          }}
        />
      )}
      {showsTopics && (
        <TopicsDialog topics={topics} onClose={() => setShowsTopics(false)} onChanged={load} />
      )}
    </section>
  )
}
