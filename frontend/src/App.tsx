import { useCallback, useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { type CurrentUser, fetchCurrentUser, logout } from './api.ts'
import { Layout } from './Layout.tsx'
import { CompanyPage } from './pages/CompanyPage.tsx'
import { KnowledgePage } from './pages/KnowledgePage.tsx'
import { LoginPage } from './pages/LoginPage.tsx'
import { NovaPage } from './pages/NovaPage.tsx'
import { SettingsPage } from './pages/SettingsPage.tsx'
import { TeamPage } from './pages/TeamPage.tsx'

export function App() {
  // undefined: still loading, null: not logged in
  const [user, setUser] = useState<CurrentUser | null>()
  const [error, setError] = useState('')

  const showError = useCallback((reason: Error) => setError(reason.message), [])
  const loadUser = useCallback(() => {
    fetchCurrentUser().then(setUser, showError)
  }, [showError])

  useEffect(loadUser, [loadUser])

  function handleLogout() {
    setError('')
    logout().then(() => setUser(null), showError)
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
      <Route element={<Layout user={user} onLogout={handleLogout} />}>
        <Route index element={<TeamPage companyName={user.company_name} />} />
        <Route path="nova" element={<NovaPage />} />
        <Route path="unternehmen" element={<CompanyPage onSaved={loadUser} />} />
        <Route path="wissen" element={<KnowledgePage />} />
        <Route path="einstellungen" element={<SettingsPage user={user} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
