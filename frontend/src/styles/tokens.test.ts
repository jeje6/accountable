/** Les couleurs : les valeurs de la section 6 de docs/spec.md, et nulle part ailleurs. */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'

const SRC = join(import.meta.dirname, '..')
const CSS = readFileSync(join(SRC, 'styles/tokens.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/** Les tokens d'un bloc, par nom, sans les deux tirets. */
function tokens(selector: string): Record<string, string> {
  const start = CSS.indexOf(`${selector} {`)
  expect(start, selector).toBeGreaterThanOrEqual(0)
  const body = CSS.slice(CSS.indexOf('{', start) + 1, CSS.indexOf('}', start))
  return Object.fromEntries(
    [...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [
      name,
      value.replace(/\s+/g, ' ').trim(),
    ]),
  )
}

const light = tokens(':root')
const dark = tokens(":root[data-theme='dark']")

/** Une couleur écrite en toutes lettres : #hex, fonction de couleur, ou blanc et noir par leur nom. */
const COLOR =
  /#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})\b|\b(?:rgb|hsl)a?\(|\b(?:hwb|lab|lch|oklab|oklch|color)\(|(?<![\w-])(?:white|black)(?![\w-])/i

test('les valeurs claires sont celles de la spec', () => {
  expect(light).toMatchObject({
    bg: '#f0f4f5',
    panel: '#ffffff',
    raised: '#ffffff',
    'card-raised': '#f0f4f5',
    ink: '#073b4c',
    'ink-muted': 'rgba(7, 59, 76, 0.72)',
    'ink-faint': 'rgba(7, 59, 76, 0.13)',
    tint: 'rgba(7, 59, 76, 0.06)',
    'sea-green-text': '#048563',
    'marigold-text': '#a36a00',
    'cerulean-text': '#0d6f90',
    'raspberry-text': '#c4244c',
    'raspberry-tint': '#fde8ed',
    'raspberry-tint-hover': '#fbdde4',
    overlay: 'rgba(7, 59, 76, 0.18)',
    'overlay-strong': 'rgba(7, 59, 76, 0.42)',
    shadow: '0 1px 2px rgba(7, 59, 76, 0.06), 0 4px 12px rgba(7, 59, 76, 0.04)',
    'sea-green': '#06d6a0',
    'sea-green-hover': '#05c593',
    marigold: '#ffc145',
    coral: '#f78c6b',
    cerulean: '#118ab2',
    negotiation: '#048563',
    raspberry: '#ef476f',
    'raspberry-hover': '#dc3a61',
    lost: '#9cb1b7',
    message: '#073b4c',
    'message-error': '#c4244c',
    'on-bright': '#073b4c',
    'on-deep': '#ffffff',
  })
})

test('aucune couleur écrite hors de tokens.css', () => {
  // Ce test cite les valeurs de la spec : il est le seul autre fichier à en contenir.
  const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter(
    (file) => /\.(css|tsx?)$/.test(file) && !/styles[\\/]tokens\.(css|test\.ts)$/.test(file),
  )
  expect(files.length).toBeGreaterThan(40)
  const found = files.flatMap((file) =>
    readFileSync(join(SRC, file), 'utf8')
      .split('\n')
      .flatMap((line, i) => (COLOR.test(line) ? [`${file}:${i + 1} ${line.trim()}`] : [])),
  )
  expect(found).toEqual([])
})

/** Les tokens qui gardent la même valeur dans les deux modes. */
const FIXED = [
  'sea-green',
  'sea-green-hover',
  'marigold',
  'coral',
  'cerulean',
  'negotiation',
  'raspberry',
  'raspberry-hover',
  'lost',
  'message',
  'message-error',
  'on-bright',
  'on-deep',
  'on-block-hover',
]

test('chaque couleur qui change avec le mode a une valeur sombre', () => {
  const colors = Object.keys(light).filter((name) => COLOR.test(light[name]))
  const changing = colors.filter((name) => !FIXED.includes(name))
  expect(Object.keys(dark).sort()).toEqual(changing.sort())
  expect(dark).toMatchObject({
    bg: '#04232e',
    panel: '#000000',
    raised: '#062f3d',
    'card-raised': '#073b4c',
    ink: '#cdd8db',
    'ink-muted': 'rgba(205, 216, 219, 0.72)',
    'ink-faint': 'rgba(205, 216, 219, 0.18)',
    tint: 'rgba(205, 216, 219, 0.1)',
    'sea-green-text': '#3fe0b5',
    'marigold-text': '#ffd07a',
    'cerulean-text': '#5fbedd',
    'raspberry-text': '#ff8fa8',
    'raspberry-tint': '#3a1320',
    'raspberry-tint-hover': '#4a1829',
    overlay: 'rgba(7, 59, 76, 0.6)',
    'overlay-strong': 'rgba(7, 59, 76, 0.6)',
  })
})

type Rgb = [number, number, number]

/** Une couleur posée sur un fond opaque. */
function over(color: string, below: Rgb): Rgb {
  const hex = /^#(..)(..)(..)$/.exec(color)
  if (hex) return hex.slice(1).map((part) => parseInt(part, 16)) as Rgb
  const [r, g, b, alpha] = color.match(/[\d.]+/g)!.map(Number)
  return [r, g, b].map((value, i) => value * alpha + below[i] * (1 - alpha)) as Rgb
}

/** Des tokens empilés, du fond vers le dessus. */
const stack = (...names: string[]) =>
  names.reduce<Rgb>((below, name) => over({ ...light, ...dark }[name], below), [0, 0, 0])

function luminance(color: Rgb) {
  const [r, g, b] = color.map((value) => {
    const part = value / 255
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Le contraste WCAG d'un token sur un empilement de fonds. */
function contrast(text: string, ...background: string[]) {
  const pair = [luminance(stack(...background, text)), luminance(stack(...background))]
  return (Math.max(...pair) + 0.05) / (Math.min(...pair) + 0.05)
}

const tooPale = (text: string, backgrounds: string[], minimum = 4.5) =>
  backgrounds
    .filter((background) => contrast(text, ...background.split(' ')) < minimum)
    .map((background) => `${text} sur ${background}`)

/** Page, panneau, lignes et fiches survolées, cartes du pipeline. */
const EVERYWHERE = ['bg', 'panel', 'panel tint', 'panel ink-faint', 'raspberry-tint']

test('en mode sombre, le texte se lit sur chacun de ses fonds, survol compris', () => {
  const backgrounds = {
    ink: [
      ...EVERYWHERE,
      'raised',
      'raised tint',
      'card-raised',
      'bg tint',
      'raspberry-tint-hover',
      ...['bg', 'panel'].flatMap((b) => [`${b} quiet`, `${b} quiet-hover`, `${b} icon-hover`]),
    ],
    'ink-muted': [...EVERYWHERE, 'raised', 'card-raised'],
    'sea-green-text': EVERYWHERE,
    'marigold-text': EVERYWHERE,
    'cerulean-text': EVERYWHERE,
    'raspberry-text': [...EVERYWHERE, 'raspberry-tint-hover'],
  }
  expect(Object.entries(backgrounds).flatMap(([text, on]) => tooPale(text, on))).toEqual([])
})

test('le texte se lit sur les aplats, sauf le blanc sur Cerulean et sur Raspberry', () => {
  const bright = ['sea-green', 'sea-green-hover', 'marigold', 'coral', 'lost']
  expect(tooPale('on-bright', bright)).toEqual([])
  const deep = ['negotiation', 'message', 'message-error']
  expect(tooPale('on-deep', [...deep, 'cerulean', 'raspberry', 'raspberry-hover'])).toEqual([
    'on-deep sur cerulean',
    'on-deep sur raspberry',
    'on-deep sur raspberry-hover',
  ])
  // Le « + » survolé des colonnes est une icône : 3:1 suffit.
  const plus = (stages: string[]) => stages.map((stage) => `${stage} on-block-hover`)
  const brightStages = ['sea-green', 'marigold', 'coral', 'lost']
  expect(tooPale('on-bright', plus(brightStages), 3)).toEqual([])
  expect(tooPale('on-deep', plus(['negotiation', 'cerulean']), 3)).toEqual([])
})
