import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { FormSheet } from '../../components/FormSheet'
import { TextArea, TextField } from '../../components/fields'
import { api, type Organization } from '../../lib/api'

const schema = z.object({
  name: z.string().trim().min(1, 'Le nom est obligatoire'),
  website: z.string(),
  industry: z.string(),
  notes: z.string(),
})

export function OrganizationForm({
  organization,
  onClose,
}: {
  organization?: Organization
  onClose: () => void
}) {
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: organization?.name ?? '',
      website: organization?.website ?? '',
      industry: organization?.industry ?? '',
      notes: organization?.notes ?? '',
    },
  })
  const {
    register,
    formState: { errors },
  } = form
  return (
    <FormSheet
      title={organization ? 'Modifier l’organisation' : 'Nouvelle organisation'}
      form={form}
      save={(values) => api.saveOrganization(organization?.id, values)}
      saved="Organisation enregistrée"
      onClose={onClose}
    >
      <TextField label="Nom" error={errors.name?.message} {...register('name')} />
      <TextField label="Secteur" error={errors.industry?.message} {...register('industry')} />
      <TextField label="Site web" error={errors.website?.message} {...register('website')} />
      <TextArea label="Notes" error={errors.notes?.message} {...register('notes')} />
    </FormSheet>
  )
}
