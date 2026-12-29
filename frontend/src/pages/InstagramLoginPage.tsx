import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { finishInstagramLogin } from '../api.ts'
import { ConnectInstagram } from '../components/ConnectInstagram.tsx'

/** Meta returns to this page after the login. */
export function InstagramLoginPage() {
  const [params] = useSearchParams()
  const code = params.get('code')
  const state = params.get('state') ?? ''
  const [error, setError] = useState(
    params.has('error') ? 'Die Anmeldung bei Instagram wurde abgebrochen.' : '',
  )
  const [connected, setConnected] = useState(false)
  // A code works only once, but React runs effects twice during development.
  const started = useRef(false)

  useEffect(() => {
    if (!code || started.current) return
    started.current = true
    // Takes the code out of the address and the history.
    window.history.replaceState(window.history.state, '', window.location.pathname)
    finishInstagramLogin(code, state).then(
      () => setConnected(true),
      (reason: Error) => setError(reason.message),
    )
  }, [code, state])

  if (!code && !error) return <Navigate to="/einstellungen/plattformen" replace />
  return (
    <section className="connections">
      <h1>Instagram</h1>
      {error ? (
        <>
          <p role="alert">{error}</p>
          <ConnectInstagram />
        </>
      ) : (
        <p role="status">{connected ? 'Dein Konto ist verbunden.' : 'Wird verbunden …'}</p>
      )}
      {(connected || error) && <Link to="/einstellungen/plattformen">Zu den Plattformen</Link>}
    </section>
  )
}
