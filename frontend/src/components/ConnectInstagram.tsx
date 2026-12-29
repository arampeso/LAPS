import { useState } from 'react'
import { startInstagramLogin } from '../api.ts'

/** Leads to the login page of Meta, which returns to InstagramLoginPage. */
export function ConnectInstagram() {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function handleClick() {
    setError('')
    setPending(true)
    try {
      window.location.assign(await startInstagramLogin())
    } catch (reason) {
      setError((reason as Error).message)
      setPending(false)
    }
  }

  return (
    <>
      <button className="button platform-connect" disabled={pending} onClick={handleClick}>
        Mit Instagram verbinden
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  )
}
