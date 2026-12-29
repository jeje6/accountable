// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { dashboard } from '../../testing/data'
import { openApp, press, refuse, serve, setUpApp, toasted } from '../../testing/app'
import { niceTicks } from './charts'

setUpApp({ width: 800 })

const plain = (element: Element | null) => (element?.textContent ?? '').replace(/\s/g, ' ')
const items = (list: string) =>
  within(screen.getByRole('list', { name: list }))
    .getAllByRole('listitem')
    .map(plain)

test('les tuiles, les alertes et les graphiques montrent les chiffres du serveur', async () => {
  serve({ 'GET /dashboard': dashboard })
  openApp('/')
  const open = await screen.findByRole('region', { name: 'Pipeline ouvert' })
  expect(plain(open)).toBe('Pipeline ouvert3 000 $US2 affaires ouvertes')
  expect(plain(screen.getByRole('region', { name: 'Revenu attendu' }))).toContain(
    '10 % du pipeline',
  )
  expect(plain(document.querySelector('.alerts'))).toBe('1relance en retard1affaire en retard')
  expect(items('Revenu gagné par mois')).toHaveLength(3)
  expect(items('Affaires gagnées par mois').at(-1)).toContain('1 affaire gagnée')
  expect(items('Valeur ouverte par étape')[1]).toBe('Qualifié : 2 000,00 $US')
  // Les graphiques sont vraiment dessinés, avec la valeur du dernier mois.
  await waitFor(() => {
    expect(plain(document.querySelector('.chart-value'))).toBe('5 000 $US')
    expect(document.querySelectorAll('.stage-bar rect[fill="var(--stage)"]')).toHaveLength(4)
  })
})

test('des données vides s’affichent sans erreur', async () => {
  const none = { count: 0, value: 0 }
  serve({
    'GET /dashboard': {
      ...dashboard,
      open: { ...none, expected_revenue: 0 },
      overdue_follow_ups: 2,
      late_deals: { count: 3, value: 1 },
      funnel: dashboard.funnel.map((step) => ({ ...step, ...none })),
      months: dashboard.months.map((m) => ({ ...m, ...none })),
      by_stage: dashboard.by_stage.map((s) => ({ ...s, value: 0, expected_revenue: 0 })),
      follow_ups: { overdue: [], today: [], week: [], later: [] },
      recent_activity: [],
    },
  })
  openApp('/')
  expect(await screen.findByText('Aucune relance en retard')).toBeDefined()
  expect(screen.getByText('Aucune activité pour le moment')).toBeDefined()
  expect(plain(document.querySelector('.alerts'))).toBe('2relances en retard3affaires en retard')
  expect(document.querySelectorAll('.stage-bar rect[fill="var(--stage)"]')).toHaveLength(0)
})

test('une relance cochée part ; refusée, elle se décoche', async () => {
  let failing = true
  let data = dashboard
  serve({
    'GET /dashboard': () => data,
    'PATCH /activities/21/follow-up': () => {
      if (failing) return refuse(500, 'Relance refusée')
      data = { ...dashboard, follow_ups: { ...dashboard.follow_ups, overdue: [] } }
      return dashboard.follow_ups.overdue[0]
    },
  })
  openApp('/')
  const box = await screen.findByRole<HTMLInputElement>('checkbox', { name: 'Rappeler Anne' })
  await userEvent.click(box)
  await toasted('Relance refusée')
  await waitFor(() => expect(box.checked).toBe(false))
  failing = false
  await userEvent.click(box)
  await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'Rappeler Anne' })).toBeNull())
})

test('« Nouvelle affaire » ouvre le formulaire', async () => {
  serve({ 'GET /dashboard': dashboard, 'GET /organizations': [], 'GET /contacts': [] })
  openApp('/')
  await press('Nouvelle affaire')
  expect(screen.getByRole('dialog', { name: 'Nouvelle affaire' })).toBeDefined()
})

test.each([
  [0, 10_000, [0, 2000, 4000, 6000, 8000, 10_000]],
  [12_000, 10_000, [0, 2500, 5000, 7500, 10_000, 12_500]],
])('graduations rondes jusqu’à %d', (max, minimum, ticks) => {
  expect(niceTicks(max, minimum)).toEqual(ticks)
})
