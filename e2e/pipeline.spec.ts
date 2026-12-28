import type { Locator, Page } from '@playwright/test'
import { api, box, choose, expect, frenchDate, plain, row, save, seed, test, toast } from './helpers'

const column = (page: Page, stage: string) => page.getByRole('region', { name: stage, exact: true })
const card = (page: Page, name: string) => page.locator('.board .card').filter({ has: page.locator('.name', { hasText: new RegExp(`^${name}$`) }) })
const names = async (page: Page, stage: string) => (await column(page, stage).locator('.card .name').allTextContents()).map(plain)
const header = async (page: Page, stage: string) => plain(await column(page, stage).locator('header').textContent())

/** La place d'une carte une fois immobile : après un déplacement, les cartes glissent encore vers la leur. */
async function settledBox(locator: Locator) {
  await locator.evaluate(async (element) => {
    let last = NaN
    for (let still = 0; still < 5; ) {
      await new Promise(requestAnimationFrame)
      const { top } = element.getBoundingClientRect()
      still = top === last ? still + 1 : 0
      last = top
    }
  })
  return box(locator)
}

/** Glisse une carte à la souris jusqu'à un point, relatif au centre d'une cible. « ready » : ce qu'il faut voir avant de la lâcher. */
async function drag(page: Page, name: string, target: { x: number; y: number }, ready?: () => Promise<void>) {
  await card(page, name).scrollIntoViewIfNeeded()
  const from = await settledBox(card(page, name))
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(from.x + from.width / 2 + 10, from.y + from.height / 2 + 4, { steps: 2 })
  await page.mouse.move(target.x, target.y, { steps: 12 })
  // Une image de plus : la carte prend sa place dans la nouvelle colonne.
  await page.mouse.move(target.x + 1, target.y, { steps: 2 })
  await ready?.()
  await page.mouse.up()
}

async function near(page: Page, name: string, offset: number) {
  const target = await settledBox(card(page, name))
  return { x: target.x + target.width / 2, y: target.y + target.height / 2 + offset }
}

async function center(page: Page, stage: string) {
  const target = await box(column(page, stage))
  return { x: target.x + target.width / 2, y: target.y + target.height / 2 }
}

test.beforeEach(async ({ page }) => {
  seed()
  await page.goto('/pipeline')
  await expect(page.locator('.board .card').first()).toBeVisible()
})

test('chaque carte et chaque colonne montrent leurs chiffres', async ({ page }) => {
  expect(await header(page, 'Négociation')).toBe('Négociation262 900 $USAttendu 201 660 $US4 affaires')
  expect(await names(page, 'Négociation')).toEqual([
    'Équipement du site de Lyon', 'Plateforme de commandes', 'Licences annuelles', 'Suivi des livraisons',
  ])
  const late = card(page, 'Plateforme de commandes')
  expect(plain(await late.textContent())).toBe(`Plateforme de commandesÉpicerie Lambert68 000 $US75 %${frenchDate(-13)}En retard`)
  await expect(late).toHaveCSS('background-color', 'rgb(253, 232, 237)')
  await expect(page.locator('.board .badge.late')).toHaveCount(4)
})

test('vers une autre colonne, à la place choisie', async ({ page }) => {
  await drag(page, 'Portail patients', await near(page, 'Contrat d’assistance', -20))
  const expected = ['Planification de chantier', 'Portail patients', 'Contrat d’assistance']
  expect((await names(page, 'Qualifié')).slice(0, 3)).toEqual(expected)
  await expect(card(page, 'Portail patients')).toContainText('25')
  await page.reload()
  await expect(card(page, 'Portail patients')).toBeVisible()
  expect((await names(page, 'Qualifié')).slice(0, 3)).toEqual(expected)
  expect(await names(page, 'Nouveau')).not.toContain('Portail patients')
  await page.goto('/affaires?q=portail+patients')
  await expect(row(page, 'Portail patients')).toContainText('Qualifié')
  await expect(row(page, 'Portail patients')).toContainText(/25\s%/)
})

