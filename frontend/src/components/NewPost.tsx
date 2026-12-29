import { type ChangeEvent, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import {
  type Agent,
  type Connection,
  createDraft,
  fetchConnections,
  MAX_POST_LENGTH,
  publishPost,
  uploadPostImage,
} from '../api.ts'
import { prepareImage } from '../image.ts'

interface Props {
  agent: Agent
  onClose: () => void
  /** Gets what went wrong after the draft was saved, or an empty text. */
  onSaved: (problem: string) => Promise<void>
}

/** A post written by a person, without the AI. */
export function NewPost({ agent, onClose, onSaved }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [connections, setConnections] = useState<Connection[]>()
  const [choice, setChoice] = useState('')
  const [image, setImage] = useState<{ file: File; url: string }>()
  const [text, setText] = useState('')
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState('')
  const account = connections?.find(({ id }) => id === choice) ?? connections?.[0]
  const canSave = pending === '' && account !== undefined && text.trim() !== ''

  useEffect(() => {
    dialog.current?.showModal()
    fetchConnections().then(setConnections, (reason: Error) => setError(reason.message))
  }, [])

  async function handleImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    setError('')
    try {
      const prepared = await prepareImage(file)
      setImage({ file: prepared, url: URL.createObjectURL(prepared) })
    } catch (reason) {
      setError((reason as Error).message)
    }
  }

  async function save(publish: boolean) {
    setAsking(false)
    setError('')
    setPending(publish ? 'Wird veröffentlicht …' : 'Wird gespeichert …')
    let id: string
    try {
      id = await createDraft(agent.id, account!.id, text)
    } catch (reason) {
      setError((reason as Error).message)
      setPending('')
      return
    }
    // From here on the draft is in the list. Trying again in this dialog would add another one.
    let problem = ''
    try {
      if (image) await uploadPostImage(id, image.file)
      if (publish) await publishPost(id, text)
    } catch (reason) {
      problem = (reason as Error).message
    }
    await onSaved(problem)
  }

  return (
    <dialog ref={dialog} className="day-dialog" aria-label="Neuer Beitrag" onClose={onClose}>
      {asking ? (
        <>
          <h2>Jetzt öffentlich posten?</h2>
          <p>
            Der Beitrag erscheint sofort auf Instagram bei <strong>{account?.account_name}</strong>.
          </p>
          <div className="actions">
            <button className="button" onClick={() => save(true)}>
              Ja, veröffentlichen
            </button>
            <button className="button quiet" onClick={() => setAsking(false)}>
              Zurück
            </button>
          </div>
        </>
      ) : (
        <form
          className="agent-form"
          onSubmit={(event) => {
            event.preventDefault()
            setAsking(true)
          }}
        >
          <h2>Neuer Beitrag</h2>
          {connections?.length === 0 && (
            <p>
              Verbinde zuerst in den <Link to="/einstellungen/plattformen">Einstellungen unter Plattformen</Link> ein
              Instagram-Konto.
            </p>
          )}
          {connections?.length === 1 && (
            <p>
              Für <strong>{account?.account_name}</strong> auf Instagram
            </p>
          )}
          {connections && connections.length > 1 && (
            <div>
              <label htmlFor="post-account">Instagram-Konto</label>
              <select
                id="post-account"
                value={account?.id}
                disabled={pending !== ''}
                onChange={(event) => setChoice(event.target.value)}
              >
                {connections.map(({ id, account_name }) => (
                  <option key={id} value={id}>
                    {account_name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <strong>Bild</strong>
            {image && <img src={image.url} alt="Bild des Beitrags" />}
            <label className="button quiet file-button" aria-disabled={pending !== ''}>
              {image ? 'Bild ersetzen' : 'Bild hinzufügen'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={pending !== ''}
                onChange={handleImage}
              />
            </label>
          </div>
          <div>
            <label htmlFor="post-text">Text</label>
            <textarea
              id="post-text"
              rows={5}
              maxLength={MAX_POST_LENGTH}
              value={text}
              disabled={pending !== ''}
              onChange={(event) => setText(event.target.value)}
            />
          </div>
          {!image && <p>Instagram braucht ein Bild. Ein Entwurf geht auch ohne.</p>}
          {error && <p role="alert">{error}</p>}
          <div className="actions">
            <button className="button" disabled={!canSave || !image}>
              Veröffentlichen
            </button>
            <button
              type="button"
              className="button quiet"
              disabled={!canSave}
              onClick={() => save(false)}
            >
              Als Entwurf speichern
            </button>
            <button
              type="button"
              className="button quiet"
              disabled={pending !== ''}
              onClick={() => dialog.current?.close()}
            >
              Abbrechen
            </button>
          </div>
          <p role="status">{pending}</p>
        </form>
      )}
    </dialog>
  )
}
