import type { Agent } from '../api.ts'
import { agentColor } from '../color.ts'

export function Avatar({ agent }: { agent: Agent }) {
  return (
    <span className={`avatar ${agentColor(agent)}`} aria-hidden="true">
      {[...agent.name][0].toUpperCase()}
    </span>
  )
}
