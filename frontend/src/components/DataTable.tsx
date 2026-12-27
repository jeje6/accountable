import {
  createSortedRowModel,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table'
import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react'
import { useMemo, type MouseEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'

export interface Column<T> {
  id: string
  header: string
  /** Sert au tri ; `null` ou vide se range toujours à la fin. */
  value: (row: T) => string | number | null
  /** Par défaut, la valeur elle-même. */
  cell?: (row: T) => ReactNode
  align?: 'right'
  width?: string
}

interface Props<T> {
  label: string
  columns: Column<T>[]
  /** Dans l'ordre par défaut, celui d'un tableau sans tri. */
  rows: T[]
  href: (row: T) => string
  empty: string
  sort?: SortingState
  onSort?: (sort: SortingState) => void
  onEdit?: (row: T) => void
  onDelete?: (row: T) => void
}

// « numeric » range « Lot 2 » avant « Lot 10 » ; les accents comptent comme leur lettre.
const collator = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' })

export const compare = (a: string | number, b: string | number) =>
  typeof a === 'number' && typeof b === 'number' ? a - b : collator.compare(String(a), String(b))

const features = tableFeatures({ rowSortingFeature, sortedRowModel: createSortedRowModel() })
const NO_SORT: SortingState = []

type Named = { id: number; name: string }

export function DataTable<T extends Named>(props: Props<T>) {
  const { label, columns, rows, href, empty, sort = NO_SORT, onSort, onEdit, onDelete } = props
  const navigate = useNavigate()

  const definitions = useMemo<ColumnDef<typeof features, T>[]>(
    () =>
      columns.map((column) => ({
        id: column.id,
        accessorFn: (row: T) => column.value(row) || (column.value(row) === 0 ? 0 : undefined),
        sortFn: (a, b, id) => compare(a.getValue(id) as string, b.getValue(id) as string),
        sortUndefined: 'last' as const,
        sortDescFirst: false,
      })),
    [columns],
  )

  const table = useTable({
    features,
    columns: definitions,
    data: rows,
    state: { sorting: sort },
    enableMultiSort: false,
    getRowId: (row: T) => String(row.id),
    onSortingChange: (update) => onSort?.(typeof update === 'function' ? update(sort) : update),
  })

  function open(event: MouseEvent, row: T) {
    if ((event.target as Element).closest('a, button')) return
    if (window.getSelection()?.toString()) return
    void navigate(href(row))
  }

  const actions = onEdit || onDelete

  return (
    <div className="table-wrap">
      {/* Rôles explicites : en cartes, sur petit écran, le CSS retire au tableau son sens. */}
      <table role="table" aria-label={label} className={onSort && 'sortable'}>
        <thead>
          <tr role="row">
            {columns.map((column) => {
              const header = table.getColumn(column.id)!
              const direction = header.getIsSorted()
              return (
                <th
                  key={column.id}
                  role="columnheader"
                  className={column.align}
                  style={{ width: column.width }}
                  scope="col"
                  aria-sort={
                    direction ? (direction === 'asc' ? 'ascending' : 'descending') : undefined
                  }
                >
                  {onSort ? (
                    <button
                      type="button"
                      onClick={() => header.toggleSorting()}
                      title={`Trier par ${column.header.toLowerCase()}`}
                    >
                      {column.header}
                      {direction === 'asc' && <ArrowUp size={14} aria-hidden />}
                      {direction === 'desc' && <ArrowDown size={14} aria-hidden />}
                    </button>
                  ) : (
                    column.header
                  )}
                </th>
              )
            })}
            {actions && (
              <th role="columnheader" scope="col" className="actions-cell" style={{ width: 78 }}>
                <span className="sr-only">Actions</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {table.getRowModel().rows.map(({ id, original: row }) => (
            <tr key={id} role="row" onClick={(event) => open(event, row)}>
              {columns.map((column, index) => {
                const value = column.value(row)
                const content = column.cell ? column.cell(row) : value
                return (
                  <td
                    key={column.id}
                    role="cell"
                    data-label={column.header}
                    className={
                      [column.align, (value === null || value === '') && 'blank']
                        .filter(Boolean)
                        .join(' ') || undefined
                    }
                    title={typeof value === 'string' ? value : undefined}
                  >
                    {index === 0 ? (
                      <Link className="name" to={href(row)}>
                        {content}
                      </Link>
                    ) : (
                      content
                    )}
                  </td>
                )
              })}
              {actions && (
                <td role="cell" className="actions-cell">
                  <div className="row-actions">
                    {onEdit && (
                      <button
                        type="button"
                        className="icon-btn"
                        title="Modifier"
                        aria-label={`Modifier ${row.name}`}
                        onClick={() => onEdit(row)}
                      >
                        <Pencil size={16} aria-hidden />
                      </button>
                    )}
                    {onDelete && (
                      <button
                        type="button"
                        className="icon-btn danger"
                        title="Supprimer"
                        aria-label={`Supprimer ${row.name}`}
                        onClick={() => onDelete(row)}
                      >
                        <Trash2 size={16} aria-hidden />
                      </button>
                    )}
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && <p className="empty">{empty}</p>}
    </div>
  )
}
