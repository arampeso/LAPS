import { NavLink, Outlet } from 'react-router'
import type { CurrentUser } from './api.ts'

const PAGES = [
  { path: '/', label: 'Team' },
  { path: '/chat', label: 'Chat' },
  { path: '/unternehmen', label: 'Unternehmen' },
  { path: '/wissen', label: 'Wissen' },
  { path: '/einstellungen', label: 'Einstellungen' },
]

interface Props {
  user: CurrentUser
  onLogout: () => void
}

export function Layout({ user, onLogout }: Props) {
  return (
    <div className="layout">
      <header className="sidebar">
        <p className="brand">LAPS</p>
        <nav aria-label="Hauptnavigation">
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
