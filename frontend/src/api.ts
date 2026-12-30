/** @file api.ts
 * @brief Angemeldete Anfragen an das LAPS-Backend.
 */
import { createClient } from '@supabase/supabase-js'

export interface KiAnbieter {
  id: string
  name: string
  modelle: string[]
  verbunden: string | null
}

export interface KiAuswahl {
  aktiv: boolean
  standard: string
  anbieter: KiAnbieter[]
}

export type KiAktion = 'testen' | 'verbinden' | 'trennen' | 'standard'

/** @brief Lädt Modelle ohne Schlüssel. @return Firmenauswahl @throws Error Bei Ladefehlern */
export function ladeKi() {
  return request<KiAuswahl>('/api/ki')
}

/**
 * @brief Sendet den Schlüssel nur bei Test und Verbindung.
 * @param aktion Gewünschter Vorgang
 * @param anbieter Kennung oder leer für den LAPS-Standard
 * @param modell Modellkennung
 * @param schluessel Neuer API-Schlüssel
 * @return Abschluss der Anfrage
 * @throws Error Bei fehlgeschlagener Anfrage
 */
export function aendereKi(aktion: KiAktion, anbieter: string, modell?: string, schluessel?: string) {
  return request<void>('/api/ki', 'POST', { aktion, anbieter, modell, schluessel })
}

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

export interface AgentDetails {
  name: string
  role: string
  instructions: string
  /** Whether it may write posts for the Instagram accounts of the company. */
  writes_posts: boolean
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
  account_name: string
}

export interface Post {
  id: string
  agent_id: string
  account_name: string
  title: string
  text: string
  /** "approved" goes online at scheduled_at. "publishing" also means that Instagram gave no clear answer. */
  status: 'draft' | 'approved' | 'publishing' | 'published'
  scheduled_at: string | null
  error: string | null
  link: string | null
  created_at: string
  image_url: string | null
}

export interface EventDetails {
  title: string
  notes: string
  /** With a time zone, so it is the same moment everywhere. */
  starts_at: string
  /** Missing for entries from before the end was added. */
  ends_at: string | null
  /** Then the entry goes from midnight to midnight after its last day. */
  all_day: boolean
  /** Without an agent, the entry belongs to the company itself. */
  agent_id: string | null
  topic_id: string | null
}

export interface TopicDetails {
  name: string
  /** As in a color field, for example "#d9480f". */
  color: string
}

export interface Topic extends TopicDetails {
  id: string
}

export interface CalendarEvent extends EventDetails {
  id: string
}

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  // Otherwise Supabase takes a login canceled at Instagram for a failed one of its own.
  { auth: { detectSessionInUrl: false } },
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

/**
 * @brief Überträgt die Bildpunkte an den gemeinsamen Videobaustein.
 * @param bilder Vorbereitete Bildfolge
 * @param sekunden Dauer pro Bild
 * @return WebM-Video
 * @throws Error Bei abgelaufener Anmeldung oder fehlgeschlagener Erstellung
 */
export async function erstelleVideo(bilder: Blob, sekunden: number): Promise<Blob> {
  const { data } = await supabase.auth.getSession()
  if (!data.session) throw new Error(LOGGED_OUT)
  const antwort = await fetch('/api/video?sekunden=' + sekunden, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + data.session.access_token },
    body: bilder,
  }).catch(() => { throw new Error(UNREACHABLE) })
  if (antwort.status === 401) throw new Error(LOGGED_OUT)
  if (!antwort.ok) throw new Error(await readDetail(antwort) ?? 'Video konnte nicht erstellt werden.')
  if (antwort.headers.get('Content-Type') !== 'video/webm') throw new Error(UNREACHABLE)
  return antwort.blob()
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

/** Returns the text the agents know from this file. */
export async function fetchDocumentText(id: string): Promise<string> {
  return (await request<{ text: string }>(`/api/documents/${id}/text`)).text
}

/** Returns the original file, or null if only its text is stored. */
export async function fetchDocumentFile(id: string): Promise<Blob | null> {
  const { url } = await request<{ url: string | null }>(`/api/documents/${id}/file`)
  if (!url) return null
  const response = await fetch(url).catch(() => null)
  if (!response?.ok) throw new Error('Die Datei lässt sich gerade nicht laden.')
  return response.blob()
}

export function deleteDocument(id: string): Promise<void> {
  return request(`/api/documents/${id}`, 'DELETE')
}

