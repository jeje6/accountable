import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { FormSheet } from '../../components/FormSheet'
import { SelectField, TextField, optionsFrom } from '../../components/fields'
import { OrganizationPicker } from '../../components/pickers'
import { STATUSES, api, type Contact, type Link } from '../../lib/api'
import { STATUS_LABELS } from '../../lib/format'

const schema = z.object({
  first_name: z.string(),
  last_name: z.string().trim().min(1, 'Le nom est obligatoire'),
  email: z
    .string()
    .trim()
    .regex(/^$|^[^@\s]+@[^@\s.]+(\.[^@\s.]+)+$/, 'L’adresse e-mail n’est pas valide'),
  phone: z.string(),
  job_title: z.string(),
  organization_id: z.string(),
  status: z.enum(STATUSES),
})

interface Props {
  contact?: Contact
  organization?: Link
  onClose: () => void
}

/** Les champs texte d'un contact peuvent être nuls ; ceux du formulaire, jamais. */
function initialValues(
  contact: Contact | undefined,
  organization: Link | null | undefined,
): z.input<typeof schema> {
  const organization_id = organization ? String(organization.id) : ''
  if (!contact)
    return {
      first_name: '',
      last_name: '',
      email: '',
      phone: '',
      job_title: '',
      organization_id,
      status: 'lead',
    }
  return {
    first_name: contact.first_name ?? '',
    last_name: contact.last_name,
    email: contact.email ?? '',
    phone: contact.phone ?? '',
    job_title: contact.job_title ?? '',
    organization_id,
    status: contact.status,
  }
}

export function ContactForm({ contact, organization, onClose }: Props) {
  const current = contact ? contact.organization : organization
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: initialValues(contact, current),
  })
  const {
    control,
    register,
    formState: { errors },
  } = form
  return (
    <FormSheet
      title={contact ? 'Modifier le contact' : 'Nouveau contact'}
      form={form}
      save={(values) =>
        api.saveContact(contact?.id, {
          ...values,
          organization_id: values.organization_id ? Number(values.organization_id) : null,
        })
      }
      saved="Contact enregistré"
      onClose={onClose}
    >
      <div className="pair">
        <TextField label="Prénom" error={errors.first_name?.message} {...register('first_name')} />
        <TextField label="Nom" error={errors.last_name?.message} {...register('last_name')} />
      </div>
      <Controller
        control={control}
        name="organization_id"
        render={({ field: { ref, value, onChange } }) => (
          <OrganizationPicker
            ref={ref}
            label="Organisation"
            none="Aucune organisation"
            current={current}
            value={value}
            onChange={onChange}
            error={errors.organization_id?.message}
          />
        )}
      />
      <TextField label="Poste" error={errors.job_title?.message} {...register('job_title')} />
      <TextField label="E-mail" type="email" error={errors.email?.message} {...register('email')} />
      <TextField
        label="Téléphone"
        type="tel"
        error={errors.phone?.message}
        {...register('phone')}
      />
      <Controller
        control={control}
        name="status"
        render={({ field: { ref, value, onChange } }) => (
          <SelectField
            ref={ref}
            label="Statut"
            options={optionsFrom(STATUSES, STATUS_LABELS)}
            value={value}
            onChange={onChange}
            error={errors.status?.message}
          />
        )}
      />
    </FormSheet>
  )
}
