import { describe, expect, test } from 'vitest'
import * as f from './format'

/** Les espaces insécables d'Intl deviennent des espaces simples. */
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ')
const none = { contacts: 0, deals: 0, activities: 0, unlinked_deals: 0 }

describe('montants', () => {
  test('avec les cents', () => {
    expect(plain(f.money(1234.56))).toBe('1 234,56 $US')
    expect(plain(f.money(0))).toBe('0,00 $US')
  })
  test('sans les cents', () => expect(plain(f.moneyWhole(1234.56))).toBe('1 235 $US'))
  test.each([
    [950, '950 $US'],
    [12_500, '12,5 k$US'],
    [40_000, '40 k$US'],
    [262_900, '263 k$US'],
    [1_250_000, '1,3 M$US'],
  ])('abrégé : %d', (value, text) => expect(plain(f.moneyShort(value))).toBe(text))
  test('dans un champ', () => expect(plain(f.amountInput(1234.5))).toBe('1 234,50'))
  test('l’espace avant $US est insécable', () => {
    expect(f.money(1)).toMatch(/[\u00a0\u202f]\$US$/)
    expect(f.moneyShort(12_500)).toMatch(/\u00a0k\$US$/)
  })
})

describe('dates', () => {
  test('date', () => expect(f.date('2026-12-22')).toBe('22/12/2026'))
  test('date et heure', () =>
    expect(f.dateTime(new Date(2026, 11, 22, 14, 30))).toBe('22/12/2026 14:30'))
  test('une heure UTC est montrée à l’heure locale', () => {
    const local = new Date(2026, 11, 31, 23, 45)
    expect(f.dateTime(local.toISOString())).toBe('31/12/2026 23:45')
  })
  test('mois', () => {
    const months = Array.from({ length: 12 }, (_, i) =>
      plain(f.month(`2026-${String(i + 1).padStart(2, '0')}`)),
    )
    expect(months).toEqual([
      'janv. 26',
      'févr. 26',
      'mars 26',
      'avr. 26',
      'mai 26',
      'juin 26',
      'juil. 26',
      'août 26',
      'sept. 26',
      'oct. 26',
      'nov. 26',
      'déc. 26',
    ])
  })
})

test('pourcentages', () => {
  expect(plain(f.percent(75))).toBe('75 %')
  expect(f.percent(75)).toMatch(/[\u00a0\u202f]%$/)
})

test('pluriels', () => {
  expect(plain(f.count(0, 'affaire'))).toBe('0 affaire')
  expect(plain(f.count(1, 'affaire'))).toBe('1 affaire')
  expect(plain(f.count(2, 'affaire gagnée', 'affaires gagnées'))).toBe('2 affaires gagnées')
})

test('libellés', () => {
  expect(Object.values(f.STAGE_LABELS)).toEqual([
    'Nouveau',
    'Qualifié',
    'Proposition',
    'Négociation',
    'Gagné',
    'Perdu',
  ])
  expect(Object.values(f.STATUS_LABELS)).toEqual(['Prospect', 'Qualifié', 'Client'])
  expect(Object.values(f.ACTIVITY_LABELS)).toEqual([
    'Note',
    'Appel',
    'E-mail',
    'Changement d’étape',
  ])
  expect(Object.values(f.FOLLOW_UP_LABELS)).toEqual([
    'En retard',
    'Aujourd’hui',
    'À venir',
    'Faite',
  ])
  expect(Object.values(f.FOLLOW_UP_GROUP_LABELS)).toEqual([
    'En retard',
    'Aujourd’hui',
    'Cette semaine',
    'Plus tard',
  ])
})

describe('confirmation de suppression', () => {
  const text = (kind: Parameters<typeof f.deleteMessage>[0], impact: Partial<typeof none>) =>
    plain(f.deleteMessage(kind, 'Dupont SA', { ...none, ...impact }).text)

  test('nomme l’enregistrement', () => {
    const titles = (['organizations', 'contacts', 'deals', 'activities'] as const).map((kind) =>
      plain(f.deleteMessage(kind, 'Dupont SA', none).title),
    )
    expect(titles).toEqual([
      'Supprimer l’organisation Dupont SA ?',
      'Supprimer le contact Dupont SA ?',
      'Supprimer l’affaire Dupont SA ?',
      'Supprimer l’activité Dupont SA ?',
    ])
  })
  test.each([
    [
      { contacts: 3, deals: 2, activities: 14 },
      'Ses 3 contacts, 2 affaires et 14 activités seront aussi supprimés.',
    ],
    [{ contacts: 1, activities: 2 }, 'Son contact et 2 activités seront aussi supprimés.'],
    [{ deals: 1 }, 'Son affaire sera aussi supprimée.'],
    [{ activities: 5 }, 'Ses 5 activités seront aussi supprimées.'],
    [{}, 'Rien d’autre ne sera supprimé.'],
    [
      { contacts: 1, unlinked_deals: 1 },
      'Son contact sera aussi supprimé. 1 affaire d’une autre organisation sera conservée, sans contact principal.',
    ],
  ])('organisation %o', (impact, expected) => expect(text('organizations', impact)).toBe(expected))
  test('contact', () => {
    expect(text('contacts', { activities: 1, unlinked_deals: 2 })).toBe(
      'Son activité sera aussi supprimée. 2 affaires seront conservées, sans contact principal. ' +
        'Les activités liées aussi à une affaire restent dans l’historique de l’affaire.',
    )
  })
})
