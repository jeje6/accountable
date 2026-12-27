import { expect, test } from 'vitest'
import { matches } from './search'

test('ignore la casse et les accents', () => {
  expect(matches('negociation', ['Négociation'])).toBe(true)
  expect(matches('ÉPICERIE', ['epicerie fine'])).toBe(true)
  expect(matches("l'intranet", ['Refonte de l’intranet'])).toBe(true)
})

test('cherche chaque mot dans toutes les colonnes', () => {
  expect(matches('lambert plateforme', ['Plateforme de commandes', null, 'Épicerie Lambert'])).toBe(
    true,
  )
  expect(matches('lambert absent', ['Plateforme de commandes', 'Épicerie Lambert'])).toBe(false)
})

test('une recherche vide garde tout', () => expect(matches('  ', ['x'])).toBe(true))
