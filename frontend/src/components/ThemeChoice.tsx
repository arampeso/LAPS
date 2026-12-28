import { setTheme, type Theme, useTheme } from '../theme.ts'

const OPTIONS: { theme: Theme; label: string }[] = [
  { theme: 'system', label: 'Automatisch' },
  { theme: 'light', label: 'Hell' },
  { theme: 'dark', label: 'Dunkel' },
]

export function ThemeChoice() {
  const current = useTheme()
  return (
    <section className="theme-choice">
      <h2>Darstellung</h2>
      <div className="kind" role="group" aria-label="Darstellung">
        {OPTIONS.map(({ theme, label }) => (
          <button
            key={theme}
            type="button"
            aria-pressed={theme === current}
            onClick={() => setTheme(theme)}
          >
            {label}
          </button>
        ))}
      </div>
      <p>„Automatisch“ richtet sich nach deinem Gerät. Die Auswahl gilt nur in diesem Browser.</p>
    </section>
  )
}
