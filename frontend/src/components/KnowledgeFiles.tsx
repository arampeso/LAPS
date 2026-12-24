import { type ChangeEvent, useCallback, useEffect, useState } from 'react'
import {
  deleteDocument,
  fetchDocuments,
  fetchDocumentText,
  type KnowledgeDocument,
  uploadDocument,
} from '../api.ts'

// Matches the backend. Vercel rejects larger requests before they reach it.
const MAX_FILE_SIZE = 4 * 1024 * 1024

function formatSize(bytes: number): string {
  const [value, unit] = bytes < 1024 * 1024 ? [bytes / 1024, 'KB'] : [bytes / 1024 / 1024, 'MB']
  return `${Math.max(value, 0.1).toLocaleString('de-DE', { maximumFractionDigits: 1 })} ${unit}`
}

interface Props {
  /** Without an agent, the files belong to the whole company. */
  agentId?: string
  description: string
}

export function KnowledgeFiles({ agentId, description }: Props) {
  const [documents, setDocuments] = useState<KnowledgeDocument[]>()
  const [errors, setErrors] = useState<string[]>([])
  const [uploading, setUploading] = useState('')
  const [opened, setOpened] = useState<{ id: string; text: string }>()

  const load = useCallback(
    () => fetchDocuments(agentId).then(setDocuments, (reason: Error) => setErrors([reason.message])),
    [agentId],
  )

  useEffect(() => {
    void load()
  }, [load])

  async function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const files = [...(input.files ?? [])]
    const failed: string[] = []
    setErrors([])
    for (const file of files) {
      setUploading(file.name)
      try {
        if (file.size > MAX_FILE_SIZE) throw new Error('Die Datei ist größer als 4 MB.')
        await uploadDocument(file, agentId)
      } catch (reason) {
        failed.push(`${file.name}: ${(reason as Error).message}`)
      }
    }
    // Allows choosing the same file again.
    input.value = ''
    setUploading('')
    setErrors(failed)
    await load()
  }

  async function handleOpen(id: string) {
    if (opened?.id === id) return setOpened(undefined)
    setErrors([])
    try {
      setOpened({ id, text: await fetchDocumentText(id) })
    } catch (reason) {
      setErrors([(reason as Error).message])
    }
  }

  async function handleDelete(document: KnowledgeDocument) {
    if (!window.confirm(`„${document.name}“ wirklich löschen?`)) return
    setErrors([])
    try {
      await deleteDocument(document.id)
      setDocuments((current) => current?.filter(({ id }) => id !== document.id))
    } catch (reason) {
      setErrors([(reason as Error).message])
    }
  }

  return (
    <>
      <section className="upload">
        <p>
          {description} Möglich sind PDF, Word, Excel, TXT, MD und CSV bis 4 MB.
        </p>
        <label className="button" aria-disabled={uploading !== ''}>
          Dateien hochladen
          <input
            type="file"
            multiple
            accept=".pdf,.docx,.xlsx,.txt,.md,.csv"
            disabled={uploading !== ''}
            onChange={handleUpload}
          />
        </label>
        <p role="status">{uploading && `${uploading} wird hochgeladen …`}</p>
        {errors.map((error) => (
          <p key={error} role="alert">
            {error}
          </p>
        ))}
        {!documents && errors.length > 0 && (
          <button
            className="button quiet"
            onClick={() => {
              setErrors([])
              void load()
            }}
          >
            Erneut versuchen
          </button>
        )}
      </section>
      {documents?.length === 0 && (
        <section className="empty">
          <h2>Noch kein Wissen hinterlegt</h2>
          <p>Lade die erste Datei hoch, um Fragen dazu stellen zu können.</p>
        </section>
      )}
      {documents && documents.length > 0 && (
        <ul className="files" aria-label="Dateien">
          {documents.map((document) => (
            <li key={document.id}>
              <div>
                <strong>{document.name}</strong>
                <span>
                  {formatSize(document.size)}, hochgeladen am{' '}
                  {new Date(document.created_at).toLocaleDateString('de-DE')}
                </span>
              </div>
              <div className="actions">
                <button
                  className="button quiet"
                  aria-expanded={opened?.id === document.id}
                  aria-label={`${document.name} ansehen`}
                  onClick={() => handleOpen(document.id)}
                >
                  {opened?.id === document.id ? 'Schließen' : 'Ansehen'}
                </button>
                <button
                  className="button quiet"
                  aria-label={`${document.name} löschen`}
                  onClick={() => handleDelete(document)}
                >
                  Löschen
                </button>
              </div>
              {opened?.id === document.id && (
                <section className="file-text" aria-label={`Inhalt von ${document.name}`}>
                  <p>Das ist der Text, den LAPS aus der Datei gelesen hat.</p>
                  {/* Can be focused, so the keyboard can scroll it. */}
                  <pre tabIndex={0}>{opened.text}</pre>
                </section>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
