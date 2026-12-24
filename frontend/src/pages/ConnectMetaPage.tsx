import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { finishMetaLogin } from '../api.ts'

/** Meta sends the user back to this page after the login. */
export function ConnectMetaPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const started = useRef(false)

  useEffect(() => {
    // A code only works once, and React runs effects twice during development.
    if (started.current) return
    started.current = true
    finishMetaLogin(params.get('code'), params.get('state')).then(
      (agentId) => navigate(`/team/${agentId}/connections`, { replace: true }),
      (reason: Error) => setError(reason.message),
    )
  }, [params, navigate])

  return (
    <>
      <h1>Konten verbinden</h1>
      {error ? (
        <div>
          <p role="alert">{error}</p>
          <p>
            <Link to="/">Zurück zum Team</Link>
          </p>
        </div>
      ) : (
        <p role="status">Die Konten werden verbunden …</p>
      )}
    </>
  )
}
