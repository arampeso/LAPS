import type { CurrentUser } from '../api.ts'
import { CompanyForm } from '../components/CompanyForm.tsx'
import { Connections } from '../components/Connections.tsx'
import { ThemeChoice } from '../components/ThemeChoice.tsx'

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
      <ThemeChoice />
      <CompanyForm onSaved={onCompanySaved} />
      <Connections />
      <p>
        Fragen, Verlauf und passende Textstellen aus euren Dateien gehen zum Beantworten an den
        KI-Anbieter Mistral.
      </p>
    </>
  )
}
