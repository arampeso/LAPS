import { type FormEvent, type KeyboardEvent, useState } from 'react'
import { type Agent, type ChatMessage, streamChat } from '../api.ts'

export function Chat({ agent }: { agent: Agent }) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [question, setQuestion] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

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

  return (
    <>
      {messages.length === 0 && (
        <div className="welcome">
          <h2>Womit kann {agent.name} dir helfen?</h2>
          <p>Stell eine Frage zu euren Dateien oder gib {agent.name} eine Aufgabe.</p>
        </div>
      )}
      <div className="messages" role="log" aria-busy={pending}>
        {messages.map((message, index) => (
          <p key={index} className={message.role}>
            {message.content || `${agent.name} schreibt …`}
          </p>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      <form className="chat-form" onSubmit={handleSubmit}>
        <label htmlFor="question">Deine Nachricht</label>
        <textarea
          id="question"
          rows={3}
          maxLength={8000}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button className="button" disabled={pending}>
          Senden
        </button>
        <p>KI-Antworten können falsch sein. Der Verlauf wird nicht gespeichert.</p>
      </form>
    </>
  )
}
