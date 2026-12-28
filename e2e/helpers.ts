import { execFileSync } from 'node:child_process'
import { expect, test as base, type Locator, type Page } from '@playwright/test'
import { API_URL, DATABASE } from './settings'

/** Remet les données d'exemple dans la base des tests. */
export function seed(database = DATABASE) {
  execFileSync('uv', ['run', '--directory', 'backend', 'python', '-m', 'app.seed'], {
    env: { ...process.env, ACCOUNTABLE_DB: database },
    stdio: 'pipe',
  })
}

/** Chaque test échoue aussi sur une erreur ou un avertissement de la console. */
export const test = base.extend<{ expectedConsole: RegExp[]; consoleGuard: void }>({
  expectedConsole: [[], { option: true }],
  consoleGuard: [
    async ({ page, expectedConsole }, use) => {
      const messages: string[] = []
      page.on('console', (message) => {
        const text = `${message.type()}: ${message.text()}`
        const unexpected = !expectedConsole.some((pattern) => pattern.test(text))
        if (['error', 'warning'].includes(message.type()) && unexpected) messages.push(text)
      })
      page.on('pageerror', (error) => messages.push(`pageerror: ${error.message}`))
      await use()
      expect(messages, 'console du navigateur').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

/** Les espaces insécables d'Intl deviennent des espaces simples. */
export const plain = (text: string | null) => (text ?? '').replace(/\s+/g, ' ').trim()

const pad = (value: number) => String(value).padStart(2, '0')

function dayFromToday(days: number) {
  const day = new Date()
  day.setHours(12, 0, 0, 0)
  day.setDate(day.getDate() + days)
  return day
}

/** « JJ/MM/AAAA », à tant de jours d'aujourd'hui. */
export function frenchDate(days = 0) {
  const day = dayFromToday(days)
  return `${pad(day.getDate())}/${pad(day.getMonth() + 1)}/${day.getFullYear()}`
}

export async function api<T>(path: string): Promise<T> {
  const response = await fetch(`${API_URL}/api/${path}`)
  expect(response.ok, path).toBe(true)
  return (await response.json()) as T
}

export const toast = (page: Page, text: string | RegExp) =>
  expect(page.locator('.toast').filter({ hasText: text }).first()).toBeVisible()

export async function choose(page: Page, field: string, option: string) {
  await page.getByRole('combobox', { name: field, exact: true }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

export const save = (page: Page) => page.getByRole('button', { name: 'Enregistrer' }).click()

export const row = (page: Page, name: string) =>
  page.getByRole('row').filter({ has: page.getByRole('link', { name, exact: true }) })

/** Les textes d'une colonne d'un tableau, dans l'ordre affiché. */
export async function columnTexts(page: Page, index: number) {
  const texts = await page.locator(`tbody tr td:nth-child(${index})`).allTextContents()
  return texts.map(plain)
}

/** Un clic sur chaque état du tri : croissant, décroissant, puis l'ordre par défaut. */
export async function checkSorting(page: Page, heading: string, index: number) {
  const button = page.getByRole('columnheader', { name: heading, exact: true }).getByRole('button')
  const header = page.getByRole('columnheader', { name: heading, exact: true })
  const initial = await columnTexts(page, index)
  const sorted = [...initial].sort(new Intl.Collator('fr', { numeric: true, sensitivity: 'base' }).compare)
  await button.click()
  await expect(header).toHaveAttribute('aria-sort', 'ascending')
  expect(await columnTexts(page, index)).toEqual(sorted)
  await button.click()
  await expect(header).toHaveAttribute('aria-sort', 'descending')
  expect(await columnTexts(page, index)).toEqual(sorted.reverse())
  await button.click()
  await expect(header).not.toHaveAttribute('aria-sort')
  expect(await columnTexts(page, index)).toEqual(initial)
}

export async function box(locator: Locator) {
  const result = await locator.boundingBox()
  expect(result).not.toBeNull()
  return result!
}

/** Une page de chaque sorte. */
export const PAGES = ['/', '/organisations', '/contacts', '/affaires', '/pipeline', '/organisations/5', '/contacts/14', '/affaires/1']

/** Ce qui sort de l'écran, hors des zones faites pour défiler de côté. */
export const offScreen = (page: Page) =>
  page.evaluate(() => {
    const scrolls = (element: Element | null): boolean =>
      !!element && element !== document.body && (/auto|scroll/.test(getComputedStyle(element).overflowX) || scrolls(element.parentElement))
    const width = document.documentElement.clientWidth
    const out = [...document.querySelectorAll('#root *')].filter((e) => {
      const box = e.getBoundingClientRect()
      return box.width > 0 && !e.closest('.sr-only, svg') && (box.right > width + 1 || box.left < -1) && !scrolls(e.parentElement)
    })
    return [
      ...out.map((e) => `${e.tagName}.${e.className}`),
      ...(document.documentElement.scrollWidth > width ? [`page de ${document.documentElement.scrollWidth} px`] : []),
    ]
  })
