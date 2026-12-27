import type { Column } from '../../components/DataTable'
import { StatusBadge } from '../../components/badges'
import type { Contact } from '../../lib/api'
import { STATUS_LABELS } from '../../lib/format'

export const CONTACT_COLUMNS: Column<Contact>[] = [
  { id: 'nom', header: 'Nom', value: (c) => c.name },
  { id: 'organisation', header: 'Organisation', value: (c) => c.organization?.name ?? null },
  { id: 'poste', header: 'Poste', value: (c) => c.job_title },
  { id: 'email', header: 'E-mail', value: (c) => c.email, width: '22%' },
  {
    id: 'telephone',
    header: 'Téléphone',
    value: (c) => c.phone,
    cell: (c) => <span className="num">{c.phone}</span>,
    width: '140px',
  },
  {
    id: 'statut',
    header: 'Statut',
    value: (c) => STATUS_LABELS[c.status],
    cell: (c) => <StatusBadge status={c.status} />,
    width: '100px',
  },
]

/** Sur la fiche d'une organisation, la place est comptée. */
export const RECORD_CONTACT_COLUMNS = CONTACT_COLUMNS.filter(({ id }) =>
  ['nom', 'poste', 'email', 'statut'].includes(id),
).map((column) => (column.id === 'email' ? { ...column, width: '38%' } : column))
