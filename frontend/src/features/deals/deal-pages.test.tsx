// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react'
import { expect, test } from 'vitest'
import { anne, audit, call, dupont, impact, pipelineOf, refonte } from '../../testing/data'
import {
  address,
  choose,
  openApp,
  press,
  refuse,
  serve,
  setUpApp,
  toasted,
} from '../../testing/app'

setUpApp()

const detail = { ...refonte, timeline: [call] }

test('« en retard » trouve les affaires en retard', async () => {
  serve({ 'GET /deals': [refonte, audit] })
  openApp('/affaires?q=en+retard')
  expect(await screen.findByRole('link', { name: 'Refonte' })).toBeDefined()
  expect(screen.queryByRole('link', { name: 'Audit' })).toBeNull()
  expect(screen.getByText('02/11/2026').className).toContain('late')
})

test('modifier et supprimer depuis la liste', async () => {
  const writes = serve({
    'GET /deals': [audit],
    'GET /organizations': [dupont],
    'GET /contacts': [anne],
    'GET /deals/8/delete-impact': impact,
    'DELETE /deals/8': null,
  })
  openApp('/affaires')
  await press('Modifier Audit')
  expect(screen.getByLabelText<HTMLInputElement>('Date de clôture').value).toBe('15/03/2027')
  await press('Fermer')
  await press('Supprimer Audit')
  const confirm = await screen.findByRole('button', { name: 'Supprimer' })
  await waitFor(() => expect(confirm.hasAttribute('disabled')).toBe(false))
  await press('Supprimer')
  await toasted('Affaire supprimée')
  expect(writes.map((w) => `${w.method} ${w.path}`)).toEqual(['DELETE /deals/8'])
})

test('changer l’étape sur la fiche place l’affaire en haut de sa colonne', async () => {
  let stage = 'new'
  const writes = serve({
    'GET /deals/7': () => ({ ...detail, stage }),
    'POST /deals/7/move': () => {
      stage = 'won'
      return pipelineOf(refonte)
    },
  })
  openApp('/affaires/7')
  await choose('Étape', 'Gagné')
  await toasted('Étape changée\u00a0: Gagné')
  expect(writes[0]).toEqual({
    method: 'POST',
    path: '/deals/7/move',
    body: { stage: 'won', index: 0 },
  })
  await waitFor(() =>
    expect(screen.getByRole('combobox', { name: 'Étape' }).textContent).toBe('Gagné'),
  )
})

test('un changement d’étape refusé revient en arrière', async () => {
  serve({ 'GET /deals/7': detail, 'POST /deals/7/move': refuse(500, 'Étape refusée') })
  openApp('/affaires/7')
  await choose('Étape', 'Perdu')
  await toasted('Étape refusée')
  expect(screen.getByRole('combobox', { name: 'Étape' }).textContent).toBe('Nouveau')
})

test('supprimer depuis la fiche ramène à la liste', async () => {
  serve({
    'GET /deals': [],
    'GET /deals/8': { ...audit, timeline: [] },
    'GET /deals/8/delete-impact': impact,
    'DELETE /deals/8': null,
  })
  openApp('/affaires/8')
  expect(await screen.findByText('Non renseigné')).toBeDefined()
  await press('Supprimer')
  const confirm = await screen.findByRole('button', { name: 'Supprimer' })
  await waitFor(() => expect(confirm.hasAttribute('disabled')).toBe(false))
  await press('Supprimer')
  await waitFor(() => expect(address()).toBe('/affaires'))
  expect(await screen.findByText('Aucune affaire pour le moment')).toBeDefined()
})
