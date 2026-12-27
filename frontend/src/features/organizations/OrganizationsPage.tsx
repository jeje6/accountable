import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { DataTable, compare, type Column } from '../../components/DataTable'
import { DeleteDialog } from '../../components/DeleteDialog'
import { AddButton, PageHeader } from '../../components/PageHeader'
import { QueryState } from '../../components/QueryState'
import { SearchBox, noResult } from '../../components/SearchBox'
import { useListParams } from '../../components/useListParams'
import { api, type Organization } from '../../lib/api'
import { money } from '../../lib/format'
import { matches } from '../../lib/search'
import { OrganizationForm } from './OrganizationForm'

const COLUMNS: Column<Organization>[] = [
  { id: 'nom', header: 'Nom', value: (o) => o.name, width: '21%' },
  { id: 'secteur', header: 'Secteur', value: (o) => o.industry },
  // Sans « https://www. », qui n'apprend rien et prend la place du nom.
  {
    id: 'site',
    header: 'Site web',
    value: (o) => o.website?.replace(/^https?:\/\/(www\.)?/i, '') ?? null,
    width: '20%',
  },
  {
    id: 'contacts',
    header: 'Contacts',
    value: (o) => o.contact_count,
    align: 'right',
    cell: (o) => <span className="num">{o.contact_count}</span>,
    width: '92px',
  },
  {
    id: 'affaires',
    header: 'Affaires ouvertes',
    value: (o) => o.open_deal_count,
    align: 'right',
    cell: (o) => <span className="num">{o.open_deal_count}</span>,
    width: '136px',
  },
  {
    id: 'valeur',
    header: 'Valeur ouverte',
    value: (o) => o.open_value,
    align: 'right',
    cell: (o) => <span className="num">{money(o.open_value)}</span>,
    width: '142px',
  },
]

export function OrganizationsPage() {
  const list = useListParams()
  const query = useQuery({
    queryKey: ['organizations'],
    queryFn: ({ signal }) => api.organizations(signal),
  })
  const [form, setForm] = useState<{ record?: Organization }>()
  const [deleting, setDeleting] = useState<Organization>()
  const rows = useMemo(
    () =>
      (query.data ?? [])
        .filter((o) => matches(list.search, [o.name, o.industry, o.website]))
        .sort((a, b) => compare(a.name, b.name)),
    [query.data, list.search],
  )
  return (
    <>
      <PageHeader title="Organisations">
        <AddButton onClick={() => setForm({})}>Nouvelle organisation</AddButton>
      </PageHeader>
      <section className="panel">
        <div className="toolbar">
          <SearchBox
            label="Rechercher une organisation"
            value={list.search}
            onChange={list.setSearch}
          />
        </div>
        <QueryState query={query}>
          {() => (
            <DataTable
              label="Organisations"
              columns={COLUMNS}
              rows={rows}
              href={(o) => `/organisations/${o.id}`}
              empty={noResult(list.search, 'Aucune organisation pour le moment')}
              sort={list.sort}
              onSort={list.setSort}
              onEdit={(record) => setForm({ record })}
              onDelete={setDeleting}
            />
          )}
        </QueryState>
      </section>
      {form && <OrganizationForm organization={form.record} onClose={() => setForm(undefined)} />}
      {deleting && (
        <DeleteDialog
          target={{ kind: 'organizations', id: deleting.id, name: deleting.name }}
          onClose={() => setDeleting(undefined)}
        />
      )}
    </>
  )
}
