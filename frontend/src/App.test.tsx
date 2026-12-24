import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { App } from './App.tsx'

const MIA = { name: 'Mia Muster', email: 'mia@example.com', company_name: 'Musterfirma' }

function mockApi(responses: Record<string, () => Response>) {
  vi.stubGlobal('fetch', vi.fn(async (path: string) => responses[path]()))
}

function renderApp(path = '/') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

test('shows the login first and the empty team after logging in', async () => {
  mockApi({
    '/api/auth/me': () => new Response(null, { status: 401 }),
    '/api/auth/login': () => Response.json(MIA),
  })
  renderApp()
  await userEvent.type(await screen.findByLabelText('E-Mail-Adresse'), MIA.email)
  await userEvent.type(screen.getByLabelText('Passwort'), 'geheim')
  await userEvent.click(screen.getByRole('button', { name: 'Anmelden' }))
  expect(await screen.findByText('Noch keine KI-Mitarbeiter')).toBeTruthy()
})

test('shows an error for wrong credentials and allows another try', async () => {
  mockApi({
    '/api/auth/me': () => new Response(null, { status: 401 }),
    '/api/auth/login': () => new Response(null, { status: 401 }),
  })
  renderApp()
  await userEvent.type(await screen.findByLabelText('E-Mail-Adresse'), MIA.email)
  await userEvent.type(screen.getByLabelText('Passwort'), 'falsch')
  const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Anmelden' })
  await userEvent.click(button)
  expect((await screen.findByRole('alert')).textContent).toContain('falsch')
  expect(button.disabled).toBe(false)
})

test('navigates between pages and logs out', async () => {
  mockApi({
    '/api/auth/me': () => Response.json(MIA),
    '/api/auth/logout': () => new Response(null, { status: 204 }),
  })
  renderApp()
  await userEvent.click(await screen.findByRole('link', { name: 'Wissen' }))
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Wissen')
  await userEvent.click(screen.getByRole('link', { name: 'Einstellungen' }))
  expect(screen.getByText(MIA.email)).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Abmelden' }))
  expect(await screen.findByRole('heading', { name: 'Anmelden' })).toBeTruthy()
})

test('offers a retry when the server is unreachable', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new TypeError()).mockResolvedValue(Response.json(MIA)))
  renderApp()
  await userEvent.click(await screen.findByRole('button', { name: 'Erneut versuchen' }))
  expect(await screen.findByText('Noch keine KI-Mitarbeiter')).toBeTruthy()
})
