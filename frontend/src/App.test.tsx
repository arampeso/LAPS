import { cleanup, render, screen, within } from '@testing-library/react'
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
const NOVA = {
  id: 'nova',
  name: 'Nova',
  role: 'Allgemeine Aufgaben',
  instructions: '',
  provider: 'mistral',
  model: 'model-a',
}
const SESSION = { data: { session: { access_token: 'token', user: { email: 'mia@example.com' } } } }
const NO_SESSION = { data: { session: null } }

type Handler = (path: string, init?: RequestInit) => Response | undefined

/** Answers the requests at the start. The handler comes first and covers the rest of a test. */
function respond(handler?: Handler, agents: object[] = []) {
  return async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input)
    const answer = handler?.(path, init)
    if (answer) return answer
    return Response.json(path === '/api/me' ? PROFILE : path === '/api/agents' ? agents : [])
  }
}

function sentBody(method: string) {
  const call = vi.mocked(fetch).mock.calls.find(([, init]) => init?.method === method)
  return JSON.parse(String(call?.[1]?.body))
}

function renderApp(path = '/') {
  render(
    <MemoryRouter initialEntries={[path]}>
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
  vi.stubGlobal('fetch', vi.fn(respond()))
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
  vi.mocked(fetch).mockImplementation(
    respond((path, init) =>
      path === '/api/company'
        ? Response.json(init?.body ? JSON.parse(String(init.body)) : company)
        : undefined,
    ),
  )
  renderApp()
  await userEvent.click(await screen.findByRole('link', { name: 'Unternehmen' }))
  expect((await screen.findByLabelText<HTMLInputElement>('Branche')).value).toBe('Handel')
  await userEvent.type(screen.getByLabelText('Adresse'), 'Musterweg 1')
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }))
  expect(await screen.findByText('Gespeichert.')).toBeTruthy()
  expect(sentBody('PUT')).toEqual({ ...company, address: 'Musterweg 1' })

  // A new name also shows up at the top of the menu.
  vi.mocked(fetch).mockImplementation(
    respond((path) => {
      if (path === '/api/me') return Response.json({ ...PROFILE, company_name: 'Neue Firma' })
      if (path === '/api/company') return Response.json({ ...company, name: 'Neue Firma' })
    }),
  )
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }))
  expect(await within(screen.getByRole('banner')).findByText('Neue Firma')).toBeTruthy()
})

test('chats and keeps the question when the model fails', async () => {
  const answers = [new Response('Guten Tag'), new Response(null, { status: 502 })]
  vi.mocked(fetch).mockImplementation(
    respond((path) => (path === '/api/chat' ? answers.shift() : undefined), [NOVA]),
  )
  renderApp()
  // The block on the team page
  await userEvent.click(await screen.findByRole('link', { name: /Allgemeine Aufgaben/ }))
  const input = screen.getByLabelText<HTMLTextAreaElement>('Deine Nachricht')
  await userEvent.type(input, 'Hallo{Enter}')
  expect(await screen.findByText('Guten Tag')).toBeTruthy()
  expect(sentBody('POST').agent_id).toBe('nova')
  // Another tab does not end the conversation.
  await userEvent.click(screen.getByRole('link', { name: 'Eigenes Wissen' }))
  await screen.findByText(/kennt nur Nova/)
  await userEvent.click(screen.getByRole('link', { name: 'Chat' }))
  await userEvent.type(input, 'Und jetzt?{Enter}')
  expect((await screen.findByRole('alert')).textContent).toContain('antwortet gerade nicht')
  expect(input.value).toBe('Und jetzt?')
  expect(screen.getByText('Guten Tag')).toBeTruthy()
})

