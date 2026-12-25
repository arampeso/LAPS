import type { Agent } from './api.ts'

const COLORS = 6

/** Every agent keeps its color, because it only depends on the id. */
export function agentColor(agent: Agent): string {
  const sum = [...agent.id].reduce((total, letter) => total + letter.charCodeAt(0), 0)
  return `color-${sum % COLORS}`
}
