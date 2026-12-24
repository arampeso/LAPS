import { Link } from 'react-router'
import type { Agent } from '../api.ts'

interface Props {
  agents: Agent[]
  companyName: string
}

export function TeamPage({ agents, companyName }: Props) {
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
