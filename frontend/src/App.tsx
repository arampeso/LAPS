/** @file App.tsx
 * @brief Verknüpft die Anmeldung mit den Seiten von LAPS.
 */
import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { type Agent, type CurrentUser, fetchAgents, fetchCurrentUser, logout } from './api.ts'
import { Layout } from './components/Layout.tsx'
import { AgentPage } from './pages/AgentPage.tsx'
import { InstagramLoginPage } from './pages/InstagramLoginPage.tsx'
import { KnowledgePage } from './pages/KnowledgePage.tsx'
import { LoginPage } from './pages/LoginPage.tsx'
import { NewAgentPage } from './pages/NewAgentPage.tsx'
import { PlatformLoginPage } from './pages/PlatformLoginPage.tsx'
import { SettingsPage } from './pages/SettingsPage.tsx'
import { TeamPage } from './pages/TeamPage.tsx'

// Load Recharts only when this page is opened.
const ArazPage = lazy(async () => {
  const { ArazPage } = await import('./pages/ArazPage.tsx')
  return { default: ArazPage }
})

/** @brief Lädt die Sitzung und Seiten. @return LAPS-Oberfläche */
export function App() {
  // undefined: still loading, null: not logged in
  const [user, setUser] = useState<CurrentUser | null>()
  const [agents, setAgents] = useState<Agent[]>([])
  const [error, setError] = useState('')

  const showError = useCallback((reason: Error) => setError(reason.message), [])
  const loadUser = useCallback(() => {
    async function load() {
      const current = await fetchCurrentUser()
      if (current) setAgents(await fetchAgents())
      setUser(current)
    }
    load().catch(showError)
  }, [showError])

  useEffect(loadUser, [loadUser])

  function handleLogout() {
    setError('')
    logout().then(() => setUser(null), showError)
  }

  function handleAgentSaved(saved: Agent) {
    setAgents((current) =>
      current.some(({ id }) => id === saved.id)
        ? current.map((agent) => (agent.id === saved.id ? saved : agent))
        : [...current, saved],
    )
  }

  function handleAgentDeleted(deletedId: string) {
    setAgents((current) => current.filter(({ id }) => id !== deletedId))
  }

  if (error) {
    return (
      <main className="notice">
        <p role="alert">{error}</p>
        <button
          className="button"
          onClick={() => {
            setError('')
            loadUser()
          }}
        >
          Erneut versuchen
        </button>
        <button className="button quiet" onClick={handleLogout}>
          Abmelden
        </button>
      </main>
    )
  }
  if (user === undefined) return <main className="notice" aria-busy="true" />
  if (user === null) return <LoginPage onLogin={loadUser} />

  return (
    <Routes>
      <Route element={<Layout agents={agents} user={user} onLogout={handleLogout} />}>
        <Route
          index
          element={
            <TeamPage
              agents={agents}
              companyName={user.company_name}
              onDeleted={handleAgentDeleted}
            />
          }
        />
        <Route path="team/neu" element={<NewAgentPage onSaved={handleAgentSaved} />} />
        <Route
          path="team/:agentId/:tab?"
          element={
            <AgentPage
              agents={agents}
              onSaved={handleAgentSaved}
              onDeleted={handleAgentDeleted}
            />
          }
        />
        <Route path="wissen" element={<KnowledgePage />} />
        <Route
          path="araz/:tab?"
          element={
            <Suspense fallback="Araz-Ansicht laden …">
              <ArazPage />
            </Suspense>
          }
        />
        <Route
          path="einstellungen/plattformen?"
          element={<SettingsPage user={user} onCompanySaved={loadUser} />}
        />
        <Route path="einstellungen/instagram" element={<InstagramLoginPage />} />
        <Route
          path="einstellungen/ki"
          element={<SettingsPage user={user} onCompanySaved={loadUser} />}
        />
        <Route path="einstellungen/plattformen/:platform" element={<PlatformLoginPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
