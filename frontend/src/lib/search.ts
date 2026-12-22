/** Recherche sans tenir compte de la casse, des accents ni du type d'apostrophe. */

export const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/’/g, "'")
    .replace(/œ/gi, 'oe')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim()

/** Chaque mot cherché doit se trouver dans l'un des textes. */
export function matches(search: string, texts: (string | null | undefined)[]) {
  const content = normalize(texts.filter(Boolean).join(' \n '))
  return normalize(search)
    .split(' ')
    .every((word) => content.includes(word))
}
