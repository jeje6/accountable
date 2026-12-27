import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { AddButton, usePageTitle } from '../../components/PageHeader'
import { QueryState } from '../../components/QueryState'
import { ActivityIcon, ActivityLinks } from '../../components/Timeline'
import { api, type Dashboard } from '../../lib/api'
import { NBSP, STAGE_LABELS, count, date, dateTime, moneyWhole, percent } from '../../lib/format'
import { DealForm } from '../deals/DealForm'
import { FollowUps } from './FollowUps'
import { RevenueChart, StageBar, WonDealsChart } from './charts'

export function DashboardPage() {
  usePageTitle('Tableau de bord')
  const query = useQuery({
    queryKey: ['dashboard'],
    queryFn: ({ signal }) => api.dashboard(signal),
    refetchOnMount: 'always',
  })
  const [adding, setAdding] = useState(false)
  return (
    <>
      <header className="page-header">
        <div>
          <p className="greeting">Bonjour, voici votre journée</p>
          <h1 className="under-greeting">Tableau de bord</h1>
        </div>
        <div className="actions">
          {query.data && <span className="num today">{date(query.data.today)}</span>}
          <AddButton onClick={() => setAdding(true)}>Nouvelle affaire</AddButton>
        </div>
      </header>
      <QueryState query={query}>{(data) => <Panels data={data} />}</QueryState>
      {adding && <DealForm onClose={() => setAdding(false)} />}
    </>
  )
}

function Tile({
  kind,
  label,
  value,
  note,
}: {
  kind: string
  label: string
  value: number
  note: string
}) {
  const [amount, unit] = moneyWhole(value).split(/\s(?=\$)/)
  return (
    <section className={`tile ${kind}`} aria-label={label}>
      <h2>{label}</h2>
      <p className="value num">
        {amount}
        <span className="unit">
          {NBSP}
          {unit}
        </span>
      </p>
      <p>{note}</p>
    </section>
  )
}

function Panels({ data }: { data: Dashboard }) {
  const { open, won_this_month: won, months, funnel } = data
  const share = open.value > 0 ? (100 * open.expected_revenue) / open.value : 0
  const widest = Math.max(funnel[0].value, 1)
  return (
    <div className="dashboard">
      <Tile
        kind="open"
        label="Pipeline ouvert"
        value={open.value}
        note={count(open.count, 'affaire ouverte', 'affaires ouvertes')}
      />
      <Tile
        kind="expected"
        label="Revenu attendu"
        value={open.expected_revenue}
        note={`${percent(share)} du pipeline`}
      />
      <Tile
        kind="won"
        label="Gagné ce mois"
        value={won.value}
        note={count(won.count, 'affaire gagnée', 'affaires gagnées')}
      />

      <FollowUps data={data} />

      <section className="panel wide" aria-label="Revenu gagné, 12 derniers mois">
        <h2>Revenu gagné, 12 derniers mois</h2>
        <RevenueChart months={months} />
      </section>

      <section className="panel" aria-label="Entonnoir des ventes">
        <h2>Entonnoir des ventes</h2>
        <ul className="funnel">
          {funnel.map((step) => (
            <li key={step.stage} data-stage={step.stage}>
              <p>
                <span>
                  <b>{STAGE_LABELS[step.stage]}</b>{' '}
                  <span className="muted">{count(step.count, 'affaire')}</span>
                </span>
                <span className="num">{moneyWhole(step.value)}</span>
              </p>
              <div className="bar" style={{ width: `${(100 * step.value) / widest}%` }} />
            </li>
          ))}
        </ul>
        <p className="funnel-note">
          Valeur des affaires arrivées à cette étape ou plus loin, affaires gagnées comprises. Les
          affaires perdues ne sont pas comptées.
        </p>
      </section>

      <section className="panel" aria-label="Affaires gagnées par mois">
        <h2>Affaires gagnées par mois</h2>
        <WonDealsChart months={months} />
      </section>

      <section className="panel wide" aria-label="Pipeline par étape">
        <h2>Pipeline par étape</h2>
        <StageBar
          label="Valeur ouverte"
          total={open.value}
          scale={open.value}
          stages={data.by_stage}
          field="value"
        />
        <StageBar
          label="Revenu attendu"
          total={open.expected_revenue}
          scale={open.value}
          stages={data.by_stage}
          field="expected_revenue"
        />
        <ul className="legend" aria-hidden>
          {data.by_stage.map(({ stage }) => (
            <li key={stage} data-stage={stage}>
              <i />
              {STAGE_LABELS[stage]}
            </li>
          ))}
        </ul>
      </section>

      <section className="panel full" aria-label="Activité récente">
        <h2>Activité récente</h2>
        {data.recent_activity.length === 0 && (
          <p className="empty small">Aucune activité pour le moment</p>
        )}
        <ul className="recent">
          {data.recent_activity.map((activity) => (
            <li key={activity.id}>
              <ActivityIcon type={activity.type} />
              <div>
                <p className="cut" title={activity.description}>
                  {activity.description}
                </p>
                <p className="links cut">
                  <ActivityLinks activity={activity} />
                </p>
              </div>
              <time className="num" dateTime={activity.occurred_at}>
                {dateTime(activity.occurred_at)}
              </time>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
