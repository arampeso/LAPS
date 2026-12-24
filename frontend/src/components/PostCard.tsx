import { type ChangeEvent, useState } from 'react'
import {
  deletePost,
  type Post,
  publishPost,
  updatePost,
  uploadPostImage,
} from '../api.ts'
import { prepareImage } from '../image.ts'

// The same limit as in the backend.
const MAX_LENGTH = 2200
const STATES = { draft: 'Entwurf', publishing: 'Unklar', published: 'Veröffentlicht' }

interface Props {
  post: Post
  accountName: string
  onChanged: () => Promise<void>
}

export function PostCard({ post, accountName, onChanged }: Props) {
  const [text, setText] = useState(post.text)
  const [error, setError] = useState(post.error ?? '')
  const [pending, setPending] = useState('')
  const isDraft = post.status === 'draft'
  const needsImage = !post.image_url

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
    if (!window.confirm(`Jetzt öffentlich auf Instagram („${accountName}“) posten?`)) return
    void run('Wird veröffentlicht …', () => publishPost(post.id, text))
  }

  function handleDelete() {
    const question = isDraft
      ? 'Entwurf löschen?'
      : `Beitrag aus LAPS entfernen? Auf Instagram bleibt er bestehen.`
    if (window.confirm(question)) void run('Wird gelöscht …', () => deletePost(post.id))
  }

  return (
    <li className="post">
      <p className="post-head">
        <strong>{accountName}</strong> auf Instagram
        <span className={`state ${post.status}`}>{STATES[post.status]}</span>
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
              disabled={pending !== '' || needsImage || !text.trim()}
              onClick={handlePublish}
            >
              Veröffentlichen
            </button>
            <button
              className="button quiet"
              disabled={pending !== '' || text === post.text || !text.trim()}
              onClick={() => run('Wird gespeichert …', () => updatePost(post.id, text))}
            >
              Text speichern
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
        {post.link && (
          <a className="button quiet file-button" href={post.link} target="_blank" rel="noreferrer">
            Ansehen
          </a>
        )}
        <button className="button quiet" disabled={pending !== ''} onClick={handleDelete}>
          Löschen
        </button>
      </div>
      {isDraft && needsImage && <p>Instagram braucht ein Bild, bevor du veröffentlichen kannst.</p>}
      <p role="status">{pending}</p>
    </li>
  )
}
