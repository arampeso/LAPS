import { useCallback, useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { type CurrentUser, fetchCurrentUser } from './api.ts'
import { Layout } from './Layout.tsx'
import { KnowledgePage } from './pages/KnowledgePage.tsx'
import { LoginPage } from './pages/LoginPage.tsx'
import { SettingsPage } from './pages/SettingsPage.tsx'
import { TeamPage } from './pages/TeamPage.tsx'

export function App() {
  // undefined: still loading, null: not logged in
  const [user, setUser] = useState<CurrentUser | null>()
  const [error, setError] = useState('')

  const loadUser = useCallback(() => {
    fetchCurrentUser().then(setUser, (reason: Error) => setError(reason.message))
  }, [])

  useEffect(loadUser, [loadUser])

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
      </main>
    )
  }
  if (user === undefined) return <main className="notice" aria-busy="true" />
  if (user === null) return <LoginPage onLogin={setUser} />

  return (
    <Routes>
      <Route element={<Layout user={user} onLogout={() => setUser(null)} />}>
        <Route index element={<TeamPage companyName={user.company_name} />} />
        <Route path="wissen" element={<KnowledgePage />} />
        <Route path="einstellungen" element={<SettingsPage user={user} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
