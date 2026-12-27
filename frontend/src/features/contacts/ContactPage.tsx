import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { DataTable } from '../../components/DataTable'
import { DeleteDialog } from '../../components/DeleteDialog'
import { Details } from '../../components/Details'
import { PageHeader } from '../../components/PageHeader'
import { QueryState } from '../../components/QueryState'
import { RecordActions } from '../../components/RecordActions'
import { StatusBadge } from '../../components/badges'
import { useRecordId } from '../../components/useRecordId'
import { api, type ContactDetail } from '../../lib/api'
import { TimelinePanel } from '../activities/TimelinePanel'
import { RECORD_DEAL_COLUMNS } from '../deals/columns'
import { ContactForm } from './ContactForm'

const BACK = { to: '/contacts', label: 'Contacts' }

export function ContactPage() {
  const id = useRecordId()
  const query = useQuery({
    queryKey: ['contacts', id],
    queryFn: ({ signal }) => api.contact(id, signal),
  })
  return (
    <QueryState query={query}>
      {(contact) => <Record key={contact.id} contact={contact} />}
    </QueryState>
  )
}

function Record({ contact }: { contact: ContactDetail }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState<'edit' | 'delete'>()
  const close = () => setOpen(undefined)
  const { id, name, organization, email, phone, deals } = contact
  return (
    <>
      <PageHeader title={name} back={BACK} badges={<StatusBadge status={contact.status} />}>
        <RecordActions onEdit={() => setOpen('edit')} onDelete={() => setOpen('delete')} />
      </PageHeader>
      <div className="record">
        <section className="panel">
          <h2>Informations</h2>
          <Details
            rows={[
              [
                'Organisation',
                organization && (
                  <Link className="link" to={`/organisations/${organization.id}`}>
                    {organization.name}
                  </Link>
                ),
              ],
              ['Poste', contact.job_title],
              [
                'E-mail',
                email && (
                  <a className="link" href={`mailto:${email}`}>
                    {email}
                  </a>
                ),
              ],
              [
                'Téléphone',
                phone && (
                  <a className="link num" href={`tel:${phone.replace(/\s/g, '')}`}>
                    {phone}
                  </a>
                ),
              ],
            ]}
          />
        </section>
        <div className="stack">
          <section className="panel">
            <div className="panel-head">
              <h2>
                Affaires <span className="num muted">{deals.length}</span>
              </h2>
            </div>
            <DataTable
              label="Affaires"
              columns={RECORD_DEAL_COLUMNS}
              rows={deals}
              href={(d) => `/affaires/${d.id}`}
              empty="Aucune affaire pour le moment"
            />
          </section>
          <TimelinePanel activities={contact.timeline} contact={contact} />
        </div>
      </div>
      {open === 'edit' && <ContactForm contact={contact} onClose={close} />}
      {open === 'delete' && (
        <DeleteDialog
          target={{ kind: 'contacts', id, name }}
          onClose={close}
          onDeleted={() => void navigate(BACK.to)}
        />
      )}
    </>
  )
}