test('stores an API key and creates an agent with it', async () => {
  const keys: string[] = []
  vi.mocked(fetch).mockImplementation(
    respond((path, init) => {
      if (path === '/api/keys') return Response.json(keys)
      if (path === '/api/keys/mistral/models') return Response.json(['model-a', 'model-b'])
      if (path === '/api/keys/mistral' && init?.method === 'PUT') {
        keys.push('mistral')
        return new Response(null, { status: 204 })
      }
      if (path === '/api/agents' && init?.method === 'POST') {
        return Response.json({ ...JSON.parse(String(init.body)), id: 'max' }, { status: 201 })
      }
    }),
  )
  renderApp()
  await userEvent.click(await screen.findByRole('link', { name: 'Einstellungen' }))
  const form = within(await screen.findByRole('form', { name: 'Mistral' }))
  const key = form.getByLabelText<HTMLInputElement>('Mistral')
  await userEvent.type(key, 'secret')
  await userEvent.click(form.getByRole('button', { name: 'Speichern' }))
  expect(await form.findByText('Geprüft und gespeichert.')).toBeTruthy()
  expect(key.value).toBe('')
  expect(sentBody('PUT')).toEqual({ api_key: 'secret' })

  await userEvent.click(screen.getByRole('link', { name: 'Team' }))
  await userEvent.click(screen.getByRole('link', { name: 'KI-Mitarbeiter anlegen' }))
  await userEvent.type(screen.getByLabelText('Name'), 'Max')
  await userEvent.type(screen.getByLabelText('Aufgabe'), 'Vertrieb')
  await screen.findByRole('option', { name: 'Mistral' })
  await userEvent.selectOptions(screen.getByLabelText('Anbieter'), 'Mistral')
  await screen.findByRole('option', { name: 'model-b' })
  await userEvent.selectOptions(screen.getByLabelText('Modell'), 'model-b')
  await userEvent.click(screen.getByRole('button', { name: 'Anlegen' }))
  expect(await screen.findByRole('heading', { name: 'Max' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Max' })).toBeTruthy()
  expect(sentBody('POST')).toEqual({
    name: 'Max',
    role: 'Vertrieb',
    instructions: '',
    provider: 'mistral',
    model: 'model-b',
  })
})

test('deletes an agent', async () => {
  vi.stubGlobal('confirm', () => true)
  vi.mocked(fetch).mockImplementation(
    respond(
      (_, init) => (init?.method === 'DELETE' ? new Response(null, { status: 204 }) : undefined),
      [NOVA],
    ),
  )
  renderApp()
  await userEvent.click(await screen.findByRole('link', { name: 'Nova' }))
  await userEvent.click(screen.getByRole('link', { name: 'Anpassen' }))
  await userEvent.click(screen.getByRole('button', { name: 'Nova löschen' }))
  expect(await screen.findByText('Noch keine KI-Mitarbeiter')).toBeTruthy()
  expect(fetch).toHaveBeenCalledWith('/api/agents/nova', expect.anything())
})

test('deletes an agent from its block', async () => {
  vi.stubGlobal('confirm', () => true)
  vi.mocked(fetch).mockImplementation(
    respond(
      (_, init) => (init?.method === 'DELETE' ? new Response(null, { status: 204 }) : undefined),
      [NOVA],
    ),
  )
  renderApp()
  await userEvent.click(await screen.findByRole('button', { name: 'Nova löschen' }))
  expect(await screen.findByText('Noch keine KI-Mitarbeiter')).toBeTruthy()
})

test('publishes a draft with the text on the page', async () => {
  const question = vi.fn(() => true)
  vi.stubGlobal('confirm', question)
  const post = {
    id: 'post',
    connection_id: 'page',
    text: 'Hallo',
    status: 'draft',
    error: null,
    link: null,
    created_at: '2026-12-24T12:00:00Z',
    image_url: null,
  }
  vi.mocked(fetch).mockImplementation(
    respond(
      (path) => {
        if (path === '/api/agents/nova/connections') {
          return Response.json([
            { id: 'page', platform: 'facebook', account_name: 'Muster', auto_publish: false },
            { id: 'insta', platform: 'instagram', account_name: 'muster', auto_publish: false },
          ])
        }
        if (path === '/api/agents/nova/posts') {
          return Response.json([post, { ...post, id: 'second', connection_id: 'insta' }])
        }
        if (path === '/api/posts/post/publish') {
          post.status = 'published'
          return new Response(null, { status: 204 })
        }
      },
      [NOVA],
    ),
  )
  renderApp()
  await userEvent.click(await screen.findByRole('link', { name: 'Nova' }))
  await userEvent.click(screen.getByRole('link', { name: 'Connections' }))
  const [first, second] = within(await screen.findByRole('list', { name: 'Beiträge' })).getAllByRole(
    'listitem',
  )
  const button = { name: 'Veröffentlichen' }
  // Instagram needs an image first.
  expect(within(second).getByRole<HTMLButtonElement>('button', button).disabled).toBe(true)
  await userEvent.type(within(first).getByLabelText('Text des Beitrags'), ' Welt')
  await userEvent.click(within(first).getByRole('button', button))
  expect(await within(first).findByText('Veröffentlicht')).toBeTruthy()
  expect(question).toHaveBeenCalledOnce()
  expect(sentBody('POST')).toEqual({ text: 'Hallo Welt' })
})

test('sets up the app at Meta before accounts can be connected', async () => {
  let app: object | null = null
  vi.mocked(fetch).mockImplementation(
    respond(
      (path, init) => {
        if (path !== '/api/meta-app') return undefined
        if (init?.method !== 'PUT') return Response.json(app)
        app = { app_id: '12345', config_id: '' }
        return new Response(null, { status: 204 })
      },
      [NOVA],
    ),
  )
  renderApp('/team/nova/connections')
  const form = within(await screen.findByRole('form', { name: 'Meta-App' }))
  const connect = { name: 'Facebook und Instagram verbinden' }
  expect(screen.queryByRole('button', connect)).toBeNull()
  await userEvent.type(form.getByLabelText('App-ID'), '12345')
  await userEvent.type(form.getByLabelText('App-Geheimcode'), 'secret')
  await userEvent.click(form.getByRole('button', { name: 'Speichern' }))
  expect(await screen.findByRole('button', connect)).toBeTruthy()
  expect(sentBody('PUT')).toEqual({ app_id: '12345', config_id: '', app_secret: 'secret' })
})

test('only finishes a login at Meta that was started here', async () => {
  const finish = vi.fn()
  vi.mocked(fetch).mockImplementation(
    respond(
      (path) => {
        if (path !== '/api/connections/meta') return undefined
        finish()
        return Response.json({ agent_id: 'nova' })
      },
      [NOVA],
    ),
  )
  renderApp('/connections/meta?code=abc&state=foreign')
  expect((await screen.findByRole('alert')).textContent).toContain('ungültig')
  expect(finish).not.toHaveBeenCalled()
  cleanup()

  sessionStorage.setItem('laps-meta-state', 'mine')
  renderApp('/connections/meta?code=abc&state=mine')
  expect(await screen.findByRole('heading', { name: 'Konten' })).toBeTruthy()
  expect(finish).toHaveBeenCalledOnce()
})

test('uploads files and explains which one failed', async () => {
  const stored: object[] = []
  const upload = vi.fn()
  vi.mocked(fetch).mockImplementation(async (path, init) => {
    if (!String(path).startsWith('/api/documents')) return respond(undefined, [NOVA])(path, init)
    if (init?.method !== 'POST') return Response.json(stored)
    upload(path)
    const { name, size } = (init.body as FormData).get('file') as File
    if (name === 'scan.pdf') return Response.json({ detail: 'Kein Text.' }, { status: 422 })
    stored.push({ id: name, name, size, created_at: '2026-12-24T12:00:00Z' })
    return Response.json(stored.at(-1), { status: 201 })
  })
  renderApp()
  await userEvent.click(await screen.findByRole('link', { name: 'Nova' }))
  await userEvent.click(screen.getByRole('link', { name: 'Eigenes Wissen' }))
  await userEvent.upload(screen.getByLabelText('Dateien hochladen'), [
    new File(['x'], 'scan.pdf'),
    new File(['Hallo'], 'preise.txt'),
  ])
  expect(await screen.findByRole('button', { name: 'preise.txt löschen' })).toBeTruthy()
  expect(screen.getByRole('alert').textContent).toBe('scan.pdf: Kein Text.')
  expect(upload).toHaveBeenCalledWith('/api/documents?agent_id=nova')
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
