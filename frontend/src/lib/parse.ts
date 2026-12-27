/** Lecture des dates et des montants tapés à la française. `null` : saisie non valide. */

const pad = (value: string) => value.padStart(2, '0')

/** « 22/12/2026 » → « 2026-12-22 » */
export function parseDate(text: string): string | null {
  const match = /^(\d{1,2})[/.\-\s](\d{1,2})[/.\-\s](\d{4})$/.exec(text.trim())
  if (!match) return null
  const [, day, month, year] = match
  const check = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)))
  const exists = check.getUTCMonth() === Number(month) - 1 && check.getUTCDate() === Number(day)
  return exists && Number(year) >= 1900 ? `${year}-${pad(month)}-${pad(day)}` : null
}

/** « 22/12/2026 14:30 » (ou 14h30) → le moment, dans le fuseau de l'ordinateur */
export function parseDateTime(text: string): Date | null {
  const match = /^(\S+)\s+(\d{1,2})\s?[:h]\s?(\d{2})$/i.exec(text.trim())
  const day = match && parseDate(match[1])
  if (!match || !day) return null
  const [hours, minutes] = [Number(match[2]), Number(match[3])]
  if (hours > 23 || minutes > 59) return null
  const [year, month, date] = day.split('-').map(Number)
  return new Date(year, month - 1, date, hours, minutes)
}

/** « 1 234,56 », « 1234.56 » ou « 1 234,56 $US » → 1234.56 */
export function parseAmount(text: string): number | null {
  const compact = text
    .replace(/\s/g, '')
    .replace(/\$(US)?$/i, '')
    .replace(',', '.')
  return /^\d{1,9}(\.\d{1,2})?$/.test(compact) ? Number(compact) : null
}

/** « 75 » ou « 75 % » → 75, entre 0 et 100 */
export function parsePercent(text: string): number | null {
  const compact = text.replace(/\s/g, '').replace(/%$/, '')
  return /^\d{1,3}$/.test(compact) && Number(compact) <= 100 ? Number(compact) : null
}
