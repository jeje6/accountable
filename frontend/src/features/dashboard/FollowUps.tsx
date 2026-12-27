import { useState } from 'react'
import { Link } from 'react-router'
import { ActivityLinks, useFollowUp } from '../../components/Timeline'
import type { Activity, Dashboard } from '../../lib/api'
import { FOLLOW_UP_GROUP_LABELS, date } from '../../lib/format'

const NOTHING = {
  overdue: 'Aucune relance en retard',
  today: 'Aucune relance aujourd’hui',
  week: 'Aucune relance cette semaine',
}

export function FollowUps({ data }: { data: Dashboard }) {
  const followUp = useFollowUp()
  // Cochée tout de suite ; la ligne part quand le tableau de bord est relu.
  const [done, setDone] = useState<ReadonlySet<number>>(new Set())

  function markDone(id: number) {
    setDone((ids) => new Set(ids).add(id))
    const uncheck = () => setDone((ids) => new Set([...ids].filter((other) => other !== id)))
    followUp.mutate({ id, done: true }, { onError: uncheck })
  }

  const rows = (activities: Activity[]) => (
    <ul>
      {activities.map((activity) => (
        <li key={activity.id} className="follow-up">
          <input
            type="checkbox"
            className="check"
            id={`relance-${activity.id}`}
            checked={done.has(activity.id)}
            disabled={done.has(activity.id)}
            onChange={() => markDone(activity.id)}
          />
          <label htmlFor={`relance-${activity.id}`} className="cut" title={activity.description}>
            {activity.description}
          </label>
          <span
            className="links cut"
            title={[activity.contact?.name, activity.deal?.name].filter(Boolean).join(', ')}
          >
            <ActivityLinks activity={activity} />
          </span>
          <span className={`num due ${activity.follow_up_status === 'overdue' ? 'late' : ''}`}>
            {date(activity.follow_up_date!)}
          </span>
        </li>
      ))}
    </ul>
  )

  const { later } = data.follow_ups
  return (
    <section className="panel follow-ups" aria-label="Relances à faire">
      <div className="inside">
        <h2>Relances à faire</h2>
        <div className="alerts">
          <div>
            <b className="num">{data.overdue_follow_ups}</b>
            {data.overdue_follow_ups > 1 ? 'relances' : 'relance'} en retard
          </div>
          <Link to="/affaires?q=en+retard">
            <b className="num">{data.late_deals.count}</b>
            {data.late_deals.count > 1 ? 'affaires' : 'affaire'} en retard
          </Link>
        </div>
        <div className="follow-list" role="group" aria-label="Liste des relances">
          {(['overdue', 'today', 'week'] as const).map((group) => (
            <div key={group} className="group">
              <h3>
                {FOLLOW_UP_GROUP_LABELS[group]}
                <span className="num muted">{data.follow_ups[group].length}</span>
              </h3>
              {data.follow_ups[group].length > 0 ? (
                rows(data.follow_ups[group])
              ) : (
                <p className="muted">{NOTHING[group]}</p>
              )}
            </div>
          ))}
          {later.length > 0 && (
            <details className="group">
              <summary>
                {FOLLOW_UP_GROUP_LABELS.later} ({later.length})
              </summary>
              {rows(later)}
            </details>
          )}
        </div>
      </div>
    </section>
  )
}
