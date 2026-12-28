// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test } from 'vitest'
import { openApp, press, refuse, serve, setUpApp } from '../testing/app'
import { dashboard } from '../testing/data'

setUpApp()
afterEach(() => {
  delete document.documentElement.dataset.theme
  localStorage.clear()
})

const toggle = (name: string) => screen.getByRole('button', { name })

test('le bouton porte le nom du mode à venir, à la souris et au clavier', async () => {
  serve({ 'GET /dashboard': dashboard })
  openApp('/')
  expect(toggle('Mode sombre').title).toBe('Mode sombre')
  await press('Mode sombre')
  expect(toggle('Mode clair').title).toBe('Mode clair')
  expect(document.documentElement.dataset.theme).toBe('dark')

  toggle('Mode clair').focus()
  await userEvent.keyboard('{Enter}')
  expect(document.documentElement.dataset.theme).toBe('light')
  await userEvent.keyboard(' ')
  expect(toggle('Mode clair')).toBe(document.activeElement)
  expect(document.documentElement.dataset.theme).toBe('dark')
})

test('il est là sur le tableau de bord et sur « Page introuvable »', async () => {
  serve({ 'GET /dashboard': dashboard })
  const { unmount } = openApp('/')
  await screen.findByRole('region', { name: 'Pipeline ouvert' })
  expect(toggle('Mode sombre')).toBeTruthy()
  unmount()
  openApp('/inconnu')
  expect(screen.getByRole('heading', { name: 'Page introuvable' })).toBeTruthy()
  expect(toggle('Mode sombre')).toBeTruthy()
})

test('il est là sur une fiche qui se charge, puis qui échoue', async () => {
  let fail = () => {}
  const answer = new Promise((resolve) => {
    fail = () => resolve(refuse(404, 'Ce contact n’existe pas'))
  })
  serve({ 'GET /contacts/99': () => answer })
  openApp('/contacts/99')
  expect(await screen.findByText('Chargement…')).toBeTruthy()
  expect(toggle('Mode sombre')).toBeTruthy()
  fail()
  expect(await screen.findByText('Ce contact n’existe pas')).toBeTruthy()
  expect(toggle('Mode sombre')).toBeTruthy()
})
