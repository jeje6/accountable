import { useQuery } from '@tanstack/react-query'
import { ToggleGroup } from 'radix-ui'
import { useMemo, useState } from 'react'
import { DataTable, compare } from '../../components/DataTable'
import { DeleteDialog } from '../../components/DeleteDialog'
import { AddButton, PageHeader } from '../../components/PageHeader'
import { QueryState } from '../../components/QueryState'
import { SearchBox, noResult } from '../../components/SearchBox'
import { useListParams } from '../../components/useListParams'
import { STATUSES, api, type Contact } from '../../lib/api'
import { STATUS_LABELS } from '../../lib/format'
import { matches } from '../../lib/search'
import { ContactForm } from './ContactForm'
import { CONTACT_COLUMNS } from './columns'

const ALL = 'tous'
const FILTERS = [ALL, ...STATUSES] as const

const withStatus = (contacts: Contact[], filter: (typeof FILTERS)[number]) =>
  filter === ALL ? contacts : contacts.filter((c) => c.status === filter)

export function ContactsPage() {
  const list = useListParams()
  const query = useQuery({ queryKey: ['contacts'], queryFn: ({ signal }) => api.contacts(signal) })
  const [form, setForm] = useState<{ record?: Contact }>()
  const [deleting, setDeleting] = useState<Contact>()
  const status = FILTERS.find((s) => s === list.status) ?? ALL
  const found = useMemo(
    () =>
      (query.data ?? [])
        .filter((c) =>
          matches(list.search, [
            c.name,
            c.organization?.name,
            c.job_title,
            c.email,
            c.phone,
            STATUS_LABELS[c.status],
          ]),
        )
        .sort((a, b) => compare(a.name, b.name)),
    [query.data, list.search],
  )
  const rows = useMemo(() => withStatus(found, status), [found, status])

  return (
    <>
      <PageHeader title="Contacts">
        <AddButton onClick={() => setForm({})}>Nouveau contact</AddButton>
      </PageHeader>
      <section className="panel">
        <div className="toolbar">
          <SearchBox label="Rechercher un contact" value={list.search} onChange={list.setSearch} />
          <ToggleGroup.Root
            type="single"
            className="segments"
            aria-label="Filtrer par statut"
            value={status}
            onValueChange={(next) => next && list.setStatus(next === ALL ? '' : next)}
          >
            {FILTERS.map((filter) => (
              <ToggleGroup.Item key={filter} value={filter}>
                {filter === ALL ? 'Tous' : STATUS_LABELS[filter]}{' '}
                <span className="num">{withStatus(found, filter).length}</span>
              </ToggleGroup.Item>
            ))}
          </ToggleGroup.Root>
        </div>
        <QueryState query={query}>
          {() => (
            <DataTable
              label="Contacts"
              columns={CONTACT_COLUMNS}
              rows={rows}
              href={(c) => `/contacts/${c.id}`}
              empty={noResult(
                list.search,
                status === ALL ? 'Aucun contact pour le moment' : 'Aucun contact avec ce statut',
              )}
              sort={list.sort}
              onSort={list.setSort}
              onEdit={(record) => setForm({ record })}
              onDelete={setDeleting}
            />
          )}
        </QueryState>
      </section>
      {form && <ContactForm contact={form.record} onClose={() => setForm(undefined)} />}
      {deleting && (
        <DeleteDialog
          target={{ kind: 'contacts', id: deleting.id, name: deleting.name }}
          onClose={() => setDeleting(undefined)}
        />
      )}
    </>
  )
}
