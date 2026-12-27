import { expect, test } from 'vitest'
import { amountInput } from './format'
import { parseAmount, parseDate, parseDateTime, parsePercent } from './parse'

test.each([
  ['1 234,56', 1234.56],
  ['1234.56', 1234.56],
  ['1\u202f234,5', 1234.5],
  ['1 234,56 $US', 1234.56],
  ['0', 0],
  ['', null],
  ['abc', null],
  ['-5', null],
  ['1,234', null],
  ['1.234,56', null],
])('montant « %s »', (text, value) => expect(parseAmount(text)).toBe(value))

test('un montant affiché dans un champ se relit', () => {
  expect(parseAmount(amountInput(98765.4))).toBe(98765.4)
})

test.each([
  ['22/12/2026', '2026-12-22'],
  [' 1/2/2027 ', '2027-02-01'],
  ['29/02/2028', '2028-02-29'],
  ['29/02/2027', null],
  ['31/04/2026', null],
  ['12/22/2026', null],
  ['00/01/2026', null],
  ['2026-12-22', null],
  ['22/12/26', null],
  ['', null],
])('date « %s »', (text, value) => expect(parseDate(text)).toBe(value))

test('date et heure', () => {
  expect(parseDateTime('22/12/2026 14:30')).toEqual(new Date(2026, 11, 22, 14, 30))
  expect(parseDateTime('22/12/2026 9h05')).toEqual(new Date(2026, 11, 22, 9, 5))
  for (const text of ['22/12/2026', '22/12/2026 24:00', '31/02/2026 10:00', '22/12/2026 10:60'])
    expect(parseDateTime(text)).toBeNull()
})

test('pourcentage', () => {
  expect(['0', '75 %', '100', '101', '-1', '7,5', ''].map(parsePercent)).toEqual([
    0,
    75,
    100,
    null,
    null,
    null,
    null,
  ])
})
