import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { type Agent, type ChatMessage, streamChat } from '../api.ts'
import { Avatar } from './Avatar.tsx'
import { Icon } from './Icon.tsx'

const SUGGESTIONS = [
  { label: 'Ideen sammeln', text: 'Sammle fünf Ideen für ' },
  { label: 'Text verbessern', text: 'Verbessere diesen Text: ' },
  {
    label: 'Dateien zusammenfassen',
    text: 'Fass die wichtigsten Punkte aus unseren Dateien zusammen.',
  },
]
const POST_SUGGESTION = {
  label: 'Instagram-Beitrag schreiben',
  text: 'Schreib einen Instagram-Beitrag über ',
}

export function Chat({ agent }: { agent: Agent }) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [question, setQuestion] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const log = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const suggestions = agent.writes_posts ? [POST_SUGGESTION, ...SUGGESTIONS] : SUGGESTIONS

  // Follows the answer, unless the user scrolled up or another tab is open.
  useEffect(() => {
    if (!log.current?.offsetParent) return
    const page = document.documentElement
    const justSent = messages.at(-1)?.content === ''
    const distance = page.scrollHeight - page.clientHeight - page.scrollTop
    if (justSent || distance < 120) page.scrollTop = page.scrollHeight
  }, [messages])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const content = question.trim()
    if (!content || pending) return
    const history: ChatMessage[] = [...messages, { role: 'user', content }]
    setMessages([...history, { role: 'assistant', content: '' }])
    setQuestion('')
    setError('')
    setPending(true)
    try {
      await streamChat(agent.id, history, (answer) =>
        setMessages([...history, { role: 'assistant', content: answer }]),
      )
    } catch (reason) {
      setMessages(messages)
      setQuestion(content)
      setError((reason as Error).message)
    } finally {
      setPending(false)
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
    event.preventDefault()
    event.currentTarget.form?.requestSubmit()
  }

  /** Only fills the field, so the user can complete the sentence before sending it. */
  function suggest(text: string) {
    setQuestion(text)
    input.current?.focus()
  }

  return (
    <>
      {messages.length === 0 && (
        <div className="welcome">
          <Avatar agent={agent} />
          <h2>Womit kann ich dir helfen?</h2>
          <p>Stell mir eine Frage zu euren Dateien oder gib mir eine Aufgabe.</p>
          <div className="suggestions">
            {suggestions.map(({ label, text }) => (
              <button key={label} type="button" onClick={() => suggest(text)}>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="messages" role="log" aria-busy={pending} ref={log}>
        {messages.map((message, index) => (
          <div key={index} className={message.role}>
            {message.role === 'assistant' && <Avatar agent={agent} />}
            {message.content ? (
              <p>{message.content}</p>
            ) : (
              <p className="typing" role="img" aria-label={`${agent.name} schreibt …`}>
                <i />
                <i />
                <i />
              </p>
            )}
          </div>
        ))}
      </div>
      <form className="chat-form" onSubmit={handleSubmit}>
        {error && <p role="alert">{error}</p>}
        <div className="composer">
          <textarea
            ref={input}
            aria-label="Deine Nachricht"
            placeholder={`Schreib ${agent.name} …`}
            rows={1}
            maxLength={8000}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={handleKeyDown}
          />
          <button aria-label="Senden" title="Senden" disabled={pending || !question.trim()}>
            <Icon name="send" />
          </button>
        </div>
        <p>KI-Antworten können falsch sein. Der Verlauf wird nicht gespeichert.</p>
      </form>
    </>
  )
}