export interface Platforms {
  available: string[]
  accounts: { id: string; platform: string; account_name: string; expires_at: string | null }[]
}

/** @brief Prüft ein gespeichertes Konto beim Anbieter.
 * @param plattform Anbieterkennung
 * @param kennung Interne Kontokennung
 * @return Abschluss des Tests
 * @throws Error Bei nicht bestätigtem Zugriff
 */
export function pruefePlattform(plattform: string, kennung: string) {
  return request<void>(`/api/platforms/${plattform}/${kennung}/test`, 'POST')
}

export function fetchPlatforms(): Promise<Platforms> {
  return request('/api/platforms')
}

export function startPlatformLogin(platform: string): Promise<{ url: string; state: string }> {
  return request(`/api/platforms/${platform}/login`, 'POST')
}

export function finishPlatformLogin(platform: string, code: string, state: string): Promise<void> {
  return request(`/api/platforms/${platform}/finish`, 'POST', { code, state })
}

export function connectTelegram(bot: string, channel: string): Promise<void> {
  return request('/api/platforms/telegram', 'POST', { bot, channel })
}

export function disconnectPlatform(id: string): Promise<void> {
  return request(`/api/platforms/${id}`, 'DELETE')
}

export function fetchConnections(): Promise<Connection[]> {
  return request('/api/connections')
}

export function deleteConnection(id: string): Promise<void> {
  return request(`/api/connections/${id}`, 'DELETE')
}

/** Returns the page of Meta where the user logs in with Instagram or Facebook. */
export async function startInstagramLogin(): Promise<string> {
  const redirect_uri = `${window.location.origin}/einstellungen/instagram`
  const path = '/api/connections/instagram/login'
  return (await request<{ url: string }>(path, 'POST', { redirect_uri })).url
}

export function finishInstagramLogin(code: string, state: string): Promise<void> {
  return request('/api/connections/instagram', 'POST', { code, state })
}

export function fetchPosts(agentId: string): Promise<Post[]> {
  return request(`/api/agents/${agentId}/posts`)
}

export function fetchPlannedPosts(start: Date, end: Date): Promise<Post[]> {
  return request(`/api/posts?start=${start.toISOString()}&end=${end.toISOString()}`)
}

// The same limit as in the backend.
export const MAX_POST_LENGTH = 2200

/** Without the AI. Returns the id of the draft. */
export function createDraft(agentId: string, connectionId: string, text: string): Promise<string> {
  return request(`/api/agents/${agentId}/drafts`, 'POST', { connection_id: connectionId, text })
}

export interface PostPlan {
  connection_id: string
  title: string
  notes: string
  scheduled_at: string
}

/** The agent writes the draft, so this can take a while. */
export function planPost(agentId: string, plan: PostPlan): Promise<void> {
  return request(`/api/agents/${agentId}/posts`, 'POST', plan)
}

export function updatePost(id: string, text: string, scheduledAt: string | null): Promise<Post> {
  return request(`/api/posts/${id}`, 'PUT', { text, scheduled_at: scheduledAt })
}

export function approvePost(id: string, text: string, scheduledAt: string): Promise<Post> {
  return request(`/api/posts/${id}/approval`, 'POST', { text, scheduled_at: scheduledAt })
}

export function withdrawApproval(id: string): Promise<void> {
  return request(`/api/posts/${id}/approval`, 'DELETE')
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

export function fetchEvents(start: Date, end: Date): Promise<CalendarEvent[]> {
  return request(`/api/events?start=${start.toISOString()}&end=${end.toISOString()}`)
}

export function createEvent(details: EventDetails): Promise<CalendarEvent> {
  return request('/api/events', 'POST', details)
}

export function updateEvent(id: string, details: EventDetails): Promise<CalendarEvent> {
  return request(`/api/events/${id}`, 'PUT', details)
}

export function deleteEvent(id: string): Promise<void> {
  return request(`/api/events/${id}`, 'DELETE')
}

export function fetchTopics(): Promise<Topic[]> {
  return request('/api/topics')
}

export function createTopic(details: TopicDetails): Promise<Topic> {
  return request('/api/topics', 'POST', details)
}

export function updateTopic(id: string, details: TopicDetails): Promise<Topic> {
  return request(`/api/topics/${id}`, 'PUT', details)
}

export function deleteTopic(id: string): Promise<void> {
  return request(`/api/topics/${id}`, 'DELETE')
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
