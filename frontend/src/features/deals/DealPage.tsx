import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { DeleteDialog } from '../../components/DeleteDialog'
import { Details } from '../../components/Details'
import { PageHeader } from '../../components/PageHeader'
import { QueryState } from '../../components/QueryState'
import { RecordActions } from '../../components/RecordActions'
import { CloseDate, StageBadge } from '../../components/badges'
import { SelectField, optionsFrom } from '../../components/fields'
import { toast } from '../../components/toast'
import { useRecordId } from '../../components/useRecordId'
import { STAGES, api, type DealDetail, type Stage } from '../../lib/api'
import { STAGE_LABELS, money, percent } from '../../lib/format'
import { refreshAll } from '../../queryClient'
import { TimelinePanel } from '../activities/TimelinePanel'
import { DealForm } from './DealForm'

const BACK = { to: '/affaires', label: 'Affaires' }

export function DealPage() {
  const id = useRecordId()
  const query = useQuery({ queryKey: ['deals', id], queryFn: ({ signal }) => api.deal(id, signal) })
  return <QueryState query={query}>{(deal) => <Record key={deal.id} deal={deal} />}</QueryState>
}

function Record({ deal }: { deal: DealDetail }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState<'edit' | 'delete'>()
  const close = () => setOpen(undefined)
  const { id, name, organization, contact } = deal
  // Comme sur le pipeline : l'affaire arrive en haut de sa nouvelle colonne.
  const move = useMutation({
    mutationFn: (stage: Stage) => api.moveDeal(id, stage, 0),
    onSuccess: (_, stage) => toast(`Étape changée\u00a0: ${STAGE_LABELS[stage]}`),
    onError: (error) => toast(error.message, 'error'),
    onSettled: () => refreshAll(),
  })
  const stage = move.isPending ? move.variables : deal.stage
  return (
    <>
      <PageHeader title={name} back={BACK} badges={<StageBadge stage={stage} />}>
        <RecordActions onEdit={() => setOpen('edit')} onDelete={() => setOpen('delete')} />
      </PageHeader>
      <div className="record">
        <section className="panel">
          <h2>Informations</h2>
          <div className="stage-select">
            <SelectField
              label="Étape"
              options={optionsFrom(STAGES, STAGE_LABELS)}
              value={stage}
              disabled={move.isPending}
              onChange={(next) => next && next !== deal.stage && move.mutate(next)}
            />
          </div>
          <Details
            rows={[
              [
                'Organisation',
                <Link className="link" to={`/organisations/${organization.id}`}>
                  {organization.name}
                </Link>,
              ],
              [
                'Contact principal',
                contact && (
                  <Link className="link" to={`/contacts/${contact.id}`}>
                    {contact.name}
                  </Link>
                ),
              ],
              ['Valeur', <span className="num">{money(deal.value)}</span>],
              ['Probabilité', <span className="num">{percent(deal.probability)}</span>],
              ['Revenu attendu', <span className="num">{money(deal.expected_revenue)}</span>],
              ['Date de clôture', <CloseDate deal={deal} />],
            ]}
          />
        </section>
        <TimelinePanel activities={deal.timeline} deal={deal} />
      </div>
      {open === 'edit' && <DealForm deal={deal} onClose={close} />}
      {open === 'delete' && (
        <DeleteDialog
          target={{ kind: 'deals', id, name }}
          onClose={close}
          onDeleted={() => void navigate(BACK.to)}
        />
      )}
    </>
  )
}
