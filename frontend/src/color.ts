import type { Agent, Topic } from './api.ts'

const COLORS = 6

/** Every agent keeps its color, because it only depends on the id. */
export function agentColor(agent: Agent): string {
  const sum = [...agent.id].reduce((total, letter) => total + letter.charCodeAt(0), 0)
  return `color-${sum % COLORS}`
}

// Stronger than the colors of the agents, so both stay easy to tell apart.
const TOPIC_COLORS = [
  '#c2410c',
  '#237032',
  '#1864ab',
  '#a61e4d',
  '#5f3dc4',
  '#0b7285',
  '#846358',
  '#495057',
]

/** Suggests a color that no topic has yet. */
export function nextTopicColor(topics: Topic[]): string {
  const used = new Set(topics.map(({ color }) => color))
  return TOPIC_COLORS.find((color) => !used.has(color)) ?? TOPIC_COLORS[0]
}

/** Dark or white, whichever is easier to read on the color (contrast as in WCAG). */
export function textColor(color: string): string {
  const [red, green, blue] = [1, 3, 5].map(
    (start) => (parseInt(color.slice(start, start + 2), 16) / 255) ** 2.2,
  )
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue > 0.19 ? '#101418' : '#ffffff'
}
