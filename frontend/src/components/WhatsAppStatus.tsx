import { useEffect, useState } from 'react'
import { PhoneTransfer } from './PhoneTransfer.tsx'

export function WhatsAppStatus({ includeText }: { includeText: boolean }) {
  const [text, setText] = useState('')
  const [selection, setSelection] = useState<{ file: File; url: string }>()
  const media = selection?.file
  const preview = selection?.url
  const [message, setMessage] = useState('')
  const [sharing, setSharing] = useState(false)

  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview)
  }, [preview])

  const video = media?.type === 'video/mp4'
  const label = video ? 'Video' : 'Bild'
  const caption = text.trim()
  const payload: ShareData = {}
  if (media) payload.files = [media]
  if (caption && (!media || includeText)) payload.text = caption
  const ready = Boolean(media || caption)
  const supported = typeof navigator.share === 'function' &&
    (!ready || (navigator.canShare ? navigator.canShare(payload) : !media))

  async function share() {
    setMessage('')
    setSharing(true)
    try {
      await navigator.share(payload)
      setMessage('Prüfe in WhatsApp, ob dein Status veröffentlicht wurde.')
    } catch (error) {
      setMessage(error instanceof Error && error.name === 'AbortError'
        ? 'Teilen abgebrochen.'
        : 'Teilen fehlgeschlagen. Kopiere den Text oder lade die Datei herunter.')
    } finally {
      setSharing(false)
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(caption)
      setMessage('Text kopiert.')
    } catch {
      setMessage('Markiere den Text im Feld und kopiere ihn manuell.')
    }
  }

  return (
    <section className="whatsapp-panel">
      <h2>Status vorbereiten</h2>
      <small>Der Entwurf bleibt nur bis zum Verlassen der Araz-Ansicht erhalten. Es wird nichts automatisch gesendet.</small>
      <label>Status-Text
        <textarea rows={4} value={text} placeholder="Was möchtest du teilen?"
          onChange={e => { setText(e.target.value); setMessage('') }} />
      </label>
      <label>Bild oder Video auswählen (JPG, PNG, MP4)
        <input type="file" accept="image/jpeg,image/png,video/mp4" onChange={e => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          if (!['image/jpeg', 'image/png', 'video/mp4'].includes(file.type)) {
            setMessage('Wähle ein JPG, PNG oder MP4.')
            return
          }
          setSelection({ file, url: URL.createObjectURL(file) })
          setMessage('')
        }} />
      </label>
      {media && preview && (
        <>
          {video ? (
            <video src={preview} controls playsInline preload="metadata" aria-label="Videovorschau"
              onError={() => setMessage('Keine Videovorschau möglich. Prüfe das MP4 auf deinem Handy.')} />
          ) : (
          <img src={preview} alt="Vorschau des Statusbilds" onError={() => {
            setSelection(undefined)
            setMessage('Dieses Bild lässt sich nicht öffnen.')
          }} />
          )}
          <div className="actions">
            <a className="button quiet" href={preview} download={media.name}>{label} herunterladen</a>
            <button className="button quiet" onClick={() => { setSelection(undefined); setMessage('') }}>{label} entfernen</button>
          </div>
        </>
      )}
      {ready && !supported && typeof navigator.share === 'function' && (
        <p>Dein Browser kann diese Auswahl nicht teilen. Übertrage Datei und Text getrennt.</p>
      )}
      <div className="actions">
        <button className="button" disabled={!ready || !supported || sharing} onClick={share}>
          Teilen-Menü öffnen
        </button>
        <button className="button quiet" disabled={!caption} onClick={copy}>Text kopieren</button>
      </div>
      <p role="status">{message}</p>
      {import.meta.env.DEV && ready && (
        <PhoneTransfer key={JSON.stringify([caption, preview, includeText])}
          text={caption} media={media} includeText={includeText} />
      )}
    </section>
  )
}
