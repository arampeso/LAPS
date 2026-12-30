/** @file ConnectInstagram.tsx
 * @brief Anmeldeschaltfläche für Instagram.
 */
import { useState } from 'react'
import { startInstagramLogin } from '../api.ts'

/** @brief Startet die Anmeldung bei Meta.
 * @param props Angabe, ob schon ein Konto verbunden ist
 * @return Schaltfläche und mögliche Fehlermeldung
 */
export function ConnectInstagram({ weiteres = false }: { weiteres?: boolean }) {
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
      <button className="button platform-connect" disabled={pending} onClick={handleClick}
        aria-label={weiteres ? 'Weiteres Konto verbinden · Instagram' : 'Mit Instagram verbinden'}>
        {weiteres ? 'Weiteres Konto verbinden' : 'Verbinden'}
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  )
}
