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
  type Post,
} from '../api.ts'
import { agentColor } from '../color.ts'
import { DayDialog } from './DayDialog.tsx'

const PLUGINS = [dayGridPlugin, interactionPlugin, classicTheme]

export function Calendar({ agents }: { agents: Agent[] }) {
  const controller = useCalendarController()
  const [range, setRange] = useState<{ start: Date; end: Date }>()
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [posts, setPosts] = useState<Post[]>([])
  const [error, setError] = useState('')
  const lastRequest = useRef(0)
  const [day, setDay] = useState<{ date: Date; adding: boolean }>()

  const load = useCallback(async () => {
    if (!range) return
    const request = ++lastRequest.current
    await Promise.all([
      fetchEvents(range.start, range.end),
      fetchPlannedPosts(range.start, range.end),
    ]).then(
      ([loadedEvents, loadedPosts]) => {
        // A late answer for another month must not replace the current one.
        if (request !== lastRequest.current) return
        setEvents(loadedEvents)
        setPosts(loadedPosts)
        setError('')
      },
      (reason: Error) => setError(reason.message),
    )
  }, [range])

  useEffect(() => {
    void load()
  }, [load])

  function lookOf(agentId: string | null) {
    const agent = agents.find(({ id }) => id === agentId)
    return agent
      ? { className: agentColor(agent), contrastColor: 'var(--on-accent)' }
      : { className: 'own', contrastColor: 'var(--ink)' }
  }

  const showDay = (date: Date) => setDay({ date, adding: false })
  const entries = [
    ...events.map((event) => ({
      id: event.id,
      title: event.title,
      start: event.starts_at,
      ...lookOf(event.agent_id),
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
        <button className="button" onClick={() => setDay({ date: new Date(), adding: true })}>
          Neuer Eintrag
        </button>
      </div>
      <ul className="legend" aria-label="Farben">
        <li>
          <i className="own" />
          Eigene Termine
        </li>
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
        height="auto"
        fixedWeekCount={false}
        eventDisplay="block"
        eventTimeFormat={{ hour: '2-digit', minute: '2-digit' }}
        displayEventEnd={false}
        dayMaxEvents={3}
        moreLinkClick={({ date }) => showDay(date)}
        // The days are links, so the keyboard reaches them as well.
        navLinks
        navLinkDayClick={showDay}
        dateClick={({ date }) => showDay(date)}
        eventClick={({ event }) => showDay(event.start!)}
        datesSet={({ start, end }) => setRange({ start, end })}
        events={entries}
      />
      {day && (
        <DayDialog
          agents={agents}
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
    </section>
  )
}
