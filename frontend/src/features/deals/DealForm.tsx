import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { FormSheet } from '../../components/FormSheet'
import { DateInput, MoneyInput, SelectField, TextField, optionsFrom } from '../../components/fields'
import { OrganizationPicker, toOptions } from '../../components/pickers'
import { STAGES, api, type Deal, type Link, type Stage } from '../../lib/api'
import { USUAL_PROBABILITY } from '../../lib/board'
import { STAGE_LABELS, amountInput, date } from '../../lib/format'
import { parseAmount, parseDate, parsePercent } from '../../lib/parse'

const required = (message: string) => z.string().trim().min(1, message)

const schema = z.object({
  name: required('Le nom est obligatoire'),
  organization_id: required('L’organisation est obligatoire'),
  contact_id: z.string(),
  stage: z.enum(STAGES),
  value: required('La valeur est obligatoire').refine(
    (text) => parseAmount(text) !== null,
    'Saisissez un montant positif, par exemple 1 234,56',
  ),
  probability: required('La probabilité est obligatoire').refine(
    (text) => parsePercent(text) !== null,
    'Saisissez un nombre entier entre 0 et 100',
  ),
  close_date: required('La date de clôture est obligatoire').refine(
    (text) => parseDate(text) !== null,
    'Saisissez une date au format JJ/MM/AAAA',
  ),
})

export interface DealDefaults {
  stage?: Stage
  organization?: Link
  contact?: Link
}

interface Props {
  deal?: Deal
  defaults?: DealDefaults
  onClose: () => void
}

function initialValues(deal: Deal | undefined, defaults: DealDefaults): z.input<typeof schema> {
  if (deal)
    return {
      name: deal.name,
      organization_id: String(deal.organization.id),
      contact_id: deal.contact ? String(deal.contact.id) : '',
      stage: deal.stage,
      value: amountInput(deal.value),
      probability: String(deal.probability),
      close_date: date(deal.close_date),
    }
  const { organization, contact, stage = 'new' } = defaults
  return {
    name: '',
    organization_id: organization ? String(organization.id) : '',
    contact_id: contact ? String(contact.id) : '',
    stage,
    value: '',
    probability: String(USUAL_PROBABILITY[stage]),
    close_date: '',
  }
}

export function DealForm({ deal, defaults = {}, onClose }: Props) {
  const organization = deal?.organization ?? defaults.organization
  const contact = deal ? deal.contact : defaults.contact
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: initialValues(deal, defaults),
  })
  const {
    control,
    register,
    getValues,
    setValue,
    formState: { errors },
  } = form

  // Envoyée seulement si elle est tapée après le choix de l'étape ; sinon le backend décide.
  const [typedProbability, setTypedProbability] = useState(false)

  const contacts = useQuery({
    queryKey: ['contacts'],
    queryFn: ({ signal }) => api.contacts(signal),
  }).data
  const organizationId = useWatch({ control, name: 'organization_id' })
  const colleagues: Link[] = (contacts ?? []).filter(
    (c) => String(c.organization?.id) === organizationId,
  )
  // Un contact parti ailleurs reste proposé tant que l'organisation ne change pas.
  const keepsContact = contact && organizationId === String(organization?.id)
  if (keepsContact && !colleagues.some((c) => c.id === contact.id)) colleagues.push(contact)

  function changeOrganization(next: string) {
    setValue('organization_id', next, { shouldValidate: Boolean(errors.organization_id) })
    const chosen = contacts?.find((c) => String(c.id) === getValues('contact_id'))
    if (String(chosen?.organization?.id) !== next) setValue('contact_id', '')
  }

  function changeStage(next: Stage) {
    setValue('stage', next)
    const usual = deal && next === deal.stage ? deal.probability : USUAL_PROBABILITY[next]
    setValue('probability', String(usual), { shouldValidate: Boolean(errors.probability) })
    setTypedProbability(false)
  }

  return (
    <FormSheet
      title={deal ? 'Modifier l’affaire' : 'Nouvelle affaire'}
      form={form}
      save={(values) =>
        api.saveDeal(deal?.id, {
          name: values.name,
          organization_id: Number(values.organization_id),
          contact_id: values.contact_id ? Number(values.contact_id) : null,
          stage: values.stage,
          value: parseAmount(values.value)!,
          close_date: parseDate(values.close_date)!,
          ...(typedProbability && { probability: parsePercent(values.probability)! }),
        })
      }
      saved="Affaire enregistrée"
      onClose={onClose}
    >
      <TextField label="Nom" error={errors.name?.message} {...register('name')} />
      <Controller
        control={control}
        name="organization_id"
        render={({ field: { ref, value } }) => (
          <OrganizationPicker
            ref={ref}
            label="Organisation"
            current={organization}
            value={value}
            onChange={changeOrganization}
            error={errors.organization_id?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="contact_id"
        render={({ field: { ref, value, onChange } }) => (
          <SelectField
            ref={ref}
            label="Contact principal"
            none="Aucun contact"
            options={toOptions(colleagues)}
            value={value}
            onChange={onChange}
            disabled={!organizationId}
            hint={organizationId ? undefined : 'Choisissez d’abord une organisation'}
            error={errors.contact_id?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="value"
        render={({ field: { ref, value, onChange } }) => (
          <MoneyInput
            ref={ref}
            label="Valeur"
            value={value}
            onChange={onChange}
            error={errors.value?.message}
          />
        )}
      />
      <div className="pair">
        <Controller
          control={control}
          name="stage"
          render={({ field: { ref, value } }) => (
            <SelectField
              ref={ref}
              label="Étape"
              options={optionsFrom(STAGES, STAGE_LABELS)}
              value={value}
              onChange={(next) => next && changeStage(next)}
              error={errors.stage?.message}
            />
          )}
        />
        <TextField
          label="Probabilité"
          className="num"
          unit="%"
          inputMode="numeric"
          error={errors.probability?.message}
          {...register('probability', {
            onChange: () => setTypedProbability(true),
          })}
        />
      </div>
      <Controller
        control={control}
        name="close_date"
        render={({ field: { ref, value, onChange } }) => (
          <DateInput
            ref={ref}
            label="Date de clôture"
            value={value}
            onChange={onChange}
            error={errors.close_date?.message}
          />
        )}
      />
    </FormSheet>
  )
}
