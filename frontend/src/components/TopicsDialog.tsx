import { type FormEvent, useEffect, useRef, useState } from 'react'
import { createTopic, deleteTopic, type Topic, updateTopic } from '../api.ts'
import { nextTopicColor } from '../color.ts'

interface RowProps {
  topic?: Topic
  color: string
  onChanged: () => Promise<void>
}

/** Changes a topic, or adds one if there is none yet. */
function TopicRow({ topic, color: initialColor, onChanged }: RowProps) {
  const [name, setName] = useState(topic?.name ?? '')
  const [color, setColor] = useState(initialColor)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const label = topic?.name ?? 'Neues Thema'
  const changed = name !== topic?.name || color !== topic.color

  async function run(action: () => Promise<unknown>) {
    setError('')
    setPending(true)
    try {
      await action()
      await onChanged()
    } catch (reason) {
      setError((reason as Error).message)
    }
    setPending(false)
  }

  function handleSubmit(submission: FormEvent) {
    submission.preventDefault()
    const details = { name: name.trim(), color }
    void run(() => (topic ? updateTopic(topic.id, details) : createTopic(details)))
  }

  return (
    <li>
      <form className="topic" onSubmit={handleSubmit}>
        <input
          type="color"
          aria-label={`${label}: Farbe`}
          value={color}
          onChange={(change) => setColor(change.target.value)}
        />
        <input
          aria-label={`${label}: Name`}
          placeholder="Neues Thema"
          required
          maxLength={60}
          value={name}
          onChange={(change) => setName(change.target.value)}
        />
        <button className="button" disabled={pending || !changed}>
          {topic ? 'Speichern' : 'Anlegen'}
        </button>
        {topic && (
          <button
            type="button"
            className="button quiet"
            aria-label={`${topic.name} löschen`}
            disabled={pending}
            onClick={() => {
              if (window.confirm(`„${topic.name}“ löschen? Die Termine bleiben und werden grau.`)) {
                void run(() => deleteTopic(topic.id))
              }
            }}
          >
            Löschen
          </button>
        )}
      </form>
      {error && <p role="alert">{error}</p>}
    </li>
  )
}

interface Props {
  topics: Topic[]
  onClose: () => void
  onChanged: () => Promise<void>
}

export function TopicsDialog({ topics, onClose, onChanged }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  return (
    <dialog ref={dialog} className="day-dialog" aria-label="Themen" onClose={onClose}>
      <h2>Themen</h2>
      <p>Eigene Termine bekommen die Farbe ihres Themas.</p>
      <ul className="topics">
        {topics.map((topic) => (
          <TopicRow key={topic.id} topic={topic} color={topic.color} onChanged={onChanged} />
        ))}
        {/* Starts empty again after a topic was added. */}
        <TopicRow
          key={`new-${topics.length}`}
          color={nextTopicColor(topics)}
          onChanged={onChanged}
        />
      </ul>
      <div className="actions">
        <button className="button quiet" onClick={() => dialog.current?.close()}>
          Schließen
        </button>
      </div>
    </dialog>
  )
}
