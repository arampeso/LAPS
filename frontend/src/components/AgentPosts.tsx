import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { type Agent, fetchPosts, type Post } from '../api.ts'
import { NewPost } from './NewPost.tsx'
import { PostCard } from './PostCard.tsx'

/** The posts of an agent, written by the agent or by a person. */
export function AgentPosts({ agent }: { agent: Agent }) {
  const [posts, setPosts] = useState<Post[]>()
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(false)
  /** Why a new post is not online. It is in the list as a draft then. */
  const [failure, setFailure] = useState('')

  const load = useCallback(
    () => fetchPosts(agent.id).then(setPosts, (reason: Error) => setError(reason.message)),
    [agent.id],
  )

  useEffect(() => {
    void load()
  }, [load])

  async function handleSaved(problem: string) {
    setAdding(false)
    setFailure(problem)
    await load()
  }

  return (
    <section className="connections">
      <button
        className="button"
        onClick={() => {
          setFailure('')
          setAdding(true)
        }}
      >
        Neuer Beitrag
      </button>
      {adding && (
        <NewPost agent={agent} onClose={() => setAdding(false)} onSaved={handleSaved} />
      )}
      {failure && <p role="alert">{failure}</p>}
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
          Noch keine Beiträge. Schreib selbst einen oder bitte {agent.name} im Chat darum, zum
          Beispiel: „Schreib einen Instagram-Beitrag über unsere neuen Öffnungszeiten.“ Dafür
          muss in den{' '}
          <Link to="/einstellungen/plattformen">Einstellungen unter Plattformen</Link> ein Instagram-Konto verbunden sein.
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
