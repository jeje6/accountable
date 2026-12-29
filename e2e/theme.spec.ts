import type { Page } from '@playwright/test'
import { PAGES, box, expect, offScreen, seed, test, toast } from './helpers'

test.beforeAll(() => seed())

const DARK_PAGE = 'rgb(4, 35, 46)'
const LIGHT_PAGE = 'rgb(240, 244, 245)'
const SECTIONS = ['/', '/organisations', '/contacts', '/affaires', '/pipeline']

const html = (page: Page) => page.locator('html')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function open(page: Page, path: string) {
  await page.goto(path)
  await expect(page.locator('.recharts-surface, .card, tbody tr, .timeline').first()).toBeVisible()
}

/** Le choix déjà gardé, comme après une visite précédente. */
const savedDark = (page: Page) => page.addInitScript(() => localStorage.setItem('accountable-theme', 'dark'))

async function expectMode(page: Page, mode: 'light' | 'dark') {
  await expect(page.locator('body')).toHaveCSS('background-color', mode === 'dark' ? DARK_PAGE : LIGHT_PAGE)
  await expect(html(page)).toHaveCSS('color-scheme', mode)
  await expect(button(page, mode === 'dark' ? 'Mode clair' : 'Mode sombre')).toBeVisible()
}

test('s’ouvre en mode clair, même si l’appareil demande le sombre', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await open(page, '/')
  await expectMode(page, 'light')
})

test('le choix est gardé après un rechargement et dans chaque section, aller et retour', async ({ page }) => {
  await open(page, '/')
  await button(page, 'Mode sombre').click()
  await expectMode(page, 'dark')
  await page.reload()
  await expectMode(page, 'dark')
  for (const path of SECTIONS) {
    await open(page, path)
    await expectMode(page, 'dark')
  }
  await button(page, 'Mode clair').click()
  await expectMode(page, 'light')
  await page.reload()
  await expectMode(page, 'light')
})

test('le mode gardé est posé avant le script de l’application', async ({ page }) => {
  await savedDark(page)
  let start = () => {}
  const held = new Promise<void>((resolve) => (start = resolve))
  await page.route('**/src/main.tsx*', async (route) => {
    await held
    await route.continue()
  })
  await page.goto('/', { waitUntil: 'commit' })
  await expect(html(page)).toHaveAttribute('data-theme', 'dark')
  await expect(html(page)).toHaveCSS('background-color', DARK_PAGE)
  await expect(page.locator('#root')).toBeEmpty()
  start()
  await expectMode(page, 'dark')
})

test('stockage bloqué : mode clair, et le bouton marche', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Stockage bloqué', 'SecurityError')
      },
    }),
  )
  await open(page, '/')
  await expectMode(page, 'light')
  await button(page, 'Mode sombre').click()
  await expectMode(page, 'dark')
})

for (const [width, height] of [[1440, 900], [1024, 768], [768, 1024], [360, 740]]) {
  test(`${width} px : le bouton est visible sur chaque page`, async ({ page }) => {
    // Neuf pages à charger : 30 s ne suffisent pas toujours sur une machine occupée.
    test.setTimeout(60_000)
    await page.setViewportSize({ width, height })
    await savedDark(page)
    for (const path of PAGES) {
      await open(page, path)
      const toggle = button(page, 'Mode clair')
      await expect(toggle, path).toBeInViewport({ ratio: 1 })
      await expect(toggle.getByText('Mode clair')).toBeVisible({ visible: width >= 1280 })
      if (width > 767) continue
      // Sur la ligne « Accountable », centré sur le nom, sans la grandir.
      const line = await box(page.locator('.sidebar'))
      expect(Math.round(line.height), path).toBe(42)
      const [name, icon] = [await box(page.locator('.wordmark')), await box(toggle)]
      expect(Math.abs(name.y + name.height / 2 - (icon.y + icon.height / 2)), path).toBeLessThan(1)
      expect(icon.x, path).toBeGreaterThan(width / 2)
      expect(await offScreen(page), path).toEqual([])
    }
    await page.goto('/inconnu')
    await expect(button(page, 'Mode clair')).toBeInViewport({ ratio: 1 })
  })
}

