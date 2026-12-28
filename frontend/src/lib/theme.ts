import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

/** Lue aussi par le petit script d'index.html, qui pose le mode avant la première image. */
const KEY = 'accountable-theme'

const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Le mode affiché : l'attribut de <html> fait foi, les couleurs de tokens.css en dépendent. */
export const currentTheme = (): Theme =>
  document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'

export function toggleTheme() {
  const next = currentTheme() === 'dark' ? 'light' : 'dark'
  document.documentElement.dataset.theme = next
  try {
    localStorage.setItem(KEY, next)
  } catch {
    // Stockage bloqué ou plein : le mode change quand même, jusqu'au rechargement.
  }
  listeners.forEach((listener) => listener())
}

export const useTheme = () => useSyncExternalStore(subscribe, currentTheme)
