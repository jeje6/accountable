import { Briefcase, LayoutDashboard, SquareKanban, Users, createLucideIcon } from 'lucide-react'
import { NavLink } from 'react-router'
import { ThemeToggle } from './ThemeToggle'

/** L'immeuble de la maquette : Lucide a depuis redessiné le sien, avec une porte. */
const Building = createLucideIcon('building-floors', [
  ['path', { d: 'M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z', key: 'tower' }],
  ['path', { d: 'M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2', key: 'left' }],
  ['path', { d: 'M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2', key: 'right' }],
  ['path', { d: 'M10 6h4M10 10h4M10 14h4M10 18h4', key: 'floors' }],
])

const SECTIONS = [
  { to: '/', label: 'Tableau de bord', Icon: LayoutDashboard },
  { to: '/organisations', label: 'Organisations', Icon: Building },
  { to: '/contacts', label: 'Contacts', Icon: Users },
  { to: '/affaires', label: 'Affaires', Icon: Briefcase },
  { to: '/pipeline', label: 'Pipeline', Icon: SquareKanban },
]

export function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="wordmark">Accountable</div>
      <nav aria-label="Sections">
        {SECTIONS.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} aria-label={label}>
            <Icon size={18} aria-hidden />
            {/* Dans la barre d'onglets du téléphone, seul le premier mot tient. */}
            <span>
              {label.split(' ')[0]}
              <span className="rest">{label.slice(label.split(' ')[0].length)}</span>
            </span>
          </NavLink>
        ))}
      </nav>
      <ThemeToggle />
    </aside>
  )
}