test('après la dernière carte d’une colonne', async ({ page }) => {
  // La carte entre avant la dernière, puis passe après quand la colonne défile : comme à la main, on la lâche une fois à sa place.
  const top = async (name: string) => (await box(card(page, name))).y
  await drag(page, 'Pointage mobile', await near(page, 'Suivi des livraisons', 40), () =>
    expect.poll(async () => (await top('Pointage mobile')) - (await top('Suivi des livraisons'))).toBeGreaterThan(0),
  )
  await expect.poll(() => names(page, 'Négociation')).toEqual([
    'Équipement du site de Lyon', 'Plateforme de commandes', 'Licences annuelles', 'Suivi des livraisons', 'Pointage mobile',
  ])
})

test('dans la même colonne, vers le bas puis vers le haut', async ({ page }) => {
  const first = ['Portail patients', 'Formation des équipes', 'Étiquetage des produits', 'Suivi de flotte']
  await drag(page, 'Étiquetage des produits', await near(page, 'Formation des équipes', 0))
  await expect.poll(async () => (await names(page, 'Nouveau')).slice(0, 4)).toEqual(first)
  await page.reload()
  await expect(card(page, 'Suivi de flotte')).toBeVisible()
  expect((await names(page, 'Nouveau')).slice(0, 4)).toEqual(first)
  await drag(page, 'Suivi de flotte', await near(page, 'Portail patients', 0))
  await page.reload()
  await expect(card(page, 'Suivi de flotte')).toBeVisible()
  expect((await names(page, 'Nouveau')).slice(0, 4)).toEqual(['Suivi de flotte', ...first.slice(0, 3)])
  const { timeline, probability } = await dealNamed('Suivi de flotte')
  expect(probability).toBe(10)
  expect(timeline.filter((a) => a.type === 'stage_change')).toEqual([])
})

interface DealDetail {
  probability: number
  stage: string
  position: number
  timeline: { type: string; description: string }[]
}

async function dealNamed(name: string) {
  const { id } = (await api<{ id: number; name: string }[]>('deals')).find((d) => d.name === name)!
  return api<DealDetail>(`deals/${id}`)
}

test('plusieurs déplacements rapides, dont une colonne vidée puis remplie', async ({ page }) => {
  // Chacune se pose juste avant « Équipement du site de Lyon ». Chaque réponse est ralentie : les déplacements s'enchaînent avant elle.
  await page.route('**/move', async (route) => {
    await new Promise((done) => setTimeout(done, 500))
    await route.continue()
  })
  const lost = await names(page, 'Perdu')
  expect(lost).toHaveLength(4)
  for (const name of lost) await drag(page, name, await near(page, 'Équipement du site de Lyon', -30))
  await expect.poll(() => names(page, 'Perdu')).toEqual([])
  expect(await header(page, 'Perdu')).toBe('Perdu0 $USAttendu 0 $US0 affaire')
  await drag(page, 'Licences annuelles', await center(page, 'Perdu'))
  expect(await names(page, 'Perdu')).toEqual(['Licences annuelles'])
  const expected = lost.concat('Équipement du site de Lyon', 'Plateforme de commandes', 'Suivi des livraisons')
  expect(await names(page, 'Négociation')).toEqual(expected)
  await expect.poll(async () => (await dealNamed('Licences annuelles')).stage).toBe('lost')
  await page.reload()
  await expect(card(page, 'Licences annuelles')).toBeVisible()
  expect(await names(page, 'Négociation')).toEqual(expected)
  expect(await names(page, 'Perdu')).toEqual(['Licences annuelles'])
})

test('lâchée hors du tableau, la carte revient', async ({ page }) => {
  const before = await names(page, 'Nouveau')
  await drag(page, 'Portail patients', { x: 60, y: 500 })
  expect(await names(page, 'Nouveau')).toEqual(before)
  await expect(page).toHaveURL(/pipeline$/)
})

