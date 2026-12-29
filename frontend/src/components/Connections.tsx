import { useCallback, useEffect, useState } from 'react'
import { type Connection, deleteConnection, fetchConnections } from '../api.ts'
import { ConnectInstagram } from './ConnectInstagram.tsx'
import { PlatformLogo } from './PlatformLogo.tsx'

/** The Instagram accounts of the company. */
export function Connections() {
  const [connections, setConnections] = useState<Connection[]>()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  const load = useCallback(
    () => fetchConnections().then(setConnections, (reason: Error) => setError(reason.message)),
    [],
  )

  useEffect(() => {
    void load()
  }, [load])

  async function run(action: () => Promise<unknown>) {
    setError('')
    setPending(true)
    try {
      await action()
      await load()
    } catch (reason) {
      setError((reason as Error).message)
    } finally {
      setPending(false)
    }
  }

  function handleDelete(connection: Connection) {
    const question = `Instagram-Konto „${connection.account_name}“ trennen? Das gilt für alle KI-Mitarbeiter. Entwürfe und geplante Beiträge werden gelöscht, veröffentlichte bleiben online.`
    if (window.confirm(question)) void run(() => deleteConnection(connection.id))
  }

  if (!connections) {
    return error ? (
      <div>
        <p role="alert">{error}</p>
        <button
          className="button quiet"
          onClick={() => {
            setError('')
            void load()
          }}
        >
          Erneut versuchen
        </button>
      </div>
    ) : null
  }

  return (
    <section className="connections">
      <h2 className="platform-name"><PlatformLogo platform="instagram" />Instagram</h2>
      <p>
        Verbinde ein Konto einmal für die ganze Firma. Welche KI-Mitarbeiter dafür Beiträge
        schreiben, stellst du bei jedem unter „Anpassen“ ein. Es muss ein professionelles Konto
        sein (Business oder Creator). Du meldest dich direkt bei Meta mit deinen Zugangsdaten von
        Instagram an, LAPS sieht dein Passwort nicht. Meta fragt dabei auch nach deinem
        Business-Portfolio.
      </p>
      {connections.length > 0 && (
        <ul className="files" aria-label="Konten">
          {connections.map((connection) => (
            <li key={connection.id}>
              <div>
                <strong>{connection.account_name}</strong>
                <span>Instagram</span>
              </div>
              <button
                className="button quiet"
                disabled={pending}
                aria-label={`${connection.account_name} trennen`}
                onClick={() => handleDelete(connection)}
              >
                Trennen
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert">{error}</p>}
      <ConnectInstagram />
    </section>
  )
}
