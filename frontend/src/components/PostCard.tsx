import { type ChangeEvent, useState } from 'react'
import {
  approvePost,
  deletePost,
  type Post,
  publishPost,
  updatePost,
  uploadPostImage,
  withdrawApproval,
} from '../api.ts'
import { formatMoment, fromField, toField } from '../dates.ts'
import { prepareImage } from '../image.ts'

// The same limit as in the backend.
const MAX_LENGTH = 2200
const STATES = {
  draft: 'Entwurf',
  approved: 'Freigegeben',
  publishing: 'Unklar',
  published: 'Veröffentlicht',
}

interface Props {
  post: Post
  onChanged: () => Promise<void>
}

export function PostCard({ post, onChanged }: Props) {
  const [text, setText] = useState(post.text)
  const [moment, setMoment] = useState(post.scheduled_at ? toField(post.scheduled_at) : '')
  const [error, setError] = useState(post.error ?? '')
  const [pending, setPending] = useState('')
  const isDraft = post.status === 'draft'
  const isPlanned = post.scheduled_at !== null
  const needsImage = !post.image_url
  const isIncomplete = !text.trim() || (isPlanned && !moment)
  const isUnchanged =
    text === post.text && (!isPlanned || moment === toField(post.scheduled_at!))

  async function run(label: string, action: () => Promise<unknown>) {
    setError('')
    setPending(label)
    try {
      await action()
    } catch (reason) {
      setError((reason as Error).message)
    }
    // Also after an error, because the state of the post may have changed.
    await onChanged()
    setPending('')
  }

  function handleImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    void run('Bild wird hochgeladen …', async () =>
      uploadPostImage(post.id, await prepareImage(file)),
    )
  }

  function handlePublish() {
    if (!window.confirm(`Jetzt öffentlich auf Instagram („${post.account_name}“) posten?`)) return
    void run('Wird veröffentlicht …', () => publishPost(post.id, text))
  }

  function handleApprove() {
    const start = fromField(moment)
    const question = `Freigeben? Der Beitrag geht am ${formatMoment(start)} von selbst auf Instagram („${post.account_name}“) online.`
    if (!window.confirm(question)) return
    void run('Wird freigegeben …', () => approvePost(post.id, text, start))
  }

  function handleDelete() {
    const question = isDraft || post.status === 'approved'
      ? 'Entwurf löschen?'
      : `Beitrag aus LAPS entfernen? Auf Instagram bleibt er bestehen.`
    if (window.confirm(question)) void run('Wird gelöscht …', () => deletePost(post.id))
  }

  return (
    <li className="post">
      <p className="post-head">
        <strong>{post.account_name}</strong> auf Instagram
        <span className={`state ${post.status}`}>
          {isDraft && isPlanned ? 'Wartet auf Freigabe' : STATES[post.status]}
        </span>
      </p>
      {post.image_url && <img src={post.image_url} alt="Bild des Beitrags" />}
      {isDraft ? (
        <textarea
          aria-label="Text des Beitrags"
          rows={6}
          maxLength={MAX_LENGTH}
          value={text}
          disabled={pending !== ''}
          onChange={(event) => setText(event.target.value)}
        />
      ) : (
        <p className="post-text">{post.text}</p>
      )}
      {isDraft && isPlanned && (
        <label>
          Geht online am
          <input
            type="datetime-local"
            value={moment}
            disabled={pending !== ''}
            onChange={(event) => setMoment(event.target.value)}
          />
        </label>
      )}
      {post.status === 'approved' && (
        <p>Geht am {formatMoment(post.scheduled_at!)} von selbst online.</p>
      )}
      {post.status === 'publishing' && !pending && (
        <p>
          Es ist unklar, ob dieser Beitrag online ist. Sieh auf Instagram nach, bevor du ihn neu
          schreiben lässt.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        {isDraft && (
          <>
            <button
              className="button"
              disabled={pending !== '' || needsImage || isIncomplete}
              onClick={isPlanned ? handleApprove : handlePublish}
            >
              {isPlanned ? 'Freigeben' : 'Veröffentlichen'}
            </button>
            <button
              className="button quiet"
              disabled={pending !== '' || isUnchanged || isIncomplete}
              onClick={() =>
                run('Wird gespeichert …', () =>
                  updatePost(post.id, text, isPlanned ? fromField(moment) : null),
                )
              }
            >
              {isPlanned ? 'Speichern' : 'Text speichern'}
            </button>
            <label className="button quiet file-button" aria-disabled={pending !== ''}>
              {post.image_url ? 'Bild ersetzen' : 'Bild hinzufügen'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={pending !== ''}
                onChange={handleImage}
              />
            </label>
          </>
        )}
        {post.status === 'approved' && (
          <button
            className="button quiet"
            disabled={pending !== ''}
            onClick={() => run('Wird zurückgezogen …', () => withdrawApproval(post.id))}
          >
            Freigabe zurückziehen
          </button>
        )}
        {post.link && (
          <a className="button quiet file-button" href={post.link} target="_blank" rel="noreferrer">
            Ansehen
          </a>
        )}
        <button className="button quiet" disabled={pending !== ''} onClick={handleDelete}>
          Löschen
        </button>
      </div>
      {isDraft && needsImage && <p>Instagram braucht ein Bild, bevor du {isPlanned ? 'freigeben' : 'veröffentlichen'} kannst.</p>}
      <p role="status">{pending}</p>
    </li>
  )
}