test('les totaux changent avant la réponse du serveur', async ({ page }) => {
  let release = () => {}
  const held = new Promise<void>((done) => (release = done))
  await page.route('**/move', async (route) => {
    await held
    await route.continue()
  })
  await drag(page, 'Équipement du site de Lyon', await near(page, 'Assistance multisite', -20))
  expect(await header(page, 'Négociation')).toBe('Négociation142 900 $USAttendu 111 660 $US3 affaires')
  expect(await header(page, 'Gagné')).toContain('26 affaires')
  expect(plain(await page.locator('.board-total').first().textContent())).toBe('Valeur ouverte691 350 $US')
  expect((await dealNamed('Équipement du site de Lyon')).stage).toBe('negotiation')
  const optimistic = await header(page, 'Gagné')
  release()
  await expect.poll(async () => (await dealNamed('Équipement du site de Lyon')).stage).toBe('won')
  expect(await header(page, 'Gagné')).toBe(optimistic)
})

test.describe('refus du serveur', () => {
  test.use({ expectedConsole: [/status of 500/] })
  test('la carte revient, avec un message', async ({ page }) => {
    await page.route('**/move', (route) => route.fulfill({ status: 500, json: { message: 'Une erreur est survenue.', fields: {} } }))
    const before = await Promise.all([names(page, 'Nouveau'), names(page, 'Qualifié'), header(page, 'Nouveau')])
    await drag(page, 'Portail patients', await near(page, 'Contrat d’assistance', -20))
    await toast(page, 'Le déplacement a échoué, la carte est revenue à sa place.')
    expect(await Promise.all([names(page, 'Nouveau'), names(page, 'Qualifié'), header(page, 'Nouveau')])).toEqual(before)
  })
})

test('au clavier, avec les annonces en français', async ({ page }) => {
  const announced = page.locator('[role=status][aria-live=assertive]')
  await card(page, 'Portail patients').focus()
  await expect(card(page, 'Portail patients')).toHaveAttribute('aria-roledescription', 'carte déplaçable')
  await page.keyboard.press('Space')
  await expect(announced).toHaveText(/Portail patients est (soulevée|à l’étape Nouveau, position 2)\./)
  await page.keyboard.press('ArrowRight')
  await expect(announced).toHaveText('Portail patients est à l’étape Qualifié, position 2.')
  await page.keyboard.press('ArrowDown')
  await expect(announced).toHaveText('Portail patients est à l’étape Qualifié, position 3.')
  await page.keyboard.press('Space')
  await expect(announced).toHaveText('Portail patients est déposée.')
  const expected = ['Planification de chantier', 'Contrat d’assistance', 'Portail patients']
  await expect.poll(async () => (await names(page, 'Qualifié')).slice(0, 3)).toEqual(expected)
  await expect.poll(async () => (await dealNamed('Portail patients')).position).toBe(2)

  await card(page, 'Portail patients').focus()
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Escape')
  await expect(announced).toHaveText('Déplacement annulé. Portail patients est revenue à sa place.')
  expect((await names(page, 'Qualifié')).slice(0, 3)).toEqual(expected)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Portail patients' })).toBeVisible()
})

test('ajouter une affaire depuis une colonne, ouvrir une carte d’un clic', async ({ page }) => {
  await page.getByRole('button', { name: 'Nouvelle affaire à l’étape Proposition' }).click()
  await expect(page.getByRole('combobox', { name: 'Étape' })).toHaveText('Proposition')
  await expect(page.getByLabel('Probabilité')).toHaveValue('50')
  await page.getByLabel('Nom').fill('Numérisation des plans')
  await choose(page, 'Organisation', 'Bâti Rhône')
  await page.getByLabel('Valeur').fill('8000')
  await page.getByLabel('Date de clôture').fill(frenchDate(40))
  await save(page)
  await expect.poll(async () => (await names(page, 'Proposition'))[0]).toBe('Numérisation des plans')
  await card(page, 'Numérisation des plans').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Numérisation des plans' })).toBeVisible()
})
