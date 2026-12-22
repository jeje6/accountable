import type { Stage, Status } from '../lib/api'
import { STAGE_LABELS, STATUS_LABELS, date } from '../lib/format'

export const LateBadge = () => <span className="badge late">En retard</span>

export const StageBadge = ({ stage }: { stage: Stage }) => (
  <span className="badge stage" data-stage={stage}>
    {STAGE_LABELS[stage]}
  </span>
)

export const StatusBadge = ({ status }: { status: Status }) => (
  <span className={`badge ${status}`}>{STATUS_LABELS[status]}</span>
)

/** La date de clôture, en framboise foncé et avec un badge si l'affaire est en retard. */
export const CloseDate = ({ deal }: { deal: { close_date: string; is_late: boolean } }) => (
  <span className="date-cell">
    <span className={deal.is_late ? 'num late' : 'num'}>{date(deal.close_date)}</span>
    {deal.is_late && <LateBadge />}
  </span>
)
