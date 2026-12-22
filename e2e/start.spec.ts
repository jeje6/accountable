import { expect, plain, seed, test } from './helpers'

test.beforeAll(() => seed())

test('s’ouvre sur le tableau de bord, avec les données d’exemple', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle('Tableau de bord | Accountable')
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr')
  await expect(page.getByText('Bonjour, voici votre journée')).toBeVisible()
  const tile = page.getByRole('region', { name: 'Pipeline ouvert' })
  await expect(tile).toContainText('21 affaires ouvertes')
  expect(plain(await tile.textContent())).toContain('811 350 $US')
})

test('les cinq sections se chargent, sans rien demander à Internet', async ({ page }) => {
  const outside: string[] = []
  page.on('request', (request) => {
    const { protocol, hostname } = new URL(request.url())
    if (protocol.startsWith('http') && !['localhost', '127.0.0.1'].includes(hostname)) outside.push(request.url())
  })
  await page.goto('/')
  const sections = page.getByRole('navigation', { name: 'Sections' })
  for (const [name, content] of [
    ['Organisations', 'Laiterie du Vercors'],
    ['Contacts', 'Anne Morvan'],
    ['Affaires', 'Plateforme de commandes'],
    ['Pipeline', 'Étiquetage des produits'],
    ['Tableau de bord', 'Relances à faire'],
  ]) {
    await sections.getByRole('link', { name }).click()
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await expect(page.getByText(content).first()).toBeVisible()
    await expect(sections.getByRole('link', { name })).toHaveAttribute('aria-current', 'page')
  }
  const families = await page.evaluate(async () => {
    await document.fonts.ready
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, ''))
  })
  expect(new Set(families)).toEqual(new Set(['Instrument Sans', 'Instrument Serif', 'JetBrains Mono']))
  expect(outside).toEqual([])
})

test('une adresse inconnue mène à une page en français', async ({ page }) => {
  await page.goto('/inconnu')
  await expect(page.getByRole('heading', { name: 'Page introuvable' })).toBeVisible()
  await page.getByRole('link', { name: 'Retour au tableau de bord' }).click()
  await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible()
})
