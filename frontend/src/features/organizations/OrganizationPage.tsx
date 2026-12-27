import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { DataTable, compare } from '../../components/DataTable'
import { DeleteDialog } from '../../components/DeleteDialog'
import { Details } from '../../components/Details'
import { AddButton, PageHeader } from '../../components/PageHeader'
import { QueryState } from '../../components/QueryState'
import { RecordActions } from '../../components/RecordActions'
import { useRecordId } from '../../components/useRecordId'
import { api, type OrganizationDetail } from '../../lib/api'
import { money } from '../../lib/format'
import { ContactForm } from '../contacts/ContactForm'
import { RECORD_CONTACT_COLUMNS } from '../contacts/columns'
import { DealForm } from '../deals/DealForm'
import { RECORD_DEAL_COLUMNS } from '../deals/columns'
import { OrganizationForm } from './OrganizationForm'

const BACK = { to: '/organisations', label: 'Organisations' }

/** Seules les adresses http(s) deviennent des liens ; sans protocole, https est ajouté. */
function webAddress(website: string) {
  if (/^https?:\/\//i.test(website)) return website
  return /^[\w-]+(\.[\w-]+)+([/?#]\S*)?$/.test(website) ? `https://${website}` : null
}

function Website({ website }: { website: string }) {
  const href = webAddress(website)
  if (!href) return website
  return (
    <a className="link" href={href} target="_blank" rel="noreferrer">
      {website}
    </a>
  )
}

export function OrganizationPage() {
  const id = useRecordId()
  const query = useQuery({
    queryKey: ['organizations', id],
    queryFn: ({ signal }) => api.organization(id, signal),
  })
  return (
    <QueryState query={query}>
      {(organization) => <Record key={organization.id} organization={organization} />}
    </QueryState>
  )
}

function Record({ organization }: { organization: OrganizationDetail }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState<'edit' | 'delete' | 'contact' | 'deal'>()
  const close = () => setOpen(undefined)
  const { id, name, contacts, deals } = organization
  const sortedContacts = useMemo(
    () => [...contacts].sort((a, b) => compare(a.name, b.name)),
    [contacts],
  )
  return (
    <>
      <PageHeader title={name} back={BACK}>
        <RecordActions onEdit={() => setOpen('edit')} onDelete={() => setOpen('delete')} />
      </PageHeader>
      <div className="record">
        <section className="panel">
          <h2>Informations</h2>
          <Details
            rows={[
              ['Secteur', organization.industry],
              ['Site web', organization.website && <Website website={organization.website} />],
              ['Valeur ouverte', <span className="num">{money(organization.open_value)}</span>],
              ['Notes', organization.notes && <span className="notes">{organization.notes}</span>],
            ]}
          />
        </section>
        <div className="stack">
          <section className="panel">
            <div className="panel-head">
              <h2>
                Contacts <span className="num muted">{contacts.length}</span>
              </h2>
              <AddButton small onClick={() => setOpen('contact')}>
                Ajouter un contact
              </AddButton>
            </div>
            <DataTable
              label="Contacts"
              columns={RECORD_CONTACT_COLUMNS}
              rows={sortedContacts}
              href={(c) => `/contacts/${c.id}`}
              empty="Aucun contact pour le moment"
            />
          </section>
          <section className="panel">
            <div className="panel-head">
              <h2>
                Affaires <span className="num muted">{deals.length}</span>
              </h2>
              <AddButton small onClick={() => setOpen('deal')}>
                Ajouter une affaire
              </AddButton>
            </div>
            <DataTable
              label="Affaires"
              columns={RECORD_DEAL_COLUMNS}
              rows={deals}
              href={(d) => `/affaires/${d.id}`}
              empty="Aucune affaire pour le moment"
            />
          </section>
        </div>
      </div>
      {open === 'edit' && <OrganizationForm organization={organization} onClose={close} />}
      {open === 'contact' && <ContactForm organization={organization} onClose={close} />}
      {open === 'deal' && <DealForm defaults={{ organization }} onClose={close} />}
      {open === 'delete' && (
        <DeleteDialog
          target={{ kind: 'organizations', id, name }}
          onClose={close}
          onDeleted={() => void navigate(BACK.to)}
        />
      )}
    </>
  )
}
