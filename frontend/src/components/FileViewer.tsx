import { useEffect, useRef, useState } from 'react'
import { fetchDocumentFile, fetchDocumentText, type KnowledgeDocument } from '../api.ts'
import { drawFile, isPlainText } from '../preview.ts'

interface Props {
  document: KnowledgeDocument
  onClose: () => void
}

/** Shows a file as it looks, and the text the agents know from it. */
export function FileViewer({ document, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const page = useRef<HTMLDivElement>(null)
  const [text, setText] = useState('')
  const [download, setDownload] = useState('')
  const [showText, setShowText] = useState(false)
  const [notice, setNotice] = useState('Die Datei wird geöffnet …')
  const { id, name } = document

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  useEffect(() => {
    let closed = false
    const cleanups: (() => void)[] = []

    async function open() {
      const [loadedText, file] = await Promise.all([fetchDocumentText(id), fetchDocumentFile(id)])
      if (closed) return
      setText(loadedText)
      if (!file) {
        setShowText(true)
        setNotice(
          'Von dieser Datei ist nur der Text gespeichert. Lade sie neu hoch, um sie im Original zu sehen.',
        )
        return
      }
      const url = URL.createObjectURL(file)
      cleanups.push(() => URL.revokeObjectURL(url))
      setDownload(url)
      if (isPlainText(name)) {
        setShowText(true)
      } else {
        try {
          const clean = await drawFile(name, file, page.current!)
          if (closed) return clean()
          cleanups.push(clean)
        } catch {
          setShowText(true)
          setNotice('Diese Datei lässt sich hier nicht darstellen. Du kannst sie herunterladen.')
          return
        }
      }
      setNotice('')
    }

    open().catch((reason: Error) => !closed && setNotice(reason.message))
    return () => {
      closed = true
      for (const clean of cleanups) clean()
    }
  }, [id, name])

  const hasLayout = download !== '' && !isPlainText(name)
  return (
    <dialog ref={dialog} className="viewer" aria-label={name} onClose={onClose}>
      <header>
        <h2>{name}</h2>
        <div className="actions">
          {hasLayout && !notice && (
            <button className="button quiet" onClick={() => setShowText(!showText)}>
              {showText ? 'Original zeigen' : 'Text für die KI zeigen'}
            </button>
          )}
          {download && (
            <a className="button quiet file-button" href={download} download={name}>
              Herunterladen
            </a>
          )}
          <button className="button" onClick={() => dialog.current?.close()}>
            Schließen
          </button>
        </div>
      </header>
      <p role="status">{notice}</p>
      <div ref={page} className="viewer-page" hidden={showText} />
      {/* Can be focused, so the keyboard can scroll it. */}
      {showText && text && <pre tabIndex={0}>{text}</pre>}
    </dialog>
  )
}
