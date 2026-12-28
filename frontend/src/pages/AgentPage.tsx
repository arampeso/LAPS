import { Navigate, NavLink, useParams } from 'react-router'
import { type Agent, updateAgent } from '../api.ts'
import { agentColor } from '../color.ts'
import { AgentForm } from '../components/AgentForm.tsx'
import { AgentPosts } from '../components/AgentPosts.tsx'
import { Avatar } from '../components/Avatar.tsx'
import { Chat } from '../components/Chat.tsx'
import { DeleteAgent } from '../components/DeleteAgent.tsx'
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
      <header className="agent-head">
        <Avatar agent={agent} />
        <div>
          <h1>{agent.name}</h1>
          {agent.role && <p className="subtitle">{agent.role}</p>}
        </div>
      </header>
      <nav className="tabs" aria-label={agent.name}>
        <NavLink to={path} end>
          Chat
        </NavLink>
        <NavLink to={`${path}/wissen`}>Eigenes Wissen</NavLink>
        <NavLink to={`${path}/beitraege`}>Beiträge</NavLink>
        <NavLink to={`${path}/einstellungen`}>Anpassen</NavLink>
      </nav>
      {/* Stays in the page while another tab is open, so the conversation is kept. */}
      <div className={`chat ${agentColor(agent)}`} hidden={tab !== undefined}>
        <Chat key={agent.id} agent={agent} />
      </div>
      {tab === 'wissen' && (
        <KnowledgeFiles
          key={agent.id}
          agentId={agent.id}
          description={`Diese Dateien kennt nur ${agent.name}. Das Wissen der Firma kommt automatisch dazu.`}
        />
      )}
      {tab === 'beitraege' && <AgentPosts key={agent.id} agent={agent} />}
      {tab === 'einstellungen' && (
        <>
          <AgentForm
            key={agent.id}
            agent={agent}
            submitLabel="Speichern"
            onSubmit={async (details) => onSaved(await updateAgent(agent.id, details))}
          />
          <DeleteAgent
            key={`delete-${agent.id}`}
            agent={agent}
            label="KI-Mitarbeiter löschen"
            onDeleted={onDeleted}
          />
        </>
      )}
    </>
  )
}
