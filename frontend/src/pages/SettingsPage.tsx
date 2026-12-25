import { Link } from 'react-router'
import type { CurrentUser } from '../api.ts'

export function SettingsPage({ user }: { user: CurrentUser }) {
  return (
    <>
      <h1>Einstellungen</h1>
      <dl className="details">
        <dt>Firma</dt>
        <dd>
          {user.company_name} <Link to="/unternehmen">Ändern</Link>
        </dd>
        <dt>Name</dt>
        <dd>{user.name}</dd>
        <dt>E-Mail-Adresse</dt>
        <dd>{user.email}</dd>
      </dl>
      <p>
        Fragen, Verlauf und passende Textstellen aus euren Dateien gehen zum Beantworten an den
        KI-Anbieter Mistral.
      </p>
    </>
  )
}
