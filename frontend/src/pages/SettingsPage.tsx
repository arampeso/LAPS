import { NavLink, useMatch } from 'react-router'
import type { CurrentUser } from '../api.ts'
import { CompanyForm } from '../components/CompanyForm.tsx'
import { Connections } from '../components/Connections.tsx'
import { PlatformAccounts } from '../components/PlatformAccounts.tsx'
import { ThemeChoice } from '../components/ThemeChoice.tsx'

interface Props {
  user: CurrentUser
  onCompanySaved: () => void
}

export function SettingsPage({ user, onCompanySaved }: Props) {
  const platforms = useMatch('/einstellungen/plattformen')
  return (
    <>
      <h1>Einstellungen</h1>
      <nav className="tabs" aria-label="Einstellungsbereiche">
        <NavLink to="/einstellungen" end>Allgemein</NavLink>
        <NavLink to="/einstellungen/plattformen">Plattformen</NavLink>
      </nav>
      <div className="settings-general" hidden={!!platforms}>
        <dl className="details">
          <dt>Name</dt>
          <dd>{user.name}</dd>
          <dt>E-Mail-Adresse</dt>
          <dd>{user.email}</dd>
        </dl>
        <ThemeChoice />
        <CompanyForm onSaved={onCompanySaved} />
        <p>
          Fragen, Verlauf und passende Textstellen aus euren Dateien gehen zum Beantworten an den
          KI-Anbieter Mistral.
        </p>
      </div>
      {platforms && (
        <>
          <Connections />
          <PlatformAccounts />
        </>
      )}
    </>
  )
}
