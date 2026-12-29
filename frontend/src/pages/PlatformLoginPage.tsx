import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { finishPlatformLogin } from '../api.ts'

export function PlatformLoginPage() {
  const { platform = '' } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const key = 'platform-login:' + platform
  const code = params.get('code')
  const state = params.get('state')
  const [error, setError] = useState(() =>
    code && state && state === sessionStorage.getItem(key)
      ? ''
      : 'Anmeldung abgebrochen oder ungültig. Bitte starte sie erneut.',
  )
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    window.history.replaceState(window.history.state, '', window.location.pathname)
    if (error || !code || !state) return
    sessionStorage.removeItem(key)
    finishPlatformLogin(platform, code, state).then(
      () => navigate('/einstellungen/plattformen', { replace: true }),
      (reason: Error) => setError(reason.message),
    )
  }, [navigate, code, state, platform, key, error])

  return (
    <section className="connections">
      <h1>Plattform verbinden</h1>
      {error ? <p role="alert">{error}</p> : <p role="status">Konto wird verbunden …</p>}
      <Link to="/einstellungen/plattformen">Zu den Plattformen</Link>
    </section>
  )
}
