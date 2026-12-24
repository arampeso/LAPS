import { Link } from 'react-router'
import type { Agent } from '../api.ts'
import { DeleteAgent } from '../components/DeleteAgent.tsx'

interface Props {
  agents: Agent[]
  companyName: string
  onDeleted: (id: string) => void
}

export function TeamPage({ agents, companyName, onDeleted }: Props) {
  return (
    <>
      <header>
        <h1>Team</h1>
        <p className="subtitle">
          {agents.length ? `Die KI-Mitarbeiter von ${companyName}` : 'Noch keine KI-Mitarbeiter'}
        </p>
      </header>
      <ul className="team">
        {agents.map((agent) => (
          <li key={agent.id}>
            <Link className="block" to={`/team/${agent.id}`}>
              <span className="initial" aria-hidden="true">
                {[...agent.name][0].toUpperCase()}
              </span>
              <strong>{agent.name}</strong>
              <span>{agent.role}</span>
              <span className="model">{agent.model ?? 'Noch kein Modell gewählt'}</span>
            </Link>
            <DeleteAgent agent={agent} label="Löschen" onDeleted={onDeleted} />
          </li>
        ))}
        <li>
          <Link className="block new" to="/team/neu">
            KI-Mitarbeiter anlegen
          </Link>
        </li>
      </ul>
    </>
  )
}
