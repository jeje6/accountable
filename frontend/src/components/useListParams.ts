import type { SortingState } from '@tanstack/react-table'
import { useMemo } from 'react'
import { useSearchParams } from 'react-router'

/** Recherche, tri et filtre gardés dans l'adresse : une actualisation les conserve. */
export function useListParams() {
  const [params, setParams] = useSearchParams()
  const sortText = params.get('tri') ?? ''

  const sort = useMemo<SortingState>(() => {
    if (!sortText) return []
    const desc = sortText.startsWith('-')
    return [{ id: desc ? sortText.slice(1) : sortText, desc }]
  }, [sortText])

  function set(name: string, value: string) {
    setParams(
      (current) => {
        if (value) current.set(name, value)
        else current.delete(name)
        return current
      },
      { replace: true },
    )
  }

  return {
    search: params.get('q') ?? '',
    setSearch: (value: string) => set('q', value),
    sort,
    setSort: ([first]: SortingState) =>
      set('tri', first ? `${first.desc ? '-' : ''}${first.id}` : ''),
    status: params.get('statut') ?? '',
    setStatus: (value: string) => set('statut', value),
  }
}
