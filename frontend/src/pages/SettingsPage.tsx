import type { CurrentUser } from '../api.ts'
import { AgentForm } from './AgentForm.tsx'

export function SettingsPage({ user }: { user: CurrentUser }) {
  return (
    <>
      <h1>Einstellungen</h1>
      <dl className="details">
        <dt>Firma</dt>
        <dd>{user.company_name}</dd>
        <dt>Name</dt>
        <dd>{user.name}</dd>
        <dt>E-Mail-Adresse</dt>
        <dd>{user.email}</dd>
      </dl>
      <AgentForm />
    </>
  )
}
