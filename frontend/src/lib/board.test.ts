import { expect, test } from 'vitest'
import { STAGES, type Deal, type Pipeline, type Stage } from './api'
import { applyMove, isOpen, replay, totals } from './board'

const deal = (id: number, name: string, stage: Stage, extra: Partial<Deal> = {}): Deal => ({
  id,
  name,
  stage,
  organization: { id: 1, name: 'Dupont SA' },
  contact: null,
  value: 1000,
  probability: 10,
  expected_revenue: 100,
  close_date: '2027-01-15',
  is_late: false,
  position: 0,
  ...extra,
})

function board(deals: Deal[]): Pipeline {
  const stages = STAGES.map((stage) => {
    const own = deals.filter((d) => d.stage === stage).map((d, position) => ({ ...d, position }))
    return { stage, ...totals(own), deals: own }
  })
  return { stages, open: totals(deals.filter((d) => isOpen(d.stage))) }
}

// Nouveau : A, B, C, D. Qualifié : X, Y. Comme dans backend/tests/test_move.py.
const cards = [...'ABCD'].map((name, i) => deal(i + 1, name, 'new'))
const others = [...'XY'].map((name, i) => deal(i + 5, name, 'qualified', { probability: 25 }))
const start = board([...cards, ...others])
const id = (name: string) => [...cards, ...others].find((d) => d.name === name)!.id
const column = (b: Pipeline, stage: Stage) => b.stages.find((c) => c.stage === stage)!

function names(b: Pipeline, stage: Stage) {
  const { deals } = column(b, stage)
  expect(deals.map((d) => d.position)).toEqual(deals.map((_, i) => i))
  return deals.map((d) => d.name).join('')
}

test.each([
  ['D', 0, 'DABC'],
  ['A', 3, 'BCDA'],
  ['A', 1, 'BACD'],
  ['C', 1, 'ACBD'],
  ['B', 1, 'ABCD'],
  ['A', 99, 'BCDA'],
])('dans la colonne : %s vers %d', (card, index, expected) => {
  expect(names(applyMove(start, { id: id(card), stage: 'new', index }), 'new')).toBe(expected)
})

test.each([
  [0, 'BXY'],
  [1, 'XBY'],
  [2, 'XYB'],
])('vers une autre colonne, position %d', (index, expected) => {
  const moved = applyMove(start, { id: id('B'), stage: 'qualified', index })
  expect(names(moved, 'qualified')).toBe(expected)
  expect(names(moved, 'new')).toBe('ACD')
})

test('vers une colonne vide', () => {
  expect(names(applyMove(start, { id: id('B'), stage: 'won', index: 0 }), 'won')).toBe('B')
})

test('la même colonne garde la probabilité, une autre la remplace', () => {
  const custom = board([deal(1, 'A', 'new', { probability: 42, is_late: true })])
  const same = applyMove(custom, { id: 1, stage: 'new', index: 0 })
  expect(column(same, 'new').deals[0]).toMatchObject({ probability: 42, is_late: true })
  const won = applyMove(custom, { id: 1, stage: 'won', index: 0 })
  expect(column(won, 'won').deals[0]).toMatchObject({
    probability: 100,
    expected_revenue: 1000,
    is_late: false,
  })
})

test('totaux des colonnes et du tableau', () => {
  const moved = applyMove(start, { id: id('A'), stage: 'won', index: 0 })
  expect(column(moved, 'new')).toMatchObject({ count: 3, value: 3000, expected_revenue: 300 })
  expect(column(moved, 'won')).toMatchObject({ count: 1, value: 1000, expected_revenue: 1000 })
  expect(moved.open).toEqual({ count: 5, value: 5000, expected_revenue: 800 })
})

test('arrondi une seule fois, à la fin, comme le backend', () => {
  const half = deal(1, 'A', 'new', { value: 0.05 })
  expect(totals([half]).expected_revenue).toBe(0.01)
  expect(totals([half, half]).expected_revenue).toBe(0.01)
  expect(totals([half, half, half]).expected_revenue).toBe(0.02)
  expect(
    totals([
      deal(1, 'A', 'new', { value: 1234.56, probability: 50 }),
      deal(2, 'B', 'new', { value: 1 }),
    ]),
  ).toEqual({
    count: 2,
    value: 1235.56,
    expected_revenue: 617.38,
  })
})

test('un refus rend l’état précédent, sans perdre les autres déplacements', () => {
  const before = structuredClone(start)
  const refused = { id: id('A'), stage: 'won' as const, index: 0 }
  const waiting = { id: id('B'), stage: 'lost' as const, index: 0 }
  expect(names(replay(start, [refused, waiting]), 'won')).toBe('A')
  expect(replay(start, [])).toEqual(before)
  expect(replay(start, [waiting])).toEqual(applyMove(before, waiting))
  expect(start).toEqual(before)
})
