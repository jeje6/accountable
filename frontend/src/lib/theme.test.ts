// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { currentTheme, toggleTheme } from './theme'

const attribute = () => document.documentElement.dataset.theme
const saved = () => localStorage.getItem('accountable-theme')

afterEach(() => {
  vi.restoreAllMocks()
  delete document.documentElement.dataset.theme
  localStorage.clear()
})

test('clair sans data-theme, sombre quand il le dit', () => {
  expect(currentTheme()).toBe('light')
  document.documentElement.dataset.theme = 'dark'
  expect(currentTheme()).toBe('dark')
})

test('changer de mode met à jour la page et le choix gardé, aller et retour', () => {
  toggleTheme()
  expect([currentTheme(), attribute(), saved()]).toEqual(['dark', 'dark', 'dark'])
  toggleTheme()
  expect([currentTheme(), attribute(), saved()]).toEqual(['light', 'light', 'light'])
})

test('le mode change même si le choix ne peut pas être gardé', () => {
  const save = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('Stockage bloqué', 'SecurityError')
  })
  toggleTheme()
  expect(save).toHaveBeenCalled()
  expect(currentTheme()).toBe('dark')
  expect(saved()).toBeNull()
})
