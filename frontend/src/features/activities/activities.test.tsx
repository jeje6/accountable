// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { anne, call, refonte, stageChange } from '../../testing/data'
import { choose, fill, openApp, press, refuse, serve, setUpApp, toasted } from '../../testing/app'

setUpApp()

const contact = { ...anne, deals: [refonte], timeline: [call, stageChange] }

test('journaliser depuis un contact, avec une affaire et une relance', async () => {
  const writes = serve({ 'GET /contacts/11': contact, 'POST /activities': call })
  openApp('/contacts/11')
  await press('Journaliser une activité')
  await press('Enregistrer')
  expect(await screen.findByText('La description est obligatoire')).toBeDefined()
  await choose('Type', 'E-mail')
  await fill('Description', 'Envoyer le devis')
  await choose('Affaire liée', 'Refonte')
  await fill('Date de relance', '5/1/2027')
  await press('Enregistrer')
  await toasted('Activité enregistrée')
  // Sans toucher à l'heure, elle n'est pas envoyée : le serveur met la sienne.
  expect(writes).toEqual([
    {
      method: 'POST',
      path: '/activities',
      body: {
        type: 'email',
        description: 'Envoyer le devis',
        follow_up_date: '2027-01-05',
        contact_id: 11,
        deal_id: 7,
      },
    },
  ])
})

test('journaliser depuis une affaire, à une heure choisie', async () => {
  const writes = serve({ 'GET /deals/7': { ...refonte, timeline: [] }, 'POST /activities': call })
  openApp('/affaires/7')
  await press('Journaliser une activité')
  await fill('Description', 'Point projet')
  await fill('Date et heure', 'hier')
  await press('Enregistrer')
  expect(await screen.findByText(/Saisissez une date et une heure/)).toBeDefined()
  await fill('Date et heure', '01/12/2026 14:30')
  await press('Enregistrer')
  await toasted('Activité enregistrée')
  expect(writes[0].body).toEqual({
    type: 'note',
    description: 'Point projet',
    occurred_at: new Date(2026, 11, 1, 14, 30).toISOString(),
    follow_up_date: null,
    deal_id: 7,
  })
})

test('modifier garde la relance, et un changement d’étape ne se modifie pas', async () => {
  const writes = serve({ 'GET /contacts/11': contact, 'PUT /activities/21': call })
  openApp('/contacts/11')
  await press('Modifier l’activité Rappeler Anne')
  expect(screen.queryByRole('button', { name: /Passé de Nouveau/ })).toBeNull()
  await fill('Description', 'Rappeler lundi')
  await press('Enregistrer')
  await toasted('Activité enregistrée')
  expect(writes[0]).toEqual({
    method: 'PUT',
    path: '/activities/21',
    body: { type: 'call', description: 'Rappeler lundi', follow_up_date: '2026-12-10' },
  })
})

test('cocher une relance la marque faite ; un refus est signalé', async () => {
  let failing = false
  const writes = serve({
    'GET /contacts/11': contact,
    'PATCH /activities/21/follow-up': () => (failing ? refuse(500, 'Relance refusée') : call),
  })
  openApp('/contacts/11')
  await userEvent.click(await screen.findByRole('checkbox'))
  await toasted('Relance faite')
  expect(writes[0].body).toEqual({ done: true })
  failing = true
  await userEvent.click(screen.getByRole('checkbox'))
  await toasted('Relance refusée')
})

test('supprimer une activité', async () => {
  const writes = serve({ 'GET /contacts/11': contact, 'DELETE /activities/21': null })
  openApp('/contacts/11')
  await press('Supprimer l’activité Rappeler Anne')
  expect(await screen.findByText(/Elle disparaîtra de l’historique/)).toBeDefined()
  await press('Supprimer')
  await toasted('Activité supprimée')
  expect(writes[0].path).toBe('/activities/21')
})
