import { createClient } from '@supabase/supabase-js'

export interface CurrentUser {
  name: string
  email: string
  company_name: string
}

export interface Company {
  name: string
  industry: string
  description: string
  address: string
  website: string
  email: string
  phone: string
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
)

const UNREACHABLE = 'Der Server ist gerade nicht erreichbar. Bitte versuche es gleich noch einmal.'

const LOGGED_OUT = 'Deine Anmeldung ist abgelaufen. Bitte melde dich neu an.'
const NO_ANSWER = 'Das KI-Modell antwortet gerade nicht. Bitte versuche es noch einmal.'

class ChatError extends Error {}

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

async function requestCompany(init?: RequestInit): Promise<Company> {
  const { data } = await supabase.auth.getSession()
  let response: Response
  try {
    response = await fetch('/api/company', {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${data.session?.access_token}`,
      },
    })
  } catch {
    throw new Error(UNREACHABLE)
  }
  if (response.status === 401) {
    throw new Error(LOGGED_OUT)
  }
  if (response.status === 409) throw new Error('Eine Firma mit diesem Namen gibt es schon.')
  if (response.status === 422) throw new Error('Bitte prüfe deine Eingaben.')
  if (!response.ok) throw new Error(UNREACHABLE)
  return response.json()
}

export function fetchCompany(): Promise<Company> {
  return requestCompany()
}

export function saveCompany(company: Company): Promise<Company> {
  return requestCompany({ method: 'PUT', body: JSON.stringify(company) })
}

/** Calls onAnswer with the whole answer so far whenever a new piece arrives. */
export async function streamChat(
  messages: ChatMessage[],
  onAnswer: (answer: string) => void,
): Promise<void> {
  const { data } = await supabase.auth.getSession()
  if (!data.session) throw new Error(LOGGED_OUT)

  let answer = ''
  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${data.session.access_token}`,
      },
      // The server accepts 11 messages. An odd number keeps a question at the start.
      body: JSON.stringify({ messages: messages.slice(-11) }),
    })
    if (response.status === 401) throw new ChatError(LOGGED_OUT)
    if (response.status === 503) throw new ChatError('Der Chat ist noch nicht eingerichtet.')
    if (!response.ok || !response.body) throw new ChatError(NO_ANSWER)

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      answer += decoder.decode(chunk.value, { stream: true })
      onAnswer(answer)
    }
  } catch (reason) {
    throw reason instanceof ChatError ? reason : new Error(NO_ANSWER)
  }
  if (!answer) throw new Error(NO_ANSWER)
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
