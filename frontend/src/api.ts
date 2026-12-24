import { createClient } from '@supabase/supabase-js'

export interface CurrentUser {
  name: string
  email: string
  company_name: string
}

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
)

const UNREACHABLE = 'Der Server ist gerade nicht erreichbar. Bitte versuche es gleich noch einmal.'

/** Returns null when nobody is logged in. */
export async function fetchCurrentUser(): Promise<CurrentUser | null> {
  const { data } = await supabase.auth.getSession()
  if (!data.session) return null

  let response: Response
  try {
    response = await fetch('/api/me', {
      headers: { Authorization: `Bearer ${data.session.access_token}` },
    })
  } catch {
    throw new Error(UNREACHABLE)
  }
  if (response.status === 401) return null
  if (response.status === 403) {
    throw new Error('Dein Zugang ist noch keiner Firma zugeordnet.')
  }
  if (!response.ok) throw new Error(UNREACHABLE)
  return { ...(await response.json()), email: data.session.user.email }
}

export async function login(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (!error) return
  if (error.code === 'invalid_credentials') {
    throw new Error('E-Mail-Adresse oder Passwort ist falsch.')
  }
  if (error.status === 429) {
    throw new Error('Zu viele Versuche. Bitte warte ein paar Minuten.')
  }
  throw new Error(UNREACHABLE)
}

export async function logout(): Promise<void> {
  const { error } = await supabase.auth.signOut({ scope: 'local' })
  if (error) throw new Error(UNREACHABLE)
}
