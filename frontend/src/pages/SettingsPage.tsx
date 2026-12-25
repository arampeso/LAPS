import type { CurrentUser } from '../api.ts'
import { ApiKeys } from '../components/ApiKeys.tsx'
import { CompanyForm } from '../components/CompanyForm.tsx'

interface Props {
  user: CurrentUser
  onCompanySaved: () => void
}

export function SettingsPage({ user, onCompanySaved }: Props) {
  return (
    <>
      <h1>Einstellungen</h1>
      <dl className="details">
        <dt>Name</dt>
        <dd>{user.name}</dd>
        <dt>E-Mail-Adresse</dt>
        <dd>{user.email}</dd>
      </dl>
      <CompanyForm onSaved={onCompanySaved} />
      <ApiKeys />
    </>
  )
}
