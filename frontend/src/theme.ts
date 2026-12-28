import { useSyncExternalStore } from 'react'

export type Theme = 'system' | 'light' | 'dark'

const systemDark = () => matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  const system = systemDark()
  listeners.add(listener)
  system.addEventListener('change', listener)
  return () => {
    listeners.delete(listener)
    system.removeEventListener('change', listener)
  }
}

/** The choice is on the root element, where index.css reads it. public/theme.js restores it. */
function currentTheme(): Theme {
  return (document.documentElement.dataset.theme as Theme | undefined) ?? 'system'
}

function isDark(): boolean {
  const theme = currentTheme()
  return theme === 'system' ? systemDark().matches : theme === 'dark'
}

export function setTheme(theme: Theme) {
  if (theme === 'system') {
    delete document.documentElement.dataset.theme
    localStorage.removeItem('theme')
  } else {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('theme', theme)
  }
  listeners.forEach((listener) => listener())
}

export const useTheme = () => useSyncExternalStore(subscribe, currentTheme)
export const useIsDark = () => useSyncExternalStore(subscribe, isDark)
