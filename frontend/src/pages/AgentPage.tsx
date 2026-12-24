import { useState } from 'react'
import { Navigate, NavLink, useNavigate, useParams } from 'react-router'
import { type Agent, deleteAgent, updateAgent } from '../api.ts'
import { AgentForm } from '../components/AgentForm.tsx'
import { Chat } from '../components/Chat.tsx'
import { KnowledgeFiles } from '../components/KnowledgeFiles.tsx'

interface Props {
  agents: Agent[]
  onSaved: (agent: Agent) => void
  onDeleted: (id: string) => void
}

export function AgentPage({ agents, onSaved, onDeleted }: Props) {
  const { agentId, tab } = useParams()
  const agent = agents.find(({ id }) => id === agentId)
  if (!agent) return <Navigate to="/" replace />

  const path = `/team/${agent.id}`
  return (
    <>
      <header>
        <h1>{agent.name}</h1>
        {agent.role && <p className="subtitle">{agent.role}</p>}
      </header>
      <nav className="tabs" aria-label={agent.name}>
        <NavLink to={path} end>
          Chat
        </NavLink>
        <NavLink to={`${path}/wissen`}>Eigenes Wissen</NavLink>
        <NavLink to={`${path}/einstellungen`}>Anpassen</NavLink>
      </nav>
      {/* Stays in the page while another tab is open, so the conversation is kept. */}
      <div className="chat" hidden={tab !== undefined}>
        <Chat key={agent.id} agent={agent} />
      </div>
      {tab === 'wissen' && (
        <KnowledgeFiles
          key={agent.id}
          agentId={agent.id}
          description={`Diese Dateien kennt nur ${agent.name}. Das Wissen der Firma kommt automatisch dazu.`}
        />
      )}
      {tab === 'einstellungen' && (
        <>
          <AgentForm
            key={agent.id}
            agent={agent}
            submitLabel="Speichern"
            onSubmit={async (details) => onSaved(await updateAgent(agent.id, details))}
          />
          <DeleteAgent key={`delete-${agent.id}`} agent={agent} onDeleted={onDeleted} />
        </>
      )}
    </>
  )
}

function DeleteAgent({ agent, onDeleted }: { agent: Agent; onDeleted: Props['onDeleted'] }) {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function handleDelete() {
    const question = `${agent.name} mit allen eigenen Dateien löschen? Das Wissen der Firma bleibt.`
    if (!window.confirm(question)) return
    setError('')
    setPending(true)
    try {
      await deleteAgent(agent.id)
      await navigate('/')
      onDeleted(agent.id)
    } catch (reason) {
      setError((reason as Error).message)
      setPending(false)
    }
  }

  return (
    <div>
      {error && <p role="alert">{error}</p>}
      <button className="button quiet" disabled={pending} onClick={handleDelete}>
        KI-Mitarbeiter löschen
      </button>
    </div>
  )
}
