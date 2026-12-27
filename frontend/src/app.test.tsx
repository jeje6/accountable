// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { anne, dupont, lambert } from './testing/data'
import { address, openApp, press, refuse, serve, setUpApp } from './testing/app'

setUpApp()

test('le menu mène aux sections, et le titre de l’onglet suit', async () => {
  serve({ 'GET /organizations': [dupont, lambert], 'GET /contacts': [anne] })
  openApp('/organisations')
  expect(await screen.findByRole('link', { name: 'Lambert' })).toBeDefined()
  expect(document.title).toBe('Organisations | Accountable')
  await userEvent.click(screen.getByRole('link', { name: 'Contacts' }))
  expect(await screen.findByRole('link', { name: 'Anne Petit' })).toBeDefined()
  expect(address()).toBe('/contacts')
  expect(document.title).toBe('Contacts | Accountable')
})

test('une adresse inconnue propose le tableau de bord', () => {
  serve({})
  openApp('/nulle-part')
  expect(screen.getByRole('heading', { name: 'Page introuvable' })).toBeDefined()
  expect(screen.getByRole('link', { name: 'Retour au tableau de bord' }).getAttribute('href')).toBe(
    '/',
  )
})

test.each([
  ['/contacts/99', 'GET /contacts/99'],
  ['/contacts/abc', 'GET /contacts/0'],
])('%s : une fiche absente ne se réessaie pas', async (path, route) => {
  serve({ [route]: refuse(404, 'Ce contact n’existe pas ou plus') })
  openApp(path)
  expect((await screen.findByRole('alert')).textContent).toContain(
    'Ce contact n’existe pas ou plus',
  )
  expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull()
})

test('après une erreur du serveur, « Réessayer » recharge', async () => {
  let failing = true
  serve({ 'GET /contacts': () => (failing ? refuse(500, 'Une erreur est survenue') : [anne]) })
  openApp('/contacts')
  expect((await screen.findByRole('alert')).textContent).toContain('Une erreur est survenue')
  failing = false
  await press('Réessayer')
  expect(await screen.findByRole('link', { name: 'Anne Petit' })).toBeDefined()
})

test('un serveur injoignable est réessayé une fois, puis signalé', async () => {
  let calls = 0
  serve({
    'GET /contacts': () => {
      calls += 1
      throw new TypeError('Failed to fetch')
    },
  })
  openApp('/contacts')
  const alert = await screen.findByRole('alert', {}, { timeout: 4000 })
  expect(alert.textContent).toContain('Le serveur ne répond pas')
  expect(calls).toBe(2)
})