/** Le texte visible sous 4,5:1 dans une zone, hors blanc sur Cerulean ou Raspberry (docs/spec.md, section 6). */
const tooPale = (page: Page, zone: string) =>
  page.locator(zone).first().evaluate((root) => {
    type Color = [number, number, number, number]
    const parse = (css: string): Color => {
      const [r, g, b, a = 1] = (css.match(/[\d.]+/g) ?? []).map(Number)
      return [r, g, b, a]
    }
    const over = (top: Color, below: Color): Color =>
      [...[0, 1, 2].map((i) => top[i] * top[3] + below[i] * (1 - top[3])), 1] as Color
    const luminance = (color: Color) => {
      const [r, g, b] = color.slice(0, 3).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    /** Le fond réel : les fonds des parents, empilés jusqu'au premier opaque. */
    const behind = (element: Element): Color => {
      const layers: Color[] = []
      // Dans un graphique, le texte d'une barre est posé sur son rectangle.
      const bar = element.matches('.segment-value') && element.parentElement!.querySelector('rect')
      if (bar) layers.push(parse(getComputedStyle(bar).fill))
      for (let e: Element | null = element; e && layers.at(-1)?.[3] !== 1; e = e.parentElement)
        layers.push(parse(getComputedStyle(e).backgroundColor))
      return layers.reduceRight((below, layer) => over(layer, below), [255, 255, 255, 1] as Color)
    }

    const texts: { element: Element; color: string; text: string }[] = []
    for (const element of [root, ...root.querySelectorAll('*')]) {
      if (!element.checkVisibility({ checkVisibilityCSS: true, checkOpacity: true })) continue
      // Un bouton désactivé est pâle exprès : WCAG l'en dispense.
      if (element.closest('.sr-only, :disabled, script, style')) continue
      const style = getComputedStyle(element)
      const own = [...element.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent).join('').trim()
      if (own) texts.push({ element, color: element instanceof SVGElement ? style.fill : style.color, text: own })
      if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
        const shown = element.value || element.placeholder
        const color = element.value ? style.color : getComputedStyle(element, '::placeholder').color
        if (shown && element.type !== 'checkbox') texts.push({ element, color, text: shown })
      }
      const before = getComputedStyle(element, '::before')
      if (/^"[^"]*\p{L}/u.test(before.content)) texts.push({ element, color: before.color, text: before.content })
    }
    const pale = texts.flatMap(({ element, color, text }) => {
      const background = behind(element)
      const seen = over(parse(color), background)
      const [low, high] = [luminance(seen), luminance(background)].sort((a, b) => a - b)
      const ratio = (high + 0.05) / (low + 0.05)
      const accepted = seen.join() === '255,255,255,1' && ['17,138,178,1', '239,71,111,1'].includes(background.join())
      return ratio < 4.5 && !accepted ? [`${text} : ${ratio.toFixed(2)}, ${color} sur ${background.join()}`] : []
    })
    return { count: texts.length, pale }
  })

async function expectReadable(page: Page, zone: string, minimum: number, message = zone) {
  const { count, pale } = await tooPale(page, zone)
  expect(pale, message).toEqual([])
  // Sans cela, une zone vide passerait pour lisible.
  expect(count, `textes mesurés : ${message}`).toBeGreaterThanOrEqual(minimum)
}

for (const [width, height] of [[1440, 900], [360, 740]]) {
  test(`${width} px, mode sombre : tout le texte des pages se lit`, async ({ page }) => {
    test.setTimeout(60_000) // Neuf pages, là aussi.
    await page.setViewportSize({ width, height })
    await savedDark(page)
    for (const path of PAGES) {
      await open(page, path)
      if (path === '/') await expect(page.locator('.recharts-surface')).toHaveCount(4)
      await expectReadable(page, '#root', 20, path)
    }
    await page.goto('/inconnu')
    await expect(page.getByRole('heading', { name: 'Page introuvable' })).toBeVisible()
    await expectReadable(page, '#root', 5, '/inconnu')
  })
}

test('mode sombre : formulaire, menu, suppression et message se lisent', async ({ page }) => {
  await savedDark(page)
  await open(page, '/affaires')
  await button(page, 'Nouvelle affaire').click()
  await button(page, 'Enregistrer').click()
  await expect(page.locator('.sheet .error').first()).toBeVisible()
  await page.getByRole('combobox', { name: 'Organisation', exact: true }).click()
  await expect(page.locator('.option[data-highlighted]')).toBeVisible()
  await expectReadable(page, '.sheet', 10)
  await expectReadable(page, '.options', 5)

  await open(page, '/organisations/5')
  await button(page, 'Supprimer').click()
  await expect(page.locator('.dialog').getByRole('button', { name: 'Supprimer' })).toBeEnabled()
  await expectReadable(page, '.dialog', 4)

  await open(page, '/')
  await page.locator('.follow-up').first().getByRole('checkbox').click()
  await toast(page, 'Relance faite')
  await expectReadable(page, '.toast', 1)
})

test('mode sombre : grille, axes et infobulle des graphiques', async ({ page }) => {
  await savedDark(page)
  await open(page, '/')
  const chart = page.getByRole('region', { name: 'Revenu gagné, 12 derniers mois' }).locator('.recharts-surface')
  await expect(chart.locator('.recharts-cartesian-grid line').first()).toHaveCSS('stroke', 'rgba(205, 216, 219, 0.15)')
  await expect(chart.locator('.recharts-cartesian-axis-tick-value').first()).toHaveCSS('fill', 'rgba(205, 216, 219, 0.72)')
  await chart.hover()
  const tip = page.locator('.chart-tip')
  await expect(tip).toBeVisible()
  await expect(tip).toHaveCSS('background-color', 'rgb(7, 59, 76)')
  await expect(tip).toHaveCSS('color', 'rgb(255, 255, 255)')
  await expect(page.locator('.recharts-tooltip-cursor')).toHaveCSS('stroke', 'rgba(205, 216, 219, 0.4)')
})
