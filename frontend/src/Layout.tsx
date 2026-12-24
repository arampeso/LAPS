import { NavLink, Outlet } from 'react-router'
import type { Agent, CurrentUser } from './api.ts'

const PAGES = [
  { path: '/unternehmen', label: 'Unternehmen' },
  { path: '/wissen', label: 'Wissen' },
  { path: '/einstellungen', label: 'Einstellungen' },
]

interface Props {
  agents: Agent[]
  user: CurrentUser
  onLogout: () => void
}

export function Layout({ agents, user, onLogout }: Props) {
  return (
    <div className="layout">
      <header className="sidebar">
        <p className="brand">LAPS</p>
        <nav aria-label="Hauptnavigation">
          <NavLink to="/" end>
            Team
          </NavLink>
          {agents.length > 0 && (
            <div className="agent-links">
              {agents.map((agent) => (
                <NavLink key={agent.id} to={`/team/${agent.id}`}>
                  {agent.name}
                </NavLink>
              ))}
            </div>
          )}
          {PAGES.map((page) => (
            <NavLink key={page.path} to={page.path} end>
              {page.label}
            </NavLink>
          ))}
        </nav>
        <div className="account">
          <p>
            <strong>{user.name}</strong>
            <span>{user.company_name}</span>
          </p>
          <button className="button quiet" onClick={onLogout}>
            Abmelden
          </button>
        </div>
      </header>
      <main className="content">
        <Outlet />
      </main>
    </div>
  )
}
