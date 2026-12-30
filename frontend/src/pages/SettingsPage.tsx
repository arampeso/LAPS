/** @file SettingsPage.tsx
 * @brief Einstellungen der Firma und ihrer Anbindungen.
 */
import { NavLink, useMatch } from 'react-router'
import { KiAnbindungen } from '../components/KiAnbindungen.tsx'
import type { CurrentUser } from '../api.ts'
import { CompanyForm } from '../components/CompanyForm.tsx'
import { PlatformAccounts } from '../components/PlatformAccounts.tsx'
import { ThemeChoice } from '../components/ThemeChoice.tsx'

interface Props {
  user: CurrentUser
  onCompanySaved: () => void
}

/**
 * @brief Zeigt den gewählten Einstellungsbereich.
 * @param props Profil und Rückmeldung nach Firmenänderungen
 * @return Einstellungen mit Navigation
 */
export function SettingsPage({ user, onCompanySaved }: Props) {
  const ki = useMatch('/einstellungen/ki')
  const platforms = useMatch('/einstellungen/plattformen')
  return (
    <>
      <h1>Einstellungen</h1>
      <nav className="tabs" aria-label="Einstellungsbereiche">
        <NavLink to="/einstellungen" end>Allgemein</NavLink>
        <NavLink to="/einstellungen/plattformen">Plattformen</NavLink>
        <NavLink to="/einstellungen/ki">KI-Anbindungen</NavLink>
      </nav>
      {ki && <KiAnbindungen />}
      <div className="settings-general" hidden={!!platforms || !!ki}>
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
          unter „KI-Anbindungen“ gewählten Chat-Anbieter.
        </p>
      </div>
      {platforms && <PlatformAccounts />}
    </>
  )
}
