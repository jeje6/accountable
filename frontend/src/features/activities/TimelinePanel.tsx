import { useState } from 'react'
import { DeleteDialog } from '../../components/DeleteDialog'
import { AddButton } from '../../components/PageHeader'
import { Timeline } from '../../components/Timeline'
import type { Activity, Link } from '../../lib/api'
import { ACTIVITY_LABELS, dateTime } from '../../lib/format'
import { ActivityForm } from './ActivityForm'

interface Props {
  activities: Activity[]
  contact?: Link & { deals: Link[] }
  deal?: Link
}

/** L'historique d'un contact ou d'une affaire, avec l'ajout, la modification et la suppression. */
export function TimelinePanel({ activities, contact, deal }: Props) {
  const [form, setForm] = useState<{ record?: Activity }>()
  const [deleting, setDeleting] = useState<Activity>()
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Historique</h2>
        <AddButton small onClick={() => setForm({})}>
          Journaliser une activité
        </AddButton>
      </div>
      <Timeline
        activities={activities}
        on={contact ? 'contact' : 'deal'}
        onEdit={(record) => setForm({ record })}
        onDelete={setDeleting}
      />
      {form && (
        <ActivityForm
          activity={form.record}
          contact={contact}
          deal={deal}
          onClose={() => setForm(undefined)}
        />
      )}
      {deleting && (
        <DeleteDialog
          target={{
            kind: 'activities',
            id: deleting.id,
            name: `${ACTIVITY_LABELS[deleting.type]} du ${dateTime(deleting.occurred_at)}`,
          }}
          onClose={() => setDeleting(undefined)}
        />
      )}
    </section>
  )
}
