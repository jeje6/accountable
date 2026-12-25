import type { Page } from '@playwright/test'
import { expect, seed, test } from './helpers'

test.beforeEach(() => seed())

const PAGES = ['/', '/organisations', '/contacts', '/affaires', '/pipeline', '/organisations/5', '/contacts/14', '/affaires/1']

/** Ce qui sort de l'écran, hors des zones faites pour défiler de côté. */
const offScreen = (page: Page) =>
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

for (const [width, height] of [[360, 740], [768, 1024], [1024, 768], [1140, 800]]) {
  test(`${width} px : rien ne sort de l’écran`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    for (const path of PAGES) {
      await page.goto(path)
      await expect(page.locator('.recharts-surface, .card, tbody tr, .timeline').first()).toBeVisible()
      expect(await offScreen(page), path).toEqual([])
    }
    await page.goto('/')
    await expect(page.locator('.recharts-surface')).toHaveCount(4)
    const cut = await page
      .locator('.tile .value, .alerts > *, .funnel p, .stage-bar p, .panel')
      .evaluateAll((all) => all.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent))
    expect(cut).toEqual([])
  })
}

test.describe('téléphone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('naviguer, trier, ajouter une organisation', async ({ page }) => {
    await page.goto('/')
    const menu = page.getByRole('navigation', { name: 'Sections' })
    const bar = (await menu.boundingBox())!
    expect(Math.round(bar.y + bar.height)).toBe(844)
    await menu.getByRole('link', { name: 'Organisations' }).tap()
    await expect(page).toHaveURL(/organisations$/)

    await page.getByRole('button', { name: 'Nom', exact: true }).tap()
    await page.getByRole('button', { name: 'Nom', exact: true }).tap()
    await expect(page).toHaveURL(/tri|sort/)
    const names = await page.locator('tbody .name').allTextContents()
    expect(names).toEqual([...names].sort(new Intl.Collator('fr').compare).reverse())

    await page.getByRole('button', { name: 'Nouvelle organisation' }).tap()
    const sheet = page.getByRole('dialog')
    expect((await sheet.boundingBox())!.width).toBe(390)
    await sheet.getByLabel('Nom', { exact: true }).fill('Zinguerie Mobile')
    await sheet.getByRole('button', { name: 'Enregistrer' }).tap()
    await expect(sheet).toBeHidden()
    await expect(page.getByRole('link', { name: 'Zinguerie Mobile' })).toBeVisible()
  })

  test('un appui long déplace une carte, un geste rapide fait défiler', async ({ page }) => {
    await page.goto('/pipeline')
    const card = page.locator('[data-stage="new"] .card').first()
    await expect(card).toBeVisible()
    const id = await card.getAttribute('data-deal')
    const from = (await card.boundingBox())!
    const x = from.x + 100
    const y = from.y + 60
    const client = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', px = 0, py = 0) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: px, y: py }] })

    // Geste rapide vers le haut : la colonne défile, aucune carte n'est soulevée.
    await touch('touchStart', x, y + 150)
    for (let i = 1; i <= 8; i++) await touch('touchMove', x, y + 150 - i * 15)
    await expect(page.locator('.card.lifted')).toHaveCount(0)
    await touch('touchEnd')
    const cards = page.locator('[data-stage="new"] .cards')
    await expect.poll(() => cards.evaluate((e) => e.scrollTop)).toBeGreaterThan(20)
    // L'élan continue après le doigt : on attend l'arrêt avant de remonter.
    await cards.evaluate(async (e) => {
      for (let still = 0, last = -1; still < 10; last = e.scrollTop) {
        await new Promise(requestAnimationFrame)
        still = e.scrollTop === last ? still + 1 : 0
      }
      e.scrollTo(0, 0)
    })
    await expect.poll(() => cards.evaluate((e) => e.scrollTop)).toBe(0)

    // Appui long, puis glissement vers la colonne voisine, à moitié visible.
    await touch('touchStart', x, y)
    await expect(page.locator('.card.lifted')).toBeVisible()
    for (let i = 1; i <= 12; i++) await touch('touchMove', x + ((350 - x) * i) / 12, y)
    const moved = page.waitForResponse((r) => r.url().includes(`/deals/${id}/move`) && r.ok())
    await expect(page.locator(`[data-stage="qualified"] [data-deal="${id}"]`)).toBeAttached()
    await touch('touchEnd')
    await moved
    await page.reload()
    await expect(page.locator(`[data-stage="qualified"] [data-deal="${id}"]`)).toBeAttached()
  })
})
