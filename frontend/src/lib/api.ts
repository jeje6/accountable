/** Client de l'API. Le backend fait les calculs ; ici, seulement les types et les appels. */

export const OPEN_STAGES = ['new', 'qualified', 'proposal', 'negotiation'] as const
export const STAGES = [...OPEN_STAGES, 'won', 'lost'] as const
export type Stage = (typeof STAGES)[number]

export const STATUSES = ['lead', 'qualified', 'customer'] as const
export type Status = (typeof STATUSES)[number]

export const ACTIVITY_TYPES = ['note', 'call', 'email'] as const
export type UserActivityType = (typeof ACTIVITY_TYPES)[number]
export type ActivityType = UserActivityType | 'stage_change'
export type FollowUpStatus = 'overdue' | 'today' | 'upcoming' | 'done'

export interface Link {
  id: number
  name: string
}

export interface Organization {
  id: number
  name: string
  website: string | null
  industry: string | null
  notes: string | null
  contact_count: number
  open_deal_count: number
  open_value: number
}

export interface Contact {
  id: number
  name: string
  first_name: string | null
  last_name: string
  email: string | null
  phone: string | null
  job_title: string | null
  status: Status
  organization: Link | null
}

export interface Deal {
  id: number
  name: string
  organization: Link
  contact: Link | null
  stage: Stage
  value: number
  probability: number
  expected_revenue: number
  close_date: string
  is_late: boolean
  position: number
}

export interface Activity {
  id: number
  type: ActivityType
  description: string
  contact: Link | null
  deal: Link | null
  from_stage: Stage | null
  to_stage: Stage | null
  occurred_at: string
  follow_up_date: string | null
  follow_up_done: boolean
  follow_up_status: FollowUpStatus | null
}

export type OrganizationDetail = Organization & { contacts: Contact[]; deals: Deal[] }
export type ContactDetail = Contact & { deals: Deal[]; timeline: Activity[] }
export type DealDetail = Deal & { timeline: Activity[] }

export interface CountValue {
  count: number
  value: number
}
export type Totals = CountValue & { expected_revenue: number }
export type PipelineColumn = Totals & { stage: Stage; deals: Deal[] }
export interface Pipeline {
  stages: PipelineColumn[]
  open: Totals
}

export type MonthPoint = CountValue & { month: string }
export type FunnelStep = CountValue & { stage: Stage }
export interface StageValue {
  stage: Stage
  value: number
  expected_revenue: number
}
export type FollowUpGroup = 'overdue' | 'today' | 'week' | 'later'

export interface Dashboard {
  today: string
  open: Totals
  won_this_month: CountValue
  late_deals: CountValue
  overdue_follow_ups: number
  months: MonthPoint[]
  funnel: FunnelStep[]
  by_stage: StageValue[]
  follow_ups: Record<FollowUpGroup, Activity[]>
  recent_activity: Activity[]
}

export interface DeleteImpact {
  contacts: number
  deals: number
  activities: number
  unlinked_deals: number
}

export interface OrganizationInput {
  name: string
  website: string
  industry: string
  notes: string
}
export interface ContactInput {
  first_name: string
  last_name: string
  email: string
  phone: string
  job_title: string
  organization_id: number | null
  status: Status
}
export interface DealInput {
  name: string
  organization_id: number
  contact_id: number | null
  stage: Stage
  value: number
  close_date: string
  /** Absente : le backend applique la probabilité habituelle si l'étape change. */
  probability?: number
}
export interface ActivityInput {
  type: UserActivityType
  description: string
  /** Absente : maintenant à la création, inchangée à la modification. */
  occurred_at?: string
  follow_up_date: string | null
  contact_id?: number
  deal_id?: number
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fields: Record<string, string> = {},
  ) {
    super(message)
  }
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      signal,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError('Le serveur ne répond pas. Vérifiez que l’application tourne.', 0)
  }
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) {
    const message = data?.message ?? 'Le serveur ne répond pas. Vérifiez que l’application tourne.'
    throw new ApiError(message, response.status, data?.fields)
  }
  return data as T
}

const get = <T>(path: string, signal?: AbortSignal) => request<T>('GET', path, undefined, signal)

/** Une création sans identifiant, une modification avec. */
const save = <T>(path: string, id: number | undefined, input: unknown) =>
  id === undefined ? request<T>('POST', path, input) : request<T>('PUT', `${path}/${id}`, input)

export type RecordKind = 'organizations' | 'contacts' | 'deals' | 'activities'

export const api = {
  organizations: (signal?: AbortSignal) => get<Organization[]>('/organizations', signal),
  organization: (id: number, signal?: AbortSignal) =>
    get<OrganizationDetail>(`/organizations/${id}`, signal),
  saveOrganization: (id: number | undefined, input: OrganizationInput) =>
    save<OrganizationDetail>('/organizations', id, input),

  contacts: (signal?: AbortSignal) => get<Contact[]>('/contacts', signal),
  contact: (id: number, signal?: AbortSignal) => get<ContactDetail>(`/contacts/${id}`, signal),
  saveContact: (id: number | undefined, input: ContactInput) =>
    save<ContactDetail>('/contacts', id, input),

  deals: (signal?: AbortSignal) => get<Deal[]>('/deals', signal),
  deal: (id: number, signal?: AbortSignal) => get<DealDetail>(`/deals/${id}`, signal),
  saveDeal: (id: number | undefined, input: DealInput) => save<DealDetail>('/deals', id, input),
  moveDeal: (id: number, stage: Stage, index: number) =>
    request<Pipeline>('POST', `/deals/${id}/move`, { stage, index }),

  saveActivity: (id: number | undefined, input: ActivityInput) =>
    save<Activity>('/activities', id, input),
  setFollowUp: (id: number, done: boolean) =>
    request<Activity>('PATCH', `/activities/${id}/follow-up`, { done }),

  deleteImpact: (kind: RecordKind, id: number, signal?: AbortSignal) =>
    get<DeleteImpact>(`/${kind}/${id}/delete-impact`, signal),
  remove: (kind: RecordKind, id: number) => request<void>('DELETE', `/${kind}/${id}`),

  pipeline: (signal?: AbortSignal) => get<Pipeline>('/pipeline', signal),
  dashboard: (signal?: AbortSignal) => get<Dashboard>('/dashboard', signal),
}
