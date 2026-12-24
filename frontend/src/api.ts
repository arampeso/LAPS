export interface CurrentUser {
  name: string
  email: string
  company_name: string
}

const UNREACHABLE = 'Der Server ist gerade nicht erreichbar. Bitte versuche es gleich noch einmal.'

async function request(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(`/api${path}`, init)
  } catch {
    throw new Error(UNREACHABLE)
  }
}

/** Returns null when nobody is logged in. */
export async function fetchCurrentUser(): Promise<CurrentUser | null> {
  const response = await request('/auth/me')
  if (response.status === 401) return null
  if (!response.ok) throw new Error(UNREACHABLE)
  return response.json()
}

export async function login(email: string, password: string): Promise<CurrentUser> {
  const response = await request('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (response.status === 401) throw new Error('E-Mail-Adresse oder Passwort ist falsch.')
  if (!response.ok) throw new Error(UNREACHABLE)
  return response.json()
}

export async function logout(): Promise<void> {
  const response = await request('/auth/logout', { method: 'POST' })
  if (!response.ok) throw new Error(UNREACHABLE)
}
