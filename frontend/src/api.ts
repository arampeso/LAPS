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

export type Provider = 'openai' | 'anthropic' | 'google' | 'mistral'

export const PROVIDERS: Record<Provider, string> = {
  openai: 'OpenAI',
  anthropic: 'Anthropic (Claude)',
  google: 'Google (Gemini)',
  mistral: 'Mistral',
}

export interface AgentDetails {
  name: string
  role: string
  instructions: string
  provider: Provider | null
  model: string | null
}

export interface Agent extends AgentDetails {
  id: string
}

export interface KnowledgeDocument {
  id: string
  name: string
  size: number
  created_at: string
}

export interface Connection {
  id: string
  platform: 'facebook' | 'instagram'
  account_name: string
  auto_publish: boolean
}

export interface Post {
  id: string
  connection_id: string
  text: string
  /** "publishing" also means that Meta gave no clear answer. */
  status: 'draft' | 'publishing' | 'published'
  error: string | null
  link: string | null
  created_at: string
  image_url: string | null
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

/** Returns the server's explanation for an error, if there is one. */
async function readDetail(response: Response): Promise<string | undefined> {
  const body = await response.json().catch(() => null)
  return typeof body?.detail === 'string' ? body.detail : undefined
}

async function request<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const { data } = await supabase.auth.getSession()
  if (!data.session) throw new Error(LOGGED_OUT)
  const isFile = body instanceof FormData
  let response: Response
  try {
    response = await fetch(path, {
      method,
      headers: {
        Authorization: `Bearer ${data.session.access_token}`,
        // For files the browser sets the type itself.
        ...(body && !isFile && { 'Content-Type': 'application/json' }),
      },
      body: isFile ? body : body && JSON.stringify(body),
    })
  } catch {
    throw new Error(UNREACHABLE)
  }
  if (response.status === 401) throw new Error(LOGGED_OUT)
  if (!response.ok) {
    const fallback = response.status === 422 ? 'Bitte prüfe deine Eingaben.' : UNREACHABLE
    throw new Error((await readDetail(response)) ?? fallback)
  }
  return response.status === 204 ? (undefined as T) : response.json()
}

export function fetchAgents(): Promise<Agent[]> {
  return request('/api/agents')
}

export function createAgent(details: AgentDetails): Promise<Agent> {
  return request('/api/agents', 'POST', details)
}

export function updateAgent(id: string, details: AgentDetails): Promise<Agent> {
  return request(`/api/agents/${id}`, 'PUT', details)
}

export function deleteAgent(id: string): Promise<void> {
  return request(`/api/agents/${id}`, 'DELETE')
}

/** Returns the providers that have a key, never the keys. */
export function fetchKeys(): Promise<Provider[]> {
  return request('/api/keys')
}

export function saveKey(provider: Provider, apiKey: string): Promise<void> {
  return request(`/api/keys/${provider}`, 'PUT', { api_key: apiKey })
}

export function deleteKey(provider: Provider): Promise<void> {
  return request(`/api/keys/${provider}`, 'DELETE')
}

export function fetchModels(provider: Provider): Promise<string[]> {
  return request(`/api/keys/${provider}/models`)
}

/** Without an agent, these are the files of the whole company. */
function documentsPath(agentId?: string): string {
  return agentId ? `/api/documents?agent_id=${agentId}` : '/api/documents'
}

export function fetchDocuments(agentId?: string): Promise<KnowledgeDocument[]> {
  return request(documentsPath(agentId))
}

export function uploadDocument(file: File, agentId?: string): Promise<KnowledgeDocument> {
  const form = new FormData()
  form.append('file', file)
  return request(documentsPath(agentId), 'POST', form)
}

export function deleteDocument(id: string): Promise<void> {
  return request(`/api/documents/${id}`, 'DELETE')
}

export function fetchConnections(agentId: string): Promise<Connection[]> {
  return request(`/api/agents/${agentId}/connections`)
}

export function setAutoPublish(id: string, enabled: boolean): Promise<Connection> {
  return request(`/api/connections/${id}`, 'PATCH', { auto_publish: enabled })
}

export function deleteConnection(id: string): Promise<void> {
  return request(`/api/connections/${id}`, 'DELETE')
}

export interface MetaApp {
  app_id: string
  /** Only for apps with "Facebook Login for Business". */
  config_id: string
}

/** Returns null if the company has none. The secret is never returned. */
export function fetchMetaApp(): Promise<MetaApp | null> {
  return request('/api/meta-app')
}

export function saveMetaApp(app: MetaApp, secret: string): Promise<void> {
  return request('/api/meta-app', 'PUT', { ...app, app_secret: secret })
}

export function deleteMetaApp(): Promise<void> {
  return request('/api/meta-app', 'DELETE')
}

/** Meta sends users back to this address after the login. */
export function metaRedirect(): string {
  return `${window.location.origin}/connections/meta`
}

const META_STATE = 'laps-meta-state'

/** Returns the address of the login at Meta. */
export async function startMetaLogin(agentId: string): Promise<string> {
  const { url, state } = await request<{ url: string; state: string }>(
    `/api/agents/${agentId}/connections/meta`,
    'POST',
    { redirect_uri: metaRedirect() },
  )
  sessionStorage.setItem(META_STATE, state)
  return url
}

/** Returns the agent the login was for. */
export async function finishMetaLogin(code: string | null, state: string | null): Promise<string> {
  const expected = sessionStorage.getItem(META_STATE)
  sessionStorage.removeItem(META_STATE)
  // Only finishes a login that this tab started, so nobody can slip in a foreign account.
  if (!state || state !== expected) {
    throw new Error('Diese Anmeldung bei Meta ist ungültig. Bitte starte sie neu.')
  }
  if (!code) throw new Error('Die Anmeldung bei Meta wurde abgebrochen.')
  const result = await request<{ agent_id: string }>('/api/connections/meta', 'POST', {
    code,
    state,
  })
  return result.agent_id
}

export function fetchPosts(agentId: string): Promise<Post[]> {
  return request(`/api/agents/${agentId}/posts`)
}

export function updatePost(id: string, text: string): Promise<Post> {
  return request(`/api/posts/${id}`, 'PUT', { text })
}

export function uploadPostImage(id: string, file: File): Promise<Post> {
  const form = new FormData()
  form.append('file', file)
  return request(`/api/posts/${id}/image`, 'PUT', form)
}

export function publishPost(id: string, text: string): Promise<void> {
  return request(`/api/posts/${id}/publish`, 'POST', { text })
}

export function deletePost(id: string): Promise<void> {
  return request(`/api/posts/${id}`, 'DELETE')
}

/** Calls onAnswer with the whole answer so far whenever a new piece arrives. */
export async function streamChat(
  agentId: string,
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
      body: JSON.stringify({ agent_id: agentId, messages: messages.slice(-11) }),
    })
    if (response.status === 401) throw new ChatError(LOGGED_OUT)
    if (!response.ok) throw new ChatError((await readDetail(response)) ?? NO_ANSWER)
    if (!response.body) throw new ChatError(NO_ANSWER)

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
