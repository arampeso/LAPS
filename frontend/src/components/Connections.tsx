/** @file Connections.tsx
 * @brief Instagram-Konten der Firma verwalten.
 */
import { useCallback, useEffect, useState } from 'react'
import { type Connection, deleteConnection, fetchConnections } from '../api.ts'
import { ConnectInstagram } from './ConnectInstagram.tsx'
import { PlattformKonto } from './PlattformKonto.tsx'
import { PlattformHilfe } from './PlattformHilfe.tsx'
import { PlatformLogo } from './PlatformLogo.tsx'

/**
 * @brief Lädt die Instagram-Konten und bietet Hilfe zur Einrichtung an.
 * @return Kontoverwaltung, Fehlermeldung oder während des Ladens keine Ausgabe.
 */
export function Connections() {
  const [hilfeOffen, setzeHilfeOffen] = useState(false)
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
    <article>
      <header>
        <div className="platform-name">
          <PlatformLogo platform="instagram" />
          <div className="plattform-titel">
            <h3>Instagram</h3>
            <PlattformHilfe name="Instagram" ziel="instagram-hilfe" offen={hilfeOffen}
              umschalten={() => setzeHilfeOffen(!hilfeOffen)} />
          </div>
        </div>
        <ConnectInstagram weiteres={connections.length > 0} />
      </header>
      <p id="instagram-hilfe" hidden={!hilfeOffen}>
        Verbinde ein Konto einmal für die ganze Firma. Welche KI-Mitarbeiter dafür Beiträge
        schreiben, stellst du bei jedem unter „Anpassen“ ein. Es muss ein professionelles Konto
        sein (Business oder Creator). Du meldest dich direkt bei Meta mit deinen Zugangsdaten von
        Instagram an, LAPS sieht dein Passwort nicht. Meta fragt dabei auch nach deinem
        Business-Portfolio.
      </p>
      {connections.map((connection) => (
        <PlattformKonto key={connection.id} plattform="instagram" kennung={connection.id}
          name={connection.account_name} gesperrt={pending} trennen={() => handleDelete(connection)} />
      ))}
      {error && <p role="alert">{error}</p>}
    </article>
  )
}
