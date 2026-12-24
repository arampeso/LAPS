import { useCallback, useEffect, useState } from 'react'
import {
  type Agent,
  type Connection,
  deleteConnection,
  fetchConnections,
  fetchPosts,
  type Post,
} from '../api.ts'
import { ConnectInstagram } from './ConnectInstagram.tsx'
import { PostCard } from './PostCard.tsx'

export function Connections({ agent }: { agent: Agent }) {
  const [connections, setConnections] = useState<Connection[]>()
  const [posts, setPosts] = useState<Post[]>([])
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  const load = useCallback(
    () =>
      Promise.all([fetchConnections(agent.id), fetchPosts(agent.id)]).then(
        ([loaded, loadedPosts]) => {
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
    const question = `Instagram-Konto „${connection.account_name}“ trennen? Seine Beiträge verschwinden aus LAPS, bleiben aber online.`
    if (window.confirm(question)) void run(() => deleteConnection(connection.id))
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
          Für diese Instagram-Konten schreibt {agent.name} Beiträge. Es muss ein professionelles
          Konto sein (Business oder Creator).
        </p>
        {connections.length > 0 && (
          <ul className="files" aria-label="Konten">
            {connections.map((connection) => (
              <li key={connection.id}>
                <div>
                  <strong>{connection.account_name}</strong>
                  <span>Instagram</span>
                </div>
                <button
                  className="button quiet"
                  disabled={pending}
                  aria-label={`${connection.account_name} trennen`}
                  onClick={() => handleDelete(connection)}
                >
                  Trennen
                </button>
              </li>
            ))}
          </ul>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
      <ConnectInstagram agent={agent} onConnected={load} />
      {connections.length > 0 && (
        <section className="connections">
          <h2>Beiträge</h2>
          {posts.length === 0 && (
            <p>
              Noch keine Beiträge. Bitte {agent.name} im Chat darum, zum Beispiel: „Schreib einen
              Instagram-Beitrag über unsere neuen Öffnungszeiten.“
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
