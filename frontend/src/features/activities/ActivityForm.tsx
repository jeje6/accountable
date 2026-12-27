import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { FormSheet } from '../../components/FormSheet'
import { DateInput, SelectField, TextArea, TextField, optionsFrom } from '../../components/fields'
import { toOptions } from '../../components/pickers'
import { ACTIVITY_TYPES, api, type Activity, type Link, type UserActivityType } from '../../lib/api'
import { ACTIVITY_LABELS, date, dateTime } from '../../lib/format'
import { parseDate, parseDateTime } from '../../lib/parse'

const schema = z.object({
  type: z.enum(ACTIVITY_TYPES),
  description: z.string().trim().min(1, 'La description est obligatoire'),
  occurred_at: z
    .string()
    .refine(
      (text) => parseDateTime(text) !== null,
      'Saisissez une date et une heure, par exemple 22/12/2026 14:30',
    ),
  follow_up_date: z
    .string()
    .refine(
      (text) => !text.trim() || parseDate(text) !== null,
      'Saisissez une date au format JJ/MM/AAAA',
    ),
  deal_id: z.string(),
})

interface Props {
  activity?: Activity
  /** Pour une nouvelle activité : la fiche d'où elle est ajoutée. */
  contact?: Link & { deals: Link[] }
  deal?: Link
  onClose: () => void
}

export function ActivityForm({ activity, contact, deal, onClose }: Props) {
  const [initialMoment] = useState(() => dateTime(activity?.occurred_at ?? new Date()))
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      type: (activity?.type as UserActivityType | undefined) ?? 'note',
      description: activity?.description ?? '',
      occurred_at: initialMoment,
      follow_up_date: activity?.follow_up_date ? date(activity.follow_up_date) : '',
      deal_id: '',
    },
  })
  const {
    control,
    register,
    formState: { errors },
  } = form
  return (
    <FormSheet
      title={activity ? 'Modifier l’activité' : 'Journaliser une activité'}
      form={form}
      save={(values) =>
        api.saveActivity(activity?.id, {
          type: values.type,
          description: values.description,
          // Sans changement, le backend garde l'heure exacte, secondes comprises.
          ...(values.occurred_at !== initialMoment && {
            occurred_at: parseDateTime(values.occurred_at)!.toISOString(),
          }),
          follow_up_date: parseDate(values.follow_up_date),
          ...(!activity && {
            contact_id: contact?.id,
            deal_id: deal?.id ?? (values.deal_id ? Number(values.deal_id) : undefined),
          }),
        })
      }
      saved="Activité enregistrée"
      onClose={onClose}
    >
      <Controller
        control={control}
        name="type"
        render={({ field: { ref, value, onChange } }) => (
          <SelectField
            ref={ref}
            label="Type"
            options={optionsFrom(ACTIVITY_TYPES, ACTIVITY_LABELS)}
            value={value}
            onChange={onChange}
            error={errors.type?.message}
          />
        )}
      />
      <TextArea
        label="Description"
        error={errors.description?.message}
        {...register('description')}
      />
      <TextField
        label="Date et heure"
        className="num"
        placeholder="JJ/MM/AAAA HH:MM"
        error={errors.occurred_at?.message}
        {...register('occurred_at')}
      />
      <Controller
        control={control}
        name="follow_up_date"
        render={({ field: { ref, value, onChange } }) => (
          <DateInput
            ref={ref}
            label="Date de relance"
            hint="Facultative : la relance s’affiche au tableau de bord"
            value={value}
            onChange={onChange}
            error={errors.follow_up_date?.message}
          />
        )}
      />
      {contact && contact.deals.length > 0 && (
        <Controller
          control={control}
          name="deal_id"
          render={({ field: { ref, value, onChange } }) => (
            <SelectField
              ref={ref}
              label="Affaire liée"
              none="Aucune affaire"
              options={toOptions(contact.deals)}
              value={value}
              onChange={onChange}
              error={errors.deal_id?.message}
            />
          )}
        />
      )}
    </FormSheet>
  )
}
