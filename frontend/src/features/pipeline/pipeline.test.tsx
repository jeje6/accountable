// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { STAGES } from '../../lib/api'
import { applyMove } from '../../lib/board'
import { anne, audit, dupont, pipelineOf, refonte } from '../../testing/data'
import { address, openApp, press, refuse, serve, setUpApp, toasted } from '../../testing/app'

setUpApp()

const board = pipelineOf(refonte, audit)

/** jsdom ne met rien en page : colonnes de 200 px côte à côte, cartes de 80 px empilées. */
function layout(this: Element) {
  const column = this.closest('.column')
  if (!column) return new DOMRect(0, 0, 0, 0)
  const left = 220 * STAGES.findIndex((stage) => stage === column.getAttribute('data-stage'))
  if (this === column) return new DOMRect(left, 0, 200, 800)
  const rank = [...column.querySelectorAll('[data-deal]')].indexOf(this)
  return new DOMRect(left, 100 + 100 * Math.max(rank, 0), 200, 80)
}

beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(layout)
})
afterEach(() => {
  vi.restoreAllMocks()
})

const column = (name: string) => screen.getByRole('region', { name })
const cards = (name: string) =>
  [...column(name).querySelectorAll('[data-deal] .name')].map((card) => card.textContent)
const heard = (text: string) => waitFor(() => expect(document.body.textContent).toContain(text))

async function lift(name: string) {
  const card = await waitFor(() => {
    const found = document.querySelector<HTMLElement>(`[data-deal] .name[title="${name}"]`)
    return found!.closest<HTMLElement>('[data-deal]')!
  })
  card.focus()
  await userEvent.keyboard('[Space]')
  await heard(`${name} est à l’étape`)
}

test('chaque colonne montre ses cartes et ses totaux', async () => {
  serve({ 'GET /pipeline': board })
  openApp('/pipeline')
  await screen.findByRole('region', { name: 'Nouveau' })
  expect(cards('Nouveau')).toEqual(['Refonte', 'Audit'])
  expect(cards('Gagné')).toEqual([])
  expect(within(column('Nouveau')).getByText('2 affaires')).toBeDefined()
  expect(within(column('Nouveau')).getByText('En retard')).toBeDefined()
})

test('au clavier, vers la colonne voisine : montré, envoyé, confirmé', async () => {
  const move = { id: 7, stage: 'qualified', index: 0 } as const
  let current = board
  const writes = serve({
    'GET /pipeline': () => current,
    'POST /deals/7/move': () => (current = applyMove(board, move)),
  })
  openApp('/pipeline')
  await lift('Refonte')
  await userEvent.keyboard('[ArrowRight]')
  await heard('Refonte est à l’étape Qualifié, position 1.')
  await userEvent.keyboard('[Space]')
  await waitFor(() => expect(cards('Qualifié')).toEqual(['Refonte']))
  expect(cards('Nouveau')).toEqual(['Audit'])
  await waitFor(() =>
    expect(writes).toEqual([
      { method: 'POST', path: '/deals/7/move', body: { stage: 'qualified', index: 0 } },
    ]),
  )
})

test('au clavier, dans la même colonne ; un refus remet la carte à sa place', async () => {
  const writes = serve({
    'GET /pipeline': board,
    'POST /deals/7/move': refuse(500, 'Réessayez.'),
  })
  openApp('/pipeline')
  await lift('Refonte')
  await userEvent.keyboard('[ArrowDown]')
  await heard('Refonte est à l’étape Nouveau, position 2.')
  await userEvent.keyboard('[Space]')
  await toasted('Le déplacement a échoué, la carte est revenue à sa place. Réessayez.')
  expect(writes[0].body).toEqual({ stage: 'new', index: 1 })
  expect(cards('Nouveau')).toEqual(['Refonte', 'Audit'])
})

test('Échap annule, sans rien envoyer', async () => {
  const writes = serve({ 'GET /pipeline': board })
  openApp('/pipeline')
  await lift('Audit')
  await userEvent.keyboard('[ArrowUp]')
  await heard('Audit est à l’étape Nouveau, position 1.')
  await userEvent.keyboard('[Escape]')
  await heard('Déplacement annulé. Audit est revenue à sa place.')
  expect(cards('Nouveau')).toEqual(['Refonte', 'Audit'])
  expect(writes).toEqual([])
})

test('Entrée ou un clic ouvre l’affaire', async () => {
  serve({ 'GET /pipeline': board, 'GET /deals/7': { ...refonte, timeline: [] } })
  openApp('/pipeline')
  await userEvent.click(await screen.findByText('Refonte'))
  expect(address()).toBe('/affaires/7')
  await userEvent.click(await screen.findByRole('link', { name: 'Pipeline' }))
  const card = (await screen.findByText('Refonte')).closest<HTMLElement>('[data-deal]')!
  card.focus()
  await userEvent.keyboard('{Enter}')
  expect(address()).toBe('/affaires/7')
})

test('ajouter depuis une colonne choisit son étape', async () => {
  serve({ 'GET /pipeline': board, 'GET /organizations': [dupont], 'GET /contacts': [anne] })
  openApp('/pipeline')
  await press('Nouvelle affaire à l’étape Proposition')
  expect(screen.getByRole('combobox', { name: 'Étape' }).textContent).toBe('Proposition')
})
