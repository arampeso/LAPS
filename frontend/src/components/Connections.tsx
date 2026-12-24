import { useCallback, useEffect, useState } from 'react'
import {
  type Agent,
  type Connection,
  deleteConnection,
  fetchConnections,
  fetchMetaApp,
  fetchPosts,
  type Post,
  setAutoPublish,
  startMetaLogin,
} from '../api.ts'
import { MetaAppForm } from './MetaAppForm.tsx'
import { PostCard } from './PostCard.tsx'

const PLATFORMS = { facebook: 'Facebook', instagram: 'Instagram' }

export function Connections({ agent }: { agent: Agent }) {
  const [connections, setConnections] = useState<Connection[]>()
  const [hasApp, setHasApp] = useState(false)
  const [posts, setPosts] = useState<Post[]>([])
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  const load = useCallback(
    () =>
      Promise.all([fetchConnections(agent.id), fetchPosts(agent.id), fetchMetaApp()]).then(
        ([loaded, loadedPosts, app]) => {
          setHasApp(app !== null)
          setConnections(loaded)
          setPosts(loadedPosts)
        },
        (reason: Error) => setError(reason.message),
      ),
    [agent.id],
  )

  useEffect(() => {
    void load()
  }, [load])

  async function run(action: () => Promise<unknown>) {
    setError('')
    setPending(true)
    try {
      await action()
      await load()
    } catch (reason) {
      setError((reason as Error).message)
    } finally {
      setPending(false)
    }
  }

  function handleDelete(connection: Connection) {
    const name = `${PLATFORMS[connection.platform]}-Konto „${connection.account_name}“`
    const question = `${name} trennen? Seine Beiträge verschwinden aus LAPS, bleiben aber online.`
    if (window.confirm(question)) void run(() => deleteConnection(connection.id))
  }

  function handleAutoPublish(connection: Connection, enabled: boolean) {
    const question = `${agent.name} darf dann auf „${connection.account_name}“ öffentlich posten, ohne dass jemand den Text vorher prüft. Einschalten?`
    if (enabled && !window.confirm(question)) return
    void run(() => setAutoPublish(connection.id, enabled))
  }

  if (!connections) {
    return error ? (
      <div>
        <p role="alert">{error}</p>
        <button
          className="button quiet"
          onClick={() => {
            setError('')
            void load()
          }}
        >
          Erneut versuchen
        </button>
      </div>
    ) : null
  }

  return (
    <>
      <section className="connections">
        <h2>Konten</h2>
        <p>
          Hier legst du fest, wo {agent.name} posten darf. Instagram geht nur mit einem
          professionellen Konto, das mit einer Facebook-Seite verknüpft ist.
        </p>
        {connections.length > 0 && (
          <ul className="files" aria-label="Konten">
            {connections.map((connection) => (
              <li key={connection.id}>
                <div>
                  <strong>{connection.account_name}</strong>
                  <span>{PLATFORMS[connection.platform]}</span>
                  {connection.platform === 'facebook' && (
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={connection.auto_publish}
                        disabled={pending}
                        onChange={(event) => handleAutoPublish(connection, event.target.checked)}
                      />
                      Ohne Freigabe posten
                    </label>
                  )}
                </div>
                <button
                  className="button quiet"
                  disabled={pending}
                  aria-label={`${connection.account_name} auf ${PLATFORMS[connection.platform]} trennen`}
                  onClick={() => handleDelete(connection)}
                >
                  Trennen
                </button>
              </li>
            ))}
          </ul>
        )}
        {error && <p role="alert">{error}</p>}
        {hasApp && (
          <button
            className="button"
            disabled={pending}
            onClick={() => run(async () => window.location.assign(await startMetaLogin(agent.id)))}
          >
            Facebook und Instagram verbinden
          </button>
        )}
      </section>
      {!hasApp && <MetaAppForm onSaved={load} />}
      {connections.length > 0 && (
        <section className="connections">
          <h2>Beiträge</h2>
          {posts.length === 0 && (
            <p>
              Noch keine Beiträge. Bitte {agent.name} im Chat darum, zum Beispiel: „Schreib einen
              Facebook-Beitrag über unsere neuen Öffnungszeiten.“
            </p>
          )}
          <ul className="posts" aria-label="Beiträge">
            {posts.map((post) => {
              const connection = connections.find(({ id }) => id === post.connection_id)
              return (
                connection && (
                  <PostCard
                    key={post.id}
                    post={post}
                    platform={connection.platform}
                    accountName={connection.account_name}
                    onChanged={load}
                  />
                )
              )
            })}
          </ul>
        </section>
      )}
    </>
  )
}
