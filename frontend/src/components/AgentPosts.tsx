import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { type Agent, fetchPosts, type Post } from '../api.ts'
import { PostCard } from './PostCard.tsx'

/** The posts an agent has written. */
export function AgentPosts({ agent }: { agent: Agent }) {
  const [posts, setPosts] = useState<Post[]>()
  const [error, setError] = useState('')

  const load = useCallback(
    () => fetchPosts(agent.id).then(setPosts, (reason: Error) => setError(reason.message)),
    [agent.id],
  )

  useEffect(() => {
    void load()
  }, [load])

  return (
    <section className="connections">
      {error && (
        <>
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
        </>
      )}
      {!agent.writes_posts && (
        <p>
          {agent.name} schreibt zurzeit keine Beiträge. Einschalten kannst du das unter{' '}
          <Link to={`/team/${agent.id}/einstellungen`}>Anpassen</Link>.
        </p>
      )}
      {agent.writes_posts && posts?.length === 0 && (
        <p>
          Noch keine Beiträge. Bitte {agent.name} im Chat darum, zum Beispiel: „Schreib einen
          Instagram-Beitrag über unsere neuen Öffnungszeiten.“ Dafür muss in den{' '}
          <Link to="/einstellungen">Einstellungen</Link> ein Instagram-Konto verbunden sein.
        </p>
      )}
      {posts && posts.length > 0 && (
        <ul className="posts" aria-label="Beiträge">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} onChanged={load} />
          ))}
        </ul>
      )}
    </section>
  )
}
