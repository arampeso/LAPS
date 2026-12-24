import { type FormEvent, useState } from 'react'
import { type Agent, connectInstagram } from '../api.ts'

interface Props {
  agent: Agent
  onConnected: () => Promise<void>
}

export function ConnectInstagram({ agent, onConnected }: Props) {
  const [token, setToken] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    setPending(true)
    try {
      await connectInstagram(agent.id, token)
      setToken('')
      await onConnected()
      setNotice('Verbunden.')
    } catch (reason) {
      setError((reason as Error).message)
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="agent-form">
      <h2>Instagram verbinden</h2>
      <p>Dafür brauchst du einmalig eine App bei Meta. Sie erzeugt den Zugangsschlüssel.</p>
      <ol className="steps">
        <li>
          Melde dich bei Facebook an und registriere dich{' '}
          <a
            href="https://developers.facebook.com/async/registration"
            target="_blank"
            rel="noreferrer"
          >
            als Entwickler bei Meta
          </a>
          .
        </li>
        <li>
          <a
            href="https://developers.facebook.com/apps/creation/"
            target="_blank"
            rel="noreferrer"
          >
            Lege eine App an
          </a>{' '}
          und wähle den Anwendungsfall „Messaging und Content auf Instagram verwalten“.
        </li>
        <li>
          Passe den Anwendungsfall an, öffne „API setup with Unified login“ und verknüpfe ein
          Business-Portfolio. Erstelle dort eine neue Konfiguration.
        </li>
        <li>
          Füge bei „Zugriffstoken generieren“ dein Instagram-Konto als „Instagram-Tester“ hinzu und
          nimm die Einladung in den Einstellungen von Instagram an.
        </li>
        <li>Generiere das Token, also den Zugangsschlüssel, und füge es hier ein. Meta zeigt es nur einmal an.</li>
      </ol>
      <form className="key-form" onSubmit={handleSubmit}>
        <label htmlFor="instagram-token">Zugangsschlüssel</label>
        <input
          id="instagram-token"
          type="password"
          autoComplete="new-password"
          maxLength={1000}
          required
          value={token}
          disabled={pending}
          onChange={(event) => setToken(event.target.value.trim())}
        />
        <div className="actions">
          <button className="button" disabled={pending || !token}>
            Verbinden
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        <p role="status">{notice}</p>
      </form>
    </section>
  )
}
