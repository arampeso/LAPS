import { Link } from 'react-router'
import type { Agent } from '../api.ts'
import { Avatar } from '../components/Avatar.tsx'
import { Calendar } from '../components/Calendar.tsx'
import { DeleteAgent } from '../components/DeleteAgent.tsx'
import { Icon } from '../components/Icon.tsx'

interface Props {
  agents: Agent[]
  companyName: string
  onDeleted: (id: string) => void
}

export function TeamPage({ agents, companyName, onDeleted }: Props) {
  return (
    <>
      <header>
        <h1>Unternehmen</h1>
        <p className="subtitle">
          {agents.length ? `Die KI-Mitarbeiter von ${companyName}` : 'Noch keine KI-Mitarbeiter'}
        </p>
      </header>
      <ul className="team">
        {agents.map((agent) => (
          <li key={agent.id}>
            <Link className="block" to={`/team/${agent.id}`}>
              <Avatar agent={agent} />
              <strong>{agent.name}</strong>
              <span>{agent.role}</span>
              <span className="model">{agent.model ?? 'Noch kein Modell gewählt'}</span>
            </Link>
            <DeleteAgent agent={agent} label={<Icon name="delete" />} onDeleted={onDeleted} />
          </li>
        ))}
        <li>
          <Link className="block new" to="/team/neu">
            <Icon name="add" />
            KI-Mitarbeiter anlegen
          </Link>
        </li>
      </ul>
      <Calendar agents={agents} />
    </>
  )
}
