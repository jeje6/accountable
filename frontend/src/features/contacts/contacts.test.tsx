// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { anne, bruno, call, dupont, refonte } from '../../testing/data'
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

const detail = { ...anne, deals: [refonte], timeline: [call] }
const names = () =>
  screen
    .getAllByRole('link')
    .filter((link) => link.className === 'name')
    .map((link) => link.textContent)

test('le filtre par statut compte, filtre et reste dans l’adresse', async () => {
  serve({ 'GET /contacts': [bruno, anne] })
  openApp('/contacts')
  await screen.findByRole('link', { name: 'Bruno' })
  expect(names()).toEqual(['Anne Petit', 'Bruno'])
  await userEvent.click(screen.getByRole('radio', { name: 'Client 1' }))
  expect(names()).toEqual(['Anne Petit'])
  expect(address()).toBe('/contacts?statut=customer')
  await userEvent.click(screen.getByRole('radio', { name: 'Qualifié 0' }))
  expect(screen.getByText('Aucun contact avec ce statut')).toBeDefined()
  await userEvent.click(screen.getByRole('radio', { name: 'Tous 2' }))
  expect(address()).toBe('/contacts')
})

test('un statut inconnu dans l’adresse montre tous les contacts', async () => {
  serve({ 'GET /contacts': [bruno, anne] })
  openApp('/contacts?statut=autre')
  await screen.findByRole('link', { name: 'Bruno' })
  expect(names()).toEqual(['Anne Petit', 'Bruno'])
})

test('modifier : le formulaire est rempli, l’e-mail vérifié, l’organisation retirée', async () => {
  const writes = serve({
    'GET /contacts': [anne],
    'GET /organizations': [dupont],
    'PUT /contacts/11': detail,
  })
  openApp('/contacts')
  await press('Modifier Anne Petit')
  expect(screen.getByLabelText<HTMLInputElement>('Prénom').value).toBe('Anne')
  await fill('E-mail', 'anne@dupont')
  await press('Enregistrer')
  expect(await screen.findByText('L’adresse e-mail n’est pas valide')).toBeDefined()
  expect(writes).toEqual([])
  await fill('E-mail', 'anne@petit.fr')
  await choose('Organisation', 'Aucune organisation')
  await press('Enregistrer')
  await toasted('Contact enregistré')
  expect(writes).toEqual([
    {
      method: 'PUT',
      path: '/contacts/11',
      body: {
        first_name: 'Anne',
        last_name: 'Petit',
        email: 'anne@petit.fr',
        phone: '01 02 03 04 05',
        job_title: 'Directrice',
        organization_id: null,
        status: 'customer',
      },
    },
  ])
})

test('les champs vides d’un contact s’ouvrent vides', async () => {
  serve({ 'GET /contacts': [bruno], 'GET /organizations': [dupont] })
  openApp('/contacts')
  await press('Modifier Bruno')
  for (const label of ['Prénom', 'Poste', 'E-mail', 'Téléphone'])
    expect(screen.getByLabelText<HTMLInputElement>(label).value).toBe('')
})

test('la fiche rend l’e-mail et le téléphone cliquables', async () => {
  serve({ 'GET /contacts/11': detail })
  openApp('/contacts/11')
  const email = await screen.findByRole('link', { name: 'anne@dupont.fr' })
  expect(email.getAttribute('href')).toBe('mailto:anne@dupont.fr')
  expect(screen.getByRole('link', { name: '01 02 03 04 05' }).getAttribute('href')).toBe(
    'tel:0102030405',
  )
})

test('une fiche sans détail dit « Non renseigné »', async () => {
  serve({ 'GET /contacts/12': { ...bruno, deals: [], timeline: [] } })
  openApp('/contacts/12')
  await screen.findByRole('heading', { name: 'Bruno' })
  expect(screen.getAllByText('Non renseigné')).toHaveLength(4)
  expect(screen.getByText('Aucune affaire pour le moment')).toBeDefined()
  expect(screen.getByText('Aucune activité pour le moment')).toBeDefined()
})

test('un refus de suppression ferme le dialogue et le dit', async () => {
  serve({
    'GET /contacts/11': detail,
    'GET /contacts/11/delete-impact': { contacts: 0, deals: 0, activities: 1, unlinked_deals: 1 },
    'DELETE /contacts/11': refuse(500, 'La suppression a échoué'),
  })
  openApp('/contacts/11')
  await press('Supprimer')
  const confirm = await screen.findByRole('button', { name: 'Supprimer' })
  await waitFor(() => expect(confirm.hasAttribute('disabled')).toBe(false))
  await press('Supprimer')
  await toasted('La suppression a échoué')
  expect(screen.queryByRole('alertdialog')).toBeNull()
  expect(address()).toBe('/contacts/11')
})

test('sans connaître les enregistrements liés, on ne peut pas supprimer', async () => {
  serve({
    'GET /contacts': [anne],
    'GET /contacts/11/delete-impact': refuse(500, 'Vérification impossible'),
  })
  openApp('/contacts')
  await press('Supprimer Anne Petit')
  expect(await screen.findByText('Vérification impossible')).toBeDefined()
  expect(screen.getByRole('button', { name: 'Supprimer' }).hasAttribute('disabled')).toBe(true)
})
