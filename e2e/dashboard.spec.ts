import type { Page } from '@playwright/test'
import { api, choose, expect, frenchDate, plain, save, seed, test, toast } from './helpers'

test.beforeAll(() => seed())

interface Dashboard {
  won_this_month: { count: number; value: number }
  months: { month: string; count: number; value: number }[]
  open: { value: number; expected_revenue: number }
}

const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const lastMonth = (page: Page, chart: string) => page.getByRole('list', { name: chart }).getByRole('listitem').last()
const amount = (value: number) =>
  plain(new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value))

test('les chiffres sont ceux de l’API', async ({ page }) => {
  await page.goto('/')
  const data = await api<Dashboard>('dashboard')
  await expect(region(page, 'Pipeline ouvert')).toBeVisible()
  expect(plain(await region(page, 'Pipeline ouvert').textContent())).toContain(amount(data.open.value))
  expect(plain(await region(page, 'Revenu attendu').textContent())).toContain(amount(data.open.expected_revenue))
  expect(plain(await region(page, 'Gagné ce mois').textContent())).toContain(amount(data.won_this_month.value))
  await expect(page.locator('.alerts')).toHaveText(/6relances en retard4affaires en retard/)
  await expect(page.getByRole('list', { name: 'Revenu gagné par mois' }).getByRole('listitem')).toHaveCount(12)
  const bars = page.locator('.recharts-bar-rectangle path')
  await expect(bars).toHaveCount(data.months.filter((m) => m.count > 0).length)
  await expect(page.locator('.recharts-area-curve')).toBeVisible()
  await expect(region(page, 'Activité récente').locator('.recent > li')).toHaveCount(10)
  await expect(page.locator('.funnel li')).toHaveCount(5)
})

test('une nouvelle relance apparaît, puis part une fois faite', async ({ page }) => {
  await page.goto('/contacts?q=samir')
  await page.getByRole('link', { name: 'Samir Haddad' }).click()
  await page.getByRole('button', { name: 'Journaliser une activité' }).click()
  await page.getByLabel('Description').fill('Rappeler au sujet du devis')
  await page.getByLabel('Date de relance').fill(frenchDate())
  await save(page)
  await toast(page, 'Activité enregistrée')
  await page.getByRole('link', { name: 'Tableau de bord' }).click()
  const followUp = page.locator('.follow-up').filter({ hasText: 'Rappeler au sujet du devis' })
  await expect(followUp).toBeVisible()
  await expect(page.locator('.group').filter({ hasText: 'Aujourd’hui' }).locator('h3 .num')).toHaveText('3')
  await followUp.getByRole('checkbox').click()
  await toast(page, 'Relance faite')
  await expect(followUp).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.follow-up').first()).toBeVisible()
  await expect(followUp).toHaveCount(0)
})

test('une affaire gagnée ce mois change les chiffres et les deux graphiques', async ({ page }) => {
  await page.goto('/')
  const before = (await api<Dashboard>('dashboard')).won_this_month
  await page.getByRole('button', { name: 'Nouvelle affaire' }).click()
  await page.getByLabel('Nom', { exact: true }).fill('Commande de décembre')
  await choose(page, 'Organisation', 'Épicerie Lambert')
  await page.getByLabel('Valeur', { exact: true }).fill('10000')
  await page.getByLabel('Date de clôture').fill(frenchDate())
  await save(page)
  await toast(page, 'Affaire enregistrée')
  await expect(region(page, 'Pipeline ouvert')).toContainText('22 affaires ouvertes')

  await page.getByRole('link', { name: 'Affaires', exact: true }).click()
  await page.getByRole('link', { name: 'Commande de décembre' }).click()
  await choose(page, 'Étape', 'Gagné')
  await toast(page, 'Étape changée : Gagné')
  await page.getByRole('link', { name: 'Tableau de bord' }).click()

  const won = region(page, 'Gagné ce mois')
  await expect(won).toContainText(`${before.count + 1} affaires gagnées`)
  expect(plain(await won.textContent())).toContain(amount(before.value + 10_000))
  await expect(lastMonth(page, 'Affaires gagnées par mois')).toContainText(`${before.count + 1} affaires gagnées`)
  expect(plain(await lastMonth(page, 'Revenu gagné par mois').textContent())).toContain(amount(before.value + 10_000).replace(' $US', ',00 $US'))
  expect(plain(await page.locator('.chart-value').textContent())).toBe(amount(before.value + 10_000))
  await expect(region(page, 'Activité récente').getByRole('listitem').first()).toContainText('Passé de Nouveau à Gagné')
})
