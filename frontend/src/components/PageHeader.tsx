import { ChevronLeft, Plus } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router'

export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} | Accountable`
  }, [title])
}

interface Props {
  title: string
  back?: { to: string; label: string }
  badges?: ReactNode
  children?: ReactNode
}

export function PageHeader({ title, back, badges, children }: Props) {
  usePageTitle(title)
  return (
    <header className="page-header">
      <div>
        {back && (
          <Link to={back.to} className="link crumb">
            <ChevronLeft size={16} aria-hidden />
            {back.label}
          </Link>
        )}
        <div className="title-line">
          <h1>{title}</h1>
          {badges}
        </div>
      </div>
      <div className="actions">{children}</div>
    </header>
  )
}

export function AddButton({
  children,
  onClick,
  small,
}: {
  children: string
  onClick: () => void
  small?: boolean
}) {
  return (
    <button type="button" className={small ? 'btn quiet small' : 'btn'} onClick={onClick}>
      <Plus size={16} aria-hidden />
      {children}
    </button>
  )
}
