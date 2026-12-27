import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { DataTable } from '../../components/DataTable'
import { DeleteDialog } from '../../components/DeleteDialog'
import { AddButton, PageHeader } from '../../components/PageHeader'
import { QueryState } from '../../components/QueryState'
import { SearchBox, noResult } from '../../components/SearchBox'
import { useListParams } from '../../components/useListParams'
import { api, type Deal } from '../../lib/api'
import { STAGE_LABELS } from '../../lib/format'
import { matches } from '../../lib/search'
import { DealForm } from './DealForm'
import { DEAL_COLUMNS } from './columns'

export function DealsPage() {
  const list = useListParams()
  // L'API les donne déjà dans l'ordre par défaut : la date de clôture la plus proche d'abord.
  const query = useQuery({ queryKey: ['deals'], queryFn: ({ signal }) => api.deals(signal) })
  const [form, setForm] = useState<{ record?: Deal }>()
  const [deleting, setDeleting] = useState<Deal>()
  const rows = useMemo(
    () =>
      (query.data ?? []).filter((d) =>
        matches(list.search, [
          d.name,
          d.organization.name,
          d.contact?.name,
          STAGE_LABELS[d.stage],
          d.is_late ? 'En retard' : null,
        ]),
      ),
    [query.data, list.search],
  )
  return (
    <>
      <PageHeader title="Affaires">
        <AddButton onClick={() => setForm({})}>Nouvelle affaire</AddButton>
      </PageHeader>
      <section className="panel">
        <div className="toolbar">
          <SearchBox label="Rechercher une affaire" value={list.search} onChange={list.setSearch} />
        </div>
        <QueryState query={query}>
          {() => (
            <DataTable
              label="Affaires"
              columns={DEAL_COLUMNS}
              rows={rows}
              href={(d) => `/affaires/${d.id}`}
              empty={noResult(list.search, 'Aucune affaire pour le moment')}
              sort={list.sort}
              onSort={list.setSort}
              onEdit={(record) => setForm({ record })}
              onDelete={setDeleting}
            />
          )}
        </QueryState>
      </section>
      {form && <DealForm deal={form.record} onClose={() => setForm(undefined)} />}
      {deleting && (
        <DeleteDialog
          target={{ kind: 'deals', id: deleting.id, name: deleting.name }}
          onClose={() => setDeleting(undefined)}
        />
      )}
    </>
  )
}
