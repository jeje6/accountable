import { useMutation } from '@tanstack/react-query'
import { ArrowRightLeft, Mail, Pencil, Phone, StickyNote, Trash2 } from 'lucide-react'
import { Link } from 'react-router'
import { api, type Activity, type ActivityType } from '../lib/api'
import { ACTIVITY_LABELS, FOLLOW_UP_LABELS, date, dateTime } from '../lib/format'
import { refreshAll } from '../queryClient'
import { toast } from './toast'

const ICONS = { note: StickyNote, call: Phone, email: Mail, stage_change: ArrowRightLeft }

export function ActivityIcon({ type }: { type: ActivityType }) {
  const Icon = ICONS[type]
  return (
    <span className={`act-icon ${type}`} title={ACTIVITY_LABELS[type]}>
      <Icon size={15} aria-hidden />
      <span className="sr-only">{ACTIVITY_LABELS[type]}</span>
    </span>
  )
}

/** Marque une relance faite, ou à refaire. */
export function useFollowUp() {
  return useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) => api.setFollowUp(id, done),
    onSuccess: (_, { done }) => toast(done ? 'Relance faite' : 'Relance à faire'),
    onError: (error) => toast(error.message, 'error'),
    onSettled: () => refreshAll(),
  })
}

/** Le contact et l'affaire d'une activité, en liens. */
export function ActivityLinks({
  activity,
  hide,
}: {
  activity: Activity
  hide?: 'contact' | 'deal'
}) {
  const contact = hide !== 'contact' && activity.contact
  const deal = hide !== 'deal' && activity.deal
  return (
    <>
      {contact && (
        <Link className="link" to={`/contacts/${contact.id}`}>
          {contact.name}
        </Link>
      )}
      {contact && deal && ', '}
      {deal && (
        <Link className="link" to={`/affaires/${deal.id}`}>
          {deal.name}
        </Link>
      )}
    </>
  )
}

interface Props {
  activities: Activity[]
  /** La fiche où l'historique est montré : inutile de s'y lier elle-même. */
  on: 'contact' | 'deal'
  onEdit: (activity: Activity) => void
  onDelete: (activity: Activity) => void
}

export function Timeline({ activities, on, onEdit, onDelete }: Props) {
  const followUp = useFollowUp()
  if (activities.length === 0) return <p className="empty small">Aucune activité pour le moment</p>
  return (
    <ul className="timeline" aria-label="Historique">
      {activities.map((activity) => {
        const status = activity.follow_up_status
        const linked = on === 'contact' ? activity.deal : activity.contact
        return (
          <li key={activity.id} className="entry">
            <ActivityIcon type={activity.type} />
            <div className="body">
              <p className="text">{activity.description}</p>
              {linked && (
                <p className="meta">
                  <span>
                    <ActivityLinks activity={activity} hide={on} />
                  </span>
                </p>
              )}
              {status && activity.follow_up_date && (
                <label className="follow">
                  <input
                    type="checkbox"
                    className="check"
                    checked={activity.follow_up_done}
                    disabled={followUp.isPending}
                    onChange={(event) =>
                      followUp.mutate({ id: activity.id, done: event.target.checked })
                    }
                  />
                  Relance du <span className="num">{date(activity.follow_up_date)}</span>
                  <span className={status === 'overdue' ? 'badge late' : 'badge soft'}>
                    {FOLLOW_UP_LABELS[status]}
                  </span>
                </label>
              )}
            </div>
            <time className="num when muted" dateTime={activity.occurred_at}>
              {dateTime(activity.occurred_at)}
            </time>
            <div className="row-actions">
              {activity.type !== 'stage_change' && (
                <>
                  <button
                    type="button"
                    className="icon-btn"
                    title="Modifier"
                    aria-label={`Modifier l’activité ${activity.description}`}
                    onClick={() => onEdit(activity)}
                  >
                    <Pencil size={16} aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    title="Supprimer"
                    aria-label={`Supprimer l’activité ${activity.description}`}
                    onClick={() => onDelete(activity)}
                  >
                    <Trash2 size={16} aria-hidden />
                  </button>
                </>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
