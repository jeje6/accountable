/** Tous les formats français et tous les libellés. Rien d'autre ne met en forme une valeur. */

import type {
  ActivityType,
  DeleteImpact,
  FollowUpGroup,
  FollowUpStatus,
  RecordKind,
  Stage,
  Status,
} from './api'

export const NBSP = '\u00a0'

export const STAGE_LABELS: Record<Stage, string> = {
  new: 'Nouveau',
  qualified: 'Qualifié',
  proposal: 'Proposition',
  negotiation: 'Négociation',
  won: 'Gagné',
  lost: 'Perdu',
}

export const STATUS_LABELS: Record<Status, string> = {
  lead: 'Prospect',
  qualified: 'Qualifié',
  customer: 'Client',
}

export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  note: 'Note',
  call: 'Appel',
  email: 'E-mail',
  stage_change: 'Changement d’étape',
}

export const FOLLOW_UP_LABELS: Record<FollowUpStatus, string> = {
  overdue: 'En retard',
  today: 'Aujourd’hui',
  upcoming: 'À venir',
  done: 'Faite',
}

export const FOLLOW_UP_GROUP_LABELS: Record<FollowUpGroup, string> = {
  overdue: 'En retard',
  today: 'Aujourd’hui',
  week: 'Cette semaine',
  later: 'Plus tard',
}

const cents = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'USD' })
const whole = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})
const plain = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const percentage = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 0 })
const oneDecimal = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })
const noDecimal = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
const shortMonth = new Intl.DateTimeFormat('fr-FR', { month: 'short', timeZone: 'UTC' })

/** « 1 234,56 $US » */
export const money = (value: number) => cents.format(value)

/** « 1 235 $US », pour les chiffres clés, les cartes et les totaux */
export const moneyWhole = (value: number) => whole.format(value)

/** « 12,5 k$US », pour les graphiques */
export function moneyShort(value: number) {
  if (Math.abs(value) < 1000) return moneyWhole(value)
  const [scaled, unit] = value >= 999_500 ? [value / 1e6, 'M$US'] : [value / 1000, 'k$US']
  return `${(scaled < 100 ? oneDecimal : noDecimal).format(scaled)}${NBSP}${unit}`
}

/** « 1 234,56 », pour un champ de saisie */
export const amountInput = (value: number) => plain.format(value)

/** « 75 % », à partir de 75 */
export const percent = (value: number) => percentage.format(value / 100)

/** « 22/12/2026 », à partir de « 2026-12-22 » */
export const date = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/')

const pad = (value: number) => String(value).padStart(2, '0')

/** « 22/12/2026 14:30 », dans le fuseau de l'ordinateur */
export function dateTime(moment: string | Date) {
  const d = new Date(moment)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** « déc. 26 », à partir de « 2026-12 » */
export const month = (iso: string) =>
  `${shortMonth.format(new Date(`${iso}-01T00:00:00Z`))}${NBSP}${iso.slice(2, 4)}`

/** « 1 affaire », « 3 affaires » ; en français, zéro est au singulier */
export const count = (n: number, one: string, many = `${one}s`) =>
  `${noDecimal.format(n)}${NBSP}${n > 1 ? many : one}`

const list = new Intl.ListFormat('fr-FR', { type: 'conjunction' })

function alsoDeleted(impact: DeleteImpact) {
  const parts = [
    { n: impact.contacts, one: 'contact', many: 'contacts' },
    { n: impact.deals, one: 'affaire', many: 'affaires' },
    { n: impact.activities, one: 'activité', many: 'activités' },
  ].filter((part) => part.n > 0)
  if (parts.length === 0) return ''
  const agreement = impact.contacts > 0 ? '' : 'e'
  if (parts.length === 1 && parts[0].n === 1)
    return `Son ${parts[0].one} sera aussi supprimé${agreement}.`
  const names = list.format(parts.map((part) => count(part.n, part.one, part.many)))
  const [possessive, rest] = parts[0].n === 1 ? ['Son', names.slice(2)] : ['Ses', names]
  return `${possessive} ${rest} seront aussi supprimé${agreement}s.`
}

function keptDeals(n: number, where: string) {
  if (n === 0) return ''
  return n === 1
    ? `1${NBSP}affaire${where} sera conservée, sans contact principal.`
    : `${count(n, 'affaire')}${where} seront conservées, sans contact principal.`
}

const DELETE_SUBJECT: Record<RecordKind, string> = {
  organizations: 'l’organisation',
  contacts: 'le contact',
  deals: 'l’affaire',
  activities: 'l’activité',
}

/** Le titre et le texte de la confirmation : ce qui part, et ce qui reste. */
export function deleteMessage(kind: RecordKind, name: string, impact: DeleteImpact) {
  const sentences = [alsoDeleted(impact)]
  if (kind === 'organizations') {
    sentences.push(keptDeals(impact.unlinked_deals, ' d’une autre organisation'))
  }
  if (kind === 'contacts') {
    sentences.push(keptDeals(impact.unlinked_deals, ''))
    sentences.push(
      'Les activités liées aussi à une affaire restent dans l’historique de l’affaire.',
    )
  }
  const text = sentences.filter(Boolean).join(' ')
  return {
    title: `Supprimer ${DELETE_SUBJECT[kind]} ${name}${NBSP}?`,
    text: text || 'Rien d’autre ne sera supprimé.',
  }
}
