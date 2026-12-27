// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { api, type Contact, type Deal, type Organization } from '../../lib/api'
import { queryClient } from '../../queryClient'
import { DealForm } from './DealForm'

const dupont = { id: 1, name: 'Dupont' }
const lambert = { id: 2, name: 'Lambert' }
const contact = (id: number, name: string, organization: typeof dupont) =>
  ({ id, name, organization }) as Contact

const deal: Deal = {
  id: 7,
  name: 'Refonte',
  organization: dupont,
  contact: { id: 11, name: 'Anne' },
  stage: 'proposal',
  value: 1234.5,
  probability: 42,
  expected_revenue: 518.49,
  close_date: '2027-01-15',
  is_late: false,
  position: 0,
}

beforeAll(() => {
  // Radix Select s'appuie sur des fonctions que jsdom n'a pas.
  Object.assign(Element.prototype, { hasPointerCapture: () => false, scrollIntoView: () => {} })
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
})

let save: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  vi.spyOn(api, 'organizations').mockResolvedValue([dupont, lambert] as Organization[])
  vi.spyOn(api, 'contacts').mockResolvedValue([
    contact(11, 'Anne', dupont),
    contact(12, 'Bruno', dupont),
    contact(21, 'Chloé', lambert),
  ])
  save = vi.spyOn(api, 'saveDeal').mockResolvedValue({ ...deal, timeline: [] })
})
afterEach(() => {
  cleanup()
  queryClient.clear()
  vi.restoreAllMocks()
})

async function open(props: Parameters<typeof DealForm>[0]) {
  render(
    <QueryClientProvider client={queryClient}>
      <DealForm {...props} />
    </QueryClientProvider>,
  )
  await waitFor(() => expect(queryClient.getQueryData(['contacts'])).toBeDefined())
}

async function choose(field: string, option: string) {
  await userEvent.click(screen.getByRole('combobox', { name: field }))
  await userEvent.click(await screen.findByRole('option', { name: option }))
}

const probability = () => screen.getByLabelText<HTMLInputElement>('Probabilité')

async function submit() {
  await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
  await waitFor(() => expect(save).toHaveBeenCalled())
  return save.mock.calls[0] as [number | undefined, Record<string, unknown>]
}

test('sans toucher à la probabilité, elle n’est pas envoyée', async () => {
  await open({ deal, onClose: () => {} })
  expect(probability().value).toBe('42')
  const [id, input] = await submit()
  expect(id).toBe(7)
  expect(input).toEqual({
    name: 'Refonte',
    organization_id: 1,
    contact_id: 11,
    stage: 'proposal',
    value: 1234.5,
    close_date: '2027-01-15',
  })
})

test('choisir une étape montre sa probabilité habituelle, sans l’envoyer', async () => {
  await open({ deal, onClose: () => {} })
  await userEvent.clear(probability())
  await userEvent.type(probability(), '60')
  await choose('Étape', 'Négociation')
  expect(probability().value).toBe('75')
  const [, input] = await submit()
  expect(input).toMatchObject({ stage: 'negotiation' })
  expect(input).not.toHaveProperty('probability')
})

test('une probabilité tapée après l’étape est envoyée', async () => {
  await open({ deal, onClose: () => {} })
  await choose('Étape', 'Négociation')
  await userEvent.clear(probability())
  await userEvent.type(probability(), '60')
  const [, input] = await submit()
  expect(input).toMatchObject({ stage: 'negotiation', probability: 60 })
})

test('changer d’organisation retire un contact qui n’y travaille pas', async () => {
  await open({ deal, onClose: () => {} })
  await choose('Organisation', 'Lambert')
  expect(screen.getByRole('combobox', { name: 'Contact principal' }).textContent).toContain(
    'Aucun contact',
  )
  await userEvent.click(screen.getByRole('combobox', { name: 'Contact principal' }))
  const offered = (await screen.findAllByRole('option')).map((option) => option.textContent)
  expect(offered).toEqual(['Aucun contact', 'Chloé'])
  await userEvent.keyboard('{Escape}')
  const [, input] = await submit()
  expect(input).toMatchObject({ organization_id: 2, contact_id: null })
})

test('les champs obligatoires sont signalés avant l’envoi', async () => {
  await open({ defaults: { stage: 'qualified' }, onClose: () => {} })
  expect(probability().value).toBe('25')
  await userEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))
  for (const message of [
    'Le nom est obligatoire',
    'L’organisation est obligatoire',
    'La valeur est obligatoire',
    'La date de clôture est obligatoire',
  ])
    expect(await screen.findByText(message)).toBeDefined()
  expect(save).not.toHaveBeenCalled()
})
