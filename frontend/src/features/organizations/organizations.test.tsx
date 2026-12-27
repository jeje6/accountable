// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react'
import { expect, test } from 'vitest'
import { anne, dupont, impact, lambert, refonte } from '../../testing/data'
import {
  address,
  choose,
  fill,
  openApp,
  press,
  refuse,
  serve,
  setUpApp,
  toasted,
} from '../../testing/app'

setUpApp()

const detail = { ...dupont, contacts: [anne], deals: [refonte] }

test('la recherche filtre la liste et reste dans l’adresse', async () => {
  serve({ 'GET /organizations': [lambert, dupont] })
  openApp('/organisations')
  await screen.findByRole('link', { name: 'Lambert' })
  expect(screen.getByText('dupont.fr')).toBeDefined()
  await fill('Rechercher une organisation', 'transport')
  await waitFor(() => expect(screen.queryByRole('link', { name: 'Lambert' })).toBeNull())
  expect(screen.getByRole('link', { name: 'Dupont' })).toBeDefined()
  expect(address()).toBe('/organisations?q=transport')
  await fill('Rechercher une organisation', '')
  await waitFor(() => expect(address()).toBe('/organisations'))
})

test('ajouter : un refus s’affiche près du champ, puis l’envoi réussit', async () => {
  let taken = true
  const writes = serve({
    'GET /organizations': [dupont],
    'POST /organizations': () =>
      taken ? refuse(422, 'Vérifiez les champs', { name: 'Ce nom est déjà pris' }) : detail,
  })
  openApp('/organisations')
  await press('Nouvelle organisation')
  await press('Enregistrer')
  expect(await screen.findByText('Le nom est obligatoire')).toBeDefined()
  expect(writes).toEqual([])

  await fill('Nom', 'Dupont')
  await press('Enregistrer')
  expect(await screen.findByText('Ce nom est déjà pris')).toBeDefined()
  expect(screen.getByLabelText('Nom').getAttribute('aria-invalid')).toBe('true')

  taken = false
  await fill('Nom', 'Dupont et fils')
  await press('Enregistrer')
  await toasted('Organisation enregistrée')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(writes.at(-1)).toEqual({
    method: 'POST',
    path: '/organizations',
    body: { name: 'Dupont et fils', website: '', industry: '', notes: '' },
  })
})

test('un refus sans champ s’affiche en haut du formulaire, qui reste ouvert', async () => {
  serve({
    'GET /organizations': [lambert],
    'PUT /organizations/2': refuse(500, 'Réessayez dans un instant'),
  })
  openApp('/organisations')
  await press('Modifier Lambert')
  await press('Enregistrer')
  expect((await screen.findByRole('alert')).textContent).toBe('Réessayez dans un instant')
  await press('Annuler')
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('supprimer dit ce qui part, puis le fait', async () => {
  const writes = serve({
    'GET /organizations': [dupont],
    'GET /organizations/1/delete-impact': impact,
    'DELETE /organizations/1': null,
  })
  openApp('/organisations')
  await press('Supprimer Dupont')
  const dialog = await screen.findByRole('alertdialog')
  await waitFor(() => expect(dialog.textContent).toMatch(/2\s+affaires/))
  await press('Supprimer')
  await toasted('Organisation supprimée')
  expect(writes).toEqual([{ method: 'DELETE', path: '/organizations/1', body: undefined }])
})

test('la fiche montre ses contacts et ses affaires', async () => {
  serve({ 'GET /organizations/1': detail })
  openApp('/organisations/1')
  const site = await screen.findByRole('link', { name: 'https://www.dupont.fr' })
  expect(site.getAttribute('href')).toBe('https://www.dupont.fr')
  expect(screen.getByRole('link', { name: 'Anne Petit' }).getAttribute('href')).toBe('/contacts/11')
  expect(screen.getByRole('link', { name: 'Refonte' }).getAttribute('href')).toBe('/affaires/7')
  await press('Modifier')
  expect(screen.getByLabelText<HTMLTextAreaElement>('Notes').value).toBe('Client depuis 2020')
})

test.each([
  ['dupont.fr', 'https://dupont.fr'],
  ['javascript:alert(1)', undefined],
])('le site « %s » mène à %s', async (website, href) => {
  serve({ 'GET /organizations/1': { ...detail, website } })
  openApp('/organisations/1')
  const shown = await screen.findByText(website)
  expect(shown.closest('a')?.getAttribute('href')).toBe(href)
})

test('ajouter un contact ou une affaire depuis la fiche la garde comme organisation', async () => {
  const writes = serve({
    'GET /organizations/1': detail,
    'GET /organizations': [dupont, lambert],
    'GET /contacts': [anne],
    'POST /contacts': { ...anne, deals: [], timeline: [] },
  })
  openApp('/organisations/1')
  await press('Ajouter un contact')
  await fill('Nom', 'Durand')
  await choose('Statut', 'Qualifié')
  await press('Enregistrer')
  await toasted('Contact enregistré')
  expect(writes[0].body).toMatchObject({
    last_name: 'Durand',
    organization_id: 1,
    status: 'qualified',
  })
  await press('Ajouter une affaire')
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: 'Organisation' }).textContent).toBe('Dupont'),
  )
})

test('supprimer depuis la fiche ramène à la liste', async () => {
  serve({
    'GET /organizations': [lambert],
    'GET /organizations/1': detail,
    'GET /organizations/1/delete-impact': impact,
    'DELETE /organizations/1': null,
  })
  openApp('/organisations/1')
  await press('Supprimer')
  const confirm = await screen.findByRole('button', { name: 'Supprimer' })
  await waitFor(() => expect(confirm.hasAttribute('disabled')).toBe(false))
  await press('Supprimer')
  await waitFor(() => expect(address()).toBe('/organisations'))
})
