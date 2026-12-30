/** @file App.test.tsx
 * @brief Prüft die Bedienung der LAPS-Oberfläche.
 */
import { cleanup, fireEvent, render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { App } from './App.tsx'

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
}))
// jsdom cannot draw images.
vi.mock('./image.ts', () => ({ prepareImage: async (file: File) => file }))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth }) }))

const PROFILE = { name: 'Mia Muster', company_name: 'Musterfirma' }
const NOVA = {
  id: 'nova',
  name: 'Nova',
  role: 'Allgemeine Aufgaben',
  instructions: '',
  writes_posts: true,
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
    if (path === '/api/platforms') return Response.json({ available: [], accounts: [] })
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

/** @brief Prüft den Gemini-Test ohne Zugriff auf den gespeicherten Schlüssel. */
test('testet Gemini unter KI-Anbindungen mit einem eigenen Testschlüssel', async () => {
  const modell = 'gemini-3.1-flash-lite'
  vi.stubGlobal('fetch', vi.fn(respond((pfad, anfrage) => {
    if (pfad !== '/api/ki') return
    if (anfrage?.method === 'POST') return new Response(null, { status: 204 })
    return Response.json({ aktiv: true, standard: '', anbieter: [
      { id: 'gemini', name: 'Google Gemini', modelle: ['anderes', modell], verbunden: null },
    ] })
  })))
  renderApp('/einstellungen/ki')
  await userEvent.click(await screen.findByText('Google Gemini'))
  expect(screen.queryByText('Gemini mit Gratis-Kontingent testen')).toBeNull()
  expect(screen.getByRole('button', { name: 'Verbinden' })).toBeTruthy()
  await userEvent.selectOptions(screen.getByLabelText('Modell'), modell)
  const knopf = await screen.findByRole('button', { name: 'Testen' })
  expect(knopf.hasAttribute('disabled')).toBe(true)
  expect(screen.queryByText('Trennen')).toBeNull()
  await userEvent.type(screen.getByLabelText('API-Schlüssel'), 'probe')
  await userEvent.click(knopf)
  expect(sentBody('POST')).toEqual({ aktion: 'testen', anbieter: 'gemini', modell, schluessel: 'probe' })
  expect(await screen.findByText(/Test erfolgreich/)).toBeTruthy()
})

/** @brief Prüft den Weg vom Schlüsseltest bis zur Trennung ohne externe Anfragen. */
test('verwaltet KI-Anbindungen für den Chat', async () => {
  const dienst = { id: 'openai', name: 'OpenAI', modelle: ['eins', 'zwei'], verbunden: '' }
  const daten = { aktiv: true, standard: '', anbieter: [dienst] }
  vi.stubGlobal('confirm', () => true)
  vi.stubGlobal('fetch', vi.fn(respond((pfad, anfrage) => {
    if (pfad !== '/api/ki') return
    if (anfrage?.method === 'GET') return Response.json(daten)
    const auftrag = JSON.parse(String(anfrage?.body))
    if (auftrag.aktion === 'verbinden') dienst.verbunden = auftrag.modell
    if (auftrag.aktion === 'standard') daten.standard = auftrag.anbieter
    if (auftrag.aktion === 'trennen') {
      dienst.verbunden = ''
      daten.standard = ''
    }
    return new Response(null, { status: 204 })
  })))
  renderApp('/einstellungen')
  await userEvent.click(await screen.findByRole('link', { name: 'KI-Anbindungen' }))
  await userEvent.click(await screen.findByText('OpenAI'))
  const feld = screen.getByLabelText('API-Schlüssel') as HTMLInputElement
  expect(feld.type).toBe('password')
  await userEvent.type(feld, 'beispiel')
  await userEvent.selectOptions(screen.getByLabelText('Modell'), 'zwei')
  await userEvent.click(screen.getByText('Testen'))
  expect(sentBody('POST')).toEqual({ aktion: 'testen', anbieter: 'openai', modell: 'zwei', schluessel: 'beispiel' })
  expect(dienst.verbunden).toBe('')
  await userEvent.click(screen.getByText('Verbinden'))
  await userEvent.click(await screen.findByText('Als Chat-Standard nutzen'))
  expect(feld.value).toBe('')
  expect(await screen.findByText('Chat-Standard · OpenAI · zwei')).toBeTruthy()
  await userEvent.click(screen.getByText('Trennen'))
  expect(await screen.findByText('Nicht verbunden')).toBeTruthy()
})

async function submitLogin() {
  await userEvent.type(await screen.findByLabelText('E-Mail-Adresse'), 'mia@example.com')
  await userEvent.type(screen.getByLabelText('Passwort'), 'geheim')
  await userEvent.click(screen.getByRole('button', { name: 'Anmelden' }))
}

beforeEach(() => {
  // jsdom has dialogs, but cannot open or close them.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
  auth.getSession.mockResolvedValue(SESSION)
  auth.signOut.mockResolvedValue({ error: null })
  vi.stubGlobal('fetch', vi.fn(respond()))
  // jsdom has no media queries. The device is set to light.
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }))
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

