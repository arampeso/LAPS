import { useEffect, useRef, useState } from 'react'

interface Props {
  text: string
  media?: File
  includeText: boolean
}

interface Transfer {
  id: string
  modules: boolean[][]
}

function send(body: object, keepalive = false) {
  return fetch('/__phone', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    keepalive,
  })
}

function cancel(id: string) {
  void send({ cancel: id }, true).catch(() => {})
}

function readMedia(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

export function PhoneTransfer({ text, media, includeText }: Props) {
  const [transfer, setTransfer] = useState<Transfer>()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const pending = useRef<AbortController | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    pending.current = controller
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!transfer) return
    const stop = () => cancel(transfer.id)
    const timer = setTimeout(() => {
      setTransfer(undefined)
      setMessage('QR-Code abgelaufen. Erstelle bei Bedarf einen neuen.')
    }, 300000)
    window.addEventListener('pagehide', stop)
    return () => {
      window.removeEventListener('pagehide', stop)
      clearTimeout(timer)
      stop()
    }
  }, [transfer])

  async function create() {
    if ((media?.size ?? 0) > (media?.type === 'video/mp4' ? 20_000_000 : 5_000_000) || text.length > 10000) {
      setMessage('Bitte verwende höchstens 5 MB pro Bild, 20 MB pro Video und 10.000 Zeichen.')
      return
    }
    const signal = pending.current?.signal
    setBusy(true)
    setTransfer(undefined)
    setMessage('')
    try {
      const file = media && await readMedia(media)
      if (signal?.aborted) return
      const response = await send({ text, media: file, includeText })
      if (!response.ok) throw Error()
      const result: Transfer = await response.json()
      if (!signal?.aborted) setTransfer(result)
      else cancel(result.id)
    } catch {
      setMessage('Kein QR-Code verfügbar. Prüfe das WLAN und die lokale Vorschau.')
    } finally {
      setBusy(false)
    }
  }

  const size = (transfer?.modules.length ?? 0) + 8
  return (
    <section className="phone-transfer">
      <h3>Auf dem Handy öffnen</h3>
      <p>Verbinde beide Geräte mit demselben WLAN. Die Übertragung ist unverschlüsselt. Nutze nur ein vertrautes Netz und keine sensiblen Inhalte.</p>
      <div className="actions">
        <button className="button" disabled={busy} onClick={create}>
          {transfer ? 'Neuen QR-Code erstellen' : 'QR-Code erstellen'}
        </button>
        {transfer && <button className="button quiet" onClick={() => setTransfer(undefined)}>Freigabe beenden</button>}
      </div>
      {transfer && (
        <>
          <svg role="img" aria-label="QR-Code für den WhatsApp-Entwurf" viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges">
            <rect width={size} height={size} fill="white" />
            <path fill="black" d={transfer.modules.map((row, y) => row.map((dark, x) =>
              dark ? `M${x + 4} ${y + 4}h1v1h-1z` : '').join('')).join('')} />
          </svg>
          <p>Scanne den Code mit der Handykamera und öffne den Link. Wer den Code sieht, kann den Beitrag einmal innerhalb von 5 Minuten abrufen.</p>
        </>
      )}
      <p role="status">{message}</p>
    </section>
  )
}
