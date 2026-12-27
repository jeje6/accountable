// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { DataTable, type Column } from './DataTable'
import { noResult } from './SearchBox'
import { useListParams } from './useListParams'

interface Row {
  id: number
  name: string
  sector: string | null
  amount: number
}

const ROWS: Row[] = [
  { id: 1, name: 'Zénith', sector: 'Transport', amount: 0 },
  { id: 2, name: 'Épicerie', sector: null, amount: 300 },
  { id: 3, name: 'eau', sector: 'BTP', amount: 20 },
  { id: 4, name: 'Fret', sector: '', amount: 1000 },
]

const COLUMNS: Column<Row>[] = [
  { id: 'nom', header: 'Nom', value: (r) => r.name },
  { id: 'secteur', header: 'Secteur', value: (r) => r.sector },
  { id: 'montant', header: 'Montant', value: (r) => r.amount },
]

const onDelete = vi.fn()

function Page({ rows = ROWS, search = '' }) {
  const list = useListParams()
  return (
    <>
      <DataTable
        label="Essai"
        columns={COLUMNS}
        rows={rows}
        href={(r) => `/fiche/${r.id}`}
        empty={noResult(search, 'Rien')}
        sort={list.sort}
        onSort={list.setSort}
        onDelete={onDelete}
      />
      <output>{useLocation().pathname + useLocation().search}</output>
    </>
  )
}

const show = (props = {}, path = '/') =>
  render(
    <MemoryRouter initialEntries={[path]} useTransitions={false}>
      <Page {...props} />
    </MemoryRouter>,
  )
const names = () => screen.getAllByRole('link').map((link) => link.textContent)
const header = (name: string) => screen.getByRole('columnheader', { name })
const sortBy = (name: string) => userEvent.click(within(header(name)).getByRole('button'))
const address = () => screen.getByRole('status').textContent

afterEach(cleanup)

test('tri en trois temps, en ordre français, puis retour à l’ordre par défaut', async () => {
  show()
  expect(names()).toEqual(['Zénith', 'Épicerie', 'eau', 'Fret'])
  await sortBy('Nom')
  expect(names()).toEqual(['eau', 'Épicerie', 'Fret', 'Zénith'])
  expect(header('Nom').getAttribute('aria-sort')).toBe('ascending')
  expect(address()).toBe('/?tri=nom')
  await sortBy('Nom')
  expect(names()).toEqual(['Zénith', 'Fret', 'Épicerie', 'eau'])
  expect(header('Nom').getAttribute('aria-sort')).toBe('descending')
  await sortBy('Nom')
  expect(names()).toEqual(['Zénith', 'Épicerie', 'eau', 'Fret'])
  expect(header('Nom').getAttribute('aria-sort')).toBeNull()
  expect(address()).toBe('/')
})

test('les valeurs vides restent à la fin dans les deux sens', async () => {
  show()
  await sortBy('Secteur')
  expect(names()).toEqual(['eau', 'Zénith', 'Épicerie', 'Fret'])
  await sortBy('Secteur')
  expect(names()).toEqual(['Zénith', 'eau', 'Épicerie', 'Fret'])
})

test('les nombres se trient comme des nombres, zéro compris', async () => {
  show()
  await sortBy('Montant')
  expect(names()).toEqual(['Zénith', 'eau', 'Épicerie', 'Fret'])
})

test('le tri vient de l’adresse', () => {
  show({}, '/?tri=-montant')
  expect(names()).toEqual(['Fret', 'Épicerie', 'eau', 'Zénith'])
})

test('état vide', () => {
  show({ rows: [], search: 'zzz' })
  expect(screen.getByText(/Aucun résultat pour/).textContent).toBe(
    'Aucun résultat pour «\u00a0zzz\u00a0»',
  )
})

test('un clic sur la ligne ouvre la fiche, pas un clic sur une action', async () => {
  show()
  await userEvent.click(screen.getByRole('button', { name: 'Supprimer Fret' }))
  expect(onDelete).toHaveBeenCalledWith(ROWS[3])
  expect(address()).toBe('/')
  await userEvent.click(screen.getByText('BTP'))
  expect(address()).toBe('/fiche/3')
})
