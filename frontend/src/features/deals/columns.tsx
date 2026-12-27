import type { Column } from '../../components/DataTable'
import { CloseDate, StageBadge } from '../../components/badges'
import { STAGES, type Deal } from '../../lib/api'
import { money, percent } from '../../lib/format'

export const DEAL_COLUMNS: Column<Deal>[] = [
  { id: 'nom', header: 'Nom', value: (d) => d.name, width: '18%' },
  { id: 'organisation', header: 'Organisation', value: (d) => d.organization.name },
  { id: 'contact', header: 'Contact principal', value: (d) => d.contact?.name ?? null },
  // Trié dans l'ordre des étapes, pas dans l'ordre alphabétique.
  {
    id: 'etape',
    header: 'Étape',
    value: (d) => STAGES.indexOf(d.stage),
    cell: (d) => <StageBadge stage={d.stage} />,
    width: '104px',
  },
  {
    id: 'valeur',
    header: 'Valeur',
    value: (d) => d.value,
    cell: (d) => <span className="num">{money(d.value)}</span>,
    align: 'right',
    width: '130px',
  },
  {
    id: 'probabilite',
    header: 'Probabilité',
    value: (d) => d.probability,
    cell: (d) => <span className="num">{percent(d.probability)}</span>,
    align: 'right',
    width: '100px',
  },
  {
    id: 'cloture',
    header: 'Date de clôture',
    value: (d) => d.close_date,
    cell: (d) => <CloseDate deal={d} />,
    width: '176px',
  },
]

/** Sur une fiche, la place est comptée : l'essentiel, sans la colonne de la fiche elle-même. */
const short = (...ids: string[]) =>
  DEAL_COLUMNS.filter((column) => ids.includes(column.id)).map((column) =>
    column.id === 'nom' ? { ...column, width: undefined } : column,
  )

export const RECORD_DEAL_COLUMNS = short('nom', 'etape', 'valeur', 'cloture')
