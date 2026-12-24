// Draws files in the browser, so they never reach another service. The libraries are large and
// only loaded when somebody opens such a file.

const MAX_ROWS = 1000

export function fileType(name: string): string {
  return name.slice(name.lastIndexOf('.') + 1).toLowerCase()
}

/** Files without any layout. Their text already is the whole file. */
export function isPlainText(name: string): boolean {
  return ['txt', 'md', 'csv'].includes(fileType(name))
}

/** Draws a file into the element and returns how to clean up. */
export async function drawFile(name: string, file: Blob, target: HTMLElement): Promise<() => void> {
  if (fileType(name) === 'pdf') return drawPdf(file, target)
  // Keeps the styles of the file and of the website apart.
  const host = document.createElement('div')
  host.style.all = 'initial'
  target.replaceChildren(host)
  const page = document.createElement('div')
  host.attachShadow({ mode: 'open' }).append(page)
  let clean = () => {}
  if (fileType(name) === 'docx') await drawWord(file, page)
  else if (fileType(name) === 'pptx') clean = await drawSlides(file, page)
  else if (fileType(name) === 'xlsx') await drawTables(file, page)
  else throw new Error('Diese Art von Datei lässt sich nicht anzeigen.')
  for (const link of page.querySelectorAll('a')) {
    const address = link.getAttribute('href') ?? ''
    if (/^(https?|mailto):/i.test(address)) {
      link.target = '_blank'
      link.rel = 'noreferrer'
    } else if (!address.startsWith('#')) {
      // Such a link could run a script.
      link.removeAttribute('href')
    }
  }
  return () => {
    clean()
    host.remove()
  }
}

function drawPdf(file: Blob, target: HTMLElement) {
  const url = URL.createObjectURL(new Blob([file], { type: 'application/pdf' }))
  const frame = document.createElement('iframe')
  frame.src = url
  frame.title = 'PDF'
  target.replaceChildren(frame)
  return () => {
    frame.remove()
    URL.revokeObjectURL(url)
  }
}

async function drawWord(file: Blob, page: HTMLElement) {
  const { renderAsync } = await import('docx-preview')
  // Alternative parts can hold a foreign website.
  await renderAsync(file, page, undefined, { renderAltChunks: false, useBase64URL: true })
  // Word takes its bullets from fonts that browsers do not have.
  for (const style of page.querySelectorAll('style')) {
    style.textContent = replaceBullets(style.textContent)
  }
  // Pages are as wide as paper, so a phone shows them smaller.
  const width = page.querySelector('section')?.offsetWidth ?? 0
  const space = page.getBoundingClientRect().width
  if (width > space) page.style.zoom = String(space / (width + 60))
}

const BULLETS: Record<string, string> = { '\uf0b7': '•', '\uf0a7': '▪', '\uf0d8': '➢', '\uf0fc': '✓' }

export function replaceBullets(text: string): string {
  return text.replace(/[\uf000-\uf0ff]/g, (sign) => BULLETS[sign] ?? '•')
}

async function drawSlides(file: Blob, page: HTMLElement) {
  const { PptxViewer, RECOMMENDED_ZIP_LIMITS } = await import('@aiden0z/pptx-renderer')
  const viewer = await PptxViewer.open(await file.arrayBuffer(), page, {
    zipLimits: RECOMMENDED_ZIP_LIMITS,
    externalMedia: 'block',
    pdfjs: false,
  })
  return () => viewer.destroy()
}

async function drawTables(file: Blob, page: HTMLElement) {
  const { default: readSheets } = await import('read-excel-file/browser')
  const style = document.createElement('style')
  style.textContent = `
    div { padding: 16px; color: #101418; font: 15px/1.4 system-ui, sans-serif; }
    table { border-collapse: collapse; margin-bottom: 24px; }
    td { padding: 6px 10px; border: 1px solid #d9dad8; vertical-align: top; }
  `
  page.append(style)
  for (const { sheet, data } of await readSheets(file)) {
    const title = document.createElement('h2')
    title.textContent = sheet
    const table = document.createElement('table')
    for (const values of data.slice(0, MAX_ROWS)) {
      const row = table.insertRow()
      for (const value of values) row.insertCell().textContent = formatCell(value)
    }
    page.append(title, table)
    if (data.length > MAX_ROWS) {
      const note = document.createElement('p')
      note.textContent = `Gezeigt werden die ersten ${MAX_ROWS} von ${data.length} Zeilen.`
      page.append(note)
    }
  }
}

export function formatCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  // Dates in Excel have no time zone.
  if (value instanceof Date) return value.toLocaleDateString('de-DE', { timeZone: 'UTC' })
  return typeof value === 'number' ? value.toLocaleString('de-DE') : String(value)
}
