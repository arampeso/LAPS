import type { Agent } from '../api.ts'

const COLORS = 6

/** Every agent keeps its color, because it only depends on the id. */
export function Avatar({ agent }: { agent: Agent }) {
  const sum = [...agent.id].reduce((total, letter) => total + letter.charCodeAt(0), 0)
  return (
    <span className={`avatar color-${sum % COLORS}`} aria-hidden="true">
      {[...agent.name][0].toUpperCase()}
    </span>
  )
}
