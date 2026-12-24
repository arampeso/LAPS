import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from './App.tsx'

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
}))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth }) }))

const PROFILE = { name: 'Mia Muster', company_name: 'Musterfirma' }
const SESSION = { data: { session: { access_token: 'token', user: { email: 'mia@example.com' } } } }
const NO_SESSION = { data: { session: null } }

function renderApp() {
  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  )
}

async function submitLogin() {
  await userEvent.type(await screen.findByLabelText('E-Mail-Adresse'), 'mia@example.com')
  await userEvent.type(screen.getByLabelText('Passwort'), 'geheim')
  await userEvent.click(screen.getByRole('button', { name: 'Anmelden' }))
}

beforeEach(() => {
  auth.getSession.mockResolvedValue(SESSION)
  auth.signOut.mockResolvedValue({ error: null })
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(PROFILE)))
})

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
  vi.unstubAllGlobals()
})

test('shows the login first and the empty team after logging in', async () => {
  auth.getSession.mockResolvedValueOnce(NO_SESSION)
  auth.signInWithPassword.mockResolvedValue({ error: null })
  renderApp()
  await submitLogin()
  expect(await screen.findByText('Noch keine KI-Mitarbeiter')).toBeTruthy()
  expect(fetch).toHaveBeenCalledWith('/api/me', { headers: { Authorization: 'Bearer token' } })
})

test.each([
  [{ code: 'invalid_credentials', status: 400 }, 'Passwort ist falsch'],
  [{ code: 'over_request_rate_limit', status: 429 }, 'Zu viele Versuche'],
  [{ status: 0 }, 'nicht erreichbar'],
])('explains a failed login and allows another try', async (error, message) => {
  auth.getSession.mockResolvedValue(NO_SESSION)
  auth.signInWithPassword.mockResolvedValue({ error })
  renderApp()
  await submitLogin()
  expect((await screen.findByRole('alert')).textContent).toContain(message)
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Anmelden' }).disabled).toBe(false)
})

test('navigates between pages and logs out', async () => {
  vi.mocked(fetch).mockImplementation(async (path) =>
    Response.json(path === '/api/me' ? PROFILE : path === '/api/documents' ? [] : null),
  )
  renderApp()
  await userEvent.click(await screen.findByRole('link', { name: 'Wissen' }))
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Wissen')
  await userEvent.click(screen.getByRole('link', { name: 'Einstellungen' }))
  expect(screen.getByText('mia@example.com')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Abmelden' }))
  expect(await screen.findByRole('heading', { name: 'Anmelden' })).toBeTruthy()
})

test('edits the company details', async () => {
  const company = {
    name: 'Musterfirma',
    industry: 'Handel',
    description: '',
    address: '',
    website: '',
    email: '',
    phone: '',
  }
  vi.mocked(fetch).mockImplementation(async (path, init) => {
    if (path === '/api/me') return Response.json(PROFILE)
    return Response.json(init?.body ? JSON.parse(String(init.body)) : company)
  })
  renderApp()
  await userEvent.click(await screen.findByRole('link', { name: 'Unternehmen' }))
  expect((await screen.findByLabelText<HTMLInputElement>('Branche')).value).toBe('Handel')
  await userEvent.type(screen.getByLabelText('Adresse'), 'Musterweg 1')
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }))
  expect(await screen.findByText('Gespeichert.')).toBeTruthy()
  const save = vi.mocked(fetch).mock.calls.find(([, init]) => init?.method === 'PUT')
  expect(JSON.parse(String(save?.[1]?.body))).toEqual({ ...company, address: 'Musterweg 1' })
})

test('chats and keeps the question when the model fails', async () => {
  const answers = [new Response('Guten Tag'), new Response(null, { status: 502 })]
  vi.mocked(fetch).mockImplementation(async (path) =>
    path === '/api/me' ? Response.json(PROFILE) : answers.shift()!,
  )
  renderApp()
  await userEvent.click(await screen.findByRole('link', { name: 'Nova' }))
  const input = screen.getByLabelText<HTMLTextAreaElement>('Deine Nachricht')
  await userEvent.type(input, 'Hallo{Enter}')
  expect(await screen.findByText('Guten Tag')).toBeTruthy()
  await userEvent.type(input, 'Und jetzt?{Enter}')
  expect((await screen.findByRole('alert')).textContent).toContain('antwortet gerade nicht')
  expect(input.value).toBe('Und jetzt?')
  expect(screen.getByText('Guten Tag')).toBeTruthy()
})

test('sets up the agent with an API key', async () => {
  vi.mocked(fetch).mockImplementation(async (path, init) => {
    if (path === '/api/me') return Response.json(PROFILE)
    if (path === '/api/agent/models') return Response.json(['model-a', 'model-b'])
    if (init?.method === 'PUT') return Response.json({ provider: 'mistral', model: 'model-b' })
    return Response.json(null)
  })
  renderApp()
  await userEvent.click(await screen.findByRole('link', { name: 'Einstellungen' }))
  await userEvent.selectOptions(await screen.findByLabelText('Anbieter'), 'Mistral')
  const key = screen.getByLabelText<HTMLInputElement>('API-Key')
  await userEvent.type(key, 'secret')
  await userEvent.click(screen.getByRole('button', { name: 'Modelle laden' }))
  await screen.findByRole('option', { name: 'model-b' })
  await userEvent.selectOptions(screen.getByLabelText('Modell'), 'model-b')
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }))
  expect(await screen.findByText(/^Gespeichert\./)).toBeTruthy()
  expect(key.value).toBe('')
  const save = vi.mocked(fetch).mock.calls.find(([, init]) => init?.method === 'PUT')
  expect(JSON.parse(String(save?.[1]?.body))).toEqual({
    provider: 'mistral',
    model: 'model-b',
    api_key: 'secret',
  })
})

test('uploads files and explains which one failed', async () => {
  const stored: object[] = []
  vi.mocked(fetch).mockImplementation(async (path, init) => {
    if (path === '/api/me') return Response.json(PROFILE)
    if (init?.method !== 'POST') return Response.json(stored)
    const { name, size } = (init.body as FormData).get('file') as File
    if (name === 'scan.pdf') return Response.json({ detail: 'Kein Text.' }, { status: 422 })
    stored.push({ id: name, name, size, created_at: '2026-12-24T12:00:00Z' })
    return Response.json(stored.at(-1), { status: 201 })
  })
  renderApp()
  await userEvent.click(await screen.findByRole('link', { name: 'Wissen' }))
  await userEvent.upload(screen.getByLabelText('Dateien hochladen'), [
    new File(['x'], 'scan.pdf'),
    new File(['Hallo'], 'preise.txt'),
  ])
  expect(await screen.findByRole('button', { name: 'preise.txt löschen' })).toBeTruthy()
  expect(screen.getByRole('alert').textContent).toBe('scan.pdf: Kein Text.')
})

test('offers a retry when the server is unreachable', async () => {
  vi.mocked(fetch).mockRejectedValueOnce(new TypeError())
  renderApp()
  await userEvent.click(await screen.findByRole('button', { name: 'Erneut versuchen' }))
  expect(await screen.findByText('Noch keine KI-Mitarbeiter')).toBeTruthy()
})

test('explains when the account has no company yet', async () => {
  vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 403 }))
  renderApp()
  expect((await screen.findByRole('alert')).textContent).toContain('keiner Firma zugeordnet')
  await userEvent.click(screen.getByRole('button', { name: 'Abmelden' }))
  expect(await screen.findByRole('heading', { name: 'Anmelden' })).toBeTruthy()
})
