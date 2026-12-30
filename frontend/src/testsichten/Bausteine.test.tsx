/** @file Bausteine.test.tsx
 * @brief Prüft die Testansichten ohne externe Dienste.
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import AblaufTest from './AblaufTest.tsx'
import TabellenTest from './TabellenTest.tsx'
import MarkdownTest from './MarkdownTest.tsx'
import QrTest from './QrTest.tsx'
import ZuschnittTest from './ZuschnittTest.tsx'
import TextTest from './TextTest.tsx'
import KachelTest from './KachelTest.tsx'
import SortierTest from './SortierTest.tsx'
import { bereiche, ziele } from './katalog.ts'

/** @brief Sichert die vollständige Bedarfsliste und die Testverweise ab. */
test('ordnet alle 114 Wünsche und die weiteren Projektbausteine zu', () => {
  expect(bereiche.slice(0, 13).flatMap(bereich => bereich.eintraege)).toHaveLength(114)
  const alle = bereiche.flatMap(bereich => bereich.eintraege)
  expect(new Set(alle.map(e => e.name)).size).toBe(alle.length)
  const tests = alle.filter(e => e.stand === 'Testbar')
  expect(new Set(tests.map(e => e.ziel))).toEqual(new Set(Object.keys(ziele).filter(
    ziel => ziele[ziel as keyof typeof ziele].startsWith('/araz'),
  )))
  for (const eintrag of alle) {
    expect([eintrag.zweck, eintrag.ort, eintrag.ki, eintrag.beispiel].every(Boolean)).toBe(true)
    if (eintrag.regel === 'Gesperrt') expect(eintrag.quelle).toMatch(/^https:/)
  }
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** @brief Prüft die Startanordnung und das Rücksetzen der Kacheln. */
test('wechselt vom Vertrieb zum Marketing', async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  render(<KachelTest />)
  const angebote = screen.getByText('Offene Angebote').closest('.grid-stack-item')
  expect(angebote?.getAttribute('gs-y')).toBe('0')
  await userEvent.selectOptions(screen.getByLabelText('Vorlage'), 'Marketing')
  expect(screen.getByText('Offene Angebote').closest('.grid-stack-item')?.getAttribute('gs-y')).toBe('2')
  await userEvent.click(screen.getByText('Anordnung zurücksetzen'))
  expect(screen.getAllByText('Geplante Beiträge')).toHaveLength(1)
})

/** @brief Prüft Verschieben und Rücksetzen der Prioritäten. */
test('priorisiert Aufgaben und stellt die Ausgangsliste wieder her', async () => {
  render(<SortierTest />)
  await userEvent.click(screen.getByRole('button', { name: 'Kunden zurückrufen nach oben' }))
  expect(screen.getByText('1. Kunden zurückrufen')).toBeTruthy()
  await userEvent.click(screen.getByText('Reihenfolge zurücksetzen'))
  expect(screen.getByText('1. Angebot prüfen')).toBeTruthy()
})

/** @brief Prüft Sortierung, Seitenwechsel und Suche. */
test('zeigt die passenden Aufträge', async () => {
  render(<TabellenTest />)
  await userEvent.click(screen.getByText('Weiter'))
  expect(screen.getByText('Hafenblick')).toBeTruthy()
  await userEvent.click(screen.getByText('Firma'))
  await waitFor(() => expect(screen.getAllByRole('cell')[0].textContent).toBe('Bergblick'))
  await userEvent.type(screen.getByLabelText('Tabelle durchsuchen'), 'offen')
  expect(screen.getAllByRole('row')).toHaveLength(4)
})

/** @brief Prüft sichere Vorschau ohne eingebettete Bilder und Skripte. */
test('formatiert Markdown und blockiert externe Bilder und HTML', () => {
  render(<MarkdownTest />)
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '**Test** <script>test</script> ![Foto](https://example.org/a.png)' } })
  expect(screen.getByText('Test').tagName).toBe('STRONG')
  expect(screen.getByRole('article').querySelector('script,img')).toBeNull()
})

/** @brief Prüft das Anlegen und Zurücksetzen eines Schritts. */
test('bearbeitet den Ablaufplan', async () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  render(<AblaufTest />)
  await userEvent.type(screen.getByLabelText('Neuer Schritt'), 'Anrufen')
  await userEvent.click(screen.getByText('Schritt hinzufügen'))
  expect(screen.getByText('Anrufen')).toBeTruthy()
  await userEvent.click(screen.getByText('Zurücksetzen'))
  expect(screen.queryByText('Anrufen')).toBeNull()
})

/** @brief Prüft Dateikopf und Abmessungen des generierten QR-Codes. */
test('entfernt den alten QR-Code nach einer Textänderung', async () => {
  render(<QrTest />)
  await userEvent.click(screen.getByText('QR-Code erzeugen'))
  const link = await screen.findByRole<HTMLAnchorElement>('link', { name: 'PNG herunterladen' })
  expect(link.href).toMatch(/^data:image\/png;base64,/)
  expect(screen.getByRole<HTMLImageElement>('img').src).toBe(link.href)
  const daten = Uint8Array.from(atob(link.href.split(',')[1]), zeichen => zeichen.charCodeAt(0))
  expect([...daten.slice(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
  expect(new DataView(daten.buffer).getUint32(16)).toBe(768)
  expect(new DataView(daten.buffer).getUint32(20)).toBe(768)
  await userEvent.clear(screen.getByLabelText('Link oder Text'))
  expect(screen.queryByRole('img')).toBeNull()
})

/** @brief Prüft den Schutz vor ungeeigneten Dateien. */
test('lehnt Textdateien beim Bildzuschnitt ab', async () => {
  render(<ZuschnittTest />)
  fireEvent.change(screen.getByLabelText(/Bild auswählen/), { target: { files: [new File(['Text'], 'brief.txt')] } })
  expect(screen.getByRole('alert')).toBeTruthy()
})

/** @brief Verhindert einen Start der Texterkennung ohne Bild. */
test('wartet auf ein Dokument', () => {
  render(<TextTest />)
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Text erkennen' }).disabled).toBe(true)
})
