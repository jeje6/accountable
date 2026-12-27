import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../lib/api'

/** Montre les données dès qu'elles sont là, sinon le chargement ou l'erreur. */
export function QueryState<T>({
  query,
  children,
}: {
  query: UseQueryResult<T>
  children: (data: T) => ReactNode
}) {
  if (query.data !== undefined) return children(query.data)
  if (query.isPending)
    return (
      <p className="empty" role="status">
        Chargement…
      </p>
    )
  const missing = query.error instanceof ApiError && query.error.status === 404
  return (
    <div className="empty failure" role="alert">
      {query.error?.message}
      {missing ? (
        <Link to="/" className="btn quiet small">
          Retour au tableau de bord
        </Link>
      ) : (
        <button type="button" className="btn quiet small" onClick={() => void query.refetch()}>
          Réessayer
        </button>
      )}
    </div>
  )
}
