import { api, checkSorting, columnTexts, expect, plain, row, save, seed, test, toast } from './helpers'

test.beforeAll(() => seed())
test.beforeEach(async ({ page }) => {
  await page.goto('/organisations')
  await expect(page.locator('tbody tr').first()).toBeVisible()
})

test('chercher et trier, gardés après une actualisation', async ({ page }) => {
  await expect(page.locator('tbody tr')).toHaveCount(12)
  await checkSorting(page, 'Nom', 1)
  const search = page.getByRole('searchbox')
  await search.pressSequentially('EPICERIE')
  await expect(page.locator('tbody tr')).toHaveCount(1)
  await expect(row(page, 'Épicerie Lambert')).toBeVisible()
  await search.fill('sante')
  await page.getByRole('columnheader', { name: 'Nom' }).getByRole('button').click()
  await page.getByRole('columnheader', { name: 'Nom' }).getByRole('button').click()
  const expected = ['Laboratoires Sévigné', 'Clinique des Tilleuls']
  expect(await columnTexts(page, 1)).toEqual(expected)
  await page.reload()
  await expect(search).toHaveValue('sante')
  await expect(page.locator('tbody tr')).toHaveCount(2)
  expect(await columnTexts(page, 1)).toEqual(expected)
  await search.fill('zzz')
  await expect(page.getByText('Aucun résultat pour « zzz »')).toBeVisible()
})

test('ajouter, modifier, retrouver après une actualisation', async ({ page }) => {
  await page.getByRole('button', { name: 'Nouvelle organisation' }).click()
  await save(page)
  await expect(page.getByText('Le nom est obligatoire')).toBeVisible()
  await page.getByLabel('Nom').fill('Zinguerie Martin')
  await page.getByLabel('Secteur').fill('BTP')
  await save(page)
  await toast(page, 'Organisation enregistrée')
  await page.getByRole('button', { name: 'Modifier Zinguerie Martin' }).click()
  await expect(page.getByLabel('Secteur')).toHaveValue('BTP')
  await page.getByLabel('Nom').fill('Zinguerie Martin et fils')
  await save(page)
  await expect(row(page, 'Zinguerie Martin et fils')).toBeVisible()
  await page.reload()
  await expect(row(page, 'Zinguerie Martin et fils')).toContainText('BTP')
})

test.describe('refus du serveur', () => {
  test.use({ expectedConsole: [/status of 422/] })
  test('un nom déjà pris est signalé près du champ', async ({ page }) => {
    await page.getByRole('button', { name: 'Nouvelle organisation' }).click()
    await page.getByLabel('Nom').fill('épicerie lambert')
    await save(page)
    await expect(page.getByText('Une organisation porte déjà ce nom')).toBeVisible()
  })
})

test('ouvrir une fiche, y ajouter un contact et une affaire', async ({ page }) => {
  await row(page, 'Assurial Conseil').getByText('Conseil', { exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Assurial Conseil' })).toBeVisible()
  await expect(page.getByText('Aucun contact pour le moment')).toBeVisible()
  await page.getByRole('button', { name: 'Ajouter un contact' }).click()
  await page.getByLabel('Nom', { exact: true }).fill('Renaud')
  await save(page)
  await toast(page, 'Contact enregistré')
  await expect(page.getByRole('link', { name: 'Renaud' })).toBeVisible()
  await page.getByRole('button', { name: 'Ajouter une affaire' }).click()
  await expect(page.getByRole('combobox', { name: 'Organisation' })).toContainText('Assurial Conseil')
  await page.getByLabel('Nom', { exact: true }).fill('Audit des contrats')
  await page.getByLabel('Valeur').fill('1 234,56')
  await page.getByLabel('Date de clôture').fill('5/3/2031')
  await save(page)
  await toast(page, 'Affaire enregistrée')
  await expect(row(page, 'Audit des contrats')).toContainText('05/03/2031')
  expect(plain(await row(page, 'Audit des contrats').textContent())).toContain('1 234,56 $US')
})

test('supprimer dit ce qui part, et le fait', async ({ page }) => {
  const { id } = (await api<{ id: number; name: string }[]>('organizations')).find((o) => o.name === 'Bâti Rhône')!
  const impact = await api<Record<string, number>>(`organizations/${id}/delete-impact`)
  const before = (await api<unknown[]>('activities')).length
  const rows = await page.locator('tbody tr').count()
  await page.getByRole('button', { name: 'Supprimer Bâti Rhône' }).click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog.getByRole('heading')).toHaveText('Supprimer l’organisation Bâti Rhône ?')
  await expect(dialog).toContainText(
    `Ses ${impact.contacts} contacts, ${impact.deals} affaires et ${impact.activities} activités seront aussi supprimés.`,
  )
  await dialog.getByRole('button', { name: 'Annuler' }).click()
  await expect(row(page, 'Bâti Rhône')).toBeVisible()
  await page.getByRole('button', { name: 'Supprimer Bâti Rhône' }).click()
  await dialog.getByRole('button', { name: 'Supprimer' }).click()
  await toast(page, 'Organisation supprimée')
  await expect(row(page, 'Bâti Rhône')).toHaveCount(0)
  await page.reload()
  await expect(page.locator('tbody tr')).toHaveCount(rows - 1)
  expect((await api<unknown[]>('activities')).length).toBe(before - impact.activities)
})

test('supprimer depuis la fiche ramène à la liste', async ({ page }) => {
  await page.getByRole('link', { name: 'Fret Atlantique' }).click()
  await page.getByRole('button', { name: 'Supprimer', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Supprimer' }).click()
  await expect(page).toHaveURL(/\/organisations$/)
  await expect(row(page, 'Fret Atlantique')).toHaveCount(0)
})
