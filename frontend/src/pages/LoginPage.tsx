import { type FormEvent, useState } from 'react'
import { type CurrentUser, login } from '../api.ts'

interface Props {
  onLogin: (user: CurrentUser) => void
}

export function LoginPage({ onLogin }: Props) {
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setError('')
    setPending(true)
    try {
      onLogin(await login(String(form.get('email')), String(form.get('password'))))
    } catch (reason) {
      setError((reason as Error).message)
      setPending(false)
    }
  }

  return (
    <main className="login">
      <div className="login-brand">
        <p className="brand">LAPS</p>
        <p className="claim">Dein Team aus KI&#8209;Mitarbeitern.</p>
      </div>
      <form onSubmit={handleSubmit}>
        <h1>Anmelden</h1>
        <label htmlFor="email">E-Mail-Adresse</label>
        <input id="email" name="email" type="email" autoComplete="username" required autoFocus />
        <label htmlFor="password">Passwort</label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
        {error && <p role="alert">{error}</p>}
        <button className="button" disabled={pending}>
          {pending ? 'Wird angemeldet …' : 'Anmelden'}
        </button>
      </form>
    </main>
  )
}
