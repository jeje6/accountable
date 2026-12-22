import { BriefcaseBusiness, Building2, LayoutDashboard, SquareKanban, Users } from 'lucide-react'
import { NavLink } from 'react-router'

const SECTIONS = [
  { to: '/', label: 'Tableau de bord', Icon: LayoutDashboard },
  { to: '/organisations', label: 'Organisations', Icon: Building2 },
  { to: '/contacts', label: 'Contacts', Icon: Users },
  { to: '/affaires', label: 'Affaires', Icon: BriefcaseBusiness },
  { to: '/pipeline', label: 'Pipeline', Icon: SquareKanban },
]

export function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="wordmark">Accountable</div>
      <nav aria-label="Sections">
        {SECTIONS.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} end={to === '/'}>
            <Icon size={18} aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}