/** @brief Prüft die Videoauswahl und begrenzt die Anzahl der Testbilder. */
test('zeigt Dauer und Bildgrenze unter Araz FFmpeg', async () => {
  renderApp('/araz/ffmpeg')
  const feld = await screen.findByLabelText('Bilder auswählen', {}, { timeout: 4000 })
  const knopf = screen.getByRole<HTMLButtonElement>('button', { name: 'Video erstellen' })
  expect(knopf.disabled).toBe(true)
  const bilder = Array.from({ length: 5 }, (_, nummer) => new File(['bild'], nummer + '.png', { type: 'image/png' }))
  await userEvent.upload(feld, bilder)
  expect(screen.getByRole('alert').textContent).toContain('höchstens vier')
  expect(knopf.disabled).toBe(true)
  await userEvent.upload(feld, bilder.slice(0, 2))
  await userEvent.selectOptions(screen.getByLabelText('Sekunden pro Bild'), '3')
  expect(screen.getByText(/640 × 360 Pixel · ohne Ton · 6 s/)).toBeTruthy()
  expect(knopf.disabled).toBe(false)
  expect(screen.queryByLabelText('Kanalname oder Kanal-ID')).toBeNull()
})

/** @brief Prüft Vorlage, Textbearbeitung, Ebenen und Export mit einer simulierten Zeichenfläche. */
test('bearbeitet einen Beitrag im Grafikeditor', async () => {
  const stift = new Proxy({
    measureText: () => ({ width: 40 }),
    getImageData: () => ({ data: new Uint8ClampedArray(400).map((_, i) => i % 4 === 3 ? 255 : 40) }),
  }, {
    get(ziel, name) { return Reflect.get(ziel, name) ?? (() => undefined) },
  })
  const kontext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue(stift as unknown as CanvasRenderingContext2D)
  const bild = vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/png;base64,AA==')
  const speichern = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  try {
    renderApp('/araz/grafikeditor')
    const feld = await screen.findByLabelText('Text bearbeiten', {}, { timeout: 4000 })
    fireEvent.change(feld, { target: { value: 'Sommerfest' } })
    expect(screen.getByRole('option', { name: /Sommerfest/ })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Kreis' }))
    const ebenen = screen.getByLabelText('Ebene auswählen') as HTMLSelectElement
    expect(ebenen.selectedOptions[0].textContent).toContain('7 · Kreis')
    await userEvent.click(screen.getByRole('button', { name: 'Zurück' }))
    expect(ebenen.selectedOptions[0].textContent).toContain('6 · Kreis')
    await userEvent.click(screen.getByRole('button', { name: 'Löschen' }))
    expect(ebenen.options.length).toBe(7)
    await userEvent.click(screen.getByRole('button', { name: 'PNG speichern' }))
    expect(speichern).toHaveBeenCalledOnce()
    expect(bild.mock.calls.at(-1)?.[0]).toBe('image/png')
  } finally {
    cleanup()
    speichern.mockRestore()
    bild.mockRestore()
    kontext.mockRestore()
  }
})

/** @brief Prüft Suche, Regelprüfung und Wechsel vom Katalog zur passenden Testansicht. */
test('findet Bausteine und öffnet die Hilfe zum QR-Test', async () => {
  renderApp('/araz/bausteine')
  const suche = await screen.findByPlaceholderText('z. B. Rechnung', {}, { timeout: 5000 })
  expect(screen.getByText('140 von 140 Einträgen')).toBeTruthy()
  await userEvent.selectOptions(screen.getByLabelText('Regelprüfung'), 'kosten')
  expect(screen.getByText(/Stripe – Zahlungsabwicklung/)).toBeTruthy()
  expect(screen.queryByText(/^\d+\. Konva.js$/)).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Filter löschen' }))
  await userEvent.selectOptions(screen.getByLabelText('Stand oder Bedarf'), 'Testbar')
  expect(screen.getByText('12 von 140 Einträgen')).toBeTruthy()
  await userEvent.type(suche, 'QRCode')
  await userEvent.click(screen.getByText(/^\d+\. QRCode$/))
  await userEvent.click(screen.getByRole('link', { name: 'Test öffnen' }))
  expect(await screen.findByRole('heading', { name: 'QR-Code erstellen' })).toBeTruthy()
  await userEvent.click(screen.getByText(/QRCode · Was macht/))
  expect(screen.getByText(/Die Grafik wird direkt im Browser/)).toBeTruthy()
})

test('switches chart types and example years on the Araz page', async () => {
  renderApp()
  await userEvent.click(await screen.findByRole('link', { name: 'Araz-Ansicht' }))
  await screen.findByRole('heading', { name: 'Araz-Ansicht' }, { timeout: 4000 })
  const types = ['Linie', 'Balken', 'Fläche', 'Radar', 'Trichter', 'Kreis', 'Querbalken',
    'Radial', 'Stufen', 'Punkte', 'Kombi', 'Treemap', 'Gruppiert', 'Gestapelt', 'Schichten',
    'Kumuliert', 'Tacho', 'Ring']
  for (const kind of types) {
    await userEvent.click(screen.getByRole('button', { name: kind }))
    expect(screen.getByRole('group', { name: new RegExp(kind) }).querySelector('svg')).toBeTruthy()
  }
  expect(screen.getByText('407')).toBeTruthy()
  await userEvent.selectOptions(screen.getByLabelText('Beispieljahr'), '0')
  expect(screen.getByText('357')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Tacho' }))
  expect(screen.getByText('79 %')).toBeTruthy()
  await userEvent.selectOptions(screen.getByLabelText('Beispieljahr'), '1')
  expect(screen.getByText('91 %')).toBeTruthy()
})

test('keeps the WhatsApp draft across tabs and offers copying without native sharing', async () => {
  renderApp()
  await userEvent.click(await screen.findByRole('link', { name: 'Araz-Ansicht' }))
  await userEvent.click(await screen.findByRole('link', { name: 'WhatsApp' }, { timeout: 4000 }))
  await userEvent.type(screen.getByLabelText('Status-Text'), 'Test')
  await userEvent.click(screen.getByRole('link', { name: 'Diagramme' }))
  await userEvent.click(screen.getByRole('link', { name: 'WhatsApp' }))
  expect(screen.getByDisplayValue('Test')).toBeTruthy()
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Teilen-Menü öffnen' }).disabled).toBe(true)
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Text kopieren' }).disabled).toBe(false)
  const transfer = vi.fn().mockResolvedValue(Response.json({ id: 'test', modules: [[true]] }))
  vi.stubGlobal('fetch', transfer)
  await userEvent.click(screen.getByRole('button', { name: 'QR-Code erstellen' }))
  expect(await screen.findByRole('img', { name: /QR-Code/ })).toBeTruthy()
  expect(transfer).toHaveBeenCalledWith('/__phone', expect.objectContaining({
    body: JSON.stringify({ text: 'Test', includeText: true }),
  }))
  await userEvent.type(screen.getByLabelText('Status-Text'), '!')
  expect(screen.queryByRole('img', { name: /QR-Code/ })).toBeNull()
  expect(transfer).toHaveBeenLastCalledWith('/__phone', expect.objectContaining({
    body: JSON.stringify({ cancel: 'test' }),
  }))
})

test('opens native sharing only on request and respects the caption setting', async () => {
  const share = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { share, canShare: () => true }))
  class TestURL extends URL {
    static createObjectURL = () => 'blob:test'
    static revokeObjectURL = () => {}
  }
  vi.stubGlobal('URL', TestURL)
  renderApp()
  await userEvent.click(await screen.findByRole('link', { name: 'Araz-Ansicht' }))
  await userEvent.click(await screen.findByRole('link', { name: 'WhatsApp' }, { timeout: 4000 }))
  const file = new File(['image'], 'bild.png', { type: 'image/png' })
  const picker = screen.getByLabelText(/Bild oder Video auswählen/)
  await userEvent.upload(picker, file)
  await userEvent.type(screen.getByLabelText('Status-Text'), 'Test')
  expect(share).not.toHaveBeenCalled()
  const button = screen.getByRole('button', { name: 'Teilen-Menü öffnen' })
  await userEvent.click(button)
  expect(share).toHaveBeenLastCalledWith({ files: [file], text: 'Test' })
  await userEvent.click(screen.getByRole('checkbox', { name: /Text zusammen/ }))
  await userEvent.click(button)
  expect(share).toHaveBeenLastCalledWith({ files: [file] })
  const video = new File(['video'], 'status.mp4', { type: 'video/mp4' })
  await userEvent.upload(picker, video)
  expect(screen.getByLabelText('Videovorschau')).toBeTruthy()
  await userEvent.click(button)
  expect(share).toHaveBeenLastCalledWith({ files: [video] })
  await userEvent.click(screen.getByRole('checkbox', { name: /Text zusammen/ }))
  await userEvent.click(button)
  expect(share).toHaveBeenLastCalledWith({ files: [video], text: 'Test' })
  await userEvent.click(screen.getByRole('button', { name: 'Video entfernen' }))
  await userEvent.click(button)
  expect(share).toHaveBeenLastCalledWith({ text: 'Test' })
  localStorage.removeItem('whatsapp.includeText')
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

test('switches between light, dark and the setting of the device', async () => {
  const root = document.documentElement
  renderApp('/einstellungen')
  await userEvent.click(await screen.findByRole('button', { name: 'Dunkle Darstellung' }))
  expect(root.dataset.theme).toBe('dark')
  expect(localStorage.getItem('theme')).toBe('dark')
  expect(screen.getByRole('button', { name: 'Dunkel', pressed: true })).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Helle Darstellung' }))
  expect(root.dataset.theme).toBe('light')
  await userEvent.click(screen.getByRole('button', { name: 'Automatisch' }))
  expect(root.dataset.theme).toBeUndefined()
  expect(localStorage.getItem('theme')).toBeNull()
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
  await userEvent.click(await screen.findByRole('link', { name: 'Einstellungen' }))
  expect((await screen.findByLabelText<HTMLInputElement>('Branche')).value).toBe('Handel')
  const save = () =>
    within(screen.getByLabelText('Branche').closest('form')!).getByRole('button', {
      name: 'Speichern',
    })
  await userEvent.type(screen.getByLabelText('Adresse'), 'Musterweg 1')
  await userEvent.click(save())
  expect(await screen.findByText('Gespeichert.')).toBeTruthy()
  expect(sentBody('PUT')).toEqual({ ...company, address: 'Musterweg 1' })

  // A new name also shows up at the top of the menu.
  vi.mocked(fetch).mockImplementation(
    respond((path) => {
      if (path === '/api/me') return Response.json({ ...PROFILE, company_name: 'Neue Firma' })
      if (path === '/api/company') return Response.json({ ...company, name: 'Neue Firma' })
    }),
  )
  await userEvent.click(save())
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

test('fills in a suggestion, with posts only for agents that may write them', async () => {
  const max = { ...NOVA, id: 'max', name: 'Max', writes_posts: false }
  vi.mocked(fetch).mockImplementation(respond(undefined, [NOVA, max]))
  renderApp('/team/nova')
  await userEvent.click(await screen.findByRole('button', { name: 'Instagram-Beitrag schreiben' }))
  const input = screen.getByLabelText<HTMLTextAreaElement>('Deine Nachricht')
  expect(input.value).toBe('Schreib einen Instagram-Beitrag über ')
  expect(document.activeElement).toBe(input)
  await userEvent.click(screen.getByRole('link', { name: 'Max' }))
  expect(screen.getByRole('button', { name: 'Ideen sammeln' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Instagram-Beitrag schreiben' })).toBeNull()
})

test('creates an agent', async () => {
  vi.mocked(fetch).mockImplementation(
    respond((path, init) =>
      path === '/api/agents' && init?.method === 'POST'
        ? Response.json({ ...JSON.parse(String(init.body)), id: 'max' }, { status: 201 })
        : undefined,
    ),
  )
  renderApp()
  await userEvent.click(await screen.findByRole('link', { name: 'KI-Mitarbeiter anlegen' }))
  await userEvent.type(screen.getByLabelText('Name'), 'Max')
  await userEvent.type(screen.getByLabelText('Aufgabe'), 'Vertrieb')
  await userEvent.click(screen.getByLabelText('Darf Beiträge für Instagram schreiben'))
  await userEvent.click(screen.getByRole('button', { name: 'Anlegen' }))
  expect(await screen.findByRole('heading', { name: 'Max' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Max' })).toBeTruthy()
  expect(sentBody('POST')).toEqual({ name: 'Max', role: 'Vertrieb', instructions: '', writes_posts: true })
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
    agent_id: 'nova',
    account_name: 'muster',
    title: '',
    scheduled_at: null,
    text: 'Hallo',
    status: 'draft',
    error: null,
    link: null,
    created_at: '2026-12-24T12:00:00Z',
    image_url: '/bild.jpg',
  }
  vi.mocked(fetch).mockImplementation(
    respond(
      (path) => {
        if (path === '/api/agents/nova/posts') {
          return Response.json([post, { ...post, id: 'second', image_url: null }])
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
  await userEvent.click(screen.getByRole('link', { name: 'Beiträge' }))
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

test('publishes a post written by a person', async () => {
  URL.createObjectURL = () => 'blob:bild'
  const requests: string[] = []
  let refusal = ''
  vi.mocked(fetch).mockImplementation(
    respond(
      (path, init) => {
        if (init?.method && init.method !== 'GET') requests.push(`${init.method} ${path}`)
        if (path === '/api/connections') {
          return Response.json([{ id: 'page', account_name: 'muster' }])
        }
        if (path === '/api/agents/nova/drafts') return Response.json('post', { status: 201 })
        if (path === '/api/posts/post/image') return Response.json({})
        if (path === '/api/posts/post/publish') {
          return refusal
            ? Response.json({ detail: refusal }, { status: 422 })
            : new Response(null, { status: 204 })
        }
      },
      [NOVA],
    ),
  )
  renderApp('/team/nova/beitraege')
  async function writePost() {
    await userEvent.click(await screen.findByRole('button', { name: 'Neuer Beitrag' }))
    await screen.findByText('muster')
    await userEvent.type(screen.getByLabelText('Text'), 'Hallo')
    const publish = screen.getByRole<HTMLButtonElement>('button', { name: 'Veröffentlichen' })
    expect(publish.disabled).toBe(true)
    const file = new File(['x'], 'bild.png', { type: 'image/png' })
    await userEvent.upload(screen.getByLabelText('Bild hinzufügen'), file)
    await userEvent.click(publish)
  }
  await writePost()
  // Nothing is sent before the answer, and going back keeps the text.
  expect(requests).toEqual([])
  await userEvent.click(screen.getByRole('button', { name: 'Zurück' }))
  expect(screen.getByLabelText<HTMLTextAreaElement>('Text').value).toBe('Hallo')
  await userEvent.click(screen.getByRole('button', { name: 'Veröffentlichen' }))
  await userEvent.click(screen.getByRole('button', { name: 'Ja, veröffentlichen' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  const steps = [
    'POST /api/agents/nova/drafts',
    'PUT /api/posts/post/image',
    'POST /api/posts/post/publish',
  ]
  expect(requests).toEqual(steps)
  expect(sentBody('POST')).toEqual({ connection_id: 'page', text: 'Hallo' })

  // The draft exists by then, so a second try must not start from the dialog.
  refusal = 'Instagram lehnt ab.'
  await writePost()
  await userEvent.click(screen.getByRole('button', { name: 'Ja, veröffentlichen' }))
  expect((await screen.findByRole('alert')).textContent).toBe(refusal)
  expect(screen.queryByRole('dialog')).toBeNull()

  requests.length = 0
  await userEvent.click(screen.getByRole('button', { name: 'Neuer Beitrag' }))
  await userEvent.type(await screen.findByLabelText('Text'), 'Später')
  await userEvent.click(screen.getByRole('button', { name: 'Als Entwurf speichern' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(requests).toEqual(steps.slice(0, 1))
})

test('leads to the login of Instagram', async () => {
  const assign = vi.fn()
  vi.stubGlobal('location', { origin: 'https://laps.example', assign })
  vi.mocked(fetch).mockImplementation(
    respond((path) => {
      if (path === '/api/connections/instagram/login') {
        return Response.json({ url: 'https://www.facebook.com/v27.0/dialog/oauth?x' })
      }
    }),
  )
  renderApp('/einstellungen')
  const platforms = await screen.findByRole('link', { name: 'Plattformen' })
  expect(screen.queryByRole('heading', { name: 'Instagram' })).toBeNull()
  await userEvent.click(platforms)
  expect(await screen.findByRole('heading', { name: 'Instagram' })).toBeTruthy()
  await userEvent.click(screen.getByRole('link', { name: 'Allgemein' }))
  expect(screen.queryByRole('heading', { name: 'Instagram' })).toBeNull()
  await userEvent.click(platforms)
  await userEvent.click(await screen.findByRole('button', { name: 'Mit Instagram verbinden' }))
  expect(sentBody('POST')).toEqual({
    redirect_uri: 'https://laps.example/einstellungen/instagram',
  })
  expect(assign).toHaveBeenCalledWith('https://www.facebook.com/v27.0/dialog/oauth?x')
})

/** @brief Prüft die Hilfe aller neun Plattformen ohne Kontoanmeldung. */
test('öffnet und schließt die Hilfetexte aller Plattformen', async () => {
  renderApp('/einstellungen/plattformen')
  await screen.findByRole('button', { name: 'Hilfe zu Facebook' })
  await screen.findByRole('button', { name: 'Hilfe zu Instagram' })
  const knoepfe = screen.getAllByRole('button', { name: /^Hilfe zu / })
  expect(knoepfe).toHaveLength(9)
  for (const knopf of knoepfe) {
    const text = document.getElementById(knopf.getAttribute('aria-controls') ?? '')
    expect(text?.hidden).toBe(true)
    await userEvent.click(knopf)
    expect(text?.hidden).toBe(false)
    await userEvent.click(knopf)
    expect(text?.hidden).toBe(true)
  }
})

/** @brief Prüft die einheitliche Darstellung bereits verbundener Konten. */
test('zeigt Instagram einmal und bietet weitere Konten an', async () => {
  vi.mocked(fetch).mockImplementation(respond(pfad => {
    if (pfad === '/api/connections') return Response.json([{ id: 'ig', account_name: 'Beispiel' }])
    if (pfad === '/api/platforms/instagram/ig/test') return new Response(null, { status: 204 })
  }))
  renderApp('/einstellungen/plattformen')
  expect(await screen.findByText('Beispiel · In LAPS hinterlegt')).toBeTruthy()
  expect(screen.getAllByText('Instagram')).toHaveLength(1)
  expect(screen.getByRole('button', { name: 'Weiteres Konto verbinden · Instagram' })).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Beispiel testen' }))
  expect(await screen.findByText('Test erfolgreich. Konto erreichbar.')).toBeTruthy()
  expect(fetch).toHaveBeenCalledWith('/api/platforms/instagram/ig/test', expect.objectContaining({ method: 'POST' }))
  expect(screen.getByRole('button', { name: 'Beispiel trennen' })).toBeTruthy()
})

test('shows missing configuration and keeps WhatsApp manual', async () => {
  renderApp('/einstellungen/plattformen')
  expect(await screen.findAllByText('Noch nicht eingerichtet')).toHaveLength(7)
  expect(screen.queryByText('Testen')).toBeNull()
  const buttons = screen.getAllByRole<HTMLButtonElement>('button', { name: /^Mit .* verbinden$/ })
  expect(buttons).toHaveLength(8)
  expect(buttons.filter(button => button.disabled)).toHaveLength(7)
  expect(screen.getAllByRole('button', { name: /verbinden$/ }).filter(
    button => button.textContent === 'Verbinden',
  )).toHaveLength(8)
  expect(screen.getByRole('link', { name: 'Status vorbereiten' }).getAttribute('href')).toBe('/araz/whatsapp')
  expect(screen.queryByRole('checkbox')).toBeNull()
})

test('disconnects an account only after confirmation', async () => {
  let connected = true
  vi.mocked(fetch).mockImplementation(respond((path, init) => {
    if (path === '/api/platforms') return Response.json({
      available: ['facebook'],
      accounts: connected ? [{ id: 'page', account_name: 'Beispiel', platform: 'facebook' }] : [],
    })
    if (path === '/api/platforms/page' && init?.method === 'DELETE') {
      connected = false
      return new Response(null, { status: 204 })
    }
  }))
  vi.stubGlobal('confirm', vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true))
  renderApp('/einstellungen/plattformen')
  const remove = await screen.findByRole('button', { name: 'Beispiel trennen' })
  await userEvent.click(remove)
  expect(connected).toBe(true)
  await userEvent.click(remove)
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Beispiel trennen' })).toBeNull())
  expect(connected).toBe(false)
  expect(screen.getByRole('button', { name: 'Mit Facebook verbinden' })).toBeTruthy()
})

test('accepts a matching platform login and returns to settings', async () => {
  sessionStorage.setItem('platform-login:linkedin', 'session')
  renderApp('/einstellungen/plattformen/linkedin?state=session&code=abc')
  expect(await screen.findByRole('heading', { name: 'Plattformen' })).toBeTruthy()
  expect(sentBody('POST')).toEqual({ code: 'abc', state: 'session' })
  expect(sessionStorage.getItem('platform-login:linkedin')).toBeNull()
})

test('rejects unsolicited platform callbacks', async () => {
  renderApp('/einstellungen/plattformen/linkedin?state=foreign&code=abc')
  expect((await screen.findByRole('alert')).textContent).toContain('ungültig')
  expect(vi.mocked(fetch).mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false)
})

test('finishes the login of Instagram once', async () => {
  vi.mocked(fetch).mockImplementation(
    respond((path) =>
      path === '/api/connections/instagram' ? new Response(null, { status: 204 }) : undefined,
    ),
  )
  render(
    <StrictMode>
      <MemoryRouter initialEntries={['/einstellungen/instagram?code=abc&state=xyz']}>
        <App />
      </MemoryRouter>
    </StrictMode>,
  )
  expect(await screen.findByText('Dein Konto ist verbunden.')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Zu den Plattformen' }).getAttribute('href')).toBe('/einstellungen/plattformen')
  expect(sentBody('POST')).toEqual({ code: 'abc', state: 'xyz' })
  const calls = vi.mocked(fetch).mock.calls
  expect(calls.filter(([path]) => path === '/api/connections/instagram')).toHaveLength(1)
})

test('explains a canceled login of Instagram', async () => {
  renderApp('/einstellungen/instagram?error=access_denied&error_reason=user_denied')
  expect((await screen.findByRole('alert')).textContent).toContain('abgebrochen')
  expect(screen.getByRole('button', { name: 'Mit Instagram verbinden' })).toBeTruthy()
})

function tomorrowAt(hour: number) {
  const moment = new Date()
  moment.setDate(moment.getDate() + 1)
  moment.setHours(hour, 0, 0, 0)
  return moment
}

test('adds, changes and deletes an own entry in the calendar', async () => {
  vi.stubGlobal('confirm', () => true)
  let events: object[] = []
  const topics: object[] = []
  vi.mocked(fetch).mockImplementation(
    respond((path, init) => {
      if (path === '/api/topics') {
        if (init?.body) topics.push({ id: 'topic', ...JSON.parse(String(init.body)) })
        return Response.json(init?.body ? topics[0] : topics)
      }
      if (!path.startsWith('/api/events')) return undefined
      if (init?.method === 'DELETE') {
        events = []
        return new Response(null, { status: 204 })
      }
      if (!init?.body) return Response.json(events)
      events = [{ id: 'event', ...JSON.parse(String(init.body)) }]
      return Response.json(events[0])
    }),
  )
  renderApp()
  await userEvent.click(await screen.findByRole('button', { name: 'Neuer Eintrag' }))
  await userEvent.type(screen.getByLabelText('Was'), 'Lieferung')
  await userEvent.selectOptions(screen.getByLabelText('Thema'), 'Neues Thema anlegen …')
  await userEvent.type(screen.getByLabelText('Name des Themas'), 'Lager')
  fireEvent.change(screen.getByLabelText('Von'), { target: { value: '10:30' } })
  // The end moves along, so the entry never ends before it starts.
  expect(screen.getByLabelText<HTMLInputElement>('Bis').value).toBe('11:30')
  fireEvent.change(screen.getByLabelText('Bis'), { target: { value: '10:00' } })
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }))
  expect(screen.getByRole('alert').textContent).toBe('Das Ende muss nach dem Anfang liegen.')
  fireEvent.change(screen.getByLabelText('Bis'), { target: { value: '12:00' } })
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }))
  const start = new Date()
  start.setHours(10, 30, 0, 0)
  const end = new Date(start)
  end.setHours(12, 0)
  const entry = await screen.findByRole('button', { name: 'Lieferung öffnen' })
  expect(topics).toEqual([{ id: 'topic', name: 'Lager', color: '#c2410c' }])
  expect(events[0]).toEqual({
    id: 'event',
    title: 'Lieferung',
    notes: '',
    starts_at: start.toISOString(),
    ends_at: end.toISOString(),
    all_day: false,
    agent_id: null,
    topic_id: 'topic',
  })

  expect(screen.getByText('10:30–12:00 Lieferung')).toBeTruthy()

  await userEvent.click(entry)
  await userEvent.type(screen.getByLabelText('Was'), ' Kabel')
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Lieferung Kabel öffnen' }))
  await userEvent.click(screen.getByLabelText('Ganztägig'))
  expect(screen.queryByLabelText('Von')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }))
  expect(await screen.findByText('Ganztägig Lieferung Kabel')).toBeTruthy()
  start.setHours(0, 0)
  end.setHours(24, 0)
  expect(events[0]).toMatchObject({
    starts_at: start.toISOString(),
    ends_at: end.toISOString(),
    all_day: true,
  })
  await userEvent.click(screen.getByRole('button', { name: 'Lieferung Kabel öffnen' }))
  const lastDay = new Date(start)
  lastDay.setDate(lastDay.getDate() + 2)
  const last = screen.getByLabelText('Letzter Tag')
  fireEvent.change(last, { target: { value: '2020-01-01' } })
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }))
  expect(screen.getByRole('alert').textContent).toMatch(/nicht vor dem ersten/)
  fireEvent.change(last, { target: { value: lastDay.toLocaleDateString('sv-SE') } })
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }))
  end.setDate(end.getDate() + 2)
  await waitFor(() => expect(events[0]).toMatchObject({ ends_at: end.toISOString() }))
  await userEvent.click(screen.getByRole('button', { name: 'Lieferung Kabel öffnen' }))
  await userEvent.click(screen.getByRole('button', { name: 'Löschen' }))
  expect(await screen.findByText('Noch keine Einträge.')).toBeTruthy()
})

test('adds, changes and deletes a topic', async () => {
  vi.stubGlobal('confirm', () => true)
  let topics: object[] = []
  vi.mocked(fetch).mockImplementation(
    respond((path, init) => {
      if (!path.startsWith('/api/topics')) return undefined
      if (init?.method === 'DELETE') {
        topics = []
        return new Response(null, { status: 204 })
      }
      if (!init?.body) return Response.json(topics)
      topics = [{ id: 'topic', ...JSON.parse(String(init.body)) }]
      return Response.json(topics[0])
    }),
  )
  renderApp()
  await userEvent.click(await screen.findByRole('button', { name: 'Themen' }))
  await userEvent.type(screen.getByLabelText('Neues Thema: Name'), 'Kunden')
  await userEvent.click(screen.getByRole('button', { name: 'Anlegen' }))
  fireEvent.change(await screen.findByLabelText('Kunden: Farbe'), { target: { value: '#ffffff' } })
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }))
  expect(topics).toEqual([{ id: 'topic', name: 'Kunden', color: '#ffffff' }])
  await userEvent.click(screen.getByRole('button', { name: 'Kunden löschen' }))
  await waitFor(() => expect(screen.queryByLabelText('Kunden: Name')).toBeNull())
})

test('plans a post and approves it', async () => {
  vi.stubGlobal('confirm', () => true)
  const start = tomorrowAt(15)
  const posts: Record<string, unknown>[] = []
  vi.mocked(fetch).mockImplementation(
    respond(
      (path, init) => {
        if (path === '/api/connections') {
          return Response.json([{ id: 'page', account_name: 'muster' }])
        }
        if (path === '/api/agents/nova/posts') {
          const plan = JSON.parse(String(init?.body))
          posts.push({
            ...plan,
            id: 'post',
            agent_id: 'nova',
            account_name: 'muster',
            text: 'Es schneit',
            status: 'draft',
            error: null,
            link: null,
            image_url: '/bild.jpg',
          })
          return new Response(null, { status: 204 })
        }
        if (path === '/api/posts/post/approval') {
          posts[0].status = init?.method === 'DELETE' ? 'draft' : 'approved'
          return Response.json(posts[0])
        }
        if (path.startsWith('/api/posts?')) return Response.json(posts)
      },
      [NOVA],
    ),
  )
  renderApp()
  await userEvent.click(await screen.findByRole('button', { name: 'Neuer Eintrag' }))
  await userEvent.click(screen.getByRole('button', { name: 'Für KI-Mitarbeiter' }))
  await userEvent.type(await screen.findByLabelText('Thema'), 'Winter')
  const date = start.toLocaleDateString('sv-SE')
  fireEvent.change(screen.getByLabelText('Datum'), { target: { value: date } })
  fireEvent.change(screen.getByLabelText('Uhrzeit'), { target: { value: '15:00' } })
  expect(screen.queryByLabelText('Bis')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Speichern' }))
  // The dialog moves on to the day of the post.
  const review = await screen.findByRole('button', { name: 'Winter prüfen' })
  expect(sentBody('POST')).toEqual({
    connection_id: 'page',
    title: 'Winter',
    notes: '',
    scheduled_at: start.toISOString(),
  })
  await userEvent.click(review)
  await userEvent.click(screen.getByRole('button', { name: 'Freigeben' }))
  expect(await screen.findByText(/von selbst online/)).toBeTruthy()
  expect(posts[0].status).toBe('approved')
  await userEvent.click(screen.getByRole('button', { name: 'Freigabe zurückziehen' }))
  expect(await screen.findByRole('button', { name: 'Freigeben' })).toBeTruthy()
})

test('plans no post for an agent that may not write any', async () => {
  vi.mocked(fetch).mockImplementation(respond(undefined, [{ ...NOVA, writes_posts: false }]))
  renderApp()
  await userEvent.click(await screen.findByRole('button', { name: 'Neuer Eintrag' }))
  await userEvent.click(screen.getByRole('button', { name: 'Für KI-Mitarbeiter' }))
  expect(screen.getByText(/schalte das unter „Anpassen“ ein/)).toBeTruthy()
  expect(screen.queryByLabelText('Was soll passieren?')).toBeNull()
  expect(fetch).not.toHaveBeenCalledWith('/api/connections', expect.anything())
})

test('uploads files and explains which one failed', async () => {
  const stored: object[] = []
  const upload = vi.fn()
  vi.mocked(fetch).mockImplementation(async (path, init) => {
    if (!String(path).startsWith('/api/documents')) return respond(undefined, [NOVA])(path, init)
    if (path === '/api/documents/preise.txt/text') return Response.json({ text: 'Hallo' })
    // A file from before the originals were stored.
    if (path === '/api/documents/preise.txt/file') return Response.json({ url: null })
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

  await userEvent.click(screen.getByRole('button', { name: 'preise.txt ansehen' }))
  expect(await screen.findByText('Hallo')).toBeTruthy()
  expect(screen.getByText(/nur der Text gespeichert/)).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Schließen' }))
  expect(screen.queryByText('Hallo')).toBeNull()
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
