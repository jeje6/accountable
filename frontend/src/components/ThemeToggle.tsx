import { Moon, Sun } from 'lucide-react'
import { toggleTheme, useTheme } from '../lib/theme'

/** Passe du mode clair au mode sombre ; son nom est celui du mode à venir. */
export function ThemeToggle() {
  const dark = useTheme() === 'dark'
  const label = dark ? 'Mode clair' : 'Mode sombre'
  const Icon = dark ? Sun : Moon
  return (
    <button
      type="button"
      className="theme-toggle"
      title={label}
      aria-label={label}
      onClick={toggleTheme}
    >
      <Icon size={18} aria-hidden />
      {/* Masqué quand la barre latérale se réduit : il reste l'icône et l'infobulle. */}
      <span>{label}</span>
    </button>
  )
}
