/** Un petit jeu de données, dans la forme exacte des réponses de l'API. */
import type {
  Activity,
  Contact,
  Dashboard,
  Deal,
  DeleteImpact,
  Organization,
  Pipeline,
} from '../lib/api'
import { STAGES } from '../lib/api'
import { totals } from '../lib/board'

export const dupont: Organization = {
  id: 1,
  name: 'Dupont',
  website: 'https://www.dupont.fr',
  industry: 'Transport',
  notes: 'Client depuis 2020',
  contact_count: 1,
  open_deal_count: 2,
  open_value: 3000,
}
export const lambert: Organization = {
  id: 2,
  name: 'Lambert',
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  open_deal_count: 0,
  open_value: 0,
}

export const anne: Contact = {
  id: 11,
  name: 'Anne Petit',
  first_name: 'Anne',
  last_name: 'Petit',
  email: 'anne@dupont.fr',
  phone: '01 02 03 04 05',
  job_title: 'Directrice',
  status: 'customer',
  organization: { id: 1, name: 'Dupont' },
}
export const bruno: Contact = {
  id: 12,
  name: 'Bruno',
  first_name: null,
  last_name: 'Bruno',
  email: null,
  phone: null,
  job_title: null,
  status: 'lead',
  organization: null,
}

export const refonte: Deal = {
  id: 7,
  name: 'Refonte',
  organization: { id: 1, name: 'Dupont' },
  contact: { id: 11, name: 'Anne Petit' },
  stage: 'new',
  value: 1000,
  probability: 10,
  expected_revenue: 100,
  close_date: '2026-11-02',
  is_late: true,
  position: 0,
}
export const audit: Deal = {
  ...refonte,
  id: 8,
  name: 'Audit',
  contact: null,
  value: 2000,
  expected_revenue: 200,
  close_date: '2027-03-15',
  is_late: false,
  position: 1,
}

export const call: Activity = {
  id: 21,
  type: 'call',
  description: 'Rappeler Anne',
  contact: { id: 11, name: 'Anne Petit' },
  deal: { id: 7, name: 'Refonte' },
  from_stage: null,
  to_stage: null,
  occurred_at: '2026-12-01T09:30:15Z',
  follow_up_date: '2026-12-10',
  follow_up_done: false,
  follow_up_status: 'overdue',
}
export const stageChange: Activity = {
  ...call,
  id: 22,
  type: 'stage_change',
  description: 'Passé de Nouveau à Qualifié',
  from_stage: 'new',
  to_stage: 'qualified',
  follow_up_date: null,
  follow_up_status: null,
}

export function pipelineOf(...deals: Deal[]): Pipeline {
  const stages = STAGES.map((stage) => {
    const own = deals.filter((d) => d.stage === stage)
    return { stage, ...totals(own), deals: own }
  })
  return { stages, open: totals(deals) }
}

export const impact: DeleteImpact = { contacts: 1, deals: 2, activities: 3, unlinked_deals: 0 }

export const dashboard: Dashboard = {
  today: '2026-12-22',
  open: { count: 2, value: 3000, expected_revenue: 300 },
  won_this_month: { count: 1, value: 5000 },
  late_deals: { count: 1, value: 1000 },
  overdue_follow_ups: 1,
  months: [
    { month: '2026-10', count: 0, value: 0 },
    { month: '2026-11', count: 2, value: 12000 },
    { month: '2026-12', count: 1, value: 5000 },
  ],
  funnel: [
    { stage: 'new', count: 3, value: 8000 },
    { stage: 'won', count: 1, value: 5000 },
  ],
  by_stage: [
    { stage: 'new', value: 1000, expected_revenue: 100 },
    { stage: 'qualified', value: 2000, expected_revenue: 200 },
    { stage: 'proposal', value: 0, expected_revenue: 0 },
    { stage: 'negotiation', value: 0, expected_revenue: 0 },
  ],
  follow_ups: {
    overdue: [call],
    today: [],
    week: [],
    later: [
      {
        ...call,
        id: 23,
        description: 'Envoyer le devis',
        deal: null,
        follow_up_status: 'upcoming',
      },
    ],
  },
  recent_activity: [stageChange],
}
