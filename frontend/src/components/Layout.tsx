import { Link, NavLink, Outlet } from 'react-router'
import type { Agent, CurrentUser } from '../api.ts'
import { setTheme, useIsDark } from '../theme.ts'
import { Avatar } from './Avatar.tsx'
import { Icon } from './Icon.tsx'

interface Props {
  agents: Agent[]
  user: CurrentUser
  onLogout: () => void
}

export function Layout({ agents, user, onLogout }: Props) {
  const dark = useIsDark()
  const themeLabel = dark ? 'Helle Darstellung' : 'Dunkle Darstellung'
  return (
    <div className="layout">
      <header className="topbar">
        <Link className="brand" to="/">
          {user.company_name}
        </Link>
        <strong className="user">{user.name}</strong>
        <button
          className="icon-link"
          onClick={() => setTheme(dark ? 'light' : 'dark')}
          aria-label={themeLabel}
          title={themeLabel}
        >
          <Icon name={dark ? 'sun' : 'moon'} />
        </button>
        <NavLink
          className="icon-link"
          to="/einstellungen"
          aria-label="Einstellungen"
          title="Einstellungen"
        >
          <Icon name="settings" />
        </NavLink>
      </header>
      <div className="sidebar">
        <nav aria-label="Hauptnavigation">
          <NavLink to="/" end>
            <Icon name="company" />
            Unternehmen
          </NavLink>
          {agents.length > 0 && (
            <div className="agent-links">
              {agents.map((agent) => (
                <NavLink key={agent.id} to={`/team/${agent.id}`}>
                  <Avatar agent={agent} />
                  {agent.name}
                </NavLink>
              ))}
            </div>
          )}
          <NavLink to="/wissen">
            <Icon name="knowledge" />
            Wissen
          </NavLink>
          <NavLink to="/araz">
            <Icon name="view" />
            Araz-Ansicht
          </NavLink>
        </nav>
        <button className="logout" onClick={onLogout}>
          <Icon name="logout" />
          Abmelden
        </button>
      </div>
      <main className="content">
        <Outlet />
      </main>
    </div>
  )
}
