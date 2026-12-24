import { useNavigate } from 'react-router'
import { type Agent, createAgent } from '../api.ts'
import { AgentForm } from '../components/AgentForm.tsx'

export function NewAgentPage({ onSaved }: { onSaved: (agent: Agent) => void }) {
  const navigate = useNavigate()
  return (
    <>
      <h1>KI-Mitarbeiter anlegen</h1>
      <AgentForm
        submitLabel="Anlegen"
        onSubmit={async (details) => {
          const agent = await createAgent(details)
          onSaved(agent)
          await navigate(`/team/${agent.id}`)
        }}
      />
    </>
  )
}
