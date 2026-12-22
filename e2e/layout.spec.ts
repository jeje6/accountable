import type { Locator, Page } from '@playwright/test'
import { box, expect, seed, test } from './helpers'

test.beforeAll(() => seed())
// Playwright cache les barres de défilement ; elles changent pourtant les largeurs.
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })

const boxes = (locator: Locator) =>
  locator.evaluateAll((elements) =>
    elements.map((element) => {
      const { left, right, top, bottom, width, height } = element.getBoundingClientRect()
      return { left, right, top, bottom, width, height }
    }),
  )

const spread = (values: number[]) => Math.max(...values) - Math.min(...values)

/** Les éléments dont le texte dépasse la place prévue. */
const overflowing = (locator: Locator) =>
  locator.evaluateAll((elements) => elements.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent))

const noSidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)

for (const [width, height] of [[1280, 800], [1440, 900], [1920, 1080]]) {
  test.describe(`${width} px`, () => {
    test.use({ viewport: { width, height } })

    test('tableau de bord : bords alignés, aucun chiffre coupé', async ({ page }) => {
      await page.goto('/')
      await expect(page.locator('.recharts-surface')).toHaveCount(4)
      const tiles = await boxes(page.locator('.tile'))
      expect(spread(tiles.map((t) => t.width))).toBeLessThan(1)
      expect(spread(tiles.map((t) => t.height))).toBeLessThan(1)

      const panel = (name: string) => box(page.getByRole('region', { name, exact: true }))
      const [followUps, revenue, funnel, won, byStage, recent] = await Promise.all(
        ['Relances à faire', 'Revenu gagné, 12 derniers mois', 'Entonnoir des ventes', 'Affaires gagnées par mois', 'Pipeline par étape', 'Activité récente'].map(panel),
      )
      const close = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1)
      close(followUps.x, tiles[0].left)
      close(followUps.width, tiles[0].width)
      close(revenue.x, tiles[1].left)
      close(revenue.x + revenue.width, tiles[2].right)
      close(funnel.x, tiles[1].left)
      close(won.x, tiles[2].left)
      close(funnel.height, won.height)
      close(byStage.width, revenue.width)
      close(followUps.y, revenue.y)
      close(followUps.y + followUps.height, byStage.y + byStage.height)
      close(recent.x, followUps.x)
      close(recent.x + recent.width, tiles[2].right)

      expect(await overflowing(page.locator('.tile .value, .alerts > *, .funnel p, .stage-bar p, .panel'))).toEqual([])
      expect(spread((await boxes(page.locator('.follow-up:visible'))).map((r) => r.height))).toBeLessThan(1)
      expect(await noSidewaysScroll(page)).toBe(true)
    })

    test('pipeline : colonnes et cartes égales', async ({ page }) => {
      await page.goto('/pipeline')
      await expect(page.locator('.card').first()).toBeVisible()
      const columns = await boxes(page.locator('.column'))
      expect(columns).toHaveLength(6)
      expect(spread(columns.map((c) => c.width))).toBeLessThan(1)
      expect(Math.min(...columns.map((c) => c.width))).toBeGreaterThanOrEqual(178)
      expect(spread((await boxes(page.locator('.column header'))).map((h) => h.height))).toBeLessThan(1)
      const cards = await boxes(page.locator('.card'))
      expect(spread(cards.map((c) => c.width))).toBeLessThan(1)
      expect(cards.every((c) => Math.abs(c.height - 146) < 1)).toBe(true)
      expect(await overflowing(page.locator('.column header p, .board-total b, .card .figures, .card .foot'))).toEqual([])
      expect(await noSidewaysScroll(page)).toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight)).toBe(true)
      const board = page.locator('.board')
      const fits = await board.evaluate((element) => element.scrollWidth <= element.clientWidth)
      expect(fits).toBe(width >= 1440)
    })

    test('tableaux : aucun en-tête ni montant coupé', async ({ page }) => {
      for (const path of ['/organisations', '/contacts', '/affaires', '/organisations/5', '/contacts/14']) {
        await page.goto(path)
        await expect(page.locator('tbody tr').first()).toBeVisible()
        expect(await overflowing(page.locator('th, td:has(.num), td:has(.badge)')), path).toEqual([])
        expect(await noSidewaysScroll(page), path).toBe(true)
      }
    })
  })
}
